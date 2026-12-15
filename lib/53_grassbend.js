// machine-wilds · 53_grassbend — WebGPU: the grass remembers what went through it.
// A compute shader keeps a field of cells over the ground round the eye (FIELD × FIELD cells of CELL metres), each holding
// which way the grass there leans and how flat it was pressed.  Every frame the feet of every machine near the eye, the
// walker's own feet and body, and the downdraft of the walker's wings push into it: the blades part away from what
// presses them, fast, and where a foot came down they lie flat.  Let go, they spring halfway back at once and rise the
// rest of the way over some seconds, so a giant's path and the walker's own track stay written in the meadow behind them.
// The grass, flowers and ferns (52_grass) read the field in their vertex shaders; WebGL 2 gets an empty field (uBendRect.w
// = 0) and draws exactly what it drew before.  Nothing comes back to the CPU.  Off with ?grassbend=0 (or on any failure).
{
  const T = THREE, GB = (LR.grassBend = { on: false }), NP = 48;
  const FIELD = 256, CELL = 0.25;                        // 64 m a side; the near grass rings reach about 32 m
  const LEAD = 12;                                       // the field sits this far ahead of the eye (m)
  const CRUSH_S = 7.0;                                   // seconds for a pressed patch to rise to a third of its flatness

  // the field the grass reads: on WebGL 2 (and until the first step) an empty one, switched off by uBendRect.w
  const empty = new T.DataTexture(new Uint8Array(4), 1, 1); empty.needsUpdate = true;
  GB.U = { tBend: { value: empty }, uBendRect: { value: new T.Vector4(0, 0, 0, 0) } };      // xy: the field's corner (m), z: 1 / its size (m), w: on

  const CS = `//#include head
//#include hash
uniform sampler2D tPrev;
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image2D uOut;
uniform vec4 uBF;            // x: seconds since the last step, yz: how many cells the field moved (x, z), w: 1 = start afresh
uniform vec4 uBR;            // xy: the field's corner (m), z: a cell (m), w: cells across
uniform vec4 uBT;            // x: time (s)
uniform vec4 uPush[${NP}];      // what presses: x, z (m), its reach (m), its strength (0: none)
uniform vec4 uPushB[${NP}];     // x: how flat it leaves the grass under it (0..1), y: how much it flutters (a downdraft), zw: unused
void main(){
  ivec2 id = ivec2(gl_GlobalInvocationID.xy); int N = int(uBR.w); if (id.x >= N || id.y >= N) return;
  ivec2 q = id + ivec2(uBF.yz);
  vec4 prev = (uBF.w > 0.5 || q.x < 0 || q.y < 0 || q.x >= N || q.y >= N) ? vec4(0.0) : texelFetch(tPrev, q, 0);
  vec2 xz = uBR.xy + (vec2(id) + 0.5) * uBR.z;
  vec2 want = vec2(0.0); float hold = 0.0, cr = 0.0;
  for (int k = 0; k < ${NP}; k++) {
    vec4 P = uPush[k]; if (P.w <= 0.0) continue;
    vec2 d = xz - P.xy; float l2 = dot(d, d), r2 = P.z * P.z; if (l2 >= r2) continue;
    float l = sqrt(l2), f = (1.0 - l2 / r2) * P.w; vec2 dir = l > 1e-3 ? d / l : vec2(0.0);
    vec4 B = uPushB[k];
    // a downdraft beats: it presses and lets go with the wingbeat, and the blades shiver each their own way
    if (B.y > 0.0) { float h = hash12(floor(xz * 2.0)); f *= 1.0 - B.y * 0.5 * (0.5 + 0.5 * sin(uBT.x * 9.0 + h * 6.2832 - l * 1.6));
      dir = normalize(dir + B.y * 0.6 * vec2(sin(uBT.x * 13.0 + h * 40.0), cos(uBT.x * 11.0 + h * 23.0)) + 1e-4); }
    want += dir * f * 1.3; hold = max(hold, f); cr = max(cr, B.x * smoothstep(0.35, 0.8, f));
  }
  float dt = uBF.x, wl = length(want); if (wl > 1.4) want *= 1.4 / wl;
  vec2 b = prev.xy; float c = max(prev.z * exp(-dt / ${CRUSH_S.toFixed(1)}), cr);
  // what is left lying: the way it was pushed, as flat as it was pressed
  float bl = length(b); vec2 lie = bl > 1e-3 ? b / bl * c * 0.9 : vec2(0.0);
  vec2 target = want + lie * (1.0 - min(hold * 1.5, 1.0));
  // pressed, a blade goes over in a few hundredths of a second; let go, it springs back to its lie in under a second
  b = mix(target, b, exp(-dt * (hold > 0.02 ? 14.0 : 2.2)));
  imageStore(uOut, id, vec4(b, c, 0.0));
}`;

  GB.init = () => {
    const r = LR.gpu.renderer;
    const mk = () => { const t = new T.WebGLRenderTarget(FIELD, FIELD, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); t._wgStorage = true; return t; };
    const rt = [mk(), mk()];
    const uPush = { value: Array.from({ length: NP }, () => new T.Vector4()) }, uPushB = { value: Array.from({ length: NP }, () => new T.Vector4()) };
    const uBF = { value: new T.Vector4(0, 0, 0, 1) }, uBR = { value: new T.Vector4(0, 0, CELL, FIELD) }, uBT = { value: new T.Vector4() };
    const sim = { name: 'grassbend', version: 0, computeShader: CS, uniforms: { tPrev: { value: rt[0].texture }, uOut: { value: rt[1] }, uBF, uBR, uBT, uPush, uPushB } };
    const UT = LR.uni('uTime').uTime; let cur = 0, org = null, fresh = true;
    const fwd = new T.Vector3();

    // what presses this frame, as a list of { x, z, r, s, crush, flut }
    const pushers = (x0, z0) => {
      const out = [], M = LR.mech, L = LR.land, Pl = LR.player, S = FIELD * CELL;
      const add = (x, z, rr, s, crush, flut = 0) => { if (s <= 0.01 || x < x0 - rr || z < z0 - rr || x > x0 + S + rr || z > z0 + S + rr) return; out.push({ x, z, r: rr, s, crush, flut }); };
      if (M && M.units) for (const u of M.units) {
        const W = u.pose && u.pose.W; if (!W || u.lod < 0 && !u.avatar) continue; const kin = u.kin;
        kin.limbs.forEach((l) => {
          const F = W['foot_' + l.name] && W['foot_' + l.name].p; if (!F) return;
          const pad = l.ball * 1.15 + l.toeLen * 0.3, clear = F[1] - l.ball - L.h(F[0], F[2]);
          // a foot parts the grass as it comes near the ground, and flattens it where it stands
          const s = LR.sm(pad * 1.2 + 0.25, 0.05, clear);
          add(F[0], F[2], pad * 1.6 + 0.15, s, LR.sm(pad * 0.25 + 0.08, 0.0, clear));
        });
        if (u.avatar) {
          const B = W.body && W.body.p; if (!B) continue; const alt = B[1] - L.h(B[0], B[2]);
          if (Pl && Pl.flying) {
            // the wings' downdraft: wider and weaker the higher the walker flies; nothing above ten metres
            const a = Math.max(0, alt - 1.5); add(B[0], B[2], 2.2 + a * 0.55, LR.sm(10, 2, a) * (Pl.wings && Pl.wings.amp > 0.3 ? 1 : 0.7), 0, 1);
          } else if (alt < 3.5) add(B[0], B[2], 0.75, 0.85, 0.25);      // its legs and hull push through what its feet miss
        }
      }
      if (GB.probe) for (const q of GB.probe()) add(q.x, q.z, q.r, q.s, q.crush || 0, q.flut || 0);      // (scripts/webgpu/grassbend-probe.mjs)
      return out.sort((a, b) => b.s - a.s).slice(0, NP);
    };

    GB.step = (cam, dt) => {
      if (LR.off.has('grass')) return;
      cam.getWorldDirection(fwd); const fl = Math.hypot(fwd.x, fwd.z) || 1;
      const cx = cam.position.x + (fwd.x / fl) * LEAD, cz = cam.position.z + (fwd.z / fl) * LEAD;
      const ox = Math.round(cx / CELL) - FIELD / 2, oz = Math.round(cz / CELL) - FIELD / 2;
      const jump = !org || Math.abs(ox - org[0]) > FIELD / 2 || Math.abs(oz - org[1]) > FIELD / 2;
      const x0 = ox * CELL, z0 = oz * CELL, list = pushers(x0, z0);
      for (let i = 0; i < NP; i++) { const p = list[i]; if (!p) { uPush.value[i].set(0, 0, 0, 0); continue; } uPush.value[i].set(p.x, p.z, p.r, p.s); uPushB.value[i].set(p.crush, p.flut, 0, 0); }
      uBF.value.set(LR.clamp(dt || 0, 0, 0.1), jump ? 0 : ox - org[0], jump ? 0 : oz - org[1], fresh || jump ? 1 : 0);
      uBR.value.set(x0, z0, CELL, FIELD); uBT.value.x = UT.value;
      sim.uniforms.tPrev.value = rt[cur].texture; sim.uniforms.uOut.value = rt[1 - cur];
      try { r.compute(sim, [FIELD / 8, FIELD / 8, 1]); } catch (e) { console.error('grass bend off:', e && e.message); GB.step = null; GB.U.uBendRect.value.w = 0; return; }
      cur = 1 - cur; org = [ox, oz]; fresh = false;
      GB.U.tBend.value = rt[cur].texture; GB.U.uBendRect.value.set(x0, z0, 1 / (FIELD * CELL), 1);
    };
    GB.reset = () => { fresh = true; }; GB.field = () => rt[cur];      // (what the grass reads now: scripts/webgpu/grassbend-probe.mjs reads it back)
    GB.on = true;
  };
}
