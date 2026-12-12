// machine-wilds · 78_ssr — WebGPU: glossy reflections on wet ground, by compute.
// The light pass's mirror (75_post, MIRROR_STEPS) marches one ray a pixel along the perfect reflection, and only where a
// surface is smooth (rough < 0.46): a puddle mirrors the depot's lamps, the wet concrete round it (0.5–0.7 when soaked)
// shows only the sky's map.  Here, on WebGPU:
//   1 · trace — every pixel up to rough 0.9 sends one ray a frame, drawn from its own microfacets (GGX, the visible
//       normals: a smooth puddle's rays all go one way, a rough slab's spread), marched through the depth buffer in more
//       and finer steps than the light pass can afford, and reads last frame's picture where it lands;
//   2 · resolve — those noisy single rays are pooled with their neighbours (a reach that grows with the roughness, held
//       to the same surface by depth and normal) and with what this pixel held last frame (moved with the surface, and
//       clipped to the spread of this frame's pool so nothing old smears), into a reflection picture with its coverage;
//   3 · the light pass reads it in place of its own mirror (75_post, GSSR): a wet road draws a lamp out into a long
//       soft streak, the way it does.
// LR.ssr.run(R) from 75_post before the light pass.  Off with ?gssr=0 (or on any failure, with a console error).
{
  const T = THREE, S = (LR.ssr = { on: false });
  const STEPS = 40, FINE = 5, REACH = '90.0';

  const traceCS = `//#include head
//#include hash
//#include pack
//#include gin
//#include frame
uniform sampler2D tDepth, tG1, tHist;
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image2D uOut;
uniform vec4 uSS;      // x, y: the picture's size; z: 1 when last frame's picture can be read; w: unused
// a microfacet normal seen from V (tangent space, z up), for roughness a = rough²: Heitz 2018, sampling the visible normals
vec3 vndf(vec3 V, float a, vec2 u){
  vec3 Vh = normalize(vec3(a * V.x, a * V.y, V.z)); float l2 = Vh.x * Vh.x + Vh.y * Vh.y;
  vec3 T1 = l2 > 0.0 ? vec3(-Vh.y, Vh.x, 0.0) * inversesqrt(l2) : vec3(1.0, 0.0, 0.0), T2 = cross(Vh, T1);
  float r = sqrt(u.x), ph = 6.2831853 * u.y, t1 = r * cos(ph), t2 = r * sin(ph), s = 0.5 * (1.0 + Vh.z);
  t2 = (1.0 - s) * sqrt(max(0.0, 1.0 - t1 * t1)) + s * t2;
  vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * Vh;
  return normalize(vec3(a * Nh.x, a * Nh.y, max(1e-4, Nh.z)));
}
void main(){
  ivec2 g = ivec2(gl_GlobalInvocationID.xy); if (g.x >= int(uSS.x) || g.y >= int(uSS.y)) return;
  vec2 uv = (vec2(g) + 0.5) / uSS.xy; float d = textureLod(tDepth, uv, 0.0).r;
  vec4 g1 = textureLod(tG1, uv, 0.0); float rough = max(g1.a, 0.03);
  vec3 wp = worldAt(uv, d), Vv = uCamPos - wp; float dist = length(Vv);
  if (d >= 0.999999 || rough > 0.9 || dist > 90.0 || uSS.z < 0.5) { imageStore(uOut, g, vec4(0.0)); return; }
  vec3 V = Vv / dist, N = nrmUnpack(g1.rgb);
  vec3 Tt = normalize(abs(N.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), N) : vec3(1.0, 0.0, 0.0)), Bt = cross(N, Tt);
  float fr = mod(uFrame, 64.0);
  vec2 u = vec2(ign(vec2(g) + fr * vec2(5.588, 3.193)), ign(vec2(g.yx) + fr * vec2(3.71, 7.13) + 17.0));
  vec3 Hl = vndf(vec3(dot(V, Tt), dot(V, Bt), dot(V, N)), rough * rough, u), H = Tt * Hl.x + Bt * Hl.y + N * Hl.z;
  vec3 rd = reflect(-V, H); if (dot(rd, N) < 0.02) rd = reflect(-V, N);
  if (rd.y < -0.2) { imageStore(uOut, g, vec4(0.0)); return; }
  // along the ray's line on the screen, in even steps there (closer together near its foot), as the light pass's mirror
  vec3 o = wp + N * (0.02 + 0.002 * dist); float Tr = ${REACH};
  vec4 c0 = uViewProj * vec4(o, 1.0), c1 = uViewProj * vec4(o + rd * Tr, 1.0);
  if (c1.w < 0.2) { Tr *= clamp((c0.w - 0.2) / max(c0.w - c1.w, 1e-4), 0.0, 1.0); c1 = uViewProj * vec4(o + rd * Tr, 1.0); }
  vec3 n0 = c0.xyz / c0.w, n1 = c1.xyz / c1.w; vec2 dd = n1.xy - n0.xy; float sMax = 1.0;
  if (abs(dd.x) > 1e-5) sMax = min(sMax, ((dd.x > 0.0 ? 1.0 : -1.0) - n0.x) / dd.x);
  if (abs(dd.y) > 1e-5) sMax = min(sMax, ((dd.y > 0.0 ? 1.0 : -1.0) - n0.y) / dd.y);
  float jit = ign(vec2(g) * 1.37 + fr * vec2(2.17, 9.31)), sPrev = 0.0, zPrev = viewZ(n0.z * 0.5 + 0.5);
  vec4 res = vec4(0.0);
  for (int i = 0; i < ${STEPS}; i++) {
    float s = sMax * pow((float(i) + 0.3 + 0.7 * jit) / ${STEPS}.0, 1.6); vec3 q = mix(n0, n1, s) * 0.5 + 0.5;
    if (q.z >= 1.0) break;
    float zr = viewZ(q.z), ds = textureLod(tDepth, q.xy, 0.0).r, dz = zr - viewZ(ds);
    if (dz > 0.0 && dz < 0.4 + 1.6 * abs(zr - zPrev)) {
      float a = sPrev, b = s;
      for (int j = 0; j < ${FINE}; j++) { float m = 0.5 * (a + b); vec3 qm = mix(n0, n1, m) * 0.5 + 0.5; float dm = textureLod(tDepth, qm.xy, 0.0).r;
        if (viewZ(qm.z) > viewZ(dm)) { b = m; q = qm; ds = dm; } else a = m; }
      if (ds >= 0.999999) break;                                                     // (the sky behind a leaf's edge: not a hit)
      vec4 pc = uPrevViewProj * vec4(worldAt(q.xy, ds), 1.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5, e = min(pu, 1.0 - pu);
      float conf = pc.w > 0.0 ? smoothstep(0.0, 0.07, min(e.x, e.y)) : 0.0;
      vec3 c = textureLod(tHist, pu, 0.0).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), cap = mix(24.0, 6.0, smoothstep(0.1, 0.5, rough));
      c *= min(1.0, cap / max(l, 1e-4));                                             // (a lamp met by one stray ray of a rough slab: capped, or it sparkles)
      res = vec4(c * conf, conf); break;
    }
    sPrev = s; zPrev = zr;
  }
  imageStore(uOut, g, res);
}`;

  const resolveCS = `//#include head
//#include hash
//#include pack
//#include gin
//#include frame
uniform sampler2D tDepth, tG1, tTrace, tPrev;
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image2D uOut;
uniform vec4 uSS;      // x, y: size; z: 1 when last frame's reflection can be read
void main(){
  ivec2 g = ivec2(gl_GlobalInvocationID.xy); if (g.x >= int(uSS.x) || g.y >= int(uSS.y)) return;
  vec2 px = 1.0 / uSS.xy, uv = (vec2(g) + 0.5) * px; float d = textureLod(tDepth, uv, 0.0).r;
  vec4 g1 = textureLod(tG1, uv, 0.0); float rough = max(g1.a, 0.03);
  if (d >= 0.999999 || rough > 0.9) { imageStore(uOut, g, vec4(0.0)); return; }
  vec3 N = nrmUnpack(g1.rgb), wp = worldAt(uv, d); float z = viewZ(d);
  // the pool: the pixel and up to 12 round it, as far out as its roughness spreads a reflection (none for a puddle)
  float rad = mix(0.0, 7.0, smoothstep(0.06, 0.55, rough)), an = 6.2831853 * ign(vec2(g) + mod(uFrame, 64.0) * vec2(7.31, 2.77));
  vec4 sum = textureLod(tTrace, uv, 0.0), m1 = sum, m2 = sum * sum; float ws = 1.0;
  for (int k = 0; k < 12; k++) {
    if (rad < 0.5) break;
    float r = rad * sqrt((float(k) + 0.5) / 12.0), a = an + float(k) * 2.39996;
    vec2 q = uv + vec2(cos(a), sin(a)) * r * px; vec4 t = textureLod(tTrace, q, 0.0);
    float dq = textureLod(tDepth, q, 0.0).r; vec4 gq = textureLod(tG1, q, 0.0);
    float w = exp(-abs(viewZ(dq) - z) / (0.015 * z + 0.02)) * pow(sat(dot(nrmUnpack(gq.rgb), N)), 16.0) * exp(-abs(gq.a - g1.a) * 8.0);
    sum += t * w; ws += w; m1 += t; m2 += t * t;
  }
  vec4 cur = sum / ws;
  // last frame's, moved with the surface and clipped to this pool's spread
  vec4 pc = uPrevViewProj * vec4(wp, 1.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5;
  if (uSS.z > 0.5 && pc.w > 0.0 && pu.x > 0.0 && pu.x < 1.0 && pu.y > 0.0 && pu.y < 1.0) {
    float n = rad < 0.5 ? 1.0 : 13.0; vec4 mu = m1 / n, sd = sqrt(max(m2 / n - mu * mu, 0.0));
    vec4 prev = clamp(textureLod(tPrev, pu, 0.0), mu - sd * 1.5 - 0.02, mu + sd * 1.5 + 0.02);
    cur = mix(prev, cur, mix(0.5, 0.1, smoothstep(0.05, 0.35, rough)));
  }
  imageStore(uOut, g, cur);
}`;

  // asked by 75_post when it makes the light pass: will the reflections come from here?
  S.want = () => { const r = LR.gpu.renderer; return !!(r && r.isWebGPU && r.compute) && LR.q('gssr') !== '0' && !LR.off.has('mirror') && !LR.off.has('gssr') && (LR.gpu.tier.mirror | 0) > 0; };
  S.U = { tSSR: { value: null } };
  S.init = () => {
    if (S.mTrace) return;
    const R = LR.render; S.uSS = { value: new T.Vector4() }; S.U.tSSR.value = R.black;      // (nothing until the first frame is traced)
    S.mTrace = { name: 'ssr-trace', version: 0, computeShader: traceCS, uniforms: Object.assign(LR.uni(R.FRAME), { tDepth: R.U.tDepth, tG1: R.U.tG1, tHist: R.U.tHistL, uOut: { value: null }, uSS: S.uSS }) };
    S.mResolve = { name: 'ssr-resolve', version: 0, computeShader: resolveCS, uniforms: Object.assign(LR.uni(R.FRAME), { tDepth: R.U.tDepth, tG1: R.U.tG1, tTrace: { value: null }, tPrev: { value: null }, uOut: { value: null }, uSS: S.uSS }) };
    S.on = true;
  };
  const rt = (w, h) => { const t = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); t._wgStorage = true; return t; };
  S.size = (w, h) => {
    if (S.w === w && S.h === h) return; S.w = w; S.h = h;
    for (const t of [S.trace, S.a, S.b]) if (t) t.dispose();
    S.trace = rt(w, h); S.a = rt(w, h); S.b = rt(w, h); S.fresh = true;
  };
  // after the G-buffer and the history's choice (75_post: uHistOk), before the light pass
  S.run = (R) => {
    if (!S.on) return;
    const r = LR.gpu.renderer, hist = R.U.uHistOk.value > 0.5;
    try {
      S.size(R.hdr.width, R.hdr.height);
      const flip = (S.flip = !S.flip), cur = flip ? S.a : S.b, prev = flip ? S.b : S.a;
      S.uSS.value.set(S.w, S.h, hist ? 1 : 0, 0);
      S.mTrace.uniforms.uOut.value = S.trace; r.compute(S.mTrace, [Math.ceil(S.w / 8), Math.ceil(S.h / 8), 1]);
      S.uSS.value.z = hist && !S.fresh ? 1 : 0; S.fresh = false;
      S.mResolve.uniforms.tTrace.value = S.trace.texture; S.mResolve.uniforms.tPrev.value = prev.texture; S.mResolve.uniforms.uOut.value = cur;
      r.compute(S.mResolve, [Math.ceil(S.w / 8), Math.ceil(S.h / 8), 1]);
      S.U.tSSR.value = cur.texture;
    } catch (e) { console.error('GPU reflections off:', e && e.message); S.on = false; S.U.tSSR.value = R.black; }
  };
}
