// machine-wilds · 56_ripples — WebGPU: water that answers what goes into it.
// A compute shader keeps a field of the water's surface round the eye (FIELD × FIELD cells of CELL metres): each cell
// holds how high the surface stands and how fast it moves, and every step the surface pulls each cell toward its
// neighbours (the wave equation), so a disturbance runs outward as rings that cross, bend round each other and die away.
// What disturbs it: a machine's foot going into the brook or the tarn (the water is pushed down under it, and springs
// back when it lifts, so a wading giant drags a wake), the walker's feet and hull when it wades, a footfall in a puddle on
// the paving after rain, and the downdraft of the walker's wings over water or a wet road.  The water (55_water) and the
// puddles (applyWeather, 05_glsl) read the surface's slope for their normals; WebGL 2 gets an empty field (uRipRect.w = 0)
// and draws what it drew before.  Nothing comes back to the CPU.  Off with ?ripples=0 (or on any failure).
{
  const T = THREE, RP = (LR.ripples = { on: false }), NP = 40;
  const FIELD = 384, CELL = 0.125;                       // 48 m a side: a brook seen from its bank is often 30 m off
  const LEAD = [6, 22];                                  // the field's middle: where the eye's ray meets the ground, this near and far (m)
  const SPEED = 1.15;                                    // m/s: a wave a metre or two long, as a giant's foot throws
  const DAMP = 0.55;                                     // 1/s: a ring is gone in about five seconds
  const SKIN = 0.008;                                    // m⁴/s²: how much faster short waves run (under 0.05 at this cell and step, or it blows up)
  const SUB = 1 / 60;                                    // the longest step (s); a slow frame takes up to three

  // the field the water reads: on WebGL 2 (and until the first step) an empty one (05_glsl), switched off by uRipRect.w
  RP.U = LR.uni('uRipple uRipRect');      // (shared uniforms, 05_glsl: xy the field's corner (m), z 1 / its size (m), w on)
  // the shaders that read it (water, puddles on the ground and the paving) are built with these when it will run
  RP.DEFS = Object.assign({ RIPPLE: 1, RIP_GAIN: LR.qn('ripgain', 3.6).toFixed(3) }, LR.q('ripdbg') ? { RIPDBG: 1 } : {});      // (?ripgain= to look for the rings when tuning)
  LR.ripplesWanted = () => !!(LR.gpu && LR.gpu.renderer && LR.gpu.renderer.isWebGPU && LR.gpu.renderer.compute && LR.q('ripples') !== '0' && !LR.off.has('ripples'));

  const CS = `//#include head
//#include hash
uniform sampler2D tPrev;
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image2D uOut;
uniform vec4 uRF;            // x: seconds this step, yz: how many cells the field moved (x, z), w: 1 = start afresh
uniform vec4 uRR;            // xy: the field's corner (m), z: a cell (m), w: cells across
uniform vec4 uRT;            // x: time (s), y: wave speed (m/s), z: damping (1/s), w: 1 = the frame's first step (what went in moves the water)
uniform vec4 uPush[${NP}];      // what is in the water now: x, z (m), its reach (m), how deep it holds the surface down (m; 0: none)
uniform vec4 uPushP[${NP}];     // the same thing a frame ago (0 deep: it has just come in)
uniform vec4 uPushB[${NP}];     // x: 1 = a downdraft (it beats, each cell its own way), y: the frame's length (s), zw: unused
float dent(vec4 P, vec2 xz, float beat, float t){
  vec2 d = xz - P.xy; float l2 = dot(d, d), r2 = P.z * P.z; if (P.w <= 0.0 || l2 >= r2) return 0.0;
  float f = 1.0 - l2 / r2; f *= f; float depth = P.w * f;
  if (beat > 0.5) depth *= 0.5 + 0.5 * sin(t * 11.0 + hash12(floor(xz * 3.0)) * 6.2832 - sqrt(l2) * 2.4);
  return depth;
}
float hAt(ivec2 q, int N){ return (uRF.w > 0.5 || q.x < 0 || q.y < 0 || q.x >= N || q.y >= N) ? 0.0 : texelFetch(tPrev, q, 0).x; }
void main(){
  ivec2 id = ivec2(gl_GlobalInvocationID.xy); int N = int(uRR.w); if (id.x >= N || id.y >= N) return;
  ivec2 q = id + ivec2(uRF.yz);
  bool inside = uRF.w < 0.5 && q.x >= 0 && q.y >= 0 && q.x < N && q.y < N;
  vec4 prev = inside ? texelFetch(tPrev, q, 0) : vec4(0.0);
  float hl = hAt(q - ivec2(1, 0), N), hr = hAt(q + ivec2(1, 0), N), hd = hAt(q - ivec2(0, 1), N), hu = hAt(q + ivec2(0, 1), N);
  float hdg = hAt(q + ivec2(1, 1), N) + hAt(q + ivec2(-1, 1), N) + hAt(q + ivec2(1, -1), N) + hAt(q + ivec2(-1, -1), N);
  float h2 = hAt(q + ivec2(2, 0), N) + hAt(q - ivec2(2, 0), N) + hAt(q + ivec2(0, 2), N) + hAt(q - ivec2(0, 2), N);
  float dt = uRF.x, cell = uRR.z, h = prev.x, v = prev.y, c2 = cell * cell;
  // the surface pulled toward its neighbours (gravity), and its curvature pulled flat (the skin of the water): short waves
  // then run faster than long ones, so one push leaves a train of rings, not a single bump going out.  Near the field's
  // edge a wave is let out rather than thrown back
  float lap = (hl + hr + hd + hu - 4.0 * h) / c2;
  float bih = (20.0 * h - 8.0 * (hl + hr + hd + hu) + 2.0 * hdg + h2) / (c2 * c2);
  int e = min(min(id.x, id.y), min(N - 1 - id.x, N - 1 - id.y));
  float damp = uRT.z + (e < 12 ? 6.0 * (1.0 - float(e) / 12.0) : 0.0);
  v = (v + (uRT.y * uRT.y * lap - ${SKIN.toFixed(4)} * bih) * dt) * exp(-damp * dt);
  h = (h + v * dt) * exp(-0.15 * dt);
  // what goes in moves the water by what it displaces since the last frame: a foot going in pushes the surface down, one
  // wading pushes it down ahead and lets it up behind, one coming out gives back what it took.  (Holding the surface down
  // under it instead drained the pond: the water round a held hole kept running into it, and the level sank for good.)
  if (uRT.w > 0.5) { vec2 xz = uRR.xy + (vec2(id) + 0.5) * cell;
    for (int k = 0; k < ${NP}; k++) { vec4 P = uPush[k], Q = uPushP[k]; if (P.w <= 0.0 && Q.w <= 0.0) continue; float b = uPushB[k].x;
      h -= dent(P, xz, b, uRT.x) - dent(Q, xz, b, uRT.x - uPushB[k].y); } }
  h = clamp(h, -0.4, 0.4); v = clamp(v, -4.0, 4.0);
  // the slope the water's normal is made from (of the surface before this step: its neighbours are being written now)
  vec2 g = vec2(hr - hl, hu - hd) / (2.0 * cell);
  imageStore(uOut, id, vec4(h, v, g));
}`;

  RP.init = () => {
    const r = LR.gpu.renderer;
    const mk = () => { const t = new T.WebGLRenderTarget(FIELD, FIELD, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); t._wgStorage = true; return t; };
    const rt = [mk(), mk()];
    const uPush = { value: Array.from({ length: NP }, () => new T.Vector4()) }, uPushP = { value: Array.from({ length: NP }, () => new T.Vector4()) }, uPushB = { value: Array.from({ length: NP }, () => new T.Vector4()) };
    const uRF = { value: new T.Vector4(0, 0, 0, 1) }, uRR = { value: new T.Vector4(0, 0, CELL, FIELD) }, uRT = { value: new T.Vector4(0, SPEED, DAMP, 0) };
    const sim = { name: 'ripples', version: 0, computeShader: CS, uniforms: { tPrev: { value: rt[0].texture }, uOut: { value: rt[1] }, uRF, uRR, uRT, uPush, uPushP, uPushB } };
    const UT = LR.uni('uTime').uTime, WX = LR.uni('uWx').uWx; let cur = 0, org = null, fresh = true, last = new Map();      // (last: what was in the water a frame ago, by name)
    const fwd = new T.Vector3();

    // what is in the water this frame, as a list of { key, x, z, r, d (m), beat }
    const pushers = (x0, z0) => {
      const out = [], M = LR.mech, L = LR.land, Pl = LR.player, WA = LR.water, S = FIELD * CELL, pud = WX.value.y > 0.02;
      const add = (key, x, z, rr, d, beat = 0) => { if (d <= 0.001 || x < x0 - rr || z < z0 - rr || x > x0 + S + rr || z > z0 + S + rr) return; out.push({ key, x, z, r: rr, d, beat }); };
      // how much water stands here over the ground (a brook or the tarn), or 0
      const deep = (x, z) => (WA && WA.levelAt ? Math.max(0, WA.levelAt(x, z) - L.h(x, z)) : 0);
      if (M && M.units) M.units.forEach((u, ui) => {
        const W = u.pose && u.pose.W; if (!W || u.lod < 0 && !u.avatar) return;
        u.kin.limbs.forEach((l) => {
          const F = W['foot_' + l.name] && W['foot_' + l.name].p; if (!F) return;
          const pad = l.ball * 1.15 + l.toeLen * 0.3, g = L.h(F[0], F[2]), wd = deep(F[0], F[2]), sole = F[1] - l.ball;
          if (wd > 0.02) {
            // in water: the foot displaces the surface as it goes in (up to a fifth of its pad deep), and gives it back as it lifts
            const sub = g + wd - sole; add(ui + l.name, F[0], F[2], pad * 1.7 + 0.25, Math.min(0.08 + pad * 0.18, 0.45) * LR.sm(-0.4, 0.3, sub));
          } else if (pud) {
            // on the paving after rain: only the puddle under a foot as it comes down, a few centimetres
            add(ui + l.name, F[0], F[2], pad * 1.25 + 0.15, (0.02 + pad * 0.03) * LR.sm(0.25, 0.0, sole - g));
          }
        });
        if (u.avatar) {
          const B = W.body && W.body.p; if (!B) return; const g = L.h(B[0], B[2]), wd = deep(B[0], B[2]), alt = B[1] - g;
          if (Pl && Pl.flying) {
            // the wings' downdraft on water or a wet road: it beats, wider and weaker the higher the walker flies
            const a = Math.max(0, alt - 1.5); if (wd > 0.02 || pud) add(ui + 'draft', B[0], B[2], 2.4 + a * 0.6, 0.05 * LR.sm(9, 1.5, a) * (Pl.wings && Pl.wings.amp > 0.3 ? 1 : 0.6), 1);
          } else if (wd > 0.3 && alt < 3.5) add(ui + 'hull', B[0], B[2], 0.8, 0.06);      // wading: its legs and hull part the water between its steps
        }
      });
      if (RP.probe) RP.probe().forEach((q, i) => add('probe' + i, q.x, q.z, q.r, q.d, q.beat || 0));      // (scripts/webgpu/ripples-probe.mjs)
      // and what has just come out of it: nothing now, all it took a frame ago
      const now = new Set(out.map((p) => p.key)); for (const [k, q] of last) if (!now.has(k)) out.push(Object.assign({}, q, { d: 0, gone: true }));
      return out.sort((a, b) => Math.max(b.d, (last.get(b.key) || b).d) - Math.max(a.d, (last.get(a.key) || a).d)).slice(0, NP);
    };

    RP.step = (cam, dt) => {
      cam.getWorldDirection(fwd); const fl = Math.hypot(fwd.x, fwd.z) || 1;
      // looking down from high up, what is in view is further off than from the ground: the field goes where the ray lands
      const up = cam.position.y - LR.land.h(cam.position.x, cam.position.z), lead = fwd.y < -0.02 ? LR.clamp((up / -fwd.y) * fl, LEAD[0], LEAD[1]) : LEAD[1];
      const cx = cam.position.x + (fwd.x / fl) * lead, cz = cam.position.z + (fwd.z / fl) * lead;
      const ox = Math.round(cx / CELL) - FIELD / 2, oz = Math.round(cz / CELL) - FIELD / 2;
      const jump = !org || Math.abs(ox - org[0]) > FIELD / 2 || Math.abs(oz - org[1]) > FIELD / 2;
      const x0 = ox * CELL, z0 = oz * CELL, list = pushers(x0, z0);
      const t = LR.clamp(dt || 0, 0, 0.05), n = Math.max(1, Math.min(3, Math.ceil(t / SUB - 1e-6))), next = new Map();
      for (let i = 0; i < NP; i++) { const p = list[i]; if (!p) { uPush.value[i].set(0, 0, 0, 0); uPushP.value[i].set(0, 0, 0, 0); continue; }
        const q = last.get(p.key); uPush.value[i].set(p.x, p.z, p.r, p.d); if (q) uPushP.value[i].set(q.x, q.z, q.r, q.d); else uPushP.value[i].set(p.x, p.z, p.r, 0);
        uPushB.value[i].set(p.beat, t, 0, 0); if (!p.gone) next.set(p.key, p); }
      last = next;
      uRR.value.set(x0, z0, CELL, FIELD); uRT.value.x = UT.value;
      try {
        for (let s = 0; s < n; s++) {
          uRF.value.set(t / n, s || jump ? 0 : ox - org[0], s || jump ? 0 : oz - org[1], (fresh || jump) && !s ? 1 : 0); uRT.value.w = s ? 0 : 1;
          sim.uniforms.tPrev.value = rt[cur].texture; sim.uniforms.uOut.value = rt[1 - cur];
          r.compute(sim, [FIELD / 8, FIELD / 8, 1]); cur = 1 - cur;
        }
      } catch (e) { console.error('ripples off:', e && e.message); RP.step = null; RP.U.uRipRect.value.w = 0; return; }
      org = [ox, oz]; fresh = false;
      RP.U.uRipple.value = rt[cur].texture; RP.U.uRipRect.value.set(x0, z0, 1 / (FIELD * CELL), 1);
    };
    RP.reset = () => { fresh = true; last = new Map(); }; RP.field = () => rt[cur];      // (what the water reads now: scripts/webgpu/ripples-probe.mjs reads it back)
    RP.on = true;
  };
}
