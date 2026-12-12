// machine-wilds · 74_froxel — the mist as a volume, on WebGPU only: compute shaders fill a grid of cells laid over the
// view (a "froxel": a frustum voxel), each holding how much light the air there scatters toward the eye and how much it
// dims what is behind it; a second pass adds them up front to back.  The air pass (75_post) then reads the light and
// the dimming of the air between the eye and each pixel from that grid instead of walking the ray itself.
//
// What it gives that the walk did not:
//   · mist that is not one smooth layer — banks drift with the wind, thicker in the hollows, torn between the trees;
//   · the sun's shadow in every cell, not a dozen steps a ray: the light under the crowns stands in shafts;
//   · each cell kept from frame to frame (reprojected), so the shafts are steady instead of dithered.
// Lamps, searchlights, lightning near the eye and the haze past the grid stay as they were (75_post).
//
// The grid runs out to REACH metres of view depth; slices are spaced as the square of their index (finer near the eye).
// LR.froxel.init(R, uniforms) from initPost when the renderer can compute; LR.froxel.run(R) before the air pass.
{
  const FX = (LR.froxel = { on: false });
  const REACH = 150.0;

  const common = `
uniform vec4 uFx;    // grid width, height, depth (cells), reach (m of view depth)
float sliceW(float u){ return uFx.w * u * u; }
vec3 viewFwd(){ return -vec3(uView[0][2], uView[1][2], uView[2][2]); }
vec3 rayAt(vec2 uv){ vec4 a = uInvViewProj * vec4(uv * 2.0 - 1.0, -1.0, 1.0), b = uInvViewProj * vec4(uv * 2.0 - 1.0, 1.0, 1.0); return normalize(b.xyz / b.w - a.xyz / a.w); }
`;

  // 1 · each cell: how thick the air is there, and the light it sends toward the eye
  const injectCS = `//#include head
//#include hash
//#include pack
//#include frame
//#include shadow
//#include shadowfast
//#include air
//#include sky
//#include canopy
layout(local_size_x = 4, local_size_y = 4, local_size_z = 4) in;
layout(rgba16f) uniform writeonly image3D uOut;
uniform sampler3D tPrev;
uniform vec4 uFx2;   // x: how much of last frame's cell is kept (0 after a cut), y: how strongly the mist gathers in banks, z: this frame's offset within a slice
uniform vec4 uFx3;   // x: sun, y: sky light, z: mist under crowns (scales, 1 = as tuned), w: the sun-only haze under crowns (shafts)
uniform float uEnvMips; uniform vec4 uAirGlow; uniform vec4 uFlashP, uFlashK; uniform vec3 uFlashC;
${common}
uniform sampler2D uHeight; uniform vec4 uLandRect;
float landAt(vec2 xz){ return textureLod(uHeight, (xz - uLandRect.xy) * uLandRect.zw, 0.0).r; }
// under the crowns, measured from the ground here (canopyAt measures from the valley floor, so the high woods had none)
float underCrowns(vec3 p){ return textureLod(tCanopy, (p.xz - uCanopyRect.xy) * uCanopyRect.zw, 0.0).r * (1.0 - smoothstep(6.0, 16.0, p.y - landAt(p.xz))); }
float hgF(float mu, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }
// the banks: three layers of the noise picture at different sizes, drifting downwind at different speeds; a slow lift
// and fall with height so a bank has a top and a bottom, not columns
float banks(vec3 p){
  vec2 w = uWind.xy * uTime * (0.35 + 0.9 * uWind.z);
  float a = textureLod(uNoise, p.xz * 0.0065 + w * 0.0021, 0.0).r;
  float b = textureLod(uNoise, p.xz * 0.021 + vec2(p.y * 0.013, -p.y * 0.011) + w * 0.0058, 0.0).g;
  float c = textureLod(uNoise, vec2(p.x + 0.6 * p.z, p.y * 2.3) * 0.047 + w * 0.013, 0.0).b;
  float n = a * 0.55 + b * 0.30 + c * 0.15;
  return smoothstep(0.30, 0.78, n);
}
void main(){
  ivec3 g = ivec3(gl_GlobalInvocationID);
  if (g.x >= int(uFx.x) || g.y >= int(uFx.y) || g.z >= int(uFx.z)) return;
  vec2 uv = (vec2(g.xy) + 0.5) / uFx.xy;
  float u = (float(g.z) + uFx2.z) / uFx.z, w = sliceW(u);
  vec3 rd = rayAt(uv), fw = viewFwd(); float t = w / max(dot(rd, fw), 1e-3); vec3 p = uCamPos + rd * t;
  float cv = canopyAt(p);
  float base = uFog.x * exp(-uFog.y * max(p.y - uFog.z, -12.0));
  // the banks gather the same air, not more of it: on average a cell is as thick as before (the bank shape's mean over the
  // noise picture is 0.37).  None in the first metres: the owner's rule — no haze in front of the walker ("뿌옇다")
  float k = uFx2.y * smoothstep(12.0, 35.0, t);
  float dens = base * clamp(1.0 + k * (banks(p) - 0.37) * 2.4, 0.15, 2.6) + uCanopy.y * cv * uFx3.z;
  float mu = dot(rd, uSunDir), ph = min(mix(hgF(mu, 0.74), hgF(mu, -0.18), 0.22), 0.9) * 0.7 + 0.024;
  vec3 keyIn = uSunCol * PI * ph, amb = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 0.9 + uAirGlow.rgb * uAirGlow.a;
  vec3 fA = vec3(0.0);
  if (uFlashP.w > 0.001) { vec3 tf = uFlashP.xyz - uCamPos; float df = length(tf); fA = uFlashC * uFlashP.w * uFlashK.z * hgF(dot(rd, tf / df), 0.5) * 12.566; }
  float sh = shadowFast(p) * cloudShadow(p);
  // shafts: under the crowns the air holds a fine haze that the sky cannot reach (the crowns shut it out), so it shows only
  // where the low sun comes through a gap — light columns in dark air, not a veil.  Never in the first metres (no haze in
  // front of the walker), strongest with the sun low, gone with it high or down
  float lowSun = smoothstep(0.02, 0.12, uSunDir.y) * smoothstep(0.75, 0.25, uSunDir.y);
  float shaft = uFx3.w * underCrowns(p) * lowSun * smoothstep(5.0, 18.0, t);
  vec4 cur = vec4(dens * (keyIn * sh * uFx3.x + (amb * uFx3.y + fA) * (1.0 - 0.7 * cv)) + shaft * keyIn * sh, dens + shaft * 0.25);
  // last frame's cell at this place: where the eye was then
  if (uFx2.x > 0.0) {
    vec4 c = uPrevViewProj * vec4(p, 1.0);
    if (c.w > 0.0) { vec2 puv = c.xy / c.w * 0.5 + 0.5; float pu = sqrt(max(c.w, 0.0) / uFx.w);
      if (puv.x > 0.0 && puv.x < 1.0 && puv.y > 0.0 && puv.y < 1.0 && pu < 1.0) cur = mix(cur, textureLod(tPrev, vec3(puv, pu), 0.0), uFx2.x); }
  }
  imageStore(uOut, g, cur);
}`;

  // 2 · front to back: the light gathered and the dimming from the eye to the far side of each cell
  const integrateCS = `//#include head
//#include frame
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image3D uOut;
uniform sampler3D tScat;
${common}
void main(){
  ivec2 g = ivec2(gl_GlobalInvocationID.xy);
  if (g.x >= int(uFx.x) || g.y >= int(uFx.y)) return;
  vec2 uv = (vec2(g) + 0.5) / uFx.xy; float cosf = max(dot(rayAt(uv), viewFwd()), 1e-3);
  vec3 ins = vec3(0.0); float Tr = 1.0, wPrev = 0.0; int D = int(uFx.z);
  for (int z = 0; z < 160; z++) {
    if (z >= D) break;
    float w1 = sliceW(float(z + 1) / uFx.z), ds = (w1 - wPrev) / cosf; wPrev = w1;
    vec4 s = texelFetch(tScat, ivec3(g, z), 0);
    float sig = max(s.a, 1e-7), tr = exp(-sig * ds);
    ins += Tr * s.rgb / sig * (1.0 - tr); Tr *= tr;
    imageStore(uOut, ivec3(g, z), vec4(ins, Tr));
  }
}`;

  // what the air pass reads: the light and the dimming between the eye and view depth w (75_post, #ifdef FROXEL)
  FX.lookup = `
uniform sampler3D tFroxel; uniform vec4 uFx;
vec4 froxelAt(vec2 uv, float w){
  float s = sqrt(clamp(w / uFx.w, 0.0, 1.0)) * uFx.z;          // slices from the eye to w
  if (s < 1.0) return mix(vec4(0.0, 0.0, 0.0, 1.0), textureLod(tFroxel, vec3(uv, 0.5 / uFx.z), 0.0), s);
  return textureLod(tFroxel, vec3(uv, (s - 0.5) / uFx.z), 0.0);
}
vec3 froxelFwd(){ return -vec3(uView[0][2], uView[1][2], uView[2][2]); }
`;
  FX.REACH = REACH;

  const vol = (w, h, d) => { const rt = new THREE.WebGL3DRenderTarget(w, h, d); rt._wgStorage = true;
    rt.texture.type = THREE.HalfFloatType; rt.texture.format = THREE.RGBAFormat; rt.texture.minFilter = rt.texture.magFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false;
    rt.texture.wrapS = rt.texture.wrapT = rt.texture.wrapR = THREE.ClampToEdgeWrapping; return rt; };

  FX.init = (R, airU) => {
    const G = LR.gpu, r = G.renderer;
    if (!r.isWebGPU || !r.compute || LR.off.has('froxel') || LR.q('froxel') === '0') return false;
    const tier = G.tier.name, D = tier === 'low' ? 48 : tier === 'medium' ? 64 : 96, H = tier === 'low' ? 72 : tier === 'medium' ? 90 : 120;
    FX.D = D; FX.H = H; FX.W = 0;
    FX.uFx = { value: new THREE.Vector4(0, H, D, REACH) }; FX.uFx2 = { value: new THREE.Vector4(0, 1, 0.5, 0) };
    FX.size = () => { const W = Math.max(16, Math.round(H * R.w / Math.max(1, R.h))); if (W === FX.W) return; FX.W = W; FX.uFx.value.x = W;
      for (const v of [FX.a, FX.b, FX.sum]) if (v) v.dispose(); FX.a = vol(W, H, D); FX.b = vol(W, H, D); FX.sum = vol(W, H, D); FX.fresh = true; };
    const share = (o) => Object.assign({}, airU, o);
    FX.uFx3 = { value: new THREE.Vector4(LR.qn('fxsun', 1), LR.qn('fxamb', 1), LR.qn('fxcan', 1), LR.qn('fxshaft', 0.08)) };      // (tuning knobs: sun, sky light, mist under crowns)
    FX.mInject = { name: 'froxel-inject', computeShader: injectCS, version: 0, uniforms: share({ uOut: { value: null }, tPrev: { value: null }, uFx: FX.uFx, uFx2: FX.uFx2, uFx3: FX.uFx3, uHeight: { value: null }, uLandRect: { value: new THREE.Vector4() } }) };      // (the land's, filled in at the first run: the land is made after the post passes)
    FX.mSum = { name: 'froxel-sum', computeShader: integrateCS, version: 0, uniforms: share({ uOut: { value: null }, tScat: { value: null }, uFx: FX.uFx }) };
    FX.tFroxel = { value: null };
    FX.on = true; FX.frame = 0;
    return true;
  };

  // R: LR.render; keep: whether last frame's cells may be used (no cut)
  FX.run = (R, keep) => {
    if (!FX.on) return;
    FX.size();
    const r = LR.gpu.renderer, cur = FX.frame & 1 ? FX.b : FX.a, prev = FX.frame & 1 ? FX.a : FX.b; FX.frame++;
    const W = LR.wx || {};
    // banks in mist and rain, fewer in clear air (where a bank would read as smoke)
    FX.uFx2.value.set(keep && !FX.fresh ? (LR.RENDER ? 0.82 : 0.9) : 0, LR.clamp(0.45 + (W.cloud || 0) * 0.35 + (W.rain || 0) * 0.2, 0, 1) * LR.qn('banks', 1), ((FX.frame * 0.618034) % 1), 0);
    FX.fresh = false;
    try {
      const LU = LR.land && LR.land.U; if (LU) { FX.mInject.uniforms.uHeight.value = LU.uHeight.value; FX.mInject.uniforms.uLandRect.value = LU.uLandRect.value; }
      FX.mInject.uniforms.uOut.value = cur; FX.mInject.uniforms.tPrev.value = prev.texture;
      r.compute(FX.mInject, [Math.ceil(FX.W / 4), Math.ceil(FX.H / 4), Math.ceil(FX.D / 4)]);
      FX.mSum.uniforms.uOut.value = FX.sum; FX.mSum.uniforms.tScat.value = cur.texture;
      r.compute(FX.mSum, [Math.ceil(FX.W / 8), Math.ceil(FX.H / 8), 1]);
      FX.tFroxel.value = FX.sum.texture;
    } catch (e) {
      // a volume that cannot be made is not the page's end: the air is walked per pixel as on WebGL
      console.error('froxel air off:', e && e.message); FX.on = false; delete R.mAir.defines.FROXEL; R.mAir.needsUpdate = true;
    }
  };
}
