// machine-wilds · 60_fx — everything that floats, falls or glows: rain streaks and their splashes, snow, chimney
// smoke, flames, lamp halos, fireflies, birds, drifting leaves, motes in the sunlight, fountain water.
// All of it is stateless: positions are closed forms of time and an instance's random seed, wrapped round the eye,
// so nothing is simulated or uploaded per frame.  Drawn after the lit world, tested against its depth by hand.
{
  const T = THREE, FX = (LR.fx = { parts: {} });
  const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
  const seeds = (g, n, tag, fill) => { const a = new Float32Array(n * 4), r = LR.rng(tag); for (let i = 0; i < n; i++) { if (fill) fill(a, i, r); else { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); } } g.setAttribute('seed', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n; return g; };
  const HEAD = `//#include head
//#include hash
//#include pack
//#include frame
`;
  const DEPTH = `uniform sampler2D tDepth;
float softDepth(float soft){ float zs = viewZ(textureLod(tDepth, gl_FragCoord.xy * uRes.zw, 0.0).r), zp = viewZ(gl_FragCoord.z); return sat((zs - zp) / soft); }
`;
  const TOPO = `uniform sampler2D uTopo; uniform vec4 uTopoRect; uniform sampler2D uHeight; uniform vec4 uLandRect;
float roofAt(vec2 xz){ vec2 uv = (xz - uTopoRect.xy) * uTopoRect.zw; return textureLod(uTopo, uv, 0.0).r; }
float landAt(vec2 xz){ return textureLod(uHeight, (xz - uLandRect.xy) * uLandRect.zw, 0.0).r; }
uniform sampler2D uSplat; float grassAt(vec2 xz){ return textureLod(uSplat, (xz - uLandRect.xy) * uLandRect.zw, 0.0).a; }
`;
  const mk = (name, geo, vs, fs, o = {}) => {
    const R = LR.render, L = LR.land;
    const uniforms = Object.assign(LR.uni(R.FRAME + ' uFogCol uFog uSunDir uSunCol uSkyAmb uGroundAmb uCloud uCloudOff uTopo uTopoRect uShadowMap uShadowMat uShadowInfo uShadowTexel'), LR.sky.U, { tDepth: R.U.tDepth, uEnvMips: R.U.uEnvMips, uHeight: L.U.uHeight, uLandRect: L.U.uLandRect, uSplat: L.U.uSplat }, o.uniforms || {});
    const m = LR.material({ vertexShader: HEAD + vs, fragmentShader: HEAD + DEPTH + fs, uniforms, depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, defines: o.defines || {} });
    const mesh = new T.Mesh(geo, m); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = o.order || 0; mesh.name = name; LR.world.forward.add(mesh); FX.parts[name] = mesh; return mesh;      /* (?off=rainfar, ?off=splash …: one layer out, to see which draws what — the frame hook below) */
  };
  const P = `uniform mat4 projectionMatrix, viewMatrix;\n`, MAXR = 12;      // (as many of 75_post's moving lamps as the rain is lit by: all of them)
  const ENV = `uniform sampler2D uEnv; uniform float uEnvMips; vec3 envAt(vec3 d, float lod){ return textureLod(uEnv, octEnc(d) * (1.0 - 2.0 / 64.0) + 1.0 / 64.0, lod).rgb; }\n`;
  FX.kit = { mk, quad, HEAD, DEPTH, TOPO, P, ENV };      // (for 77_particles: the same sprites, moved by compute)

  // ── WebGPU: rain as particles a compute shader moves ──
  // 64 k drops (the tier's share) in a 40 × 26 × 40 m box that travels with the eye, each with its own fall speed and the
  // wind's push.  Every frame each drop is moved and asked whether it has met something: the land or a roof (the height
  // pictures), or anything drawn — a machine's back, a leaf, the walker's shoulders — found in this frame's depth.  Where it
  // has, it leaves a splash at that place and starts again above the eye.  The streaks and crowns are drawn from the same
  // buffers the compute shader writes: nothing comes back to the CPU.  The CPU's rain (closed forms of time, stopped only
  // by the height pictures) stays the WebGL picture and the fallback.
  // a drop's crown: a rim that spreads and thins at the foot, and four beads thrown up from it, each on its own arc (two slanting
  // strokes were the letter V printed all over the deck).  x −1 … 1, y 0 … 1, k the drop's own number, l its life
  const CROWN = `float crown(float x, float y, float k, float l){
  float R = 0.18 + 0.72 * sqrt(l), m = smoothstep(0.24, 0.0, abs(length(vec2(x, (y - 0.13) * 3.4)) - R)) * (1.0 - l) * 0.75;
  for (int i = 0; i < 4; i++) { float fi = float(i), h = fract(k * (7.3 + 3.1 * fi) + 0.27 * fi), t = l * (1.15 + 0.35 * h), bx = (fi - 1.5) * (0.22 + 0.16 * h) * (0.35 + 1.5 * t), by = 0.13 + (1.0 + 1.1 * h) * t * (1.0 - t) * 1.35; m = max(m, smoothstep(0.17, 0.03, length(vec2(x - bx, (y - by) * 1.2))) * step(t, 1.0)); }
  return m; }`;
  FX.gpuRain = (q, LIT, RU) => {
    const R = LR.render, r = LR.gpu.renderer, N = Math.max(4096, Math.round(65536 * q / 1024) * 1024), rng = LR.rng('gpurain');
    const B = [40, 26, 40];
    const P0 = new Float32Array(N * 4), V0 = new Float32Array(N * 4), S0 = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { P0[i * 4] = (rng() - 0.5) * B[0]; P0[i * 4 + 1] = (rng() - 0.5) * B[1]; P0[i * 4 + 2] = (rng() - 0.5) * B[2]; P0[i * 4 + 3] = rng(); S0[i * 4 + 3] = 99; }
    const aP = new T.InstancedBufferAttribute(P0, 4), aV = new T.InstancedBufferAttribute(V0, 4), aS = new T.InstancedBufferAttribute(S0, 4);
    for (const a of [aP, aV, aS]) a._wgStorage = true;
    const uGR = { value: new T.Vector4(0, N, 1, 0) };
    FX.gpuRainState = { aP, aV, aS, uGR, N };      // (for scripts/webgpu/probe.mjs: r.debugBuffer(FX.gpuRainState.aP))
    const L = LR.land;
    const sim = { name: 'rain-sim', version: 0, uniforms: Object.assign(LR.uni(R.FRAME + ' uTopo uTopoRect'), { tDepth: R.U.tDepth, uHeight: L.U.uHeight, uLandRect: L.U.uLandRect, uSplat: L.U.uSplat, Drops: { value: aP }, Vels: { value: aV }, Spl: { value: aS }, uGR }),
      computeShader: HEAD + TOPO + `uniform sampler2D tDepth;
layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;
layout(std430) buffer Drops { vec4 dp[]; };
layout(std430) buffer Vels { vec4 dv[]; };
layout(std430) buffer Spl { vec4 sp[]; };
uniform vec4 uGR;      // x: seconds since the last step, y: drops, z: 1 = scatter them round the eye afresh (a cut), w: unused
void main(){
  int i = int(gl_GlobalInvocationID.x); if (i >= int(uGR.y)) return;
  const vec3 B = vec3(${B[0].toFixed(1)}, ${B[1].toFixed(1)}, ${B[2].toFixed(1)});
  vec4 P = dp[i], S = sp[i]; float seed = P.w;
  vec3 vel = vec3(uWind.x * (2.0 + 7.0 * uWind.z), -(15.0 + 6.0 * fract(seed * 7.13)), uWind.y * (2.0 + 7.0 * uWind.z));
  vec3 p = P.xyz;
  if (uGR.z > 0.5) p = (hash33(vec3(seed * 91.7, seed * 17.3 + 0.5, float(i) * 0.0131)) - 0.5) * B + uCamPos;
  p += vel * uGR.x;
  p.xz = mod(p.xz - uCamPos.xz + B.xz * 0.5, B.xz) - B.xz * 0.5 + uCamPos.xz;
  float top = uCamPos.y + B.y * 0.65 - fract(seed * 3.7) * 6.0;
  bool hit = false; vec3 hp = p;
  float ground = max(roofAt(p.xz), landAt(p.xz));
  if (p.y < ground) { hit = true; hp = vec3(p.x, ground, p.z); }
  else {
    vec4 c = uViewProj * vec4(p, 1.0);
    if (c.w > 0.3) { vec3 q = c.xyz / c.w * 0.5 + 0.5;
      if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
        float zs = viewZ(textureLod(tDepth, q.xy, 0.0).r), step_ = length(vel) * uGR.x;
        // behind what is drawn there by no more than this frame's fall: it went through it now — it met it
        if (c.w > zs && c.w - zs < step_ * 1.5 + 0.06) { hit = true; hp = p - normalize(vel) * (c.w - zs); } } }
  }
  // a crown stands on stone, earth and water: on a leaf (above what the maps know of) or among grass blades the drop is only gone — drawn there they were white scribbles
  bool crowned = hp.y < ground + 0.12 && (roofAt(p.xz) > landAt(p.xz) + 0.3 || hash11(seed * 57.3 + floor(hp.x * 9.0)) > smoothstep(0.2, 0.5, grassAt(p.xz)));
  if (hit) { if (crowned && distance(hp, uCamPos) < 16.0) S = vec4(hp + vec3(0.0, 0.004, 0.0), 0.0); p.y = top; }
  else if (p.y < uCamPos.y - B.y * 0.35) p.y = top;
  S.w += uGR.x;
  dp[i] = vec4(p, seed); dv[i] = vec4(vel, hit ? 1.0 : 0.0); sp[i] = S;
}` };
    const geo = (attrs) => { const g = quad(); for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a); g.instanceCount = N; return g; };
    const old = [FX.parts.rain, FX.parts.splash];
    for (const m of old) if (m) { m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); }
    mk('rain', geo({ dropP: aP, dropV: aV }), P + ENV + LIT + `in vec3 position; in vec4 dropP; in vec4 dropV; out vec2 vQ; out float vA; out vec3 vC;
void main(){ vec3 p = dropP.xyz, vel = dropV.xyz; float sx = fract(dropP.w * 13.7), hk = fract(dropP.w * 29.3), lk = 0.75 + 0.5 * fract(dropP.w * 41.7);      /* (each drop its own length and light, as the WebGL rain) */
  vec3 dir = normalize(vel), toEye = normalize(uCamPos - p), side = normalize(cross(dir, toEye));
  float d = length(p - uCamPos), px = d * 2.2 / uRes.y, len = length(vel) / 48.0 * lk, wd = 0.0035 + 0.0025 * sx, w = max(wd, px * 0.8);
  vec3 wp = p + side * position.x * w - dir * (position.y * 0.5 + 0.5) * len;      /* (the streak trails the drop: it never shows past what it hit) */
  float endOn = abs(dot(dir, toEye));
  vA = step(fract(dropP.w * 5.31), uWx2.x) * smoothstep(15.0, 10.0, d) * smoothstep(0.9, 2.5, d) * (1.0 - pow(endOn, 4.0)) * mix(0.9, 0.2, smoothstep(2.0, 10.0, d)) * pow(min(1.0, wd / w * 1.6), 1.5) * (1.0 - dropV.w) * (0.45 + 1.1 * hk * hk);      /* (three times as many drops as the WebGL rain: the far ones fainter, so they add streaks near and no veil far) */
  vC = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 1.1 + envAt(normalize(vec3(-toEye.x, 0.1, -toEye.z)), uEnvMips - 1.0) * 0.8 + vec3(0.006, 0.007, 0.009) + dropLight(p, toEye);
  vQ = position.xy; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in vec2 vQ; in float vA; in vec3 vC; out vec4 o; void main(){ float f = softDepth(0.3); if (f <= 0.0) discard; float a = (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y) * vA * 0.15 * f;
  o = vec4(vC * a, a * 0.5); }`, { uniforms: RU() });
    mk('splash', geo({ splP: aS }), P + ENV + `uniform vec4 uFlashP, uFlashK; uniform vec3 uFlashC; in vec3 position; in vec4 splP; out vec2 vQ; out float vA; out vec3 vC; out float vK; out float vL;
void main(){ float life = splP.w / 0.3; vec3 c = splP.xyz; float k = float(gl_InstanceID);
  vec3 toEye = normalize(uCamPos - c), side = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)); float d = length(c - uCamPos), px = d * 2.2 / uRes.y, s0 = 0.03 + 0.022 * hash11(k * 0.371), s = max(s0, px * 1.2);
  vec3 wp = c + side * position.x * s + vec3(0.0, 1.0, 0.0) * (position.y + 1.0) * s * 0.8;
  vA = step(life, 1.0) * (1.0 - life) * smoothstep(0.0, 0.08, life) * smoothstep(13.0, 8.0, d) * min(1.0, s0 / s * 1.5) * step(0.25, hash11(k * 1.913));
  vC = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 1.3 + envAt(normalize(vec3(-toEye.x, 0.1, -toEye.z)), uEnvMips - 1.0) * 0.6;
  if (uFlashP.w > 0.001) vC += uFlashC * uFlashP.w * uFlashK.w * (0.3 + 1.2 * pow(sat(dot(normalize(c - uFlashP.xyz), toEye)), 3.0));
  vL = life; vK = hash11(k * 13.0 + floor(splP.x * 7.0)); vQ = position.xy; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in float vL; in vec2 vQ; in float vA; in vec3 vC; in float vK; out vec4 o; ${CROWN}
void main(){ float f = max(softDepth(0.03), 0.5); float x = vQ.x * (vK < 0.5 ? 1.0 : -1.0), y = vQ.y * 0.5 + 0.5;
  float m = crown(x, y, vK, vL);
  float a = m * vA * 0.15 * f; if (a < 0.002) discard; o = vec4(vC * a, a * 0.5); }`, { uniforms: RU() });
    // moved once a frame, after the world's depth is drawn (75_post calls FX.step before the see-through things)
    let fresh = true, lastCam = null;
    FX.step = (cam, dt) => {
      const w = LR.wx; if (!(w.rain > 0.01) || LR.off.has('fx')) { fresh = true; return; }
      const jump = lastCam && cam.position.distanceTo(lastCam) > 12; lastCam = (lastCam || new T.Vector3()).copy(cam.position);
      uGR.value.set(Math.min(Math.max(dt || 0, 0), 0.1), N, fresh || jump ? 1 : 0, 0); fresh = false;
      try { r.compute(sim, [Math.ceil(N / 64), 1, 1]); } catch (e) { console.error('GPU rain off:', e && e.message); FX.step = null; }
    };
  };

  FX.init = () => {
    if (LR.off.has('fx')) return;
    const q = LR.gpu.tier.fx, W = LR.world;
    // ── rain ──
    // Near streaks: a drop's path in one frame's exposure at 1/48 s (0.3–0.4 m), faint (a drop is a lens, not paint), fainter
    // with distance, and almost gone when it is seen end on (looking up into rain is not a starfield).  Lit by what is round
    // it: the sky, the lamps near it (brightest where their light comes through the drop toward the eye) and a flash from the
    // side it is on.  Behind them, rain-sheets on three cylinders round the eye (15, 40, 90 m): the far rain as a texture,
    // gusting, more veil than streaks the farther it is.
    const RL = MAXR, LIT = `uniform vec4 uLampPos[${RL}]; uniform vec4 uLampDir[${RL}]; uniform vec4 uLampCol[${RL}]; uniform int uLampN; uniform vec4 uLightPos[24]; uniform vec4 uLightCol[24]; uniform int uRainLN;
uniform vec4 uFlashP, uFlashK; uniform vec3 uFlashC;
// light reaching a drop at p, seen from the eye: forward scattered (strongest when the light is behind the drop)
vec3 dropLight(vec3 p, vec3 toEye){ vec3 acc = vec3(0.0);
  for (int i = 0; i < ${RL}; i++) { if (i >= uLampN) break; vec4 lp = uLampPos[i], ld = uLampDir[i]; vec3 Lv = p - lp.xyz; float d2 = dot(Lv, Lv), R = abs(lp.w); if (d2 > R * R) continue; float dl = sqrt(d2); vec3 l = Lv / dl;
    float cone = ld.w < 1.5 ? smoothstep(ld.w * 0.97, mix(ld.w, 1.0, 0.45), dot(l, ld.xyz)) : 1.0, win = 1.0 - d2 / (R * R);
    acc += uLampCol[i].rgb * (cone + uLampCol[i].a * 0.3) * win / (d2 + 1.0) * (0.15 + 2.2 * pow(sat(dot(l, toEye)), 6.0)); }
  for (int i = 0; i < 8; i++) { if (i >= uRainLN) break; vec4 lp = uLightPos[i]; vec3 Lv = p - lp.xyz; float d2 = dot(Lv, Lv), r2 = lp.w * lp.w; if (d2 > r2) continue; vec3 l = Lv * inversesqrt(d2);
    acc += uLightCol[i].rgb * (1.0 - d2 / r2) / (d2 + 1.0) * (0.15 + 2.2 * pow(sat(dot(l, toEye)), 6.0)); }
  if (uFlashP.w > 0.001) acc += uFlashC * uFlashP.w * uFlashK.w * (0.25 + 1.6 * pow(sat(dot(normalize(p - uFlashP.xyz), toEye)), 3.0));
  return acc; }
`;
    const RU = () => { const U = LR.render.U; return { uLampPos: U.uLampPos, uLampDir: U.uLampDir, uLampCol: U.uLampCol, uLampN: U.uLampN, uLightPos: U.uLightPos, uLightCol: U.uLightCol, uRainLN: U.uRainLN, uFlashP: U.uFlashP, uFlashC: U.uFlashC, uFlashK: U.uFlashK }; };
    const FLU = () => { const U = LR.render.U; return { uFlashP: U.uFlashP, uFlashC: U.uFlashC, uFlashK: U.uFlashK }; };
    mk('rain', seeds(quad(), Math.round(9000 * q), 'rain'), P + TOPO + ENV + LIT + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA; out vec3 vC;
void main(){ const vec3 B = vec3(26.0, 18.0, 26.0); float sp = 15.0 + seed.w * 6.0;
  vec3 vel = vec3(uWind.x * (2.0 + 7.0 * uWind.z), -sp, uWind.y * (2.0 + 7.0 * uWind.z));
  vec3 p = seed.xyz * B + vel * uTime; p = mod(p - uCamPos + B * 0.5, B) - B * 0.5 + uCamPos;
  vec3 dir = normalize(vel), toEye = normalize(uCamPos - p), side = normalize(cross(dir, toEye));
  // each drop its own: a big one falls through more of the exposure and catches more light than a small one (one look for
  // every drop read as a screen of the same dash — Look 4)
  float hk = fract(seed.z * 7.31 + seed.x * 3.7), lk = 0.75 + 0.5 * fract(seed.x * 11.3 + seed.w * 2.9);
  float d = length(p - uCamPos), px = d * 2.2 / uRes.y, len = length(vel) / 48.0 * lk, wd = 0.0035 + 0.0025 * seed.x, w = max(wd, px * 0.8);      /* (never under a pixel wide: thinner is drawn wider and fainter) */
  vec3 wp = p + side * position.x * w + dir * position.y * len * 0.5;
  float roof = roofAt(p.xz), land = landAt(p.xz), endOn = abs(dot(dir, toEye));
  vA = step(seed.y, uWx2.x) * step(max(roof, land), p.y) * smoothstep(13.0, 9.0, d) * smoothstep(0.9, 2.5, d) * (1.0 - pow(endOn, 4.0)) * mix(1.0, 0.4, smoothstep(2.0, 12.0, d)) * min(1.0, wd / w * 1.6) * (0.45 + 1.1 * hk * hk);
  vC = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 1.1 + envAt(normalize(vec3(-toEye.x, 0.1, -toEye.z)), uEnvMips - 1.0) * 0.8 + vec3(0.006, 0.007, 0.009) + dropLight(p, toEye);
  vQ = position.xy; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in vec2 vQ; in float vA; in vec3 vC; out vec4 o; void main(){ float f = softDepth(0.3); if (f <= 0.0) discard; float a = (1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y) * vA * 0.2 * f;
  o = vec4(vC * a, a * 0.5); }`, { uniforms: RU() });
    // the far rain: three sheets round the eye
    { const g = new T.InstancedBufferGeometry(), SEGS = 40, pos = [], idx = [];
      for (let i = 0; i <= SEGS; i++) { const a = (i / SEGS) * Math.PI * 2; pos.push(Math.cos(a), -1, Math.sin(a), Math.cos(a), 1, Math.sin(a)); if (i < SEGS) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
      mk('rainfar', seeds(g, 3, 'rainfar', (a, i) => { a[i * 4] = [15, 40, 90][i]; a[i * 4 + 1] = i; a[i * 4 + 2] = 0; a[i * 4 + 3] = 0; }), P + ENV + `uniform vec4 uFlashP, uFlashK; uniform vec3 uFlashC; in vec3 position; in vec4 seed; out vec3 vW; out vec3 vC; out float vR; out float vL;
void main(){ float R = seed.x, H = 14.0 + R * 0.9; vec3 wp = uCamPos + vec3(position.x * R, position.y * H + R * 0.25, position.z * R); vW = wp; vR = R; vL = seed.y;
  vec3 dv = normalize(wp - uCamPos); vC = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 0.9 + envAt(normalize(vec3(dv.x, 0.08, dv.z)), uEnvMips - 1.0) * 0.9;
  if (uFlashP.w > 0.001) vC += uFlashC * uFlashP.w * uFlashK.w * (0.3 + 1.4 * pow(sat(dot(normalize(wp - uFlashP.xyz), -dv)), 3.0));
  gl_Position = uWx2.x > 0.02 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
        `in vec3 vW; in vec3 vC; in float vR; in float vL; out vec4 o;
void main(){ float zs = viewZ(textureLod(tDepth, gl_FragCoord.xy * uRes.zw, 0.0).r), zp = viewZ(gl_FragCoord.z); float f = sat((zs - zp) / (vR * 0.35)); if (f <= 0.0) discard;
  vec2 rel = vW.xz - uCamPos.xz; float ang = atan(rel.y, rel.x), u = ang * vR, sp = 17.0, tilt = dot(normalize(vec2(-rel.y, rel.x)), vec2(uWind.x, uWind.y)) * (2.0 + 7.0 * uWind.z) / sp;
  float px = vR * 2.2 / uRes.y, cw = max(0.035, px * 1.2) * (1.0 + vL * 0.6), col = floor(u / cw), fu = fract(u / cw);
  float h = hash11(col * 1.37 + vL * 17.0), len = (0.3 + 0.5 * vR / 15.0) * (0.7 + 0.6 * h), v = vW.y + uTime * sp + h * 40.0 + u * tilt;
  float seg = fract(v / (len * (3.0 + 4.0 * hash11(col * 3.1 + 7.0)))), streak = smoothstep(0.0, 0.08, seg) * smoothstep(0.35, 0.15, seg) * smoothstep(0.5, 0.15, abs(fu - 0.5)) * step(h, 0.55 + 0.25 * vL);
  // the sheet: gusts of denser rain sweeping past, the far layers more veil than streaks
  float gust = texture(uNoise, vec2(u * 0.006 / (1.0 + vL) - uTime * 0.05 * (1.0 + uWind.z), vW.y * 0.004 - uTime * 0.08)).r, sheet = smoothstep(0.25, 0.85, gust);
  float a = (streak * (0.045 - 0.012 * vL) + (0.004 + 0.01 * vL) * sheet) * (0.5 + 0.9 * sheet) * uWx2.x * f;
  o = vec4(vC * a, a * 0.5); }`, { order: -1, uniforms: FLU() }); }
    // ── splashes where rain meets a surface: small crowns (two or three flecks thrown up and out, 2–4 cm), faint ──
    mk('splash', seeds(quad(), Math.round(2600 * q), 'splash'), P + TOPO + ENV + `uniform vec4 uFlashP, uFlashK; uniform vec3 uFlashC; in vec3 position; in vec4 seed; out vec2 vQ; out float vA; out vec3 vC; out float vK; out float vL;
void main(){ const float B = 22.0; float rate = 2.6 + seed.w, life = fract(uTime * rate + seed.z * 9.0), gen = floor(uTime * rate + seed.z * 9.0);
  vec2 h = hash22(seed.xy * 91.7 + gen * 0.37); vec2 xz = h * B; xz = mod(xz - uCamPos.xz + B * 0.5, B) - B * 0.5 + uCamPos.xz;
  float y = max(roofAt(xz), landAt(xz)); vec3 c = vec3(xz.x, y + 0.005, xz.y);
  vec3 toEye = normalize(uCamPos - c), side = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)); float d = length(c - uCamPos), px = d * 2.2 / uRes.y, s0 = 0.03 + 0.022 * hash11(gen + seed.x * 7.0), s = max(s0, px * 1.2);
  vec3 wp = c + side * position.x * s + vec3(0.0, 1.0, 0.0) * (position.y + 1.0) * s * 0.8;
  vA = step(seed.y, uWx2.x) * (1.0 - life) * smoothstep(0.0, 0.08, life) * smoothstep(11.0, 7.0, d) * step(y, uCamPos.y + 9.0) * min(1.0, s0 / s * 1.5);
  if (roofAt(xz) < landAt(xz) + 0.3) vA *= 1.0 - smoothstep(0.25, 0.55, grassAt(xz));      // a drop's crown is seen on stone, earth and water — in grass it is lost among the blades
  vC = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 1.3 + envAt(normalize(vec3(-toEye.x, 0.1, -toEye.z)), uEnvMips - 1.0) * 0.6;
  if (uFlashP.w > 0.001) vC += uFlashC * uFlashP.w * uFlashK.w * (0.3 + 1.2 * pow(sat(dot(normalize(c - uFlashP.xyz), toEye)), 3.0));
  vL = life; vK = hash11(seed.x * 13.0 + gen); vQ = position.xy; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in vec2 vQ; in float vA; in vec3 vC; in float vK; in float vL; out vec4 o; ${CROWN}
void main(){ float f = max(softDepth(0.03), 0.5); float x = vQ.x * (vK < 0.5 ? 1.0 : -1.0), y = vQ.y * 0.5 + 0.5;
  float m = crown(x, y, vK, vL);
  float a = m * vA * 0.15 * f; if (a < 0.002) discard; o = vec4(vC * a, a * 0.5); }`, { uniforms: FLU() });
    // WebGPU: the near rain simulated instead (FX.gpuRain): many more drops, each stopped where it really meets something
    if (LR.gpu.renderer.isWebGPU && LR.gpu.renderer.compute && LR.q('gpurain') !== '0' && !LR.off.has('gpurain')) FX.gpuRain(q, LIT, RU);
    // ── snow ──
    mk('snow', seeds(quad(), Math.round(8000 * q), 'snow'), P + TOPO + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA;
void main(){ const vec3 B = vec3(30.0, 20.0, 30.0); float sp = 0.9 + seed.w * 0.9;
  vec3 p = seed.xyz * B + vec3(uWind.x * (0.6 + 2.5 * uWind.z), -sp, uWind.y * (0.6 + 2.5 * uWind.z)) * uTime;
  p.x += sin(uTime * (0.7 + seed.x) + seed.y * 40.0) * 0.35; p.z += cos(uTime * (0.6 + seed.z) + seed.x * 40.0) * 0.35;
  p = mod(p - uCamPos + B * 0.5, B) - B * 0.5 + uCamPos;
  float d = length(p - uCamPos), s = (0.011 + 0.012 * seed.w) * (1.0 + 0.04 * d);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = p + (r * position.x + u * position.y) * s;
  vA = step(seed.y, uWx2.y) * step(max(roofAt(p.xz), landAt(p.xz)), p.y) * smoothstep(15.0, 10.0, d) * smoothstep(0.25, 0.9, d);
  vQ = position.xy; gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      ENV + `uniform vec3 uSunCol; in vec2 vQ; in float vA; out vec4 o; void main(){ float f = softDepth(0.25); if (f <= 0.0) discard; float a = smoothstep(1.0, 0.2, length(vQ)) * vA * 0.9 * f;
  vec3 c = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 2.4 + uSunCol * 0.25; o = vec4(c * a, a); }`);
    // ── smoke: K puffs per chimney on a rising, drifting path ──
    const K = 12, sm = W.smokers;
    if (sm.length) mk('smoke', seeds(quad(), sm.length * K, 'smoke', (a, i, r) => { const s = sm[Math.floor(i / K)]; a[i * 4] = s.x; a[i * 4 + 1] = s.y; a[i * 4 + 2] = s.z; a[i * 4 + 3] = ((i % K) + r() * 0.6) / K + Math.floor(s.amount || 1); }), P + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA; out float vAge; out float vId;
void main(){ float amt = floor(seed.w), ph = fract(seed.w); float sp = 0.085; float age = fract(ph + uTime * sp + hash11(seed.x * 3.1 + seed.z)); vId = ph * 31.0 + seed.x;
  float cold = 0.55 + 0.45 * uWx.w, rise = 9.0 * age * (1.0 - 0.35 * age);
  vec3 p = seed.xyz + vec3(0.0, rise, 0.0) + vec3(uWind.x, 0.0, uWind.y) * (age * age * (5.0 + 16.0 * uWind.z) + age * 1.2);
  p.x += sin(age * 9.0 + vId) * 0.35 * age; p.z += cos(age * 7.0 + vId * 1.7) * 0.35 * age;
  float s = (0.28 + 2.1 * age) * (0.8 + 0.25 * amt);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = p + (r * position.x + u * position.y) * s;
  vA = smoothstep(0.0, 0.07, age) * (1.0 - age) * (1.0 - age) * (0.3 + 0.2 * amt) * cold * (1.0 - 0.5 * uWx2.x); vAge = age; vQ = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
      ENV + `uniform vec3 uSunCol, uSunDir; in vec2 vQ; in float vA; in float vAge; in float vId; out vec4 o;
void main(){ float f = softDepth(1.2); vec2 q = vQ; float n = texture(uNoise, q * 0.21 + vId * 0.37 + vec2(0.0, -vAge * 0.4)).r, n2 = texture(uNoise, q * 0.5 + vId).g;
  float a = smoothstep(1.0, 0.25, length(q) + (n - 0.5) * 0.7) * vA * (0.6 + 0.6 * n2) * f; if (a < 0.003) discard;
  float lit = 0.5 + 0.5 * (q.x * 0.5 + q.y * 0.6) * sign(uSunDir.y);
  vec3 c = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 1.5 + uSunCol * (0.10 + 0.22 * lit); c *= mix(vec3(0.55, 0.52, 0.5), vec3(0.95), sat(vAge * 2.5)); o = vec4(c * a, a); }`, { order: 2 });
    // ── what a machine's foot throws up: a ring of dust (spray, where the foot came down in water) for each of the last
    // sixteen footfalls — their places and ages come from LR.mech each frame, so a still shows the same cloud the walk would ──
    if (LR.mech && LR.mech.units.length) { const NI = 16, PK = 14, U = (FX.impU = { uImp: { value: Array.from({ length: NI }, () => new T.Vector4(0, 0, 0, -1)) }, uImpS: { value: Array.from({ length: NI }, () => new T.Vector4()) } });
      mk('dust', seeds(quad(), NI * PK, 'dust', (a, i, r) => { a[i * 4] = Math.floor(i / PK) + 0.5; a[i * 4 + 1] = ((i % PK) + r() * 0.8) / PK; a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); }), P + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA; out float vAge; out float vId; out float vWet;
uniform vec4 uImp[${NI}]; uniform vec4 uImpS[${NI}]; uniform sampler2D tCanopy; uniform vec4 uCanopyRect, uCanopy; out float vSky;
void main(){ int k = int(seed.x); vec4 im = uImp[k], is = uImpS[k]; float age = im.w, sz = is.x; vId = seed.y * 31.0 + seed.x * 7.0; vWet = is.y;
  float a = seed.y * 6.2832 + seed.z, out1 = 1.0 - exp(-age * (1.5 + seed.w)), rise = 1.0 - exp(-age * 0.8);
  vec3 p = im.xyz + vec3(cos(a), 0.0, sin(a)) * sz * (0.5 + 1.9 * out1 * (0.5 + seed.z)) + vec3(0.0, sz * (0.12 + (0.5 + 0.9 * seed.w) * rise * mix(1.0, 1.7, is.y)) - is.y * sz * 0.9 * age * age * 0.25, 0.0) + vec3(uWind.x, 0.0, uWind.y) * age * (0.4 + 1.6 * uWind.z);
  float s = sz * (0.35 + 0.9 * out1 + 0.25 * age) * mix(1.0, 0.45, is.y);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = p + (r * position.x * mix(1.45, 1.0, is.y) + u * position.y * mix(0.62, 1.0, is.y)) * s; vSky = 1.0 - uCanopy.x * 0.85 * textureLod(tCanopy, (p.xz - uCanopyRect.xy) * uCanopyRect.zw, 0.0).r;
  vA = age < 0.0 ? 0.0 : smoothstep(0.0, 0.12, age) * exp(-age * mix(0.75, 1.9, is.y)) * is.z; vAge = age; vQ = position.xy;
  gl_Position = vA > 0.002 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
        ENV + `uniform vec3 uSunCol, uSunDir; in vec2 vQ; in float vA; in float vAge; in float vId; in float vWet; in float vSky; out vec4 o;
void main(){ float f = softDepth(0.8); vec2 q = vQ; float n = texture(uNoise, q * 0.23 + vId * 0.37 + vec2(0.0, -vAge * 0.15)).r, n2 = texture(uNoise, q * 0.55 + vId).g;
  float n3 = texture(uNoise, q * 0.31 + (vec2(n, n2) - 0.5) * 0.35 + vId * 0.53 + vec2(0.0, -vAge * 0.05)).b, thin = smoothstep(0.0, 0.22, n3 * 0.6 + n2 * 0.4 - 0.26 - 0.13 * vAge * (1.0 - vWet));      // (dust comes apart into wisps as it hangs: it was a ball that kept its shape and only paled)
  float a = smoothstep(1.0, 0.1, length(q) + (n - 0.5) * 0.9) * vA * (0.3 + 0.7 * n2) * f * mix(thin, 1.0, vWet); if (a < 0.003) discard;
  float lit = 0.5 + 0.5 * (q.x * 0.5 + q.y * 0.6) * sign(uSunDir.y);
  vec3 c = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * mix(0.95, 1.3, vWet) * vSky + uSunCol * (0.08 + 0.2 * lit) * vSky * vSky; c *= mix(vec3(0.46, 0.40, 0.32), vec3(0.9, 0.95, 1.0), vWet); o = vec4(c * a, a); }`, { order: 2, uniforms: Object.assign({ tCanopy: LR.render.U.tCanopy, uCanopyRect: LR.render.U.uCanopyRect, uCanopy: LR.render.U.uCanopy }, U) });
      LR.on('frame', () => { const imp = LR.mech.impacts || [], list = imp.filter((p) => p.age < 4.5).sort((a, b) => a.age - b.age).slice(0, NI);
        for (let i = 0; i < NI; i++) { const p = list[i]; if (!p) { U.uImp.value[i].w = -1; continue; } const wet = LR.water && LR.water.levelAt(p.x, p.z) > p.y + 0.05 ? 1 : 0, soil = wet ? 1 : 1 - 0.75 * LR.land.coverAt('paved', p.x, p.z);
          U.uImp.value[i].set(p.x, wet ? LR.water.levelAt(p.x, p.z) : p.y, p.z, p.age); U.uImpS.value[i].set(p.size * (wet ? 0.8 : 1), wet, (0.34 + 0.2 * wet) * soil * (1 - 0.6 * LR.wx.wet), 0); } }, 25); }
    // ── flames ──
    const FK = 7, fr = W.fires;
    if (fr.length) mk('flame', seeds(quad(), fr.length * FK, 'flame', (a, i, r) => { const s = fr[Math.floor(i / FK)]; a[i * 4] = s.x; a[i * 4 + 1] = s.y - s.size * 0.6; a[i * 4 + 2] = s.z; a[i * 4 + 3] = (i % FK) + s.size * 0.5; }), P + `in vec3 position; in vec4 seed; out vec2 vQ; out float vId;
void main(){ float k = floor(seed.w), sz = fract(seed.w) * 2.0; vId = k + seed.x * 3.0;
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vec3 c = seed.xyz + vec3(sin(vId * 2.4) * 0.3, 0.0, cos(vId * 1.7) * 0.3) * sz * 0.45;
  vec3 wp = c + r * position.x * sz * 0.42 + vec3(0.0, 1.0, 0.0) * (position.y + 1.0) * sz * (0.75 + 0.2 * sin(vId));
  vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`,
      `in vec2 vQ; in float vId; out vec4 o; void main(){ float f = softDepth(0.25); vec2 q = vQ; float t = uTime * 1.6 + vId * 0.37;
  float n = texture(uNoise, vec2(q.x * 0.12 + vId * 0.21, q.y * 0.16 - t * 0.35)).r, n2 = texture(uNoise, vec2(q.x * 0.33 + 0.5, q.y * 0.3 - t * 0.6)).g;
  // (tongues: it leans and licks more the higher it is, and it is eaten away from the top by a fine noise that climbs faster than it does, so it ends in
  // points and torn-off scraps.  With one smooth outline a campfire at arm's length was two orange drops)
  float n3 = texture(uNoise, vec2(q.x * 0.55 + vId * 0.47, q.y * 0.24 - t * 0.95)).b, y = q.y * 0.5 + 0.5, x = q.x + ((n - 0.5) * 1.5 + (n2 - 0.5) * 0.7) * y, w = 0.10 + 0.62 * pow(1.0 - y, 0.8) * smoothstep(-0.1, 0.18, y);
  float body = 1.0 - abs(x) / w, eat = (n3 * 0.62 + n2 * 0.38) * (0.35 + 1.5 * y) + y * y * 0.35; float shape = smoothstep(0.0, 0.42, body - eat + 0.38) * smoothstep(0.0, 0.10, y) * smoothstep(1.0, 0.82, abs(q.x)) * smoothstep(1.0, 0.86, y);
  vec3 c = mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.72, 0.22), smoothstep(0.25, 0.9, shape * (1.0 - y * 0.6))) * shape * 1.15 * f;      /* (seven tongues lie over one another: brighter each, the heart of the fire was a white hole) */ o = vec4(c, shape * 0.2); }`, { order: 3 });
    // ── halos round lamps and fires, growing with the mist ──
    const lg = W.lights.filter((l) => l.glow);
    if (lg.length) mk('glow', seeds(quad(), lg.length, 'glow', (a, i) => { const l = lg[i]; a[i * 4] = l.x; a[i * 4 + 1] = l.y; a[i * 4 + 2] = l.z; a[i * 4 + 3] = (l.kind === 'fire' ? 1 : 0) + Math.min(0.99, l.power / 10); }), P + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA; out float vWide; uniform vec4 uFog;
void main(){ float isFire = floor(seed.w), pw = fract(seed.w) * 10.0, on = isFire > 0.5 ? max(uWx2.z, 0.4) : uWx2.z;
  float d = length(seed.xyz - uCamPos), mist = sat(uFog.x * 110.0);
  // (in rain a lamp swims in a wide glow, 3–6° round it whatever its distance: the drops in front of it scatter its light)
  vWide = uWx2.x * (0.6 + 0.4 * mist); float s = (0.34 + 1.5 * mist + 0.008 * d) * (0.8 + 0.03 * pw) + d * 0.08 * vWide;
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = seed.xyz + (r * position.x + u * position.y) * s; vA = on * (0.10 + 0.3 * mist) * min(pw, 5.0) * 0.16 * smoothstep(110.0, 60.0, d) * (0.92 + 0.08 * sin(uTime * 9.0 + seed.x * 5.0));
  vQ = position.xy; gl_Position = vA > 0.001 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in vec2 vQ; in float vA; in float vWide; out vec4 o; void main(){ float f = softDepth(0.6); float r = length(vQ); float k = max(1.0 - r, 0.0); float g = (k * k * k * k * 1.6 + 0.16 * k * k) * (1.0 - 0.6 * vWide) + vWide * 0.22 * k * k; o = vec4(vec3(1.0, 0.58, 0.24) * g * vA * f, 0.0); }`, { order: 4 });
    // ── fireflies on summer nights ──
    const ff = W.fireflyAreas || [];
    // WebGPU: thousands, each a real light (76_lights); their glow drawn from the buffer the compute shader writes
    if (ff.length && LR.many && LR.many.fireflies(ff, q)) { const g = quad(); g.setAttribute('ffP', LR.many.lp); g.setAttribute('ffC', LR.many.lc); g.instanceCount = LR.many.n;
      mk('fireflies', g, P + `in vec3 position; in vec4 ffP; in vec4 ffC; out vec2 vQ; out float vA;
void main(){ vec3 p = ffP.xyz; vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float d = length(p - uCamPos); vec3 wp = p + (r * position.x + u * position.y) * (0.05 + 0.004 * d);
  vA = ffC.a * uWx2.z * sat(1.0 - uWx.w * 3.0) * (1.0 - uWx2.x) * smoothstep(90.0, 55.0, d) * smoothstep(0.8, 2.6, d); vQ = position.xy;      /* (gated by the hour, the season and the rain here too: when the light pass stops (76_lights), the buffer keeps its last values; and none at the lens, where a glow 5 cm across fills the picture) */ gl_Position = vA > 0.001 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
        `in vec2 vQ; in float vA; out vec4 o; void main(){ float f = softDepth(0.2); float r = length(vQ); float g = pow(max(1.0 - r, 0.0), 2.5); o = vec4(vec3(0.75, 1.0, 0.25) * g * vA * f * 9.0, 0.0); }`, { order: 5 }); }
    else if (ff.length) { const NF = Math.round(260 * q); mk('fireflies', seeds(quad(), NF, 'ff', (a, i, r) => { const ar = ff[i % ff.length], an = r() * 6.28, d = Math.sqrt(r()) * ar.r; a[i * 4] = ar.x + Math.cos(an) * d; a[i * 4 + 1] = 0.3 + r() * 1.8; a[i * 4 + 2] = ar.z + Math.sin(an) * d; a[i * 4 + 3] = r() * 100; }), P + TOPO + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA;
void main(){ float t = uTime * 0.35 + seed.w; vec3 p = vec3(seed.x + sin(t * 1.3 + seed.w) * 1.6 + sin(t * 0.37) * 2.0, 0.0, seed.z + cos(t * 1.1 + seed.w * 1.7) * 1.6 + cos(t * 0.29) * 2.0);
  p.y = landAt(p.xz) + seed.y + sin(t * 2.1 + seed.w) * 0.35;
  float blink = smoothstep(0.55, 0.95, sin(uTime * (1.2 + fract(seed.w) * 1.4) + seed.w * 7.0));
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float d = length(p - uCamPos); vec3 wp = p + (r * position.x + u * position.y) * (0.05 + 0.004 * d);
  vA = blink * uWx2.z * (1.0 - uWx.w * 3.0) * (1.0 - uWx2.x) * smoothstep(70.0, 40.0, d); vQ = position.xy; gl_Position = vA > 0.001 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in vec2 vQ; in float vA; out vec4 o; void main(){ float f = softDepth(0.2); float r = length(vQ); float g = pow(max(1.0 - r, 0.0), 2.5); o = vec4(vec3(0.75, 1.0, 0.25) * g * vA * f * 9.0, 0.0); }`, { order: 5 }); }
    // ── birds: a few loose flocks wheeling high up by day ──
    { const NB = 46; const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0.35, -1, 0, -0.25, 0, 0, -0.1, 0, 0, 0.35, 0, 0, -0.1, 1, 0, -0.25]), 3));
      mk('birds', seeds(g, NB, 'birds'), P + `in vec3 position; in vec4 seed; out float vA; out float vShade;
void main(){ float flock = floor(seed.x * 3.0), fph = flock * 2.1; float t = uTime * (0.05 + 0.012 * flock) + fph;
  vec3 c = vec3(sin(t) * (90.0 + 40.0 * flock) + 30.0 * sin(t * 0.37 + fph), 46.0 + 14.0 * flock + 6.0 * sin(t * 1.7), cos(t) * (80.0 + 30.0 * flock) + 30.0 * cos(t * 0.41));
  vec3 fwd = normalize(vec3(cos(t), 0.0, -sin(t))), sd = vec3(fwd.z, 0.0, -fwd.x);
  vec3 o3 = (seed.yzw - 0.5) * vec3(26.0, 7.0, 26.0); o3.x += sin(uTime * 0.3 + seed.y * 20.0) * 2.0;
  float flap = sin(uTime * (7.0 + seed.z * 3.0) + seed.w * 30.0); vec3 lp = position * 0.55; lp.y += abs(position.x) * flap * 0.5;
  vec3 wp = c + o3 + sd * lp.x + vec3(0.0, lp.y, 0.0) + fwd * lp.z;
  vA = (1.0 - uWx2.z) * (1.0 - uWx2.x * 0.9) * (1.0 - uWx2.y * 0.8); vShade = 0.5 + 0.5 * flap * sign(position.x + 0.001);
  gl_Position = vA > 0.01 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in float vA; in float vShade; out vec4 o; void main(){ float f = softDepth(1.0); if (f <= 0.0) discard; o = vec4(vec3(0.02, 0.022, 0.03) * (0.6 + 0.4 * vShade) * vA, vA * 0.92); }`, { order: -2 }); }
    // ── leaves coming down as the season turns ──
    mk('leaves', seeds(quad(), Math.round(900 * q), 'leaves'), P + TOPO + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA; out float vHue;
void main(){ const vec3 B = vec3(36.0, 16.0, 36.0); float sp = 0.7 + seed.w * 0.6;
  vec3 p = seed.xyz * B + vec3(uWind.x * (1.0 + 4.0 * uWind.z), -sp, uWind.y * (1.0 + 4.0 * uWind.z)) * uTime; p.x += sin(uTime * 1.3 + seed.y * 50.0) * 0.8; p.z += cos(uTime * 1.1 + seed.x * 50.0) * 0.8;
  p = mod(p - uCamPos + B * 0.5, B) - B * 0.5 + uCamPos; float a = uTime * (2.0 + seed.x * 3.0) + seed.z * 20.0;
  vec3 ax = normalize(vec3(sin(seed.x * 30.0), 0.4, cos(seed.y * 30.0))), bx = normalize(cross(ax, vec3(0.0, 1.0, 0.0))), cx = cross(ax, bx);
  vec3 wp = p + (bx * cos(a) + cx * sin(a)) * position.x * 0.07 + ax * position.y * 0.05;
  float fall = smoothstep(0.18, 0.4, uWx.w) * smoothstep(0.86, 0.6, uWx.w);
  vA = step(seed.y, fall * 0.9) * step(max(roofAt(p.xz), landAt(p.xz)), p.y) * smoothstep(18.0, 13.0, length(p - uCamPos)); vHue = seed.w; vQ = position.xy;
  gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      ENV + `uniform vec3 uSunCol; in vec2 vQ; in float vA; in float vHue; out vec4 o; void main(){ float f = softDepth(0.2); if (f <= 0.0 || length(vQ * vec2(1.0, 0.8)) > 1.0) discard;
  vec3 alb = mix(vec3(0.42, 0.16, 0.03), vec3(0.5, 0.36, 0.05), vHue); vec3 c = alb * (uSunCol * 0.55 + envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 1.6); o = vec4(c * vA, vA); }`);
    // ── motes: pollen and dust that show where the sun comes through ──
    mk('motes', seeds(quad(), Math.round(1500 * q), 'motes'), P + TOPO + `//#include shadow
//#include shadowfast
in vec3 position; in vec4 seed; out vec2 vQ; out float vA; uniform vec3 uSunCol, uSunDir;
void main(){ const vec3 B = vec3(14.0, 7.0, 14.0); float t = uTime * 0.12;
  vec3 p = seed.xyz * B + vec3(sin(t * 3.0 + seed.w * 30.0) * 0.5 + uWind.x * uTime * 0.15, sin(t * 2.0 + seed.x * 40.0) * 0.4 + uTime * 0.02, cos(t * 2.6 + seed.y * 30.0) * 0.5 + uWind.y * uTime * 0.15);
  p = mod(p - uCamPos + B * 0.5, B) - B * 0.5 + uCamPos; float d = length(p - uCamPos);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = p + (r * position.x + u * position.y) * (0.006 + 0.006 * seed.w);
  float day = sat(uSunCol.g * 0.3) * (1.0 - uWx2.z), fine = (1.0 - uWx2.x * 3.0) * (1.0 - uWx2.y * 3.0) * (1.0 - uWx.w * 0.8);
  vA = day * fine * shadowFast(p) * step(landAt(p.xz), p.y) * smoothstep(7.0, 4.5, d) * smoothstep(0.3, 0.9, d) * (0.4 + 0.6 * pow(sat(dot(normalize(p - uCamPos), uSunDir)), 2.0));
  vQ = position.xy; gl_Position = vA > 0.01 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `uniform vec3 uSunCol; in vec2 vQ; in float vA; out vec4 o; void main(){ float f = softDepth(0.1); float g = pow(max(1.0 - length(vQ), 0.0), 1.5); o = vec4(uSunCol * vec3(1.0, 0.95, 0.75) * g * vA * f * 0.75, 0.0); }`, { order: 6 });
    // ── fountain water: threads falling from the bowl's rim ──
    const ft = W.fountains || [];
    if (ft.length) { const FN = 150; mk('fount', seeds(quad(), ft.length * FN, 'fount', (a, i, r) => { const s = ft[Math.floor(i / FN)]; a[i * 4] = s.x; a[i * 4 + 1] = s.y; a[i * 4 + 2] = s.z; a[i * 4 + 3] = r() * 100 + (s.r > 1.5 ? 0 : 0); }), P + `in vec3 position; in vec4 seed; out vec2 vQ; out float vA;
void main(){ float an = seed.w * 6.2832 * 7.0, life = fract(uTime * 0.9 + seed.w * 3.7), fall = 1.62; float tt = life * 0.62;
  vec3 p = seed.xyz + vec3(cos(an), 0.0, sin(an)) * (1.0 + tt * 0.55) + vec3(0.0, -4.9 * tt * tt, 0.0);
  vec3 vel = normalize(vec3(cos(an) * 0.55, -9.8 * tt - 0.2, sin(an) * 0.55)), toEye = normalize(uCamPos - p), side = normalize(cross(vel, toEye));
  vec3 wp = p + side * position.x * 0.014 + vel * position.y * (0.05 + 0.3 * tt);
  vA = (1.0 - smoothstep(0.85, 1.0, life)) * (1.0 - smoothstep(0.7, 0.95, uWx.w)) * smoothstep(60.0, 30.0, length(p - uCamPos)); vQ = position.xy;
  gl_Position = vA > 0.01 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      ENV + `uniform vec3 uSunCol; in vec2 vQ; in float vA; out vec4 o; void main(){ float f = softDepth(0.1); if (f <= 0.0) discard; float a = (1.0 - abs(vQ.x)) * vA * 0.55; vec3 c = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 2.0 + uSunCol * 0.2; o = vec4(c * a, a * 0.6); }`); }

    // WebGPU: leaves and snow simulated instead (77_particles): they settle on what they meet, and footfalls throw them up
    if (LR.parts && LR.gpu.renderer.isWebGPU && LR.gpu.renderer.compute && LR.q('gpuparts') !== '0' && !LR.off.has('gpuparts')) LR.parts.init(q);
    if (LR.ripples && !LR.ripples.on && LR.ripplesWanted()) LR.ripples.init();      // (WebGPU: water that answers what goes into it: 56_ripples)
    if (LR.grassBend && !LR.grassBend.on && LR.gpu.renderer.isWebGPU && LR.gpu.renderer.compute && LR.q('grassbend') !== '0' && !LR.off.has('grassbend')) LR.grassBend.init();      // (WebGPU: the grass remembers what went through it: 53_grassbend)
  };
  LR.on('init', () => FX.init(), 60);
  // only draw what the weather needs
  LR.on('frame', () => { const p = FX.parts, w = LR.wx; if (p.rain) p.rain.visible = p.splash.visible = p.rainfar.visible = w.rain > 0.01; if (p.snow) p.snow.visible = w.snowfall > 0.01; if (p.leaves) p.leaves.visible = w.season > 0.16 && w.season < 0.88; if (p.fireflies) p.fireflies.visible = w.lampsOn > 0.02 && w.season < 0.3; if (p.birds) p.birds.visible = w.lampsOn < 0.95; if (p.motes) p.motes.visible = w.lampsOn < 0.9 && w.rain < 0.3 && w.snowfall < 0.3; if (p.glow) p.glow.visible = w.lampsOn > 0.005 || true; if (LR.off.size) for (const k in p) if (LR.off.has(k)) p[k].visible = false; }, 40);
}
