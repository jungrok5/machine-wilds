// machine-wilds · 76_lights — many small real lights, on WebGPU only.  The light pass (75_post) loops over a couple of
// dozen lamps per pixel; a swarm of fireflies, each a light that lights the fern under it and the bark beside it, is
// thousands.  Here compute shaders do it the way a console renderer does (tiled deferred lighting):
//   1 · the lights are written by the GPU itself (fireflies: their places and blinks from closed forms of time) into a
//       buffer — nothing per light comes from the CPU;
//   2 · the screen is cut into 16 px tiles; for each, the lights whose sphere reaches into the tile's slab of depth are
//       listed (at most MAXT);
//   3 · each pixel is lit by its tile's list from the G-buffer (diffuse and a soft specular), into a light picture that is
//       laid onto the lit world before the see-through things (an additive pass).
// The glow of each firefly is drawn from the same buffer (60_fx, mk('fireflies')).
// LR.many.fireflies(areas, q) from 60_fx's FX.init; LR.many.run(R) from 75_post after the light pass.
{
  const T = THREE, ML = (LR.many = { on: false, n: 0 });
  const TILE = 16, MAXT = 31;      // (a tile's list: its count, then up to 31 lights)

  const SHADE = `
float ffAtt(float d2, float r2){ float w = 1.0 - d2 / r2; return w * w / (d2 * 3.0 + 0.04); }
`;

  // 1 · fireflies: each wanders round its own place in its area, near the ground, and blinks on its own clock
  const ffCS = `//#include head
//#include hash
//#include pack
//#include frame
uniform sampler2D uHeight; uniform vec4 uLandRect;
float landAt(vec2 xz){ return textureLod(uHeight, (xz - uLandRect.xy) * uLandRect.zw, 0.0).r; }
layout(local_size_x = 64, local_size_y = 1, local_size_z = 1) in;
layout(std430) readonly buffer Seeds { vec4 sd[]; };
layout(std430) buffer LP { vec4 lp[]; };
layout(std430) buffer LC { vec4 lc[]; };
uniform vec4 uML;     // x: lights, y: how strongly they shine now (night, summer, no rain), z: radius (m), w: brightness
void main(){
  int i = int(gl_GlobalInvocationID.x); if (i >= int(uML.x)) return;
  vec4 s = sd[i]; float t = uTime * 0.35 + s.w;
  vec3 p = vec3(s.x + sin(t * 1.3 + s.w) * 1.6 + sin(t * 0.37) * 2.0, 0.0, s.z + cos(t * 1.1 + s.w * 1.7) * 1.6 + cos(t * 0.29) * 2.0);
  p.y = landAt(p.xz) + s.y + sin(t * 2.1 + s.w) * 0.35;
  // a slow pulse, not a strobe: on for about a third of its own period
  float per = 2.2 + 3.0 * fract(s.w * 7.31), x = fract(uTime / per + fract(s.w * 3.7));
  float on = smoothstep(0.0, 0.12, x) * smoothstep(0.42, 0.18, x);
  float k = on * uML.y;
  lp[i] = vec4(p, uML.z);
  lc[i] = vec4(vec3(0.55, 1.0, 0.16) * k * uML.w, k);
}`;

  // 2 · per tile: the lights that reach into it
  const cullCS = `//#include head
//#include frame
uniform sampler2D tDepth;
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(std430) readonly buffer LP { vec4 lp[]; };
layout(std430) readonly buffer LC { vec4 lc[]; };
layout(std430) buffer Tiles { int tl[]; };
uniform vec4 uMT;     // x, y: tiles across, down; z: lights; w: unused
uniform vec4 uMS;     // x, y: the picture's size (px)
void main(){
  ivec2 g = ivec2(gl_GlobalInvocationID.xy); if (g.x >= int(uMT.x) || g.y >= int(uMT.y)) return;
  // the tile's depth: from 16 samples across it (a light reaches metres; a few pixels' error does not matter)
  float zmin = 1e9, zmax = 0.0;
  for (int j = 0; j < 4; j++) for (int k = 0; k < 4; k++) {
    vec2 px = vec2(g * ${TILE}) + vec2(float(k), float(j)) * ${TILE / 4}.0 + 2.0;
    float d = textureLod(tDepth, min(px, uMS.xy - 1.0) / uMS.xy, 0.0).r; float z = d >= 0.999999 ? 1e9 : viewZ(d);
    zmin = min(zmin, z); zmax = max(zmax, min(z, 1e8)); }
  vec2 t0 = vec2(g * ${TILE}) / uMS.xy, t1 = vec2((g + 1) * ${TILE}) / uMS.xy;
  int base = (g.y * int(uMT.x) + g.x) * ${MAXT + 1}, n = 0;
  float sx = uProj[0][0] * 0.5, sy = uProj[1][1] * 0.5;
  for (int i = 0; i < 8192; i++) {
    if (i >= int(uMT.z) || n >= ${MAXT}) break;
    if (lc[i].a < 0.002) continue;
    vec4 L = lp[i]; vec4 c = uViewProj * vec4(L.xyz, 1.0); float w = c.w, r = L.w;
    if (w + r < 0.05 || w - r > zmax || w + r < zmin) continue;
    vec2 uv = c.xy / max(w, 0.05) * 0.5 + 0.5, ruv = vec2(sx, sy) * r / max(w - r, 0.05);
    if (w - r < 0.05) ruv = vec2(2.0);                                                  // round the eye: every tile
    if (uv.x + ruv.x < t0.x || uv.x - ruv.x > t1.x || uv.y + ruv.y < t0.y || uv.y - ruv.y > t1.y) continue;
    tl[base + 1 + n] = i; n++;
  }
  tl[base] = n;
}`;

  // 3 · per pixel: its tile's lights, on what the G-buffer says is there
  const shadeCS = `//#include head
//#include pack
//#include gin
//#include frame
uniform sampler2D tDepth, tG0, tG1, tG2;
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image2D uOut;
layout(std430) readonly buffer LP { vec4 lp[]; };
layout(std430) readonly buffer LC { vec4 lc[]; };
layout(std430) readonly buffer Tiles { int tl[]; };
uniform vec4 uMT, uMS;
${SHADE}
void main(){
  ivec2 g = ivec2(gl_GlobalInvocationID.xy); if (g.x >= int(uMS.x) || g.y >= int(uMS.y)) return;
  vec2 uv = (vec2(g) + 0.5) / uMS.xy;
  float d = textureLod(tDepth, uv, 0.0).r; vec3 col = vec3(0.0);
  int base = ((g.y / ${TILE}) * int(uMT.x) + g.x / ${TILE}) * ${MAXT + 1}, n = tl[base];
  if (d < 0.999999 && n > 0) {
    vec3 wp = worldAt(uv, d), V = normalize(uCamPos - wp);
    vec4 g0 = textureLod(tG0, uv, 0.0), g1 = textureLod(tG1, uv, 0.0), g2 = textureLod(tG2, uv, 0.0);
    vec3 albedo = g0.rgb * g0.rgb, N = nrmUnpack(g1.rgb); float rough = max(g1.a, 0.04), metal = g2.r, trans = g2.g, ao = g0.a;
    vec3 diff = albedo * (1.0 - metal), f0 = mix(vec3(0.04), albedo, metal); float a2 = rough * rough; a2 *= a2;
    for (int k = 0; k < ${MAXT}; k++) {
      if (k >= n) break;
      int i = tl[base + 1 + k]; vec4 L = lp[i]; vec3 Lv = L.xyz - wp; float d2 = dot(Lv, Lv), r2 = L.w * L.w; if (d2 > r2) continue;
      vec3 l = Lv * inversesqrt(max(d2, 1e-6)), h = normalize(l + V);
      float nl = trans > 0.0 ? sat((dot(N, l) + 0.5) / 1.5) : sat(dot(N, l)), nh = sat(dot(N, h));
      float D = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
      vec3 F = f0 + (1.0 - f0) * pow(1.0 - sat(dot(V, h)), 5.0);
      col += (diff + F * D * 0.25) * nl * lc[i].rgb * ffAtt(d2, r2) * (0.4 + 0.6 * ao);
    }
  }
  imageStore(uOut, g, vec4(col, 1.0));
}`;

  const buf = (arr, n) => { const a = new T.InstancedBufferAttribute(arr, n); a._wgStorage = true; return a; };

  // areas: [{ x, z, r }] where they live; q: the tier's share
  ML.fireflies = (areas, q) => {
    const r = LR.gpu.renderer; if (!r.isWebGPU || !r.compute || LR.q('manylights') === '0' || !areas.length) return false;
    const N = Math.max(256, Math.round(2048 * q / 64) * 64), rng = LR.rng('ff-gpu'), S = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { const ar = areas[i % areas.length], an = rng() * 6.28, d = Math.sqrt(rng()) * ar.r; S[i * 4] = ar.x + Math.cos(an) * d; S[i * 4 + 1] = 0.3 + rng() * 1.8; S[i * 4 + 2] = ar.z + Math.sin(an) * d; S[i * 4 + 3] = rng() * 100; }
    ML.seeds = buf(S, 4); ML.lp = buf(new Float32Array(N * 4), 4); ML.lc = buf(new Float32Array(N * 4), 4); ML.n = N;
    ML.uML = { value: new T.Vector4(N, 0, LR.qn('ffr', 3.2), LR.qn('ffk', 1)) };
    const R = LR.render, L = LR.land;
    ML.mFF = { name: 'fireflies-sim', version: 0, computeShader: ffCS, uniforms: Object.assign(LR.uni(R.FRAME), { uHeight: L.U.uHeight, uLandRect: L.U.uLandRect, Seeds: { value: ML.seeds }, LP: { value: ML.lp }, LC: { value: ML.lc }, uML: ML.uML }) };
    ML.uMT = { value: new T.Vector4() }; ML.uMS = { value: new T.Vector4() }; ML.tiles = null;
    ML.mCull = { name: 'lights-cull', version: 0, computeShader: cullCS, uniforms: Object.assign(LR.uni(R.FRAME), { tDepth: R.U.tDepth, LP: { value: ML.lp }, LC: { value: ML.lc }, Tiles: { value: null }, uMT: ML.uMT, uMS: ML.uMS }) };
    ML.mShade = { name: 'lights-shade', version: 0, computeShader: shadeCS, uniforms: Object.assign(LR.uni(R.FRAME), { tDepth: R.U.tDepth, tG0: R.U.tG0, tG1: R.U.tG1, tG2: R.U.tG2, uOut: { value: null }, LP: { value: ML.lp }, LC: { value: ML.lc }, Tiles: { value: null }, uMT: ML.uMT, uMS: ML.uMS }) };
    ML.mAdd = LR.pass(`//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tMany; void main(){ o = vec4(textureLod(tMany, vUv, 0.0).rgb, 1.0); }`, { tMany: { value: null } }, { blending: T.AdditiveBlending });
    ML.on = true;
    return true;
  };

  ML.size = (w, h) => {
    if (ML.w === w && ML.h === h) return; ML.w = w; ML.h = h;
    const tw = Math.ceil(w / TILE), th = Math.ceil(h / TILE);
    ML.uMT.value.set(tw, th, ML.n, 0); ML.uMS.value.set(w, h, 0, 0);
    ML.tiles = buf(new Int32Array(tw * th * (MAXT + 1)), 1); ML.mCull.uniforms.Tiles.value = ML.tiles; ML.mShade.uniforms.Tiles.value = ML.tiles;
    if (ML.rt) ML.rt.dispose();
    ML.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false }); ML.rt._wgStorage = true;
    ML.mShade.uniforms.uOut.value = ML.rt; ML.mAdd.uniforms.tMany.value = ML.rt.texture;
  };

  // after the G-buffer, before the light pass is blitted (the sprites in the forward pass read the same frame's buffer)
  ML.run = (R) => {
    if (!ML.on) return false;
    const w = LR.wx || {}, k = (w.lampsOn || 0) * Math.max(0, 1 - (w.season || 0) * 3) * (1 - LR.sat(w.rain || 0));
    ML.uML.value.y = k; ML.active = k > 0.005;
    if (!ML.active) return false;
    const r = LR.gpu.renderer;
    try {
      ML.size(R.hdr.width, R.hdr.height);
      r.compute(ML.mFF, [Math.ceil(ML.n / 64), 1, 1]);
      r.compute(ML.mCull, [Math.ceil(ML.uMT.value.x / 8), Math.ceil(ML.uMT.value.y / 8), 1]);
      r.compute(ML.mShade, [Math.ceil(ML.w / 8), Math.ceil(ML.h / 8), 1]);
      return true;
    } catch (e) { console.error('many lights off:', e && e.message); ML.on = false; return false; }
  };
  // laid onto the lit world (75_post, after the light pass)
  ML.add = (R) => { if (ML.on && ML.active) LR.blit(ML.mAdd, R.hdr); };
}
