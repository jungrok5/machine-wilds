// machine-wilds · 77_particles — WebGPU: leaves and snow as particles a compute shader moves.
// The WebGL picture draws them as closed forms of time (60_fx): a leaf falls through the land and is gone.  Here each one
// is carried from frame to frame: it falls with its own flutter and the wind's push, and where it meets something — the
// land, a roof, or anything in this frame's depth (a machine's back, a wall's top, the walker's shoulders) — it stays
// there, lying on it.  A leaf on something that moves away falls again; a machine's footfall near it throws it up and
// out.  Leaves lie for half a minute and go; snowflakes melt in a second or two.  The sprites read the same buffers the
// compute shader writes: nothing comes back to the CPU.  Off with ?gpuparts=0 (or on any failure, with a console error).
{
  const T = THREE, PT = (LR.parts = { sys: {} }), NI = 16;
  const KINDS = {
    // B: the box round the eye; fall: terminal speed (and its spread); flut: the side-to-side drift; drag: how fast the
    // air takes a thrown one back; rest: seconds lying (and spread); size: the sprite; per: share of N (the tier's)
    leaves: { N: 6144, B: [36, 16, 36], fall: [0.7, 0.6], flut: [0.5, 0.6], drag: 2.2, rest: [22, 20], kick: 1 },
    snow:   { N: 24576, B: [30, 20, 30], fall: [0.9, 0.9], flut: [0.25, 0.2], drag: 3.0, rest: [0.9, 1.4], kick: 0.6 },
  };

  const SIM = (k, o) => `uniform sampler2D tDepth;
layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;
layout(std430) buffer PPos { vec4 pp[]; };      // xyz, w: its seed
layout(std430) buffer PVel { vec4 pv[]; };      // xyz: velocity, w: 0 falling, 1 lying on the land or a roof, 2 lying on something drawn
layout(std430) buffer PAux { vec4 pa[]; };      // x: seconds lying, y: its turn (a falling leaf tumbles), zw: the normal it lies on (xz)
uniform vec4 uPT;                               // x: seconds since the last step, y: count, z: 1 = scatter afresh (a cut), w: unused
uniform vec4 uPImp[${NI}];                      // footfalls: xyz, age (s; < 0: none)
uniform vec4 uPImpS[${NI}];                     // x: the foot's size (m), y: tonnes
const vec3 B = vec3(${o.B.map((v) => v.toFixed(1)).join(', ')});
vec3 landN(vec2 xz){ const float e = 0.25; return normalize(vec3(landAt(xz - vec2(e, 0.0)) - landAt(xz + vec2(e, 0.0)), 2.0 * e, landAt(xz - vec2(0.0, e)) - landAt(xz + vec2(0.0, e)))); }
float restFor(float seed){ return ${o.rest[0].toFixed(2)} + ${o.rest[1].toFixed(2)} * hash11(seed * 7.77); }
void main(){
  int i = int(gl_GlobalInvocationID.x); if (i >= int(uPT.y)) return;
  vec4 P = pp[i], V = pv[i], A = pa[i]; float seed = P.w, dt = uPT.x;
  vec3 p = P.xyz, v = V.xyz, h = hash33(vec3(seed * 91.7, seed * 17.3 + 0.5, float(i) * 0.0131)); float mode = V.w;
  vec3 fresh = hash33(vec3(seed * 13.1 + uTime * 0.731, float(i) * 0.37, uTime * 1.37));
  float top = uCamPos.y + B.y * 0.55 - fresh.y * 4.0;
  if (uPT.z > 0.5) {
    // a cut: spread them through the box, and lay as many on the land as would be lying there by now
    p = (h - 0.5) * B + uCamPos; v = vec3(0.0); mode = 0.0; A = vec4(0.0, h.x * 6.2832, 0.0, 0.0);
    float lie = restFor(seed) / (restFor(seed) + B.y * 0.6 / ${o.fall[0].toFixed(2)});
    if (fract(seed * 3.31) < lie) { float g = max(roofAt(p.xz), landAt(p.xz)); p.y = g; mode = 1.0; vec3 n = landN(p.xz); A = vec4(fract(seed * 5.17) * restFor(seed), h.x * 6.2832, n.x, n.z); }
  }
  // a footfall near it this frame throws it up and away from the foot
  for (int k = 0; k < ${NI}; k++) { vec4 im = uPImp[k]; if (im.w < 0.0 || im.w >= dt) continue;
    vec3 d = p - im.xyz; float r = uPImpS[k].x * (2.6 + 0.012 * uPImpS[k].y), f = 1.0 - length(d) / r;
    if (f > 0.0 && d.y < r * 0.6) { v += (normalize(vec3(d.x, 0.0, d.z) + 1e-4) * (1.2 + 1.6 * h.z) + vec3(0.0, 1.6 + 2.2 * h.y, 0.0)) * f * ${o.kick.toFixed(2)}; mode = 0.0; A.x = 0.0; p.y += 0.03; } }
  if (mode < 0.5) {
    float ph = uTime * (1.1 + 0.9 * h.x) + seed * 50.0;
    vec3 flut = vec3(sin(ph), 0.0, cos(ph * 0.83 + h.y * 6.0)) * (${o.flut[0].toFixed(2)} + ${o.flut[1].toFixed(2)} * h.y);
    float sp = ${o.fall[0].toFixed(2)} + ${o.fall[1].toFixed(2)} * h.z;
    vec3 target = vec3(uWind.x * (1.0 + 4.0 * uWind.z), -sp * ${k === 'leaves' ? '(0.7 + 0.6 * abs(sin(ph * 2.0)))' : '1.0'}, uWind.y * (1.0 + 4.0 * uWind.z)) + flut;
    v = mix(target, v, exp(-dt * ${o.drag.toFixed(2)})) + vec3(0.0, -9.8 * dt * smoothstep(1.0, 3.0, v.y), 0.0);      /* (a thrown one comes down under gravity before the air holds it) */
    A.y += dt * (2.0 + 3.0 * h.x) * (1.0 + 2.0 * length(v - target));
    p += v * dt;
    float ground = max(roofAt(p.xz), landAt(p.xz));
    if (p.y < ground) { p.y = ground; mode = 1.0; A.x = 0.0; vec3 n = roofAt(p.xz) > landAt(p.xz) + 0.05 ? vec3(0.0, 1.0, 0.0) : landN(p.xz); A.zw = n.xz; v = vec3(0.0); }
    else if (v.y < 0.0) {
      vec4 c = uViewProj * vec4(p, 1.0);
      if (c.w > 0.3) { vec3 s = c.xyz / c.w * 0.5 + 0.5;
        if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) {
          float zs = viewZ(textureLod(tDepth, s.xy, 0.0).r), stp = length(v) * dt;
          // just behind what is drawn there, by no more than this frame's move: it came down on it
          if (c.w > zs && c.w - zs < stp * 1.5 + 0.05) { p -= normalize(v) * (c.w - zs); mode = 2.0; A.x = 0.0; A.zw = vec2(0.0); v = vec3(0.0); } } }
    }
    p.xz = mod(p.xz - uCamPos.xz + B.xz * 0.5, B.xz) - B.xz * 0.5 + uCamPos.xz;
    if (p.y < uCamPos.y - B.y * 0.5 || p.y > uCamPos.y + B.y * 0.8) { p.y = top; v = vec3(0.0); }
  } else {
    A.x += dt;
    if (mode > 1.5) {
      // lying on something drawn: if that has gone from under it (a machine walked on), it falls again
      vec4 c = uViewProj * vec4(p, 1.0);
      if (c.w > 0.3) { vec3 s = c.xyz / c.w * 0.5 + 0.5;
        if (s.x > 0.0 && s.x < 1.0 && s.y > 0.0 && s.y < 1.0) { float zs = viewZ(textureLod(tDepth, s.xy, 0.0).r); if (zs > c.w + 0.12) { mode = 0.0; A.x = 0.0; } } }
      if (p.y < max(roofAt(p.xz), landAt(p.xz))) { mode = 1.0; p.y = max(roofAt(p.xz), landAt(p.xz)); }
    }
    bool away = any(greaterThan(abs(p.xz - uCamPos.xz), B.xz * 0.5)) || abs(p.y - uCamPos.y) > B.y;
    if (A.x > restFor(seed) || away) { p = vec3(uCamPos.x + (fresh.x - 0.5) * B.x, top, uCamPos.z + (fresh.z - 0.5) * B.z); mode = 0.0; A.x = 0.0; v = vec3(0.0); }
  }
  pp[i] = vec4(p, seed); pv[i] = vec4(v, mode); pa[i] = A;
}`;

  // the sprites: a leaf is a small card, tumbling as it falls and lying flat on what it lies on; a flake faces the eye
  const DRAW = {
    leaves: (o) => [`//#include shadow
//#include shadowfast
uniform vec3 uSunDir, uSunCol; in vec3 position; in vec4 ptP; in vec4 ptV; in vec4 ptA; out vec2 vQ; out float vA; out float vHue; out vec3 vN; out float vSun; out float vLie;
void main(){ float seed = ptP.w; vec3 p = ptP.xyz, e1, e2, n;
  if (ptV.w < 0.5) { float a = ptA.y; vec3 ax = normalize(vec3(sin(seed * 30.0), 0.4, cos(seed * 47.0))), bx = normalize(cross(ax, vec3(0.0, 1.0, 0.0))), cx = cross(ax, bx);
    e1 = bx * cos(a) + cx * sin(a); e2 = ax; n = normalize(cross(e1, e2)); vLie = 0.0; }
  else { n = ptV.w < 1.5 ? normalize(vec3(ptA.z, sqrt(max(0.0, 1.0 - dot(ptA.zw, ptA.zw))), ptA.w)) : vec3(0.0, 1.0, 0.0);
    float yw = seed * 40.0; vec3 t = normalize(cross(n, vec3(cos(yw), 0.0, sin(yw)))); e1 = t; e2 = cross(n, t); p += n * 0.025; vLie = 1.0; }
  float sz = 0.7 + 0.6 * fract(seed * 23.1);      /* (5–9 cm across: a beech or a birch leaf, not a card) */
  vec3 wp = p + e1 * position.x * 0.03 * sz + e2 * position.y * 0.045 * sz;
  float d = length(p - uCamPos), rest = ${o.rest[0].toFixed(2)} + ${o.rest[1].toFixed(2)} * hash11(seed * 7.77);
  float fall = smoothstep(0.18, 0.4, uWx.w) * smoothstep(0.86, 0.6, uWx.w);
  vA = step(fract(seed * 11.3), fall * 0.9) * smoothstep(18.0, 13.0, d) * smoothstep(0.35, 0.8, d) * (ptV.w > 0.5 ? smoothstep(0.0, 0.3, ptA.x + 0.3 * step(0.1, ptA.x)) * (1.0 - smoothstep(rest - 4.0, rest, ptA.x)) : 1.0);
  vHue = fract(seed * 3.7); vN = n; vSun = shadowFast(p + n * 0.05); vQ = position.xy;
  gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `uniform vec3 uSunCol, uSunDir; in vec2 vQ; in float vA; in float vHue; in vec3 vN; in float vSun; in float vLie; out vec4 o;
void main(){ float f = softDepth(mix(0.2, 0.02, vLie)); if (f <= 0.0) discard;
  // a leaf's outline (pointed at both ends, a stalk below), its midrib, and four colours of a turning wood
  float y = vQ.y, w = 0.95 * (1.0 - y * y) * (0.75 + 0.25 * y); bool stalk = y < -0.75 && abs(vQ.x) < 0.06;
  if (abs(vQ.x) > w && !stalk) discard;
  vec3 alb = vHue < 0.3 ? mix(vec3(0.30, 0.10, 0.03), vec3(0.36, 0.14, 0.04), vHue / 0.3) : vHue < 0.65 ? mix(vec3(0.34, 0.22, 0.05), vec3(0.40, 0.28, 0.07), (vHue - 0.3) / 0.35) : vHue < 0.85 ? vec3(0.20, 0.12, 0.06) : vec3(0.26, 0.24, 0.08);
  alb *= (1.0 - 0.35 * smoothstep(0.08, 0.0, abs(vQ.x))) * (0.8 + 0.2 * smoothstep(w, w * 0.6, abs(vQ.x)));      /* (the midrib, and the edge a shade darker) */
  alb *= mix(1.0, 0.55, vLie * uWx.x) * mix(1.0, 0.8, vLie);      /* (one lying down is shaded by the litter round it, and darker wet) */
  float nl = abs(dot(vN, uSunDir)), up = mix(0.75, 1.0, abs(vN.y));
  vec3 c = alb * (uSunCol * vSun * (0.25 + 0.6 * nl) + envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * mix(1.6, 1.0, vLie) * up);
  o = vec4(c * vA * f, vA * f); }`],
    snow: (o) => [`in vec3 position; in vec4 ptP; in vec4 ptV; in vec4 ptA; out vec2 vQ; out float vA;
void main(){ float seed = ptP.w; vec3 p = ptP.xyz + (ptV.w > 0.5 ? vec3(0.0, 0.006, 0.0) : vec3(0.0));
  float d = length(p - uCamPos), s = (0.011 + 0.012 * fract(seed * 5.3)) * (1.0 + 0.04 * d), rest = ${o.rest[0].toFixed(2)} + ${o.rest[1].toFixed(2)} * hash11(seed * 7.77);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = p + (r * position.x + u * position.y) * s * (ptV.w > 0.5 ? 1.0 - 0.5 * ptA.x / rest : 1.0);
  vA = step(fract(seed * 11.3), uWx2.y) * smoothstep(15.0, 10.0, d) * smoothstep(0.25, 0.9, d) * (ptV.w > 0.5 ? 1.0 - smoothstep(rest * 0.4, rest, ptA.x) : 1.0);
  vQ = position.xy; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `uniform vec3 uSunCol; in vec2 vQ; in float vA; out vec4 o; void main(){ float f = softDepth(0.06); if (f <= 0.0) discard; float a = smoothstep(1.0, 0.2, length(vQ)) * vA * 0.9 * f;
  vec3 c = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 2.4 + uSunCol * 0.25; o = vec4(c * a, a); }`],
  };

  const imp = { uPImp: { value: Array.from({ length: NI }, () => new T.Vector4(0, 0, 0, -1)) }, uPImpS: { value: Array.from({ length: NI }, () => new T.Vector4()) } };

  PT.init = (q) => {
    const R = LR.render, r = LR.gpu.renderer, L = LR.land, K = LR.fx.kit;
    for (const [k, o] of Object.entries(KINDS)) {
      const N = Math.max(1024, Math.round(o.N * q / 64) * 64), rng = LR.rng('gpuparts-' + k);
      const P0 = new Float32Array(N * 4), V0 = new Float32Array(N * 4), A0 = new Float32Array(N * 4);
      for (let i = 0; i < N; i++) P0[i * 4 + 3] = rng();
      const aP = new T.InstancedBufferAttribute(P0, 4), aV = new T.InstancedBufferAttribute(V0, 4), aA = new T.InstancedBufferAttribute(A0, 4);
      for (const a of [aP, aV, aA]) a._wgStorage = true;
      const uPT = { value: new T.Vector4(0, N, 1, 0) };
      const sim = { name: 'parts-' + k, version: 0, uniforms: Object.assign(LR.uni(R.FRAME + ' uTopo uTopoRect'), { tDepth: R.U.tDepth, uHeight: L.U.uHeight, uLandRect: L.U.uLandRect, uSplat: L.U.uSplat, PPos: { value: aP }, PVel: { value: aV }, PAux: { value: aA }, uPT }, imp),
        computeShader: K.HEAD + K.TOPO + SIM(k, o) };
      const old = LR.fx.parts[k]; if (old) { old.parent.remove(old); old.geometry.dispose(); old.material.dispose(); }
      const g = K.quad(); g.setAttribute('ptP', aP); g.setAttribute('ptV', aV); g.setAttribute('ptA', aA); g.instanceCount = N;
      const [vs, fs] = DRAW[k](o);
      K.mk(k, g, K.P + K.TOPO + vs, K.ENV + fs);
      PT.sys[k] = { sim, uPT, N, aP, aV, aA, fresh: true };
    }
    let lastCam = null;
    PT.step = (cam, dt) => {
      if (LR.off.has('fx')) return;
      const jump = lastCam && cam.position.distanceTo(lastCam) > 12; lastCam = (lastCam || new T.Vector3()).copy(cam.position);
      // the footfalls this frame (LR.mech.impacts: the last few seconds of every machine's and the walker's feet; PT.probe: a
      // footfall put down by scripts/webgpu/parts-probe.mjs)
      const list = ((LR.mech && LR.mech.impacts) || []).concat(PT.probe ? PT.probe() : []).filter((p) => p.age >= 0 && p.age < 0.5).sort((a, b) => a.age - b.age).slice(0, NI);
      for (let i = 0; i < NI; i++) { const p = list[i]; if (!p) { imp.uPImp.value[i].w = -1; continue; } imp.uPImp.value[i].set(p.x, p.y, p.z, p.age); imp.uPImpS.value[i].set(p.size, p.tonnes || 50, 0, 0); }
      const w = LR.wx, on = { leaves: w.season > 0.16 && w.season < 0.88, snow: w.snowfall > 0.01 };
      for (const [k, s] of Object.entries(PT.sys)) {
        if (!on[k]) { s.fresh = true; continue; }
        s.uPT.value.set(Math.min(Math.max(dt || 0, 0), 0.1), s.N, s.fresh || jump ? 1 : 0, 0); s.fresh = false;
        try { r.compute(s.sim, [Math.ceil(s.N / 64), 1, 1]); } catch (e) { console.error('GPU particles off:', e && e.message); PT.step = null; return; }
      }
    };
    PT.on = true;
  };
}
