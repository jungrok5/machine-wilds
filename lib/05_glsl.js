// machine-wilds · 05_glsl — shader chunks shared by every pass, the shared uniform holders, and LR.sh() which
// resolves `//#include name` lines.  All shaders are GLSL ES 3.00 (RawShaderMaterial, glslVersion GLSL3).
{
  const C = (LR.chunk = {});
  // vs: a vertex shader — it gets SH_VS defined, so the chunks can take the one road Direct3D's vertex stage allows
  LR.sh = (src, vs) => { if (vs) src = '#define SH_VS\n' + src; for (let i = 0; i < 6 && src.includes('//#include'); i++) src = src.replace(/^[ \t]*\/\/#include +(\w+)[ \t]*$/gm, (m, n) => { if (!(n in C)) throw new Error('shader chunk not found: ' + n); return C[n]; }); (vs ? LR.shVS : LR.shFS).add(src); return src; };
  LR.shVS = new Set(); LR.shFS = new Set();      // every shader made (check.mjs reads them for what Direct3D cannot compile or leaves undefined)

  // one object per uniform, shared by reference by every material that names it
  const v = (value) => ({ value });
  const U = (LR.U = {
    uTime: v(0), uFrame: v(0), uRes: v(new THREE.Vector4(1, 1, 1, 1)),            // render size x,y and 1/x,1/y
    uCamPos: v(new THREE.Vector3()), uNearFar: v(new THREE.Vector2(0.25, 4000)),
    uViewProj: v(new THREE.Matrix4()), uInvViewProj: v(new THREE.Matrix4()), uPrevViewProj: v(new THREE.Matrix4()), uView: v(new THREE.Matrix4()), uProj: v(new THREE.Matrix4()), uInvProj: v(new THREE.Matrix4()),
    uJitter: v(new THREE.Vector2()),
    uLod: v(0),                                                                    // texture level bias: log2 of the internal scale while the frame is resolved up to a larger canvas (75_post)
    uWx: v(new THREE.Vector4(0, 0, 0, 0)),                                         // wet, puddle, snow cover, season (0 summer … 1 winter)
    uWx2: v(new THREE.Vector4(0, 0, 0, 0)),                                        // rain rate, snowfall rate, lamps on 0..1, lightning flash
    uWind: v(new THREE.Vector4(0.8, 0.6, 0.3, 0)),                                 // dir x, dir z, strength, spare
    uTopo: v(null), uTopoRect: v(new THREE.Vector4(-192, -192, 1 / 384, 1 / 384)), uTopoUnder: v(0),
    uRipple: v((() => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; })()), uRipRect: v(new THREE.Vector4(0, 0, 0, 0)),   // the water's surface (56_ripples, WebGPU): corner, 1 / size, on
    uNoise: v(null), uMatA: v(null), uMatB: v(null),
    uSunDir: v(new THREE.Vector3(0.4, 0.8, 0.3)), uSunCol: v(new THREE.Vector3(8, 7.5, 6.5)),   // the key light (sun or moon) as it reaches the ground
    uSkyAmb: v(new THREE.Vector3(0.6, 0.8, 1.1)), uGroundAmb: v(new THREE.Vector3(0.2, 0.2, 0.15)),
    uFogCol: v(new THREE.Vector3(0.6, 0.7, 0.8)), uFog: v(new THREE.Vector4(0.004, 0.06, 0, 0.35)),   // density at y0, height falloff 1/m, y0, mie g
    uShadowMap: v(null), uShadowZ: v(null), uShadowMat: v([new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()]),
    uShadowInfo: v(new THREE.Vector4(3, 1 / 2048, 1, 1)), uShadowTexel: v(new THREE.Vector3(0.05, 0.15, 0.5)),   // count, 1/size, strength, spare · world metres per texel
    uSee: v(new THREE.Vector4(0, 0, 0, 0)),                                        // the walker's body as the eye behind it looks at it: where, and how much what hides it thins (80_player)
    uCloud: v(new THREE.Vector4(0.45, 0.5, 0, 0)), uCloudOff: v(new THREE.Vector4()),                   // coverage, density, spare, shadow strength · scroll
  });
  LR.uni = (names, extra) => { const o = {}; for (const n of names.split(/[\s,]+/).filter(Boolean)) { if (!(n in U)) throw new Error('no shared uniform ' + n); o[n] = U[n]; } return Object.assign(o, extra || {}); };

  C.head = `precision highp float; precision highp int; precision highp sampler2D; precision mediump sampler2DArray; precision highp sampler2DShadow;
#define PI 3.14159265359
#define TAU 6.28318530718
#define sat(x) clamp(x, 0.0, 1.0)
`;
  C.hash = `
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yzz) * p3.zyx); }
vec3 hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
`;
  C.pack = `
vec2 octEnc(vec3 n){ n /= (abs(n.x) + abs(n.y) + abs(n.z)); vec2 e = n.y >= 0.0 ? n.xz : (1.0 - abs(n.zx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.z >= 0.0 ? 1.0 : -1.0); return e * 0.5 + 0.5; }
vec3 octDec(vec2 e){ e = e * 2.0 - 1.0; vec3 n = vec3(e.x, 1.0 - abs(e.x) - abs(e.y), e.y); float t = max(-n.y, 0.0); n.x += n.x >= 0.0 ? -t : t; n.z += n.z >= 0.0 ? -t : t; return normalize(n); }
`;
  // leaves and trunks between the eye and the walker thin out in a cone about its body (all of what is against the lens), so the player never steers a body they cannot see
  // (after `hash` and `frame`; for what is drawn, not for its shadow)
  C.seethru = `
uniform vec4 uSee;
float inTheWay(vec3 wp){ if (uSee.w < 0.01) return 0.0; vec3 a = uSee.xyz - uCamPos, r = wp - uCamPos; float L = length(a); a /= max(L, 0.01); float t = dot(r, a), k = t / max(L, 0.01);
  if (t < 0.0 || t > L - 0.35) return 0.0; return uSee.w * (1.0 - smoothstep(0.55, 1.0, length(r - a * t) / (0.12 + 1.45 * k + 1.1 * smoothstep(1.8, 0.5, t)))) * smoothstep(L - 0.35, L - 1.1, t); }
bool seeThrough(vec3 wp){ float w = inTheWay(wp); return w > 0.0 && ign(gl_FragCoord.xy + mod(uFrame, 16.0) * vec2(4.73, 1.91)) < w * 1.02; }
`;
  // frame uniforms every pass can name
  C.frame = `
uniform float uTime; uniform float uFrame; uniform vec4 uRes; uniform vec3 uCamPos; uniform vec2 uNearFar; uniform float uLod;
#define LODK exp2(uLod)
uniform mat4 uViewProj, uInvViewProj, uPrevViewProj, uView, uProj, uInvProj;
uniform vec4 uWx, uWx2, uWind; uniform sampler2D uNoise;
// how much of a ripple of wavelength wl (in its layer's units scaled to metres) a pixel can hold: a ring a few cm across
// drawn where a pixel spans more than half of it beats against the pixel grid, and far wet paving showed rows of chevrons
float pxFoot(vec3 wp, vec3 Ng){ vec3 v = uCamPos - wp; float d = length(v); return d * uRes.w * 1.3 / max(abs(dot(v / d, Ng)), 0.12); }      // metres one pixel spans on a surface
float rippleKeep(vec3 wp, vec3 Ng, float wl){ return 1.0 - smoothstep(0.25 * wl, 0.55 * wl, pxFoot(wp, Ng)); }
float viewZ(float d){ return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
vec3 worldAt(vec2 uv, float d){ vec4 p = uInvViewProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
// where the land's painted layers are read (35_terrain's splat, 0.5 m): a way's side, a drift of leaves, a patch of grass
// are painted as smooth curves, and read where they lie they were ruled edges and polygons underfoot.  Read a metre or two
// off by a noise of three sizes, an edge wanders round clods and tufts.  The land and the grass both read it so: the
// blades stand where the ground under them is drawn as turf.
vec2 landWarp(vec2 xz){ vec4 a = textureLod(uNoise, xz * 0.093 + 0.17, 0.0), b = textureLod(uNoise, mat2(0.8, -0.6, 0.6, 0.8) * xz * 0.41 + 0.29, 0.0), c = textureLod(uNoise, mat2(0.38, 0.92, -0.92, 0.38) * xz * 1.7 + 0.53, 0.0);      // (the finer two turned: square to the world and four to one apart, their tiles lined up into a lattice)
  return (a.rg - 0.5) * 5.0 + (b.ba - 0.5) * 1.6 + (c.rg - 0.5) * 0.5; }
`;
  // wind: one travelling gust field shared by grass, leaves, cloth, smoke
  C.wind = `
float gustAt(vec2 xz, float t){
  vec2 d = uWind.xy, p = vec2(-d.y, d.x);
  float a = dot(xz, d), b = dot(xz, p);
  float g = sin(a * 0.043 - t * 0.85 + sin(b * 0.031 + t * 0.11) * 2.1) * 0.5 + 0.5;
  float h = sin(a * 0.17 - t * 1.9 + b * 0.07) * 0.5 + 0.5;
  return (g * g * 0.75 + h * 0.25) * (0.35 + uWind.z) ;
}
`;
  // G-buffer: three RGBA8 targets.  o0 rgb sqrt(albedo), a ao · o1 rgb normal (octahedral, 12 bits each), a roughness · o2 metal, translucency, emissive, snow
  C.gout = `
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 o2;
vec3 nrmPack(vec3 n){ vec2 e = floor(octEnc(n) * 4095.0 + 0.5); float xh = floor(e.x / 16.0), xl = e.x - xh * 16.0, yh = floor(e.y / 256.0), yl = e.y - yh * 256.0; return vec3(xh, xl * 16.0 + yh, yl) / 255.0; }
// geometric specular anti-aliasing (Tokuyoshi & Kaplanyan): a normal that turns a lot inside one pixel widens the highlight
// as much.  Wet asphalt at roughness 0.1 over its scan's normal map fell as rows of chevrons, the sky's glint sampled
// between grains; roughness is perceptual (GGX alpha = r squared).  Call it where control flow is uniform (derivatives).
float specAA(vec3 N, float r){ vec3 a = dFdx(N), b = dFdy(N); float k = min(0.5 * (dot(a, a) + dot(b, b)), 0.18); return sqrt(sqrt(min(r * r * r * r + k, 1.0))); }
void writeG(vec3 albedo, float ao, vec3 N, float rough, float metal, float trans, float emis, float snow){
  o0 = vec4(sqrt(sat(albedo)), ao); o1 = vec4(nrmPack(N), rough); o2 = vec4(metal, trans, sqrt(sat(emis / 64.0)), snow);
}
`;
  C.gin = `
vec3 nrmUnpack(vec3 c){ c = floor(c * 255.0 + 0.5); float xl = floor(c.g / 16.0), yh = c.g - xl * 16.0; return octDec(vec2(c.r * 16.0 + xl, yh * 256.0 + c.b) / 4095.0); }
`;
  // material arrays + the per-pixel tangent frame
  C.mats = `
uniform mediump sampler2DArray uMatA, uMatB;      // A: albedo (gamma 2) + height · B: normal xy, roughness, ao
mat3 cotFrame(vec3 N, vec3 p, vec2 uv){
  vec3 dp1 = dFdx(p), dp2 = dFdy(p); vec2 du1 = dFdx(uv), du2 = dFdy(uv);
  vec3 dp2p = cross(dp2, N), dp1p = cross(N, dp1);
  vec3 T = dp2p * du1.x + dp1p * du2.x, B = dp2p * du1.y + dp1p * du2.y;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  return mat3(T * inv, B * inv, N);
}
vec3 nrmDec(vec2 xy){ xy = xy * 2.0 - 1.0; return vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.0))); }
`;
  // the water's surface as it moves (56_ripples, WebGPU only): its slope at a point, fading out at the field's edge; nothing on WebGL 2
  C.ripple = `
uniform sampler2D uRipple; uniform vec4 uRipRect;
vec2 rippleSlope(vec2 xz){
  if (uRipRect.w < 0.5) return vec2(0.0);
  vec2 uv = (xz - uRipRect.xy) * uRipRect.z, e = min(uv, 1.0 - uv); if (min(e.x, e.y) <= 0.0) return vec2(0.0);
  return textureLod(uRipple, uv, 0.0).zw * smoothstep(0.0, 0.08, min(e.x, e.y));
}
`;
  // weather on a surface: dampness and puddles from rain, snow cover from winter; both only where the sky is open above
  C.weather = `
uniform sampler2D uTopo; uniform vec4 uTopoRect;
#ifdef RIPPLE
//#include ripple
#endif
float skyOpen(vec3 wp){
  vec2 uv = (wp.xz - uTopoRect.xy) * uTopoRect.zw;
  float h = textureLod(uTopo, uv, 0.0).r;
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return mix(1.0, smoothstep(1.1, 0.25, h - wp.y), inside);
}
vec2 rippleLayer(vec2 p, float t){
  vec2 ip = floor(p), fp = fract(p), acc = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)); vec3 r = hash32(ip + o);
    vec2 c = o + r.xy - fp; float d = length(c), tt = fract(t * (0.7 + r.z * 0.6) + r.z * 7.0);
    float ring = sin(46.0 * (d - tt * 0.8)) * smoothstep(0.0, 0.08, tt) * (1.0 - tt) * (1.0 - tt) * smoothstep(0.11, 0.0, abs(d - tt * 0.8));
    acc += c / max(d, 1e-4) * ring;
  }
  return acc;
}
// albedo/N/rough/ao are changed in place.  h: material height 0..1, Ng: geometric normal, por: porosity 0..1 (how much it darkens),
// pud: can hold puddles 0..1, stick: how much snow stays 0..1.  returns the snow mask.
float applyWeather(inout vec3 albedo, inout vec3 N, inout float rough, inout float ao, float h, vec3 wp, vec3 Ng, float por, float pud, float stick){
  float wet = uWx.x, snowAmt = uWx.z, snow = 0.0, dbgP = 0.0;
  if (wet + snowAmt + uWx.y < 0.002) return 0.0;
  float open = skyOpen(wp);
  vec4 nz = texture(uNoise, wp.xz * 0.043); float nzf = texture(uNoise, wp.xz * 0.113 + 0.31).b;
  if (wet + uWx.y > 0.002) {
    float w = wet * mix(0.3, 1.0, open) * (1.0 - snowAmt * 0.6);
    float soak = w * por;
    albedo *= mix(1.0, 0.52, soak);
    rough = mix(rough, max(0.08, rough * mix(0.34, 0.74, por * por)), w);
    if (pud > 0.01 && Ng.y > 0.85 && uWx.y > 0.01) {
      // a floor that holds pools carries a film between them as well: darker, and smooth enough to throw back the grey sky and what stands
      // on it, in broad patches as the floor drains (paving in the rain was as matt as in the sun, only a shade darker)
      { float grain = h * smoothstep(0.02, 0.002, pxFoot(wp, Ng)), film = w * uWx.y * min(pud, 1.0) * open * smoothstep(0.85, 0.97, Ng.y) * smoothstep(0.72, 0.40, nz.b * 0.7 + nzf * 0.3 + grain * 0.15);      // (the grain only where a pixel sees it: far off it beat into rows)
        albedo *= mix(1.0, 0.42, film); rough = mix(rough, 0.13 + 0.12 * grain, film * 0.92); N = normalize(mix(N, Ng, film * mix(0.98, 0.8, smoothstep(0.02, 0.002, pxFoot(wp, Ng))))); ao = mix(ao, 1.0, film * 0.5); }
      // where water stands: the low places of two fields of noise, one metres across and one a stride across.  On the wide
      // field alone a whole square lay under one sheet (a flood, and the next square dry); with the finer one laid in, the
      // pools are one to four metres, about a fifth of open paving when full, stone tops standing out along their edges
      float lvl = uWx.y * 0.737 - h * 0.55 - (nz.r * 0.55 + nzf * 0.45) + (nz.g - 0.5) * 0.14 + max(pud - 1.0, 0.0) * 0.4;      // (pud over 1: a floor that holds more than land does — a deck with no way off it)
      // (water runs in under what stands on the floor: cut off where the rain is, a pool ended in a ruled line beside a tyre)
      float pool = open; if (open < 0.98) pool = max(open, 0.25 * (skyOpen(wp + vec3(0.9, 0.0, 0.0)) + skyOpen(wp - vec3(0.9, 0.0, 0.0)) + skyOpen(wp + vec3(0.0, 0.0, 0.9)) + skyOpen(wp - vec3(0.0, 0.0, 0.9))));
      // the water line on the stone's own relief: sharp up close (stone tops out of the water), and wider as a pixel spans
      // more of that relief: a hard line on asphalt's millimetre grain, seen a few metres off, fell as rows of chevrons
      float p = smoothstep(0.0, 0.05 + 0.3 * smoothstep(0.002, 0.02, pxFoot(wp, Ng)), lvl) * min(pud, 1.0) * pool * smoothstep(0.85, 0.97, Ng.y);
      dbgP = p;
      if (p > 0.0) {
        vec2 rp = vec2(0.0);
        if (uWx2.x > 0.02) { float k1 = rippleKeep(wp, Ng, 0.06), k2 = rippleKeep(wp, Ng, 0.033);
          if (k1 > 0.0) rp = (rippleLayer(wp.xz * 2.3, uTime * 1.1) * k1 + (k2 > 0.0 ? rippleLayer(wp.xz * 4.1 + 7.7, uTime * 1.35) * 0.6 * k2 : vec2(0.0))) * 0.07 * uWx2.x * open; }
#ifdef RIPPLE
        rp -= rippleSlope(wp.xz) * (RIP_GAIN / 0.35);      // a foot in the puddle: its rings (56_ripples), as strong as on the tarn (at 3.6 the sky they mirror hid them)
#endif
        vec3 flatN = normalize(vec3(rp.x, 1.0, rp.y));
        N = normalize(mix(N, flatN, p)); rough = mix(rough, 0.035, p); albedo *= mix(1.0, 0.45, p); ao = mix(ao, 1.0, p * 0.7);
      }
    }
  }
  if (snowAmt > 0.002 && stick > 0.0) {
    float up = N.y * 0.65 + Ng.y * 0.35;
    float cover = snowAmt * open * stick;
    float m = cover * 1.6 + (up - 0.62) * 2.4 - (1.0 - cover) * (h * 0.9 + nz.b * 0.45) - 0.5 + (nz.a - 0.5) * 0.3;
    snow = smoothstep(0.0, 0.32, m) * smoothstep(0.05, 0.3, up);
    if (snow > 0.0) {
      vec4 sa = texture(uMatA, vec3(wp.xz * 0.61 + wp.y * 0.37, float(SNOW_LAYER)));
      vec4 sb = texture(uMatB, vec3(wp.xz * 0.61 + wp.y * 0.37, float(SNOW_LAYER)));
      vec3 sn = nrmDec(sb.xy);
      vec4 dr = texture(uNoise, wp.xz * 0.19 + 0.3), dr2 = texture(uNoise, wp.xz * 0.045 + 0.7);                  // drifts: snow is never a flat sheet
      vec3 Ns = normalize(mix(Ng, vec3(0.0, 1.0, 0.0), 0.35) + vec3(sn.x, 0.0, sn.y) * 0.9 + vec3(dr.r - 0.5, 0.0, dr.g - 0.5) * 0.5 + vec3(dr2.b - 0.5, 0.0, dr2.a - 0.5) * 0.35);
      albedo = mix(albedo, sa.rgb * sa.rgb * (0.90 + 0.12 * dr2.r), snow); N = normalize(mix(N, Ns, snow * 0.9));
      rough = mix(rough, sb.z, snow); ao = mix(ao, max(ao, 0.92), snow);
    }
  }
  // ?ripdbg=1 (WebGPU): red the water's slope, green where a puddle stands, blue the field's square — where to look for rings
#if defined(RIPPLE) && defined(RIPDBG)
  { vec2 uvd = (wp.xz - uRipRect.xy) * uRipRect.z; albedo = vec3(length(rippleSlope(wp.xz)) * 10.0, dbgP, step(0.0, min(uvd.x, uvd.y)) * step(max(uvd.x, uvd.y), 1.0) * 0.2); N = Ng; rough = 1.0; }
#endif
  return snow;
}
// the relief of a height field g = dH/d(uv) (metres of height a metre) laid on a surface whose uv move with the pixel by ux, uy
vec3 reliefN(vec3 N, vec2 g, vec2 ux, vec2 uy, vec3 sx, vec3 sy){ vec3 r1 = cross(sy, N), r2 = cross(N, sx); float det = dot(sx, r1); return normalize(abs(det) * N + 1e-12 * N - sign(det) * (dot(g, ux) * r1 + dot(g, uy) * r2)); }
#ifndef WEAR_LOW
// rain on what does not lie flat: q, n — the point and its normal in the thing's own space (its rest pose for a machine), wp, Ng — in
// the world.  Beads sit on whatever does not drink the water (paint, iron, glass, wet stone hardly): each its own size, some pick up
// and go.  On a standing face it runs: threads that wander, a heavy head and a thin tail.  What drinks shows it as dark tongues from
// above.  Each part is gone before it is as fine as the pixels (it would glitter), and nothing of it is under a roof
// (asked for a step out from a standing face: over the wall's own line the map of what is above has the wall itself).
void rainSkin(inout vec3 albedo, inout vec3 N, inout float rough, vec3 q, vec3 n, vec3 wp, vec3 Ng, float por){
  vec3 dx = dFdx(q), dy = dFdy(q), sx = dFdx(wp), sy = dFdy(wp), an = abs(n); float own = skyOpen(wp), open = max(own, skyOpen(wp + vec3(Ng.x, 0.0, Ng.z) * 0.8)), wet = uWx.x * open * (1.0 - uWx.z), rain = uWx2.x * open; if (wet < 0.02) return;
  bool flat3 = an.y > an.x && an.y > an.z, xw = an.x > an.z; vec2 uv = flat3 ? q.xz : xw ? q.zy : q.xy, ux = flat3 ? dx.xz : xw ? dx.zy : dx.xy, uy = flat3 ? dy.xz : xw ? dy.zy : dy.xy;
  float px = max(length(ux), length(uy)), keep = 1.0 - por, stand = 1.0 - smoothstep(0.55, 0.85, an.y), under = smoothstep(-0.2, -0.6, n.y), film = 0.0; vec2 g = vec2(0.0);
  // the tongues down a wall, a hand to a stride wide, long: under a grey sky, with only trees to mirror, it is the darker colour
  // that says wet, on weathered paint as on concrete
  // (their sides wander and fray and they run out at their own heights: straight ones on a low wall were strips of paper pasted on it)
  if (stand > 0.0) { vec2 w = (textureLod(uNoise, uv * vec2(0.55, 0.31) + 0.13, 0.0).rg - 0.5) * vec2(0.55, 1.6) + (textureLod(uNoise, uv * vec2(2.3, 0.9) + 0.77, 0.0).ba - 0.5) * vec2(0.16, 0.3), u = uv + w;
    float t = textureLod(uNoise, vec2(u.x * 0.37 + 0.17, u.y * 0.043 + 0.4), 0.0).r * 0.44 + textureLod(uNoise, vec2(u.x * 1.3 + 0.61, u.y * 0.11), 0.0).g * 0.34 + textureLod(uNoise, u * vec2(3.7, 0.8) + 0.4, 0.0).b * 0.22; t = smoothstep(0.45, 0.555, t);
    float k = stand * wet, dry = (1.0 - t) * k; albedo *= mix(1.0, 1.0 / mix(1.0, 0.52, uWx.x * mix(0.3, 1.0, own) * por), k * 0.85);      /* (what drinks was darkened all over by applyWeather: a standing face is dry between the runs) */
    albedo *= mix(vec3(1.0), vec3(0.5, 0.52, 0.54) + 0.2 * albedo, mix(t, t * 0.65 + 0.35, keep) * k); rough = mix(rough, min(1.0, rough * 1.5), dry * por * 0.8); }
  // what does not drink is never evenly wet: the film pulls together into sheets, smooth as glass, and leaves beaded ground
  // between them, dull as breath on a window.  Lying, the sheets are pools a hand across; standing, they hang down and slide
  // (turned, and pushed about by a field ten metres wide: laid square at half a metre a tile it ran down the bridge's deck as evenly spaced dark lanes)
  { vec2 lw = textureLod(uNoise, uv * 0.093 + 0.37, 0.0).rg - 0.5, ur = vec2(uv.x * 0.8 - uv.y * 0.6, uv.x * 0.6 + uv.y * 0.8); vec2 a = flat3 ? ur * 0.39 + lw * 1.3 : vec2(uv.x * 0.83 + lw.x * 1.4, uv.y * 0.19 + lw.y * 0.5 + uTime * 0.03 * uWx2.x), b2 = flat3 ? ur.yx * vec2(2.3, -2.3) + lw * 2.1 : vec2(uv.x * 4.7 + lw.x * 2.0, uv.y * 0.8 + uTime * 0.12 * uWx2.x);
    float f = textureLod(uNoise, a + 0.21, 0.0).b * 0.62 + textureLod(uNoise, b2 + 0.57, 0.0).r * 0.38 * smoothstep(0.02, 0.006, px) + 0.19 * smoothstep(0.006, 0.02, px), t = smoothstep(0.47, 0.535, f), k = keep * wet * (1.0 - under);
    rough = mix(rough, mix(max(rough, 0.4), 0.07, t), k * 0.9); N = normalize(mix(N, Ng, t * k * 0.6)); albedo *= 1.0 - (flat3 ? 0.36 : 0.22) * t * k; g += (flat3 ? vec2(0.0) : vec2((textureLod(uNoise, b2 + 0.6, 0.0).r - textureLod(uNoise, b2 + 0.54, 0.0).r) * 1.6, 0.0)) * t * k; film = max(film, 0.6 * t * k * stand); }
  // threads
  float fr = smoothstep(0.0095, 0.005, px) * stand * rain * mix(0.35, 1.0, keep);
  if (fr > 0.0) for (int i = 0; i < 2; i++) { float w = i == 0 ? 0.13 : 0.071, off = float(i) * 3.7, wob = (textureLod(uNoise, vec2(uv.x * 0.6 + off, uv.y * 0.9), 0.0).b - 0.5) * 0.07, c = (uv.x + wob) / w + off, id = floor(c), r1 = hash11(id * 1.37 + off + 0.5), r2 = hash11(id * 3.71 + off);
      if (r2 < 0.4) continue; float v = 0.18 + 0.5 * r1, run = fract(uv.y * (0.5 + 0.4 * r2) + uTime * v + r1 * 7.0), x = (fract(c) - 0.5 - (r1 - 0.5) * 0.5) * w, hw = max(mix(0.004, 0.0085, smoothstep(0.86, 0.985, 1.0 - run) * smoothstep(0.0, 0.012, run)) * (0.8 + 0.5 * r2), px * 1.1), k = x / hw; if (abs(k) > 1.0) continue;
      float a = (1.0 - k * k) * smoothstep(0.8, 0.2, run) * fr; g.x += -1.5 * k * a; film = max(film, a); }
  // beads
  float fb = smoothstep(0.0032, 0.0012, px) * wet * keep * (1.0 - under);
  if (fb > 0.0) for (int i = 0; i < 2; i++) { float s = i == 0 ? 0.017 : 0.0085; vec2 c = uv / s + float(i) * 5.3; if (!flat3) c.y += (textureLod(uNoise, vec2(floor(c.x) * 0.137, 0.3), 0.0).r) * 9.0; vec2 id = floor(c); vec3 r = hash32(id + float(i) * 17.0); if (r.z < (i == 0 ? 0.5 : 0.35)) continue;
      float life = fract(uTime * 0.05 * (0.4 + r.x) + r.y * 9.0), rad = (0.16 + 0.3 * r.z * r.z) * smoothstep(0.0, 0.5, life) * smoothstep(1.0, 0.96, life); vec2 d = fract(c) - 0.5 - (r.xy - 0.5) * 0.4; if (stand > 0.5) d.y *= d.y > 0.0 ? 0.8 : 1.15; float l = length(d); if (l >= rad || rad < 0.02) continue;
      float k = l / rad, a = smoothstep(1.0, 0.75, k) * fb; g += -(d / rad) * 1.25 * a; film = max(film, a); }
  if (film > 0.0) { N = reliefN(N, g, ux, uy, sx, sy); rough = mix(rough, 0.07, film); albedo *= 1.0 - 0.3 * film; }
}
#endif
`;
  // what every shadow pass writes beside the depth buffer: the same depth in two bytes, so the lighting pass can read
  // how far the thing that throws a shadow is from what it falls on (a depth texture set up for comparison cannot be read)
  LR.SHADOW_OUT = 'float zq = gl_FragCoord.z * 255.0; o = vec4(floor(zq) / 255.0, fract(zq), 0.0, 1.0);';
  // cascaded shadows from one atlas (cascades side by side), percentage-closer filtered on a rotated disc.
  // With PCSS defined (the lighting pass, medium tier up) the disc grows with the distance between the thing and its
  // shadow: sharp where a post meets the ground, soft where a crown's shade lands twelve metres below it.
  C.shadow = `
uniform highp sampler2DShadow uShadowMap; uniform mat4 uShadowMat[3]; uniform vec4 uShadowInfo; uniform vec3 uShadowTexel;
const vec2 SH_DISC[8] = vec2[8](vec2(-0.613, 0.354), vec2(0.221, -0.722), vec2(0.787, 0.290), vec2(-0.274, -0.268), vec2(-0.090, 0.887), vec2(0.596, -0.386), vec2(-0.880, -0.343), vec2(0.176, 0.213));
// One road for every stage: textureGrad with zero gradients. ANGLE (Chrome on Windows, Direct3D 11) writes a compare on a
// shadow sampler as SampleCmp for texture() in a pixel shader and for textureLod anywhere — a pixel-stage instruction that takes
// derivatives: refused outright in a vertex shader ("X4532: cannot map expression to vs_5_0", the 2019 iMac's lost context),
// and undefined inside the cascade / tap / fog-march loops of a pixel shader ("X3595: gradient instruction used in a loop with
// varying iteration"). textureGrad is written SampleCmpLevelZero: level 0, no derivatives, legal in both stages
// (ANGLE TextureFunctionHLSL.cpp; LESSONS 2026-12-05). The shadow map has one level, so nothing else changes.
float shadowTap(vec3 sc, float ci){ return textureGrad(uShadowMap, vec3((sc.x + ci) / uShadowInfo.x, sc.y, sc.z), vec2(0.0), vec2(0.0)); }
#ifdef PCSS
uniform highp sampler2D uShadowZ;
float shadowZ(vec2 uv, float ci){ vec2 t = texelFetch(uShadowZ, ivec2(vec2((uv.x + ci) / uShadowInfo.x, uv.y) * vec2(textureSize(uShadowZ, 0))), 0).rg; return t.r + t.g / 255.0; }
#endif
// returns light visibility 0..1.  rnd: per-pixel noise 0..1.  taps: 1..8
float shadowAt(vec3 wp, vec3 N, float NoL, float rnd, int taps){
  if (uShadowInfo.z < 0.01) return 1.0;
  int n = int(uShadowInfo.x); float vis = 1.0;
  for (int i = 0; i < 3; i++) {
    if (i >= n) break;
    float tex = uShadowTexel[i];
    vec3 p = wp + N * tex * (1.2 + 2.2 * (1.0 - sat(NoL)));
    vec3 sc = (uShadowMat[i] * vec4(p, 1.0)).xyz;
    vec2 e = min(sc.xy, 1.0 - sc.xy); float edge = min(e.x, e.y);
    float band = 0.06;
    if (edge > 0.004 + band * rnd * (i < n - 1 ? 1.0 : 0.0) && sc.z < 1.0 && sc.z > 0.0) {
      float ang = rnd * TAU, ca = cos(ang), sa = sin(ang); mat2 R = mat2(ca, sa, -sa, ca);
      float rad = (i == 0 ? 1.9 : 1.5) * uShadowInfo.y; float s = 0.0;
#ifdef PCSS
      // a wide disc on a surface that leans from the light would find the surface itself in its own way: each tap is
      // compared at the depth the surface has there (its plane, from the normal), by at most 30 cm
      mat4 SM = uShadowMat[i]; vec3 gx = vec3(SM[0][0], SM[1][0], SM[2][0]), gy = vec3(SM[0][1], SM[1][1], SM[2][1]), gz = vec3(SM[0][2], SM[1][2], SM[2][2]);
      vec3 du = cross(gy, N), dv = cross(gx, N); float ku = dot(gx, du), kv = dot(gy, dv); vec2 dzd = vec2(abs(ku) > 1e-12 ? dot(gz, du) / ku : 0.0, abs(kv) > 1e-12 ? dot(gz, dv) / kv : 0.0); const float ZL = 0.3 / 840.0;
      { float lim = min(PCSS_WIDTH / tex, 30.0), zs = 0.0, nb = 0.0;                        // the widest disc, in texels of this cascade
        if (lim > 2.2) {
          for (int k = 0; k < 6; k++) { vec2 o = R * SH_DISC[k] * lim * uShadowInfo.y; float zb = shadowZ(clamp(sc.xy + o, 0.002, 0.998), float(i)); if (zb < sc.z + clamp(dot(o, dzd), -ZL, ZL) - 6e-5) { zs += zb; nb += 1.0; } }
          if (nb > 0.5) rad = clamp((sc.z - zs / nb) * 840.0 * PCSS_ANGLE / tex, 1.5, lim) * uShadowInfo.y; } }
      for (int k = 0; k < PCSS_TAPS; k++) { float fk = float(k) + 0.5, rr = sqrt(fk / float(PCSS_TAPS)), th = fk * 2.39996; vec2 o = R * vec2(cos(th), sin(th)) * rr * rad; s += shadowTap(vec3(clamp(sc.xy + o, 0.002, 0.998), sc.z + clamp(dot(o, dzd), -ZL, ZL)), float(i)); }
      vis = s / float(PCSS_TAPS);
#else
      for (int k = 0; k < 8; k++) { if (k >= taps) break; vec2 o = R * SH_DISC[k] * rad; s += shadowTap(vec3(clamp(sc.xy + o, 0.002, 0.998), sc.z), float(i)); }
      vis = s / float(taps);
#endif
      if (i == n - 1) vis = mix(vis, 1.0, smoothstep(0.08, 0.0, edge));
      break;
    }
  }
  return mix(1.0, vis, uShadowInfo.z);
}
`;
  // cloud shadow on the ground and height fog — shared by lighting, air and forward passes
  C.air = `
uniform vec3 uFogCol; uniform vec4 uFog; uniform vec3 uSunDir, uSunCol, uSkyAmb, uGroundAmb; uniform vec4 uCloud, uCloudOff;
float cloudField(vec2 p){
  vec4 a = textureLod(uNoise, p * 0.00011 + uCloudOff.xy, 0.0), b = textureLod(uNoise, p * 0.00037 + uCloudOff.zw, 0.0);
  float d = a.r * 0.62 + b.g * 0.28 + b.b * 0.1;
  return smoothstep(1.0 - uCloud.x - 0.18, 1.0 - uCloud.x + 0.22, d);
}
float cloudShadow(vec3 wp){
  if (uCloud.w < 0.01) return 1.0;
  vec2 p = wp.xz + uSunDir.xz * ((1500.0 - wp.y) / max(uSunDir.y, 0.08));
  return 1.0 - cloudField(p) * uCloud.w;
}
// optical depth of the height fog along a ray from the eye: closed form
float fogDepth(vec3 ro, vec3 rd, float t){
  float k = uFog.y, a = uFog.x * exp(-k * (ro.y - uFog.z));
  float ky = k * rd.y; float f = abs(ky) < 1e-4 ? t : (1.0 - exp(-ky * t)) / ky;
  return a * f;
}
`;
  // the big triangle
  C.fsvs = `in vec3 position; out vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
}
