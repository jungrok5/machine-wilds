// machine-wilds · 75_post — the frame after the G-buffer: ambient occlusion from depth, air (height fog with the sun's
// shafts marched through the shadow cascades), the lighting pass, see-through things, temporal anti-aliasing that also
// upsamples a smaller internal picture, bloom, eye adaptation, and the grade onto the canvas.
{
  const T = THREE, U = LR.U, R = LR.render, FRAME = R.FRAME;
  const v = (value) => ({ value }), MAXL = 24, MAXP = 12;
  const PU = (R.U = {
    uSkyC: v(0), tG0: v(null), tG1: v(null), tG2: v(null), tDepth: v(null), tAO: v(null), tAir: v(null), tGI: v(null), uBounce: v(1), tHistL: v(null), tHDR: v(null), tCur: v(null), tFocus: v(null), uDof: v(new T.Vector4(0, 8, 0, 0)), tHist: v(null), tCopy: v(null), tBloom: v(null), tAdapt: v(null),
    uHalf: v(new T.Vector4(1, 1, 1, 1)), uOut: v(new T.Vector4(1, 1, 1, 1)), uScout: v(new T.Vector4(0, 0, 0, 0)), uJit: v(new T.Vector2()), uUp: v(new T.Vector3(1, 1, 0)), uEnvMips: v(7),
    tCanopy: v(null), uCanopyRect: v(new T.Vector4(-256, -256, 1 / 512, 1 / 512)), uCanopy: v(new T.Vector4(0, 0, 0, 0)), uSplit: v(new T.Vector4(0.3, 0.5, 0.5, 0)),
    uLightPos: v(Array.from({ length: MAXL }, () => new T.Vector4())), uLightCol: v(Array.from({ length: MAXL }, () => new T.Vector4())), uLightBnc: v(Array.from({ length: MAXL }, () => new T.Vector4())), uLightN: v(0), uRainLN: v(0),
    // lamps that move (a machine's eyes and search lights): where, how far · which way, the cosine of the cone's half angle (2: no cone) · colour, how much spills every way
    uLampPos: v(Array.from({ length: MAXP }, () => new T.Vector4())), uLampDir: v(Array.from({ length: MAXP }, () => new T.Vector4())), uLampCol: v(Array.from({ length: MAXP }, () => new T.Vector4())), uLampN: v(0),
    uExposure: v(0.3), uKey: v(0.18), uGrade: v(new T.Vector4(1, 1, 0.3, 0.02)), uTintG: v(new T.Vector3(1, 1, 1)), uLiftG: v(new T.Vector3(0, 0, 0)), uBloomMix: v(0.06), uFill: v(0.62), uAirGlow: v(new T.Vector4(0.5, 0.62, 0.8, 0)), uShaft: v(1), uHistOk: v(0), uSharp: v(0.4), uBlend: v(0.1), uDt: v(0.016),
    // lightning as a light with a place (R.gatherFlash): where the strongest flash is and how strong · its colour · gains: surfaces, sky, air, rain
    uFlashP: v(new T.Vector4(0, 1e4, 0, 0)), uFlashC: v(new T.Vector3(0.62, 0.7, 1.0)), uFlashK: v(new T.Vector4(0.4, 0.15, 0.1, 0.15)),
    // the grade's floor: black point (linear, before the display gamma), how far adaptation may lift the picture · a cool fill from the zenith into the shade (rgb, a: on)
    uBlack: v(new T.Vector4(0.0, 2.2, 0, 0)), uZenFill: v(new T.Vector4(0, 0, 0, 0)),
    // the shutter (films): x on, y shutter as a part of the frame, z the most it may smear in canvas pixels, w taps
    uMBlur: v(new T.Vector4(0, 0.5, 24, 10)), tMBSrc: v(null),
    // the far air (aerial perspective): x extinction a metre at sea level, y its scale height, z where it starts (m), w how much
    uAerial: v(new T.Vector4(1.6e-4, 1400, 500, 1)),
    // a searchlight from the sky (LR.searchBeam): where, the cosine of its half angle · which way, how strong · gains: air, ground
    // shadows of the machines in their own beams (R.beamShadows): up to two lamps a frame, each a small depth map seen from the
    // lamp along its beam — which lamp (index into uLampPos, −1: none) · world → map · near, far of each · a texel
    tBeam: v(null), uBeamMat: v([new T.Matrix4(), new T.Matrix4()]), uBeamIdx: v(new T.Vector4(-1, -1, 1 / 384, 0)), uBeamNF: v(new T.Vector4(1, 100, 1, 100)),
    // the near lights' shadows (R.pointShadows) share that texture: an atlas whose bottom row holds the two beam maps and the rest
    // six faces of a cube for each of the nearest lamps and fires — x a beam map's side, y a face's side (shares of the atlas),
    // z the face's guard (its view reaches a little past 90°, so a filtered tap at the edge stays in its own tile), w a face's texel
    uShAt: v(new T.Vector4(0.5, 0.125, 1, 1 / 128)),
    uSearchP: v(new T.Vector4(0, 0, 0, 1)), uSearchD: v(new T.Vector4(0, -1, 0, 0)), uSearchK: v(new T.Vector2(0.8, 0.8)),
  });
  const SKY = () => LR.sky.U;
  const AIRU = 'uFogCol uFog uSunDir uSunCol uSkyAmb uGroundAmb uCloud uCloudOff';
  const SHU = 'uShadowMap uShadowMat uShadowInfo uShadowTexel';

  LR.chunk.shadowfast = `
float shadowFast(vec3 wp){
  if (uShadowInfo.z < 0.01) return 1.0; int n = int(uShadowInfo.x);
  for (int i = 0; i < 3; i++) { if (i >= n) break; vec3 sc = (uShadowMat[i] * vec4(wp, 1.0)).xyz; vec2 e = min(sc.xy, 1.0 - sc.xy); if (min(e.x, e.y) > 0.01 && sc.z < 1.0 && sc.z > 0.0) return shadowTap(sc, float(i)); }
  return 1.0;
}`;
  LR.chunk.canopy = `
uniform sampler2D tCanopy; uniform vec4 uCanopyRect; uniform vec4 uCanopy;         // shade under crowns, extra mist under crowns
float canopyAt(vec3 p){ return textureLod(tCanopy, (p.xz - uCanopyRect.xy) * uCanopyRect.zw, 0.0).r * (1.0 - smoothstep(5.0, 13.0, p.y - uFog.z)); }
`;
  // the beam shadow test: 1 lit … 0 behind a machine, as seen from lamp slot k; four hardware-filtered taps (a soft edge),
  // each through textureGrad (SampleCmpLevelZero under Direct3D: see shadowTap)
  LR.chunk.beamsh = `
uniform highp sampler2DShadow tBeam; uniform mat4 uBeamMat[2]; uniform vec4 uBeamIdx, uBeamNF, uShAt;
int beamSlot(int i){ return i == int(uBeamIdx.x) ? 0 : i == int(uBeamIdx.y) ? 1 : -1; }
float beamVis(int k, vec3 wp){
  vec4 c = uBeamMat[k] * vec4(wp, 1.0); if (c.w <= 0.0) return 1.0; vec2 q = c.xy / c.w; if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return 1.0;${LR.q && LR.q('beamdbg') === '1' ? ' return 0.0;' : ''}      // (?beamdbg=1: everything the map covers in shadow — to see which lamps have one)
  float n = k == 0 ? uBeamNF.x : uBeamNF.z, f = k == 0 ? uBeamNF.y : uBeamNF.w, z = max(c.w - (0.15 + 0.01 * c.w), n * 1.001), ref = ${LR.q && LR.q('beamdbg') === '2' ? '0.99999' : 'f * (z - n) / (z * (f - n))'}, o = uBeamIdx.z * 1.25, s = 0.0;      // (?beamdbg=2: anything in the map shadows, however far)
  // both maps share one texture (map k in its half, side by side): a WebGPU stage reads sixteen textures at most
  float hx = float(k) * uShAt.x; vec2 sc = vec2(uShAt.x);
  s = textureGrad(tBeam, vec3(vec2(hx, 0.0) + (q + vec2(-o, -o)) * sc, ref), vec2(0.0), vec2(0.0)) + textureGrad(tBeam, vec3(vec2(hx, 0.0) + (q + vec2(o, -o)) * sc, ref), vec2(0.0), vec2(0.0))
    + textureGrad(tBeam, vec3(vec2(hx, 0.0) + (q + vec2(-o, o)) * sc, ref), vec2(0.0), vec2(0.0)) + textureGrad(tBeam, vec3(vec2(hx, 0.0) + (q + vec2(o, o)) * sc, ref), vec2(0.0), vec2(0.0));
  return s * 0.25;
}
// a near light's shadow: L from the light to the point, slot its place in the atlas, far its reach.  The face is the axis L
// runs along most; each face is a camera at the light with a 90° view (and a guard), drawn as R.pointShadows draws it
vec2 pointFace(vec3 L, out float z, out float f){
  vec3 a = abs(L); vec2 xy;
  if (a.x >= a.y && a.x >= a.z) { z = a.x; f = L.x > 0.0 ? 0.0 : 1.0; xy = L.x > 0.0 ? vec2(L.z, L.y) : vec2(-L.z, L.y); }
  else if (a.y >= a.z) { z = a.y; f = L.y > 0.0 ? 2.0 : 3.0; xy = L.y > 0.0 ? vec2(L.x, L.z) : vec2(-L.x, L.z); }
  else { z = a.z; f = L.z > 0.0 ? 4.0 : 5.0; xy = L.z > 0.0 ? vec2(-L.x, L.y) : vec2(L.x, L.y); }
  return xy / (z * uShAt.z) * 0.5 + 0.5;
}
// (sl: the slot plus one, and as its fraction the near plane: the light's own housing — a lamp's shade, its cage — is left out
// of its cube by starting it that far from the light)
vec3 pointAt(float sl, vec3 L, float far, out float ref){
  float z, f; vec2 q = pointFace(L, z, f); float fi = (floor(sl) - 1.0) * 6.0 + f, col = mod(fi, 8.0), row = floor(fi / 8.0);
  float n = max(fract(sl), 0.02); z = max(z * 0.985 - 0.02, n * 1.001); ref = far * (z - n) / (z * (far - n));
  return vec3(vec2(col, row) * uShAt.y + vec2(0.0, uShAt.x) + q * uShAt.y, 0.0);
}
float pointVis(float sl, vec3 L, float far){
  float ref; vec3 c = pointAt(sl, L, far, ref); float o = uShAt.w * 1.25 * uShAt.y;
  return 0.25 * (textureGrad(tBeam, vec3(c.xy + vec2(-o, -o), ref), vec2(0.0), vec2(0.0)) + textureGrad(tBeam, vec3(c.xy + vec2(o, -o), ref), vec2(0.0), vec2(0.0))
    + textureGrad(tBeam, vec3(c.xy + vec2(-o, o), ref), vec2(0.0), vec2(0.0)) + textureGrad(tBeam, vec3(c.xy + vec2(o, o), ref), vec2(0.0), vec2(0.0)));
}
float pointVis1(float sl, vec3 L, float far){ float ref; vec3 c = pointAt(sl, L, far, ref); return textureGrad(tBeam, vec3(c.xy, ref), vec2(0.0), vec2(0.0)); }
`;
  LR.chunk.half = `
uniform vec4 uHalf;
float halfDepth(sampler2D tD, vec2 c){ return textureLod(tD, c + uRes.zw * 0.25, 0.0).r; }
`;

  // ── ambient occlusion (ground-truth style horizons, half size) ──────────────────────────────────────────────────
  const aoFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include gin
//#include half
in vec2 vUv; out vec4 o; uniform sampler2D tDepth, tG1;
vec3 vpos(vec2 uv){ float d = textureLod(tDepth, uv, 0.0).r; vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
void main(){
  vec2 uvc = vUv + uRes.zw * 0.25; float d0 = textureLod(tDepth, uvc, 0.0).r; if (d0 >= 0.999999) { o = vec4(1.0); return; }
  vec3 P = vpos(uvc), V = normalize(-P); vec3 N = normalize(mat3(uView) * nrmUnpack(textureLod(tG1, uvc, 0.0).rgb));
  const float RAD = 1.6; float rpx = clamp(RAD * uProj[1][1] * 0.5 * uRes.y / -P.z, 6.0, 110.0);
  float n0 = ign(gl_FragCoord.xy + mod(uFrame, 32.0) * vec2(2.083, 4.867)), n1 = fract(n0 * 7.31 + 0.37);
  float vis = 0.0;
  for (int s = 0; s < AO_SLICES; s++) {
    float phi = (float(s) + n0) / float(AO_SLICES) * PI; vec2 dir = vec2(cos(phi), sin(phi));
    vec3 dv = vec3(dir, 0.0), ortho = normalize(dv - dot(dv, V) * V), axis = cross(dv, V); axis = normalize(axis);
    vec3 pn = N - axis * dot(N, axis); float pl = length(pn); float cn = sat(dot(pn / max(pl, 1e-4), V)), nA = sign(dot(ortho, pn)) * acos(cn);
    float hc0 = -1.0, hc1 = -1.0;
    for (int j = 0; j < AO_STEPS; j++) {
      float t = (float(j) + n1) / float(AO_STEPS); t = t * t; vec2 off = dir * (2.0 + rpx * t) * uRes.zw;
      vec3 s0 = vpos(uvc + off) - P; float l0 = length(s0); float c0 = dot(s0 / l0, V); hc0 = max(hc0, mix(c0, -1.0, sat(l0 / RAD * 1.2 - 0.2)));
      vec3 s1 = vpos(uvc - off) - P; float l1 = length(s1); float c1 = dot(s1 / l1, V); hc1 = max(hc1, mix(c1, -1.0, sat(l1 / RAD * 1.2 - 0.2)));
    }
    float h0 = nA + max(-acos(clamp(hc1, -1.0, 1.0)) - nA, -PI * 0.5), h1 = nA + min(acos(clamp(hc0, -1.0, 1.0)) - nA, PI * 0.5);
    float a0 = (cn + 2.0 * h0 * sin(nA) - cos(2.0 * h0 - nA)) * 0.25, a1 = (cn + 2.0 * h1 * sin(nA) - cos(2.0 * h1 - nA)) * 0.25;
    vis += pl * (a0 + a1);
  }
  vis = sat(vis / float(AO_SLICES));
  o = vec4(vis, 0.0, 0.0, 1.0);
}`;
  const aoBlurFS = `//#include head
//#include frame
//#include half
in vec2 vUv; out vec4 o; uniform sampler2D tAO, tDepth;
void main(){ float z = viewZ(halfDepth(tDepth, vUv)), s = 0.0, w = 0.0;
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) { vec2 c = vUv + (vec2(float(i), float(j)) - 0.5) * uHalf.zw; float zs = viewZ(halfDepth(tDepth, c)); float k = 1.0 / (0.03 + abs(zs - z) / z * 30.0); s += textureLod(tAO, c, 0.0).r * k; w += k; }
  o = vec4(s / w, 0.0, 0.0, 1.0); }`;

  // ── bounce: one bounce of light off what is on screen ────────────────────────────────────────────────────────────
  // At half size, a few cosine-spread rays per pixel are marched through the depth buffer; where one meets a surface
  // that faces back, that surface's light in last frame's picture arrives here.  Because last frame already holds its
  // own bounce, light goes round more than once.  What the rays miss stays with the sky's light and the occlusion.
  const giFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include gin
//#include half
in vec2 vUv; out vec4 o; uniform sampler2D tDepth, tG1, tG2, tHist;
void main(){
  vec2 uvc = vUv + uRes.zw * 0.25; float d0 = textureLod(tDepth, uvc, 0.0).r; if (d0 >= 0.999999) { o = vec4(0.0); return; }
  vec3 wp = worldAt(uvc, d0); float dist = distance(wp, uCamPos); if (dist > 70.0) { o = vec4(0.0); return; }
  vec3 N = nrmUnpack(textureLod(tG1, uvc, 0.0).rgb), T = normalize(abs(N.y) < 0.99 ? cross(N, vec3(0.0, 1.0, 0.0)) : vec3(1.0, 0.0, 0.0)), B = cross(N, T);
  float n0 = ign(gl_FragCoord.xy + mod(uFrame, 64.0) * vec2(3.137, 5.291)), n1 = fract(n0 * 7.31 + 0.37 + mod(uFrame, 16.0) * 0.618);
  vec3 p0 = wp + N * (0.03 + dist * 0.003), acc = vec3(0.0); float t0 = max(0.14, dist * 0.016);        // eight steps reach about eight metres
  for (int r = 0; r < GI_RAYS; r++) {
    float ph = TAU * (n0 + float(r) / float(GI_RAYS)), rr = sqrt((float(r) + n1) / float(GI_RAYS));
    vec3 dir = normalize(T * (rr * cos(ph)) + B * (rr * sin(ph)) + N * sqrt(max(1.0 - rr * rr, 0.04)));
    float t = t0 * (0.6 + 0.8 * fract(n1 + float(r) * 0.37));
    for (int i = 0; i < GI_STEPS; i++) {
      vec4 c = uViewProj * vec4(p0 + dir * t, 1.0); if (c.w <= 0.0) break; vec3 q = c.xyz / c.w * 0.5 + 0.5;
      if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) break;
      float ds = textureLod(tDepth, q.xy, 0.0).r, zr = viewZ(q.z), dz = zr - viewZ(ds);
      if (dz > 0.01 + 0.003 * zr && dz < 0.4 + 0.9 * t) {
#if GI_DEBUG == 1
        acc += vec3(1.0, 0.0, 0.0);
#endif
        if (dot(nrmUnpack(textureLod(tG1, q.xy, 0.0).rgb), dir) < -0.05) {
#if GI_DEBUG == 1
        acc += vec3(0.0, 1.0, 0.0);
#endif                 // it faces back: what it sent out last frame arrives here
          vec4 pc = uPrevViewProj * vec4(worldAt(q.xy, ds), 1.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5;
          if (pc.w > 0.0 && pu.x > 0.0 && pu.x < 1.0 && pu.y > 0.0 && pu.y < 1.0) { float em = textureLod(tG2, q.xy, 0.0).b; vec3 hc = textureLod(tHist, pu, 0.0).rgb; float hl = dot(hc, vec3(0.3, 0.59, 0.11)); acc += hc * min(1.0, 3.0 / max(hl, 1e-4)) * (1.0 - smoothstep(0.02, 0.12, em)); }      // (not what glows, and nothing hotter than a sunlit wall: a lamp's lens or the patch right under it, met by one ray in four, threw hot blocks of light that changed every frame onto what was near it — that light is the lamp's, already counted)
        }
        break;
      }
      t *= 1.8;
    }
  }
#if GI_DEBUG == 2
  { vec4 pc = uPrevViewProj * vec4(wp, 1.0); acc = textureLod(tHist, pc.xy / pc.w * 0.5 + 0.5, 0.0).rgb * float(GI_RAYS); }
#endif
  o = vec4(acc / float(GI_RAYS) * smoothstep(70.0, 50.0, dist), 1.0);
}`;
  const giBlurFS = `//#include head
//#include frame
//#include half
in vec2 vUv; out vec4 o; uniform sampler2D tGI, tDepth;
void main(){ float z = viewZ(halfDepth(tDepth, vUv)), w = 0.0; vec3 s = vec3(0.0);
  for (int j = -2; j <= 3; j++) for (int i = -2; i <= 3; i++) { vec2 c = vUv + (vec2(float(i), float(j)) - 0.5) * uHalf.zw; float zs = viewZ(halfDepth(tDepth, c)); float k = 1.0 / (0.03 + abs(zs - z) / z * 30.0); s += textureLod(tGI, c, 0.0).rgb * k; w += k; }
  o = vec4(s / w, 1.0); }`;

  // ── air: fog you can see the light in ───────────────────────────────────────────────────────────────────────────
  // (the searchlight's own part is a chunk by itself: 64_cloud's bank, laid over the picture last, has that air before it too)
  LR.chunk.searchair = `
uniform vec4 uSearchP, uSearchD; uniform vec2 uSearchK;
float hg(float mu, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }
// a searchlight from high up: a collimated beam (its light falls off slowly, not as 1/d²), the stretch of the eye's ray
// inside its cone walked in eight steps, brightest looking up it; it ends where the ray meets the land
vec3 searchAir(vec3 rd, float dist, float jit){
  if (uSearchD.w <= 0.001) return vec3(0.0);
  vec3 ld = uSearchD.xyz, co = uCamPos - uSearchP.xyz; float k = uSearchP.w * uSearchP.w, ra = dot(rd, ld), ca = dot(co, ld), A = ra * ra - k, B = 2.0 * (ra * ca - k * dot(rd, co)), C = ca * ca - k * dot(co, co), d2 = B * B - 4.0 * A * C;
    float a0 = 0.0, a1 = min(dist, 3000.0); bool hit = abs(A) > 1e-6 && d2 > 0.0;
    if (hit) { float s2 = sqrt(d2), q0 = (-B - s2) / (2.0 * A), q1 = (-B + s2) / (2.0 * A); if (q0 > q1) { float tt = q0; q0 = q1; q1 = tt; }
      if (A < 0.0) { a0 = max(a0, q0); a1 = min(a1, q1); } else { if (ca + ra * (q1 + 1.0) > 0.0) a0 = max(a0, q1); else if (ca + ra * (q0 - 1.0) > 0.0) a1 = min(a1, q0); else a1 = -1.0; } }
    else if (C > 0.0 || ca <= 0.0) a1 = -1.0;
    if (a1 > a0) { float ds = (a1 - a0) / 8.0; vec3 acc = vec3(0.0);
      for (int s = 0; s < 8; s++) { float t = a0 + (float(s) + jit) * ds; vec3 p = uCamPos + rd * t, lv = p - uSearchP.xyz; float dl = length(lv); lv /= dl; if (dot(lv, ld) <= 0.0) continue;
        float cone = smoothstep(uSearchP.w, mix(uSearchP.w, 1.0, 0.35), dot(lv, ld)), dens = uFog.x * exp(-uFog.y * max(p.y - uFog.z, -12.0)) + 0.0004;
        acc += vec3(0.95, 0.93, 0.86) * cone * dens * (0.04 + hg(dot(lv, -rd), 0.6) * 12.566) / (1.0 + dl * dl / 40000.0) * exp(-dens * min(t, 600.0)); }
      return acc * ds * uSearchD.w * uSearchK.x; }
  return vec3(0.0);
}
`;
  // the air a lamp, a fire or a searchlight lights, along the eye's ray: for the air pass, and again for the sky's cloud layer, which is
  // laid over the sky with its air already on it (every beam and halo ended where the sky began, 2026-12-24)
  LR.chunk.lampair = `
uniform vec4 uLampPos[${MAXP}]; uniform vec4 uLampDir[${MAXP}]; uniform vec4 uLampCol[${MAXP}]; uniform int uLampN;
uniform vec4 uLightPos[${MAXL}]; uniform vec4 uLightCol[${MAXL}]; uniform int uLightN;
${LR.chunk.searchair}// A lamp in the mist.  Two parts: what spills every way lights the air round the lens (a halo, in closed form: the
// integral of 1/d² along the eye's ray), and the beam — the stretch of the ray inside the cone, walked in a few steps,
// brightest where it runs at the eye.  Thicker air, brighter beam; a lamp behind a hill is cut where the ray ends.
vec3 lampAir(vec3 ro, vec3 rd, float tMax, float jit){
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAXP}; i++) { if (i >= uLampN) break; vec4 lp = uLampPos[i], ld = uLampDir[i], lc = uLampCol[i]; vec3 co = ro - lp.xyz; float R = abs(lp.w); bool own = lp.w < 0.0;
    float b = dot(co, rd), c = dot(co, co) - R * R, disc = b * b - c; if (disc <= 0.0) continue; float sq = sqrt(disc), t0 = max(-b - sq, 0.0), t1 = min(-b + sq, tMax); if (t1 <= t0) continue;
    float dens = uFog.x * exp(-uFog.y * max(lp.y - uFog.z, -12.0)) + 0.0016, Tc = exp(-dens * 0.5 * (t0 + t1));
    // (an eye standing in the beam, night mist: every ray runs through lit air, and the whole sky went pale and brown.  Off the lens the
    // light has been scattered more than once: weaker, and deeper in the lamp's own colour.  A beam seen from the side is left as it is)
    if (!own && ld.w < 1.5) { float lo = length(co), inC = smoothstep(ld.w * 0.9, mix(ld.w, 1.0, 0.4), dot(co, ld.xyz) / max(lo, 0.01)) * smoothstep(60.0, 25.0, lo); float off = 1.0 - smoothstep(0.7, 0.985, dot(rd, -co) / max(lo, 0.01)); lc.rgb *= mix(vec3(1.0), pow(lc.rgb / max(max(lc.r, max(lc.g, lc.b)), 1e-4), vec3(0.8)) * mix(1.0, 0.3, off), inC); }
    // the halo
    if (lc.a > 0.0) { float tc = -b, h2 = max(dot(co, co) - b * b, 0.0004), h = sqrt(h2); float I = (atan((t1 - tc) / h) - atan((t0 - tc) / h)) / h; float edge = smoothstep(R, R * 0.4, h);
      sum += lc.rgb * lc.a * I * dens * Tc * edge * 0.0796; }
    // the beam
    if (ld.w < 1.5) { float k = ld.w * ld.w * 0.94, ra = dot(rd, ld.xyz), ca = dot(co, ld.xyz), A = ra * ra - k, B = 2.0 * (ra * ca - k * dot(rd, co)), C = ca * ca - k * dot(co, co), d2 = B * B - 4.0 * A * C; float a0 = t0, a1 = t1;
      if (abs(A) < 1e-5) continue;
      if (d2 > 0.0) { float s2 = sqrt(d2), q0 = (-B - s2) / (2.0 * A), q1 = (-B + s2) / (2.0 * A); if (q0 > q1) { float tt = q0; q0 = q1; q1 = tt; }
        if (A < 0.0) { if (ca + ra * 0.5 * (q0 + q1) <= 0.0) continue; a0 = max(a0, q0); a1 = min(a1, q1); }
        else { if (ca + ra * (q1 + 1.0) > 0.0) a0 = max(a0, q1); else if (ca + ra * (q0 - 1.0) > 0.0) a1 = min(a1, q0); else continue; } }
      else { if (A < 0.0 || ca + ra * (0.5 * (t0 + t1)) <= 0.0) continue; }
      // the walker's own lamp (lp.w < 0), seen from inside its head or from just behind it: every ray runs up the cone, and
      // the first metres of air in front of the lens pile into a milky bloom over the body and the view.  Its air starts
      // 2 m from the eye and comes in from 2.5 to 8 m from the lamp (a torch shows as a beam out there, not fog at the lens).
      if (own) a0 = max(a0, 2.0);
      // a lamp with a shadow map (the machines' own legs and works in its beam) is walked in more steps, each asked whether the
      // lamp sees it: the air behind a leg goes dark and the light stands in shafts between them
      if (a1 <= a0) continue; int sk = beamSlot(i), ns = sk < 0 ? 6 : 14; float ds = (a1 - a0) / float(ns); vec3 acc = vec3(0.0);
      for (int s = 0; s < 14; s++) { if (s >= ns) break; float t = a0 + (float(s) + jit) * ds; vec3 p = co + rd * t; float d2p = dot(p, p), dl = sqrt(d2p); vec3 lv = p / dl; float cs = dot(lv, ld.xyz);
        float cone = smoothstep(ld.w * 0.97, mix(ld.w, 1.0, 0.45), cs), win = 1.0 - d2p * d2p / (R * R * R * R); if (win <= 0.0) continue;
        float ph = 0.045 + 0.75 * hg(dot(lv, -rd), 0.62);
        float vis = sk < 0 || cone <= 0.0 ? 1.0 : beamVis(sk, lp.xyz + p);
        acc += cone * win * win * ph * vis * exp(-dens * dl) / (d2p + 0.6) * (own ? smoothstep(2.0, 6.0, t) * smoothstep(2.5, 8.0, dl) * 0.75 : 1.0); }
      sum += lc.rgb * acc * ds * dens * Tc * 12.566 * 0.7; } }      // (×0.7: at full strength the air by the lens sat high in AgX's shoulder and went cream, not the lamp's amber)
  return sum;
}
// A lamp or fire with a shadow cube, in the air: its light along the eye's ray, walked in ten steps through its reach and asked
// at each whether the light gets there — so a fire behind a pillar throws the pillar's shadow through the smoke, and a lamp in
// a window stands in the mist outside as the window's shape.  The glow round the flame itself is the halo sprite's (60_fx):
// this starts a metre out from it.
vec3 pointAir(vec3 ro, vec3 rd, float tMax, float jit){
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${MAXL}; i++) { if (i >= uLightN) break; vec4 lc = uLightCol[i]; if (lc.a < 0.5) continue; vec4 lp = uLightPos[i]; vec3 co = ro - lp.xyz; float R = lp.w;
    float b = dot(co, rd), c = dot(co, co) - R * R, disc = b * b - c; if (disc <= 0.0) continue; float sq = sqrt(disc), t0 = max(-b - sq, 0.0), t1 = min(-b + sq, tMax); if (t1 <= t0) continue;
    float dens = uFog.x * exp(-uFog.y * max(lp.y - uFog.z, -12.0)) + 0.0016, Tc = exp(-dens * 0.5 * (t0 + t1)), ds = (t1 - t0) / 10.0, acc = 0.0;
    for (int s = 0; s < 10; s++) { float t = t0 + (float(s) + jit) * ds; vec3 p = co + rd * t; float d2 = dot(p, p), dl = sqrt(d2), win = 1.0 - d2 * d2 / (R * R * R * R); if (win <= 0.0) continue;
      acc += win * win * (0.045 + 0.75 * hg(dot(p / dl, -rd), 0.45)) * smoothstep(0.8, 2.6, dl) * pointVis1(lc.a, p, R) / (d2 + 0.6); }
    sum += lc.rgb * acc * ds * dens * Tc * 1.25; }      /* (a tenth of a lamp beam's gain: a whole room of lit air at the beam's strength was the milky wash of 2026-12-12 again) */
  return sum;
}
vec3 litAir(vec3 rd, float dist, float jit){
  vec3 ins = vec3(0.0);
  if (uLampN > 0) ins += lampAir(uCamPos, rd, min(dist, 900.0), jit);
  if (uLightN > 0 && uShAt.y > 0.0) ins += pointAir(uCamPos, rd, min(dist, 900.0), jit);
  ins += searchAir(rd, dist, jit);
  return ins;
}
`;
  const airFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include shadow
//#include shadowfast
//#include air
//#include sky
//#include half
//#include canopy
//#include beamsh
in vec2 vUv; out vec4 o; uniform sampler2D tDepth; uniform float uEnvMips, uShaft;
#ifdef FROXEL
${LR.froxel.lookup}
#endif
uniform vec4 uAirGlow;      // rgb: light the mist holds of its own after dark (moon and sky caught in it), a: how much
uniform vec4 uFlashP, uFlashK, uAerial; uniform vec3 uFlashC;
//#include lampair
void main(){
  float d = halfDepth(tDepth, vUv); vec2 uvd = vUv + uRes.zw * 0.25;
  // (clamped just under the sky, not lower: at 0.99999 everything past ~6 km was put at 6 km, and the far land between the
  // peaks showed as a dark slab without its air)
  vec3 wp = worldAt(uvd, min(d, 0.999999)); vec3 rd = wp - uCamPos; float dist = length(rd); rd /= dist; if (d >= 0.999999) dist = 60000.0;
  float mu = dot(rd, uSunDir), ph = min(mix(hg(mu, 0.74), hg(mu, -0.18), 0.22), 0.9) * 0.7 + 0.024;      // a little of the light goes every way: shafts read from the side too
  vec3 keyIn = uSunCol * PI * ph, amb = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) * 0.9 + uAirGlow.rgb * uAirGlow.a;
  float tMax = min(dist, AIR_REACH), jit = ign(gl_FragCoord.xy + mod(uFrame, 32.0) * vec2(5.588, 3.371));
  vec3 ins = vec3(0.0); float Tr = 1.0, tPrev = 0.0, cs = cloudShadow(uCamPos + rd * min(tMax, 45.0));     // clouds are large: once per ray
  // lightning lights the air as a light does: most toward the flash (a forward lobe), little away from it, and less the
  // farther the flash is from the eye than it is from what the ray crosses (it is far: about the same all the way)
  vec3 fA = vec3(0.0);
  if (uFlashP.w > 0.001) { vec3 tf = uFlashP.xyz - uCamPos; float df = length(tf); fA = uFlashC * uFlashP.w * uFlashK.z * hg(dot(rd, tf / df), 0.5) * 12.566; }
#ifdef FROXEL
  // the near air from the volume the compute passes filled (74_froxel): out to the grid's reach, then on as before
  { vec3 fw = froxelFwd(); float cosf = max(dot(rd, fw), 1e-3), wv = (d >= 0.999999 ? 1e9 : dist * cosf), wEnd = min(wv, uFx.w);
    tMax = wEnd / cosf; vec4 fv = froxelAt(uvd, wEnd); ins = fv.rgb; Tr = fv.a; }
#else
  for (int i = 0; i < AIR_STEPS; i++) {
    float u = (float(i) + jit) / float(AIR_STEPS), t = tMax * u * u * (0.35 + 0.65 * u), ds = t - tPrev; tPrev = t;
    vec3 p = uCamPos + rd * t;
    float cv = canopyAt(p);
    float dens = uFog.x * exp(-uFog.y * max(p.y - uFog.z, -12.0)) + uCanopy.y * cv;                 // damp air under the trees
    float sh = shadowFast(p) * cs;
    float a = 1.0 - exp(-dens * ds);
    ins += Tr * a * (keyIn * sh + (amb + fA) * (1.0 - 0.7 * cv));
    Tr *= 1.0 - a;
  }
#endif
  // the rest of the way: no shadow detail, the haze takes the colour of the sky it is seen against
  float cap = min(dist, 45000.0); float odFar = max(fogDepth(uCamPos, rd, cap) - fogDepth(uCamPos, rd, tMax), 0.0), Tf = exp(-odFar);
  vec3 hz = envAt(normalize(vec3(rd.x, 0.10 + max(rd.y, 0.0) * 0.5, rd.z)), 2.5) + uAirGlow.rgb * uAirGlow.a * (0.7 + 0.5 * sat(rd.y * 2.0 + 0.3));
  hz += uSunCol * PI * ph * 0.22 * (1.0 - uCloud.x * uCloud.w) + fA;
  ins += Tr * (1.0 - Tf) * hz; Tr *= Tf;
  // the air itself past a few hundred metres (aerial perspective): the height fog thins out within a few hundred metres of
  // height, the atmosphere does not — far ridges take the colour of the sky low over them and lose their own.  A closed form
  // of an extinction falling off with height (scale height uAerial.y), counted from uAerial.z metres out; the sky itself
  // already holds its air.
  if (d < 0.999999 && dist > uAerial.z && uAerial.w > 0.0) {
    float h0 = max(uCamPos.y, 0.0), k = 1.0 / uAerial.y, ky = k * rd.y, L = min(dist, 40000.0) - uAerial.z, p0y = h0 + rd.y * uAerial.z;
    float f = abs(ky) < 1e-6 ? L : (1.0 - exp(-ky * L)) / ky, od = uAerial.x * exp(-k * max(p0y, 0.0)) * f * uAerial.w * mix(0.35, 1.0, smoothstep(-0.3, -0.04, rd.y)), Ta = exp(-od);
    vec3 ap = mix(envAt(normalize(vec3(rd.x, 0.04 + max(rd.y, 0.0) * 0.6, rd.z)), uEnvMips - 2.0), envAt(normalize(vec3(rd.x, 0.7, rd.z)), uEnvMips - 2.0) * 0.8, sat(-rd.y * 6.0)) * vec3(0.86, 0.95, 1.12) * 0.8 + uSunCol * PI * min(hg(mu, 0.7), 0.6) * 0.012 + fA * 0.3;      // (looking down through it from high up, the air is lit by the sky overhead, not the bright band at the horizon)
    ins += Tr * (1.0 - Ta) * ap; Tr *= Ta; }
#if SHAFT_STEPS > 0
  // shafts: walk across the picture toward the sun; the more of that walk is open sky, the more of its light comes down
  // this line of sight through the haze.  Crowns and roofs cut it into rays.
  { vec4 sc = uViewProj * vec4(uCamPos + uSunDir * 1000.0, 1.0);
    if (sc.w > 0.0 && mu > 0.0) { vec2 suv = sc.xy / sc.w * 0.5 + 0.5, dv = suv - uvd; float len = length(dv * vec2(uRes.x / uRes.y, 1.0)); dv *= min(1.0, 0.85 / max(len, 1e-3));
      float acc = 0.0, ws = 0.0;
      for (int i = 0; i < SHAFT_STEPS; i++) { float f = (float(i) + jit) / float(SHAFT_STEPS); vec2 p = uvd + dv * f; float w = 1.0 - 0.55 * f;
        float open = (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0) ? 0.6 : step(0.999999, textureLod(tDepth, p, 0.0).r); acc += open * w; ws += w; }
      float glow = pow(mu, 22.0) * 0.55 + pow(mu, 150.0) * 1.3, hazy = 0.35 + 0.65 * sat(uFog.x * 260.0), lowSun = 0.45 + 0.55 * smoothstep(0.75, 0.12, uSunDir.y);
      float through = 1.0 - exp(-min(dist, 4000.0) * (0.006 + uFog.x * 5.0));                 // a ray shows in the air it crosses: nothing on the grass at your feet
      ins += uSunCol * (acc / ws) * (acc / ws) * glow * hazy * lowSun * through * 0.085 * uShaft * (1.0 - uCloud.x * uCloud.w); } }
#endif
  ins += litAir(rd, dist, jit);
  o = vec4(ins, Tr);
}`;

  // ── the sky's clouds on the live page: the film's marched cumulus (20_sky cloudsVol) at a quarter of the picture, a new
  // start along each ray every frame and the frames before reprojected by direction (the sky is at infinity: only the
  // camera's turn moves it), then laid over the sky pixels of the lit picture, premultiplied
  const skyCloudFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include air
//#include sky
in vec2 vUv; out vec4 o; uniform sampler2D tSkyHist; uniform float uSkyHistOk;
void main(){
  vec4 p = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(p.xyz / p.w - uCamPos);
  vec4 cl = cloudsVol(rd, skyLUT(rd)); cl.rgb *= cl.a;
  if (uSkyHistOk > 0.5) { vec4 pc = uPrevViewProj * vec4(rd, 0.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5;
    if (pc.w > 0.0 && pu.x > 0.0 && pu.y > 0.0 && pu.x < 1.0 && pu.y < 1.0) cl = mix(textureLod(tSkyHist, pu, 0.0), cl, 0.2); }
  o = cl;
}`;
  // (lightning is added here, by how much cloud there is: the light pass lights the sky under this layer, and under a storm's deck
  // that light never showed — the land's air flashed and the sky over the ridge stood black, cut out along it)
  const skyLayFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include air
//#include beamsh
//#include lampair
in vec2 vUv; out vec4 o; uniform sampler2D tDepth, tSkyC; uniform vec4 uFlashP, uFlashK; uniform vec3 uFlashC;
void main(){ if (textureLod(tDepth, vUv, 0.0).r < 0.999999) discard; o = textureLod(tSkyC, vUv, 0.0);
  if (uFlashP.w > 0.001) { vec4 p = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(p.xyz / p.w - uCamPos); float mu = dot(rd, normalize(uFlashP.xyz - uCamPos));
    float deck = uFlashK.y * (0.25 + 2.5 * pow(max(mu, 0.0), 6.0)), airL = uFlashK.z * 0.75 / pow(1.25 - mu, 1.5) * (1.0 - exp(-max(fogDepth(uCamPos, rd, 45000.0), 0.0)));      // (the air before it: the same forward lobe as over the land)
    o.rgb += uFlashC * uFlashP.w * (deck + airL) * o.a; }
  if (o.a > 0.01 && (uLampN > 0 || uLightN > 0 || uSearchD.w > 0.001)) { vec4 p = uInvViewProj * vec4(vUv * 2.0 - 1.0, 1.0, 1.0); vec3 rd = normalize(p.xyz / p.w - uCamPos);
    o.rgb += litAir(rd, 60000.0, ign(gl_FragCoord.xy + mod(uFrame, 32.0) * vec2(5.588, 3.371))) * o.a; } }`;

  // ── lighting ────────────────────────────────────────────────────────────────────────────────────────────────────
  const lightFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include gin
//#include shadow
//#include air
//#include sky
//#include half
//#include canopy
//#include beamsh
in vec2 vUv; out vec4 o;
uniform sampler2D tG0, tG1, tG2, tDepth, tAO, tAir, tGI, tHist; uniform float uEnvMips, uBounce, uHistOk;
uniform float uFill;                                                                  // how much of the sky's light fills the shade
uniform vec4 uLightPos[${MAXL}]; uniform vec4 uLightCol[${MAXL}]; uniform int uLightN; uniform vec4 uLightBnc[${MAXL}];
uniform vec4 uLampPos[${MAXP}]; uniform vec4 uLampDir[${MAXP}]; uniform vec4 uLampCol[${MAXP}]; uniform int uLampN;
uniform vec4 uFlashP, uFlashK, uZenFill; uniform vec3 uFlashC; uniform vec4 uSearchP, uSearchD; uniform vec2 uSearchK;
vec3 envBRDF(vec3 f0, float rough, float NoV){ vec4 c0 = vec4(-1.0, -0.0275, -0.572, 0.022), c1 = vec4(1.0, 0.0425, 1.04, -0.04); vec4 r = rough * c0 + c1; float a004 = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y; vec2 AB = vec2(-1.04, 1.04) * a004 + r.zw; return f0 * AB.x + AB.y; }
#if CONTACT_STEPS > 0
// the small shadows the cascades are too coarse for (a blade on the ground, a sill on a wall, a barrel's foot): a short
// march toward the light through the depth buffer
float contactShadow(vec3 wp, vec3 N, float dist, float rnd){
  float len = clamp(dist * 0.035, 0.14, 1.1); vec3 p0 = wp + N * (0.012 + dist * 0.0016);
  for (int i = 0; i < CONTACT_STEPS; i++) {
    float t = len * (float(i) + 0.3 + rnd) / float(CONTACT_STEPS); vec4 c = uViewProj * vec4(p0 + uSunDir * t, 1.0); vec3 q = c.xyz / c.w * 0.5 + 0.5;
    if (c.w <= 0.0 || q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) break;
    float zr = viewZ(q.z), dz = zr - viewZ(textureLod(tDepth, q.xy, 0.0).r);
    if (dz > 0.006 + 0.002 * zr && dz < 0.10 + 0.5 * len) return 1.0 - (1.0 - 0.45 * float(i) / float(CONTACT_STEPS)) * smoothstep(80.0, 35.0, dist);
  }
  return 1.0;
}
#endif
#if SKY_REACH > 0
// how much of the sky the buildings round a point leave open, read off the top-down height map of built things: eight
// directions, two or three reaches (0.8 m finds the crate or container a point stands beside: the 2.4 m one stepped over
// it, and things stood on the ground as if pasted on).  A lane between houses sees a strip of sky, the foot of a wall
// half of it, a field all.
uniform sampler2D uTopo; uniform vec4 uTopoRect;
float skyShare(vec3 wp, vec3 N, float rnd){
  float a0 = rnd * 0.7854, vis = 0.0, ws = 0.0;
  for (int i = 0; i < 8; i++) { float a = a0 + float(i) * 0.7854; vec2 d = vec2(cos(a), sin(a)); float w = max(dot(N, normalize(vec3(d.x, 0.7, d.y))), 0.0) + 0.05, tn = 0.0;
    for (int j = 0; j < SKY_REACH; j++) { float rr = j == 0 ? 0.8 : j == 1 ? 2.4 : 7.0; tn = max(tn, (textureLod(uTopo, (wp.xz + d * rr - uTopoRect.xy) * uTopoRect.zw, 0.0).r - wp.y - 0.3) / rr); }
    vis += (1.0 - tn / sqrt(1.0 + tn * tn)) * w; ws += w; }
  return vis / ws;
}
#if SKY_CONE > 0
// under a roof: how much sky its open sides let in, and from where.  The rain map holds each column of the built world as
// one slab (.g its underside, .r its top) and the walls as a distance (.b) and a height (.a), so a ray walked out
// sideways from a point under a roof is stopped by a wall, by the roof's own underside as it climbs, or by the next
// house — and gets out under the eaves.  SKY_CONE azimuths, three heights each (7°, 22°, 45°; the cap above is the roof)
// and one a little downward, which says whether the side is open to the ground outside (the floor itself is not in the map:
// only walls and solid things stop it), strides as long as the way to the nearest wall.  up: the open sky's mean direction (.xyz) and share of the light (.w);
// lo: the same for the sunlit ground seen out of the openings, which is what lights a ceiling and the inside of a wall.
uniform float uTopoUnder;
float skyCone(vec3 wp, vec3 N, float rnd, out vec4 up, out vec4 lo){
  const vec4 TN = vec4(0.12, 0.40, 1.0, -0.1); const vec3 CO = vec3(0.9929, 0.9285, 0.7071), SI = vec3(0.1191, 0.3714, 0.7071), BW = vec3(0.259, 0.271, 0.336);
  vec2 p0 = wp.xz + N.xz * 0.3; float y0 = wp.y + 0.15 + max(N.y, 0.0) * 0.1, a0 = rnd * 6.2832 / float(SKY_CONE);
  vec3 bu = vec3(0.0, 1e-3, 0.0), bl = vec3(0.0, -1e-3, 0.0); float vu = 0.0, wu = 0.134 * max(N.y, 0.0) * float(SKY_CONE), vl = 0.0, wl = 0.0;
  for (int i = 0; i < SKY_CONE; i++) {
    float a = a0 + float(i) * 6.2832 / float(SKY_CONE); vec2 d = vec2(cos(a), sin(a)); vec4 open = vec4(1.0); float r = 0.45 + rnd * 0.25;
    for (int k = 0; k < CONE_STEPS; k++) {
      vec4 t = textureLod(uTopo, (p0 + d * r - uTopoRect.xy) * uTopoRect.zw, 0.0); vec4 ys = y0 + r * TN - vec4(0.0, 0.0, 0.0, 0.35);
      vec4 hit = max(step(t.b, 0.12) * step(ys, vec4(t.a)), step(vec4(t.g - 0.05), ys) * step(ys, vec4(t.r + 0.1)));
      open *= 1.0 - hit; r += clamp(t.b * 0.9, 0.4, 2.5);
    }
    for (int e = 0; e < 3; e++) { vec3 D = vec3(d.x * CO[e], SI[e], d.y * CO[e]); float w = BW[e] * max(dot(N, D), 0.0); vu += open[e] * w; wu += w; bu += open[e] * w * D; }
    vec3 Dg = vec3(d.x * 0.912, -0.41, d.y * 0.912); float wg = max(dot(N, Dg), 0.0); vl += open.w * wg; wl += wg; bl += open.w * wg * Dg;
  }
  float W = max(wu + wl, 1e-4); up = vec4(normalize(bu), vu / W); lo = vec4(normalize(bl), vl / W);
  return vu / max(wu, 1e-4);
}
#endif
// is the way toward the flash open: four reaches over the height map of built things (a roof, an arch, the wall of a lane
// between the point and the flash throw their shadow; a flash high overhead is cut only by what is overhead)
float flashOpen(vec3 wp, vec3 Lf, float rnd){
  vec2 dx = Lf.xz; float lh = length(dx); if (lh < 1e-3) dx = vec2(1.0, 0.0); else dx /= lh; float slope = Lf.y / max(lh, 0.05), occ = 0.0;
  for (int j = 0; j < 4; j++) { float rr = (1.2 + rnd * 0.6) * pow(2.4, float(j)); vec2 q = wp.xz + dx * rr; float top = textureLod(uTopo, (q - uTopoRect.xy) * uTopoRect.zw, 0.0).r;
    occ = max(occ, smoothstep(0.1, 1.2, top - (wp.y + 0.2 + rr * slope))); }
  return 1.0 - occ;
}
#endif
#if MIRROR_STEPS > 0
// wet paving and puddles mirror what stands over them: the reflected ray marched through the depth buffer, and where it
// lands, last frame's picture.  Only smooth surfaces ask (rain, ice, glass), so a dry day pays nothing.
// The ray is walked along its line on the screen, in even steps there (closer together near the foot): a pool eight
// metres off mirrors a window thirty metres beyond it, which is a short way up the screen and a long way in metres —
// steps counted in metres either stop short of the house or stride over it.  Where the ray is first found behind
// something the crossing is narrowed by halving.  open: the ray reached the far end of the world, or the end of its
// reach inside the picture, and met nothing — that is sky, not an unknown.
vec4 mirror(vec3 wp, vec3 rd, float dist, float rnd, out float open){
  open = 0.0; float T = MIRROR_REACH;
  vec4 c0 = uViewProj * vec4(wp, 1.0), c1 = uViewProj * vec4(wp + rd * T, 1.0);
  if (c1.w < 0.2) { T *= clamp((c0.w - 0.2) / max(c0.w - c1.w, 1e-4), 0.0, 1.0); c1 = uViewProj * vec4(wp + rd * T, 1.0); }      // a ray coming toward the eye stops in front of it
  vec3 n0 = c0.xyz / c0.w, n1 = c1.xyz / c1.w; vec2 d = n1.xy - n0.xy; float sMax = 1.0;
  if (abs(d.x) > 1e-5) sMax = min(sMax, ((d.x > 0.0 ? 1.0 : -1.0) - n0.x) / d.x);
  if (abs(d.y) > 1e-5) sMax = min(sMax, ((d.y > 0.0 ? 1.0 : -1.0) - n0.y) / d.y);
  float sPrev = 0.0, zPrev = viewZ(n0.z * 0.5 + 0.5);
  for (int i = 0; i < MIRROR_STEPS; i++) {
    float s = sMax * pow((float(i) + 0.3 + 0.7 * rnd) / float(MIRROR_STEPS), 1.4); vec3 q = mix(n0, n1, s) * 0.5 + 0.5;
    if (q.z >= 1.0) { open = 1.0; return vec4(0.0); }
    float zr = viewZ(q.z), ds = textureLod(tDepth, q.xy, 0.0).r, dz = zr - viewZ(ds);
    if (dz > 0.0 && dz < 0.6 + 1.6 * abs(zr - zPrev)) {
      float a = sPrev, b = s;
      for (int j = 0; j < MIRROR_FINE; j++) { float m = 0.5 * (a + b); vec3 qm = mix(n0, n1, m) * 0.5 + 0.5; float dm = textureLod(tDepth, qm.xy, 0.0).r;
        if (viewZ(qm.z) > viewZ(dm)) { b = m; q = qm; ds = dm; } else a = m; }
      vec4 pc = uPrevViewProj * vec4(worldAt(q.xy, ds), 1.0); vec2 pu = pc.xy / pc.w * 0.5 + 0.5, e = min(pu, 1.0 - pu);
      return vec4(min(textureLod(tHist, pu, 0.0).rgb, vec3(24.0)), pc.w > 0.0 ? smoothstep(0.0, 0.07, min(e.x, e.y)) : 0.0);
    }
    sPrev = s; zPrev = zr;
  }
  open = sMax < 1.0 ? 0.0 : 1.0; return vec4(0.0);
}
#endif
vec3 specGGX(vec3 f0, float a2, float NoH, float NoV, float NoL, float VoH){
  float dd = NoH * NoH * (a2 - 1.0) + 1.0, D = a2 / (dd * dd);
  float gv = NoL * sqrt(NoV * NoV * (1.0 - a2) + a2), gl = NoV * sqrt(NoL * NoL * (1.0 - a2) + a2), Vis = 0.5 / max(gv + gl, 1e-5);
  float f = pow(1.0 - VoH, 5.0); return (f0 + (1.0 - f0) * f) * min(D * Vis, 60.0);
}
void main(){
  float d = texture(tDepth, vUv).r; bool isSky = d >= 0.999999;
  vec3 wp = worldAt(vUv, isSky ? 0.99999 : d); vec3 Vv = uCamPos - wp; float dist = length(Vv); vec3 V = Vv / dist;
  float z = viewZ(d), rnd = ign(gl_FragCoord.xy + mod(uFrame, 64.0) * vec2(5.588, 3.193));
  // half-size buffers, joined with depth so edges stay clean
  float ssao = 0.0; vec4 air = vec4(0.0); vec3 gi = vec3(0.0);
#ifdef DEBUG_VIEW
  vec3 dbgC = vec3(0.0);      // 11: the sky's share (blue: in the open, by skyShare; yellow-green: under a roof, by skyCone, green the ground seen)
#endif
  { vec2 f = vUv * uHalf.xy - 0.5, b = floor(f), fr = f - b; float ws = 0.0;
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec2 c = (b + vec2(float(i), float(j)) + 0.5) * uHalf.zw; float zs = viewZ(halfDepth(tDepth, c));
      float w = (i == 0 ? 1.0 - fr.x : fr.x) * (j == 0 ? 1.0 - fr.y : fr.y); w = max(w / (0.02 + abs(zs - z) / z * 40.0), 1e-6);
      ssao += textureLod(tAO, c, 0.0).r * w; air += textureLod(tAir, c, 0.0) * w; gi += textureLod(tGI, c, 0.0).rgb * w; ws += w; }
    ssao /= ws; air /= ws; gi /= ws; }
  vec3 col;
  if (isSky) { col = skyAt(-V, true);
    // lightning in the sky: the cloud deck round the flash lights up, the rest a little; where the deck is broken the sky
    // behind it stays dark (a gap in the cloud is not lit by a flash in it)
    if (uFlashP.w > 0.001) { vec3 rd = -V, tf = normalize(uFlashP.xyz - uCamPos); float cov = uCloud.x;
      if (rd.y > 0.012) { float tc = (1500.0 - uCamPos.y) / rd.y; cov = sat(cloudField(uCamPos.xz + rd.xz * tc) * 1.9 * uCloud.y); cov = mix(cov, uCloud.x, smoothstep(0.25, 0.03, rd.y)); }
      col += uFlashC * uFlashP.w * uFlashK.y * (0.25 + 2.5 * pow(max(dot(rd, tf), 0.0), 6.0)) * cov; } }
  else {
    vec4 g0 = textureLod(tG0, vUv, 0.0), g1 = textureLod(tG1, vUv, 0.0), g2 = textureLod(tG2, vUv, 0.0);   // explicit level: keeps this branch a branch
    vec3 albedo = g0.rgb * g0.rgb, N = nrmUnpack(g1.rgb); float rough = max(g1.a, 0.04), metal = g2.r, trans = g2.g, emis = g2.b * g2.b * 64.0, snow = g2.a;
    float ao = min(g0.a, ssao * sqrt(ssao)), NoV = max(dot(N, V), 1e-3);
    vec3 f0 = mix(vec3(0.04), albedo, metal), diff = albedo * (1.0 - metal);
    vec3 L = uSunDir, H = normalize(L + V); float NoLr = dot(N, L), NoL = sat(NoLr), a2 = rough * rough; a2 *= a2;
    // the key light
    float shNoL = trans > 0.0 ? max(NoLr, 0.35) : NoLr;
    float sh = (NoLr > -0.2 || trans > 0.0) ? shadowAt(wp, N, shNoL, rnd, SHADOW_TAPS) : 0.0;
    sh *= cloudShadow(wp);
#if CONTACT_STEPS > 0
    if (sh > 0.02 && NoLr > 0.0) sh *= contactShadow(wp, N, dist, rnd);
#endif
    float shT = trans > 0.0 ? mix(sh, 1.0, (0.2 + 0.2 * trans) * g0.a * g0.a) : sh;        // light filters down through leaves — less the deeper in the crown
    float micro = sat(NoL * 6.0 + ao * ao * 2.0 - 1.0);                              // light does not reach into tight creases
    vec3 dl = diff * (trans > 0.0 ? sat((NoLr + 0.45) / 1.45) : NoL) + specGGX(f0, a2, sat(dot(N, H)), NoV, NoL, sat(dot(V, H))) * NoL * (trans > 0.0 ? smoothstep(380.0, 180.0, dist) * mix(1.0, 0.3, smoothstep(12.0, 90.0, dist)) * (1.0 - 0.75 * sat(-dot(V, L))) : 1.0);      // (a leaf shines; a crown of them, each in the next one's shade, does not — against the sun it went cream)
    col = dl * uSunCol * (trans > 0.0 ? mix(sh, shT, 0.5) : sh) * mix(1.0, micro, 0.6);
    // (far off, a crown's back-light is a speckle of single leaves turned to the sun: it fades out past ~300 m, where a crown is a few pixels)
    if (trans > 0.0) { float back = (pow(sat(dot(V, -L)), 2.0) * 1.1 + sat(-NoLr) * 0.5) * smoothstep(420.0, 220.0, dist); col += diff * vec3(1.0, 1.08, 0.5) * uSunCol * back * trans * shT; }
    if (snow > 0.0) {                                                               // snow: glints on the lit side, light bleeding into the shade
      vec3 cell = floor(wp * 55.0); vec3 hr = hash33(cell) * 2.0 - 1.0; float sp = pow(sat(dot(normalize(N + hr * 0.55), H)), 260.0);
      col += uSunCol * sp * snow * sh * 3.0 * smoothstep(60.0, 8.0, dist); col += uSunCol * vec3(0.5, 0.75, 1.0) * 0.045 * snow * sat(0.6 - NoL) * (0.3 + 0.7 * sh);
    }
    // the sky's light and what the land throws back, through the occlusion (lighter surfaces lose less)
    vec3 aoc = max(vec3(ao), ((ao * (2.0404 * albedo - 0.3324) + (-4.7951 * albedo + 0.6417)) * ao + (2.7552 * albedo + 0.6903)) * ao);
    vec3 irr = envAt(N, uEnvMips - 2.0) * 0.6 + envAt(normalize(N + vec3(0.0, 0.6, 0.0)), uEnvMips - 1.0) * 0.4;
    float cv = canopyAt(wp), skyVis = 1.0 - uCanopy.x * cv, share = 1.0;                    // under the crowns only part of the sky is seen
#if SKY_REACH > 0
    share = dist < 90.0 ? mix(1.0, skyShare(wp, N, rnd), 0.85 * smoothstep(90.0, 60.0, dist)) : 1.0;   // and between houses only a strip of it
#endif
    irr *= share;
#ifdef DEBUG_VIEW
    dbgC = vec3(share * 0.4, share * 0.4, share);
#endif
#if SKY_CONE > 0
    if (uTopoUnder > 0.5 && dist < 60.0) {                                          // under a roof: the sky and the sunlit ground through its open sides
      vec4 t0 = textureLod(uTopo, (wp.xz + N.xz * 0.3 - uTopoRect.xy) * uTopoRect.zw, 0.0);
      if (t0.g < 400.0 && (t0.g > wp.y + 0.2 || (N.y < -0.5 && abs(t0.g - wp.y) < 0.3))) {   /* (or it is the roof's underside) */ vec4 cu, cl; float sv = skyCone(wp, N, rnd, cu, cl), k = smoothstep(60.0, 45.0, dist);
        // what the rays found closed is the room's own walls, floor and roof, lit by the same light and giving back their
        // albedo's share of it, over and over: an enclosure of albedo 0.35 that is open by a fraction f holds 1 / (1 − 0.35 (1 − f))
        irr = mix(irr, (envAt(cu.xyz, uEnvMips - 2.0) * cu.w + envAt(cl.xyz, uEnvMips - 1.5) * cl.w) / (1.0 - 0.35 * (1.0 - cu.w - cl.w)), k); share = mix(share, sv, k);
#ifdef DEBUG_VIEW
        dbgC = vec3(sv, sv + cl.w, sv * 0.3);
#endif
      }
    }
#endif
    skyVis *= share;
    irr = irr * (1.0 - uCanopy.x * cv) + vec3(0.34, 0.42, 0.18) * uSunCol * (0.25 + max(uSunDir.y, 0.0)) * cv * 0.085;   // and what comes through the leaves is green
    // (what hangs high over the valley — a ship in its cloud — is lit from below, by the sunlit land and the white cloud round it: the sky's map
    // knows neither, and its belly was a black slab in a white cloud)
    { float below = smoothstep(55.0, 95.0, wp.y) * sat(0.3 - N.y); if (below > 0.0) irr += uSunCol * (0.12 + max(uSunDir.y, 0.0)) * (1.0 - 0.7 * uCloud.x * uCloud.w) * vec3(0.26, 0.255, 0.24) * below; }
    col += diff * (irr * uFill + vec3(0.012, 0.014, 0.018) * (0.4 + uSunCol.g)) * aoc;
    if (uZenFill.a > 0.0) col += diff * uZenFill.rgb * sat(N.y * 0.5 + 0.5) * skyVis * aoc * (1.0 - 0.7 * sat(NoL * sh * 2.0));    // a low sun: the blue overhead in the shade (one hue over everything reads as a filter)
    col += diff * gi * uBounce;                                                        // light that has already met a surface (screen space)
    if (trans > 0.0) col += diff * envAt(-N, uEnvMips - 1.5) * trans * 0.35 * ao;
    vec3 Rr = reflect(-V, N); Rr.y = abs(Rr.y) * 0.9 + 0.1 * Rr.y;
    float so = sat(pow(NoV + ao, exp2(-16.0 * rough - 1.0)) - 1.0 + ao);
    // what a face mirrors sideways and down in a valley is not sky: a wood stands all round it to some seventeen degrees, and under
    // it lies ground.  (The sky's map has neither, so every hull's flank and belly wore a rim of bright blue.)  Rougher spreads the
    // line; up in the air it sinks to the horizon.
    vec3 wood = (envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0) + uSunCol * (0.35 + 0.65 * max(uSunDir.y, 0.0)) * 0.55), land; float ry = reflect(-V, N).y, up = smoothstep(45.0, 160.0, wp.y), hz = mix(0.27, 0.0, up), hw = 0.10 + 0.42 * rough;
    land = mix(vec3(0.085, 0.072, 0.050), vec3(0.030, 0.042, 0.019), smoothstep(-0.35, 0.02, ry)) * wood; land = mix(land, vec3(0.62, 0.68, 0.76) * wood * 0.7, uWx.z); land = mix(land, vec3(0.30, 0.295, 0.28) * wood, 0.6 * smoothstep(150.0, 260.0, wp.y));      // (up there it is cloud that lies round and under)
    land = mix(land, envAt(normalize(vec3(-V.x, 0.12, -V.z)), 2.5), 1.0 - exp(-55.0 * max(uFog.x - 0.0015, 0.0)));      // (the wood that ends the mirrored ray stands some fifty metres off: in rain or mist it is half air, not a dark wall, and a wet road lies light under it)
    float skyK = mix(1.0, smoothstep(hz - hw, hz + hw, ry), 0.92);
    vec3 seen = mix(land, envAt(normalize(Rr), rough * (uEnvMips - 1.5)), skyK) * mix(1.0, skyVis, 0.85);
#ifdef GSSR
    // WebGPU: the reflection pooled over this frame's rays and the last ones (78_ssr; bound to tHist): its coverage in .a
    { vec4 sr = textureLod(tHist, vUv, 0.0); float k = smoothstep(0.9, 0.62, rough) * smoothstep(90.0, 70.0, dist); seen = seen * (1.0 - sr.a * k) + sr.rgb * k; }
#endif
#if MIRROR_STEPS > 0
    if (rough < 0.46 && uHistOk > 0.5 && dist < 60.0) { vec3 mr = reflect(-V, N);
      vec2 mq = gl_FragCoord.xy + 19.0 * mod(uFrame, 61.0);      // (white noise, not the ordered one the shadows use: that one runs in diagonals, and a reflection found by it came out combed)
      mr = normalize(mr + (hash32(mq) - 0.5) * rough * 0.5);      // a rougher film spreads it: a lamp draws out into a streak
      if (mr.y > -0.2) { float open, k = smoothstep(0.46, 0.22, rough) * smoothstep(60.0, 40.0, dist); vec4 m = mirror(wp + N * 0.03, mr, dist, hash12(mq + 71.0), open);
        seen = mix(seen, mix(land, envAt(normalize(Rr), rough * (uEnvMips - 1.5)), skyK), open * k);      // nothing in the ray's way: the sky itself, not the share of it a lane is allowed
        seen = mix(seen, m.rgb, m.a * k); } }
#endif
    col += seen * envBRDF(f0, rough, NoV) * so;
    // lamps, hearths, torches
    for (int i = 0; i < ${MAXL}; i++) { if (i >= uLightN) break; vec4 lp = uLightPos[i]; vec3 Lv = lp.xyz - wp; float d2 = dot(Lv, Lv), r2 = lp.w * lp.w; if (d2 > r2) continue;
      float dl2 = sqrt(d2); vec3 Lp = Lv / dl2; float win = 1.0 - d2 * d2 / (r2 * r2); float att = win * win / (d2 + 1.3);
      if (uLightCol[i].a > 0.5) att *= pointVis(uLightCol[i].a, wp + N * (0.03 + 0.012 * dl2) - lp.xyz, lp.w);      // (one of the nearest: what stands between it and the point)
      float nl = trans > 0.0 ? sat((dot(N, Lp) + 0.5) / 1.5) : sat(dot(N, Lp)); vec3 Hp = normalize(Lp + V);
      col += (diff * nl + specGGX(f0, a2, sat(dot(N, Hp)), NoV, nl, sat(dot(V, Hp))) * nl) * uLightCol[i].rgb * att * (0.35 + 0.65 * ao); }
#if LIGHT_BOUNCE > 0
    // what a lamp or a fire lights is a lamp in turn: the pool of light on the floor under it throws a broad, dim glow back
    // up — onto the ceiling over a fire, the walls round it, the underside of a beam.  One soft light per lamp, lying on its
    // floor (uLightBnc.x) and facing up: a disc, so the light leaves it by the cosine, and as broad as the lamp is high.  No
    // shadow, but a face turned away from the pool gets none, so a wall's outside stays dark.  .y: how much (a light's .bounce, ?lbounce=k)
    for (int i = 0; i < ${MAXL}; i++) { if (i >= uLightN) break; vec4 lp = uLightPos[i], lb = uLightBnc[i]; if (lb.y <= 0.0) continue;
      float h = max(lp.y - lb.x, 0.3); vec3 Lv = vec3(lp.x, lb.x + 0.02, lp.z) - wp; float d2 = dot(Lv, Lv), r2 = lp.w * lp.w * 0.6; if (d2 > r2) continue;
      vec3 Lb = Lv * inversesqrt(max(d2, 1e-4)); float win = 1.0 - d2 * d2 / (r2 * r2);
      col += diff * sat(dot(N, Lb)) * sat(-Lb.y + 0.15) * uLightCol[i].rgb * (lb.y * win * win / (d2 + h * h + 0.5)) * (0.35 + 0.65 * ao); }
#endif
    // a machine's lamps: what stands in a beam is lit by it — and, for the one or two lamps with a shadow map, not what stands
    // behind a machine's leg or works as the lamp sees it
    for (int i = 0; i < ${MAXP}; i++) { if (i >= uLampN) break; vec4 lp = uLampPos[i], ld = uLampDir[i], lc = uLampCol[i]; vec3 Lv = lp.xyz - wp; float d2 = dot(Lv, Lv), r2 = lp.w * lp.w; if (d2 > r2) continue;
      float dl2 = sqrt(d2); vec3 Lp = Lv / dl2; float win = 1.0 - d2 * d2 / (r2 * r2), cs = dot(-Lp, ld.xyz), cone = ld.w < 1.5 ? smoothstep(ld.w * 0.97, mix(ld.w, 1.0, 0.45), cs) : 0.0;
      float att = win * win / (d2 + 1.3) * (cone + lc.a * 0.6) * exp(-uFog.x * dl2) * (lp.w < 0.0 ? 0.22 + 0.78 * smoothstep(1.0, 6.5, dl2) : 1.0);      // (the walker's own torch on a wall at arm's length is not a white disc)
      { int sk = beamSlot(i); if (sk >= 0 && att > 0.0) att *= beamVis(sk, wp + N * 0.04 * (1.0 + dl2 * 0.01)); }
      // what stands beside a beam in mist is lit by the lit mist itself, not only by the lamp: a leg next to a bright shaft is
      // not a black cut-out of it.  A soft fill from the beam's axis, by the air's density there, falling off a few beam radii out
      if (ld.w < 1.5 && lp.w > 0.0) { float along = dot(-Lv, ld.xyz); if (along > 0.0) { vec3 ax = lp.xyz + ld.xyz * along; float rp = distance(wp, ax), br = along * sqrt(max(1.0 - ld.w * ld.w, 0.0)) / max(ld.w, 0.2) + 0.3;
          float dens = uFog.x * exp(-uFog.y * max(wp.y - uFog.z, -12.0)), glow = exp(-max(rp - br, 0.0) / (br * 1.5 + 0.5)) * win * win * dens * 9.0 / (along * along + 1.3) * exp(-uFog.x * dl2);
          col += diff * lc.rgb * glow * (0.55 + 0.45 * sat(dot(N, normalize(ax - wp)))) * (0.35 + 0.65 * ao); } }
      float nl = trans > 0.0 ? sat((dot(N, Lp) + 0.5) / 1.5) : sat(dot(N, Lp)); vec3 Hp = normalize(Lp + V);
      col += (diff * nl + specGGX(f0, a2, sat(dot(N, Hp)), NoV, nl, sat(dot(V, Hp))) * nl) * lc.rgb * att * (0.35 + 0.65 * ao); }
    col += albedo * emis;
    if (uSearchD.w > 0.001) { vec3 lv = wp - uSearchP.xyz; float dl = length(lv); lv /= dl; float cs = dot(lv, uSearchD.xyz);      // the searchlight's spot (no shadow: it comes from overhead)
      if (cs > uSearchP.w) col += diff * vec3(0.95, 0.93, 0.86) * smoothstep(uSearchP.w, mix(uSearchP.w, 1.0, 0.35), cs) * sat(dot(N, -lv)) * uSearchD.w * uSearchK.y / (1.0 + dl * dl / 40000.0) * (0.3 + 0.7 * ao); }
    // lightning: a light with a place, not the scene turned up.  It reaches what sees the sky (not under a roof, less under
    // crowns or in a narrow lane), comes from where the flash is (the face toward it lit, the far side dark) and is
    // a broad source (a lit cloud): the wrap softens the terminator.  Wet ground gives a sheen toward it.
    if (uFlashP.w > 0.001) { vec3 Lf = uFlashP.xyz - wp; float dlf = length(Lf); Lf /= dlf; float dc = distance(uFlashP.xyz, uCamPos), fall = clamp(dc * dc / (dlf * dlf), 0.5, 2.0);
      float nlf = trans > 0.0 ? sat((dot(N, Lf) + 0.5) / 1.5) : sat((dot(N, Lf) + 0.2) / 1.2), vis = (1.0 - uCanopy.x * cv * 0.9) * smoothstep(0.22, 0.6, share);
#if SKY_REACH > 0
      if (dist < 90.0 && vis > 0.01) vis *= mix(1.0, flashOpen(wp, Lf, rnd), smoothstep(90.0, 60.0, dist));
#endif
      vec3 Hf = normalize(Lf + V);
      col += (diff * nlf + specGGX(f0, a2, sat(dot(N, Hf)), NoV, sat(dot(N, Lf)), sat(dot(V, Hf))) * sat(dot(N, Lf)) * (trans > 0.0 ? 0.15 : 1.0)) * uFlashC * uFlashP.w * uFlashK.x * fall * vis * (0.3 + 0.7 * ao); }
  }
  col = col * air.a + air.rgb;
#ifdef DEBUG_VIEW
  if (!isSky) { vec4 g0 = texture(tG0, vUv), g1 = texture(tG1, vUv), g2 = texture(tG2, vUv); vec3 N = nrmUnpack(g1.rgb); float k = 3.0;
    if (DEBUG_VIEW == 1) col = g0.rgb * g0.rgb * k; if (DEBUG_VIEW == 2) col = pow(N * 0.5 + 0.5, vec3(2.2)) * k; if (DEBUG_VIEW == 3) col = vec3(g1.a * g1.a) * k; if (DEBUG_VIEW == 4) col = vec3(ssao * ssao) * k; if (DEBUG_VIEW == 5) col = vec3(g0.a * g0.a) * k;
    if (DEBUG_VIEW == 6) col = vec3(shadowAt(wp, N, dot(N, uSunDir), rnd, SHADOW_TAPS) * cloudShadow(wp)) * k; if (DEBUG_VIEW == 7) col = air.rgb * 4.0; if (DEBUG_VIEW == 8) col = vec3(g2.a, g2.g, g2.b) * k; if (DEBUG_VIEW == 9) col = envAt(N, uEnvMips - 2.0) * 3.0; if (DEBUG_VIEW == 10) col = gi * k; if (DEBUG_VIEW == 11) col = dbgC * dbgC * k; }
#endif
  o = vec4(max(col, vec3(0.0)), 1.0);
}`;

  // ── temporal resolve: reproject, clip the history to what the neighbourhood allows, blend — onto the canvas grid ─
  const taaFS = `//#include head
//#include frame
in vec2 vUv; out vec4 o; uniform sampler2D tCur, tHist, tDepth, tVel; uniform vec4 uMove; uniform vec2 uJit; uniform float uBlend; uniform vec4 uOut; uniform vec3 uUp;      // uUp: canvas pixels a frame pixel, the mean of the weight below, 1 while resolving up
vec3 tm(vec3 c){ return c / (1.0 + max(c.r, max(c.g, c.b))); } vec3 itm(vec3 c){ return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-3); }
// The history is read where this pixel was a frame ago — between texels whenever the eye moves.  Read with two-by-two
// weights it loses a little sharpness every frame, and a walk is all motion: the picture goes soft and stays soft.
// A Catmull-Rom read (five taps for the nine that matter) keeps what the history had; the clip below takes its ringing.
vec3 histAt(vec2 uv){
#ifdef HIST_CUBIC
  vec2 p = uv * uOut.xy, c = floor(p - 0.5) + 0.5, f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, t0 = (c - 1.0) * uOut.zw, t3 = (c + 2.0) * uOut.zw, t12 = (c + w2 / w12) * uOut.zw;
  vec4 r = vec4(textureLod(tHist, vec2(t12.x, t0.y), 0.0).rgb, 1.0) * (w12.x * w0.y) + vec4(textureLod(tHist, vec2(t0.x, t12.y), 0.0).rgb, 1.0) * (w0.x * w12.y)
         + vec4(textureLod(tHist, t12, 0.0).rgb, 1.0) * (w12.x * w12.y) + vec4(textureLod(tHist, vec2(t3.x, t12.y), 0.0).rgb, 1.0) * (w3.x * w12.y) + vec4(textureLod(tHist, vec2(t12.x, t3.y), 0.0).rgb, 1.0) * (w12.x * w3.y);
  return max(r.rgb / r.a, vec3(0.0));
#else
  return textureLod(tHist, uv, 0.0).rgb;
#endif
}
vec3 ycc(vec3 c){ return vec3(dot(c, vec3(0.25, 0.5, 0.25)), dot(c, vec3(0.5, 0.0, -0.5)), dot(c, vec3(-0.25, 0.5, -0.25))); }
vec3 rgb(vec3 c){ return vec3(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }
void main(){
  vec2 uv = vUv + uJit, tx = uRes.zw;
  float dmin = textureLod(tDepth, uv, 0.0).r; vec2 un = uv;
  { vec2 q; float d; q = uv + vec2(tx.x, 0.0); d = textureLod(tDepth, q, 0.0).r; if (d < dmin) { dmin = d; un = q; } q = uv - vec2(tx.x, 0.0); d = textureLod(tDepth, q, 0.0).r; if (d < dmin) { dmin = d; un = q; }
    q = uv + vec2(0.0, tx.y); d = textureLod(tDepth, q, 0.0).r; if (d < dmin) { dmin = d; un = q; } q = uv - vec2(0.0, tx.y); d = textureLod(tDepth, q, 0.0).r; if (d < dmin) { dmin = d; un = q; } }
  vec3 wp = worldAt(uv, min(dmin, 0.999999)); if (dmin >= 0.999999) wp = uCamPos + (wp - uCamPos) * 1e4;
  vec4 pc = uPrevViewProj * vec4(wp, 1.0); vec2 puv = pc.xy / pc.w * 0.5 + 0.5;
  // (live: what walks under its own power says itself where it was — R.velocity — or its legs and wings are looked for where the
  // land behind them was, and are see-through at every step)
  if (uMove.x > 0.5) { vec4 mv = textureLod(tVel, un, 0.0); if (mv.b > 0.5) puv = vUv - mv.xy; }
  vec3 c = ycc(tm(textureLod(tCur, uv, 0.0).rgb)), m1 = c, m2 = c * c;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if (i == 0 && j == 0) continue; vec3 s = ycc(tm(textureLod(tCur, uv + vec2(float(i), float(j)) * tx, 0.0).rgb)); m1 += s; m2 += s * s; }
  m1 /= 9.0; vec3 sd = sqrt(max(m2 / 9.0 - m1 * m1, 0.0)) * 1.15 + mix(0.004, min(0.004, 0.0005 + 0.05 * m1.x), uMove.y);      // (the slack is a share of what is there: at night 0.004 was as much as the picture, and the last place hung in the new one)
  vec3 h = ycc(tm(histAt(puv)));
  h = clamp(h, m1 - sd, m1 + sd);
  float a = uBlend;
  // Resolving up: the frame has fewer pixels than the canvas, so this canvas pixel's sample of it fell somewhere within
  // a frame pixel of it.  Taken at the same weight every frame, the result is the frame stretched — as soft as the frame
  // is small, however long it is held.  So a pixel listens to a frame by how near its sample fell: over a jitter cycle
  // each canvas pixel is made of the samples that landed on it, and a still view comes up to the canvas's own detail.
  if (uUp.z > 0.5 && a < 1.0) { vec2 q = uv * uRes.xy, dq = (q - floor(q) - 0.5) * uUp.x; a *= clamp(exp(-2.29 * dot(dq, dq)) / uUp.y, 0.2, 2.2); }      // never deaf to a frame (what moves must not linger), never all ear (one sample is noise)
  // (a lightning flash, as it comes and as it goes: the last frame is another picture.  Inside the clamp's reach at every edge, it
  // drew a black line round each leaf and girder in the flash: on a flash's steps the pixel is this frame's)
  a = max(a, uMove.z);
  if (puv.x < 0.0 || puv.y < 0.0 || puv.x > 1.0 || puv.y > 1.0 || pc.w <= 0.0) a = 1.0;
  o = vec4(itm(rgb(mix(h, c, a))), 1.0);
}`;
  // ── the shutter: a film camera's 180° motion blur ───────────────────────────────────────────────────────────────
  // What moved since the last frame, and how far on the screen.  The world stands still, so for most of the picture that
  // is the camera's own motion, read from the depth and where the camera was; a machine moves under its own power, so its
  // pixels carry their own (velFS: each vertex through this frame's bones and the last's, the machines drawn again into a
  // small target).  What the camera rides with or follows stays sharp either way: a machine's own motion is measured
  // against the camera, and the world nearer than ~10 m is held still (a body followed at a few metres is held, the land
  // behind it streams).  The gather is McGuire's reconstruction: the direction is the fastest motion among the 16 px tiles
  // round the pixel, so a leg swinging past smears over the ground behind it, not only over itself; a sample in front of
  // the pixel counts as far as its own motion reaches, one behind as far as the pixel's does.  At most uMBlur.z px.  Films
  // only (and ?mblur=1): live play on a weak card pays nothing.
  const velVS = `//#include head
//#include frame
in vec3 position; in float bone; uniform mat4 projectionMatrix, viewMatrix, uVPc, uVPp; uniform highp sampler2D tBones, tBonesPrev; uniform vec4 uBone; out vec4 vC, vP;
void main(){ ivec2 q = ivec2(int(bone + 0.5) * 3, int(uBone.x + 0.5));
  vec4 r0 = texelFetch(tBones, q, 0), r1 = texelFetch(tBones, q + ivec2(1, 0), 0), r2 = texelFetch(tBones, q + ivec2(2, 0), 0);
  vec3 w = vec3(dot(r0.xyz, position) + r0.w, dot(r1.xyz, position) + r1.w, dot(r2.xyz, position) + r2.w);
  r0 = texelFetch(tBonesPrev, q, 0); r1 = texelFetch(tBonesPrev, q + ivec2(1, 0), 0); r2 = texelFetch(tBonesPrev, q + ivec2(2, 0), 0);
  vec3 wp = vec3(dot(r0.xyz, position) + r0.w, dot(r1.xyz, position) + r1.w, dot(r2.xyz, position) + r2.w);
  vC = uVPc * vec4(w, 1.0); vP = uVPp * vec4(wp, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`;
  const velFS = `//#include head
//#include frame
in vec4 vC, vP; uniform sampler2D tDepth; uniform float uVelK; out vec4 o;
void main(){ float d = texelFetch(tDepth, ivec2(gl_FragCoord.xy), 0).r; if (viewZ(gl_FragCoord.z) > viewZ(d) * 1.02 + 0.05) discard;      // (only where the machine is what the eye sees)
  vec2 c = vC.xy / vC.w * 0.5 + 0.5, p = vP.xy / max(vP.w, 1e-4) * 0.5 + 0.5; o = vec4((c - p) * uVelK, 1.0, 1.0); }`;
  // the fastest machine motion in each 16 px tile (.b: there is one)
  const velTileFS = `//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tVel;
void main(){ ivec2 t = ivec2(gl_FragCoord.xy) * 16, sz = textureSize(tVel, 0) - 1; vec2 best = vec2(0.0); float bl = -1.0;
  for (int j = 0; j < 16; j++) for (int i = 0; i < 16; i++) { vec4 v = texelFetch(tVel, min(t + ivec2(i, j), sz), 0); float l = dot(v.xy, v.xy); if (v.b > 0.5 && l > bl) { bl = l; best = v.xy; } }
  o = vec4(best, bl >= 0.0 ? 1.0 : 0.0, 1.0); }`;
  const mbFS = `//#include head
//#include hash
//#include frame
in vec2 vUv; out vec4 o; uniform sampler2D tSrc, tDepth, tVel, tVelTile; uniform vec4 uMBlur, uOut; uniform mat4 uMBInv, uMBPrev; uniform float uVelOn;
float nearK(float z){ return smoothstep(5.0, 14.0, z); }
vec2 lim(vec2 v){ float L = length(v * uOut.xy); return L > uMBlur.z ? v * (uMBlur.z / L) : v; }
vec2 velAt(vec2 uv, float d, float z){
  if (uVelOn > 0.5) { vec4 m = textureLod(tVel, uv, 0.0); if (m.b > 0.5) return lim(m.xy * uMBlur.y); }
  vec4 q = uMBInv * vec4(uv * 2.0 - 1.0, min(d, 0.999999) * 2.0 - 1.0, 1.0); vec3 wp = q.xyz / q.w; if (d >= 0.999999) wp = uCamPos + normalize(wp - uCamPos) * 1e5;
  vec4 pc = uMBPrev * vec4(wp, 1.0); if (pc.w <= 0.0) return vec2(0.0);
  return lim((uv - (pc.xy / pc.w * 0.5 + 0.5)) * uMBlur.y * (d >= 0.999999 ? 1.0 : nearK(z)));
}
float cone(float d, float l){ return sat(1.0 - d / max(l, 1e-3)); }
float cyl(float d, float l){ return 1.0 - smoothstep(0.95 * l, 1.05 * l + 1e-3, d); }
void main(){
  vec3 c0 = textureLod(tSrc, vUv, 0.0).rgb; float d = textureLod(tDepth, vUv, 0.0).r, z = viewZ(d);
  vec2 vX = velAt(vUv, d, z), vN = vX; float lX = length(vX * uOut.xy), lN = lX;
  if (uVelOn > 0.5) { vec2 ts = 1.0 / vec2(textureSize(tVelTile, 0));
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec4 m = textureLod(tVelTile, vUv + vec2(float(i), float(j)) * ts, 0.0); if (m.b < 0.5) continue;
      vec2 v = lim(m.xy * uMBlur.y); float l = length(v * uOut.xy); if (l > lN) { lN = l; vN = v; } } }
  if (lN < 0.6) { o = vec4(c0, 1.0); return; }
  float n = ign(gl_FragCoord.xy + mod(uFrame, 16.0) * vec2(5.588, 3.193)) - 0.5, wX = 1.0 / max(lX, 1.0), ws = wX; vec3 acc = c0 * wX; int N = int(uMBlur.w);
  for (int i = 0; i < 12; i++) { if (i >= N) break; float t = (float(i) + 0.5 + n) / float(N) - 0.5; vec2 uv = vUv + vN * t; float dist = abs(t) * lN;
    float dY = textureLod(tDepth, uv, 0.0).r, zY = viewZ(dY), lY = length(velAt(uv, dY, zY) * uOut.xy), sz = z * 0.03 + 0.05;
    float w = sat(1.0 - (zY - z) / sz) * cone(dist, lY) + sat(1.0 - (z - zY) / sz) * cone(dist, lX) + cyl(dist, lY) * cyl(dist, lX) * 2.0;
    acc += min(textureLod(tSrc, uv, 0.0).rgb, vec3(32.0)) * w; ws += w; }
  o = vec4(acc / ws, 1.0);
}`;
  const copyFS = `//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tSrc; void main(){ o = texture(tSrc, vUv); }`;
  // dual-filter bloom
  const downFS = `//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec4 uT; uniform float uFirst;
vec3 pre(vec3 c){ float l = max(c.r, max(c.g, c.b)); return uFirst > 0.5 ? c * (smoothstep(0.5, 3.0, l) * 0.92 + 0.08) / (1.0 + l * 0.03) : c; }
void main(){ vec2 h = uT.xy * 0.5; vec3 s = pre(texture(tSrc, vUv).rgb) * 4.0;
  s += pre(texture(tSrc, vUv - h).rgb) + pre(texture(tSrc, vUv + h).rgb) + pre(texture(tSrc, vUv + vec2(h.x, -h.y)).rgb) + pre(texture(tSrc, vUv + vec2(-h.x, h.y)).rgb);
  o = vec4(s / 8.0, 1.0); }`;
  const upFS = `//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tSrc, tAdd; uniform vec4 uT;
void main(){ vec2 h = uT.xy * 0.5; vec3 s = texture(tSrc, vUv + vec2(-h.x * 2.0, 0.0)).rgb + texture(tSrc, vUv + vec2(h.x * 2.0, 0.0)).rgb + texture(tSrc, vUv + vec2(0.0, -h.y * 2.0)).rgb + texture(tSrc, vUv + vec2(0.0, h.y * 2.0)).rgb;
  s += (texture(tSrc, vUv + vec2(-h.x, h.y)).rgb + texture(tSrc, vUv + h).rgb + texture(tSrc, vUv + vec2(h.x, -h.y)).rgb + texture(tSrc, vUv - h).rgb) * 2.0;
  o = vec4(s / 12.0 * uT.w + texture(tAdd, vUv).rgb * uT.z, 1.0); }`;      // uT.z: the weight of the level added here, uT.w: of the one coming up (only the smallest is weighted on its way)
  // the eye: a camera's meter.  The log of the brightness over a grid of a small bloom level, weighted to the middle; then
  // what lies far out of that spread is pulled in to its edge before the mean is taken, as a meter's histogram drops its
  // top and bottom percent — the sun, a lamp in the frame or a black doorway do not swing the whole picture.  The eye
  // closes on light faster than it opens in the dark (a camera's adaptation, up and down: 3 and 1.2 a second)
  const adaptFS = `//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tSrc, tPrev; uniform float uExposure, uKey, uDt; uniform vec4 uBlack;
void main(){ float s = 0.0, s2 = 0.0, ws = 0.0; float L[64]; float W[64];
  for (int j = 0; j < 8; j++) for (int i = 0; i < 8; i++) { vec2 p = vec2(float(i), float(j)); vec3 c = textureLod(tSrc, (p + 0.5) / 8.0, 0.0).rgb; float w = 1.0 - 0.55 * length(p - 3.5) / 4.95, l = log(max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4));
    L[j * 8 + i] = l; W[j * 8 + i] = w; s += l * w; s2 += l * l * w; ws += w; }
  float mu = s / ws, sd = sqrt(max(s2 / ws - mu * mu, 0.0)), lo = mu - 1.5 * sd, hi = mu + 1.0 * sd; s = 0.0;
  for (int k = 0; k < 64; k++) s += clamp(L[k], lo, hi) * W[k];
  float avg = exp(s / ws), need = uKey / max(avg * uExposure, 1e-4), sh = uBlack.z * smoothstep(uBlack.w, uBlack.w * 1.7, need), target = clamp(need, 0.42, uBlack.y + 0.4 * sh);      // (after dark the eye may not open all the way: night stays night)
  vec4 was = texture(tPrev, vec2(0.5)); if (was.r <= 0.0) was = vec4(target, sh, 0.0, 1.0);      // (.g: how much of the frame's need is past what the eye may open — a frame that is shade all over; .b: that need, to read)
  o = vec4(mix(was.r, target, sat(1.0 - exp(-uDt * (target < was.r ? 3.0 : 1.2)))), mix(was.g, sh, sat(1.0 - exp(-uDt * 1.2))), need, 1.0); }`;
  const finalFS = `//#include head
//#include hash
in vec2 vUv; out vec4 o; uniform sampler2D tColor, tBloom, tAdapt, tGhost; uniform vec4 uOut, uLens; uniform float uExposure, uBloomMix, uSharp, uTime; uniform vec4 uGrade, uSplit, uScout, uBlack; uniform vec3 uTintG, uLiftG;      // uScout: the scout's camera — how much, its fault now
// AgX display transform (Troy Sobotka; the constants as in three.js, MIT) with a look applied in its log space:
// power = contrast, satK = colour.  Bright saturated light goes pale instead of clipping to a flat primary.
vec3 agxCurve(vec3 x){ vec3 x2 = x * x, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232; }
vec3 agx(vec3 c, float power, float satK){
  const mat3 toWide = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956), toSRGB = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
  const mat3 inset = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859);
  const mat3 outset = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);
  c = inset * (toWide * max(c, 0.0)); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
  c = agxCurve(c);
  c = pow(max(c, 0.0), vec3(power)); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = l + satK * (c - l);
  c = outset * c; c = pow(max(c, 0.0), vec3(2.2)); return clamp(toSRGB * c, 0.0, 1.0);
}
void main(){
  // the scout's camera (a cheap wide lens on a machine that is not well): the picture bowed outward, colour fringes at the
  // edges, and when its fault crackles, bands of it torn sideways for a frame
  vec2 uv = vUv; float sc = uScout.x, asp = uOut.x / max(uOut.y, 1.0);
  if (sc > 0.0) { vec2 p = (vUv - 0.5) * vec2(asp, 1.0); float r2 = dot(p, p), k = 0.2 * sc; uv = p * (1.0 + k * r2) / (1.0 + k * (0.25 * asp * asp + 0.25)) / vec2(asp, 1.0) + 0.5;      /* (scaled so the corners stay in the picture: no black edge) */
    if (uScout.y > 0.0) { float band = floor(vUv.y * 36.0) + floor(uTime * 24.0) * 7.0; if (hash12(vec2(band, 3.1)) < uScout.y * 0.3) uv.x += (hash12(vec2(band, 7.7)) - 0.5) * 0.05 * uScout.y; } }
  vec3 c = texture(tColor, uv).rgb;
  // the lens.  uLens.x: lateral colour — red and blue focus at a slightly different size, so toward the corners the edges
  // part by a pixel or two (with the square of the distance from the middle, as a real lens's)
  if (uLens.x > 0.0 && sc <= 0.0) { vec2 cq = (uv - 0.5) * dot(uv - 0.5, uv - 0.5) * uLens.x; c.r = texture(tColor, uv - cq).r; c.b = texture(tColor, uv + cq).b; }
  if (sc > 0.0) { vec2 cq = (uv - 0.5) * (0.0045 * sc + 0.012 * uScout.y); c.r = texture(tColor, uv + cq).r; c.b = texture(tColor, uv - cq).b; }
  if (uSharp > 0.0) { vec2 t = uOut.zw; vec3 n = texture(tColor, uv + vec2(t.x, 0.0)).rgb, s = texture(tColor, uv - vec2(t.x, 0.0)).rgb, e = texture(tColor, uv + vec2(0.0, t.y)).rgb, w = texture(tColor, uv - vec2(0.0, t.y)).rgb;
    vec3 mn = min(c, min(min(n, s), min(e, w))), mx = max(c, max(max(n, s), max(e, w))); c = clamp(c + (c - (n + s + e + w) * 0.25) * uSharp, mn, mx); }
  // bloom moves light, it does not add a veil: what this pixel gave to the blur is taken off it, what its surround gave is
  // laid on.  A broad field the same everywhere (a white sky, a dark wood) is left as it was; a lamp spreads into the dark
  vec3 b = texture(tBloom, uv).rgb; { float l = max(c.r, max(c.g, c.b)); c = max(c + (b - c * (smoothstep(0.5, 3.0, l) * 0.92 + 0.08) / (1.0 + l * 0.03)) * uBloomMix, 0.0); }
  float ex = uExposure * texture(tAdapt, vec2(0.5)).r; c *= ex;
  // uLens.y: ghosts (off by default: a fire near the middle of the frame lays its ghost over itself as a milky column, ?ghost=k) — what is far brighter than the picture (the sun, a lamp) is reflected between the glass surfaces and
  // shows as faint coloured discs on the line through the middle of the frame, and a ring round the middle (uLens.z: off by default — a full ring round a campfire reads as a cheap flare, ?halo=k).
  // From a small bloom level, only what is over the white point; each ghost a little dispersed (red outside, blue in)
  if (uLens.y > 0.0) { vec2 fu = 1.0 - vUv, gv = (0.5 - fu) * 0.42; vec3 gh = vec3(0.0);
    const vec3 tint[4] = vec3[4](vec3(1.0, 0.75, 0.45), vec3(0.45, 0.8, 1.0), vec3(0.8, 1.0, 0.6), vec3(1.0, 0.55, 0.8));
    for (int i = 0; i < 4; i++) { vec2 g = fu + gv * float(i) * (i == 0 ? 0.6 : 1.0); float w = pow(sat(1.0 - length(0.5 - g) / 0.707), 6.0);
      vec2 dd = (g - 0.5) * 0.012; vec3 q = vec3(textureLod(tGhost, g + dd, 0.0).r, textureLod(tGhost, g, 0.0).g, textureLod(tGhost, g - dd, 0.0).b) * ex;
      gh += max(q - 1.2, 0.0) * w * tint[i] * (i == 0 ? 0.6 : 0.35); }
    vec2 hn = normalize(gv + 1e-5) * 0.36, hg = fu + hn; float hw = pow(sat(1.0 - length(0.5 - hg) / 0.5), 4.0);
    gh += max(textureLod(tGhost, hg, 0.0).rgb * ex - 1.2, 0.0) * hw * vec3(0.7, 0.85, 1.0) * uLens.z;
    c += gh * uLens.y; }
  // uLens.w: halation — film's red glow where a bright light meets the dark round it (the light scatters off the film base)
  if (uLens.w > 0.0) { vec3 bl = b * ex; c += max(bl - c, 0.0) * vec3(0.9, 0.22, 0.04) * uLens.w * smoothstep(0.6, 3.0, max(bl.r, max(bl.g, bl.b))); }
  c *= uTintG;
  vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * uGrade.z * 1.6;
  float shade = texture(tAdapt, vec2(0.5)).g;      // (a sunlit frame keeps its true blacks)
  c = agx(c, mix(uGrade.x, min(uGrade.x, 1.12), shade), uGrade.y);
  c = max(c + uLiftG * (1.0 - c), 0.0);
  float bp = uBlack.x * mix(1.0, 0.25, shade); c = c * c / (c + bp) * (1.0 + bp);                                            // a soft black point: what the air and the lens veil lift off black comes back down
  c = mix(c, c * c * (3.0 - 2.0 * c), uSplit.x);                                           // a little more shoulder and toe
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(vec3(1.0 - 0.07 * uSplit.y, 1.0, 1.0 + 0.10 * uSplit.y), vec3(1.0 + 0.05 * uSplit.z, 1.0, 1.0 - 0.07 * uSplit.z), smoothstep(0.12, 0.75, l2));   // cool shade, warm light
  c = pow(c, vec3(1.0 / 2.2));
  if (sc > 0.0) { float lc = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(lc), c, 1.0 - 0.28 * sc) * vec3(0.97, 1.0, 1.02);      // a small sensor: less colour, a cool cast,
    vec2 p = (vUv - 0.5) * vec2(asp, 1.0); c *= 1.0 - smoothstep(0.32, 1.05, length(p)) * 0.72 * sc;                                  // dark corners
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) c = vec3(0.0); }
  float g = hash13(vec3(gl_FragCoord.xy, mod(uTime * 60.0, 1000.0))) - 0.5, gl = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c += g * (uGrade.w * (0.3 + 0.7 * smoothstep(0.05, 0.5, gl)) + 0.07 * sc) + (hash12(gl_FragCoord.xy + 0.5) - 0.5) / 255.0;      // (and its noise; film grain sits in the mids, not on black)
  o = vec4(c, 1.0);
}`;

  // ── the lens: what is not at the distance it is focused on goes soft ────────────────────────────────────────────
  // It works on the lit picture before the temporal resolve, on the frame as it was jittered: a handful of taps a pixel
  // on a disc that is turned every frame, and the resolve that follows adds the frames up, so fourteen taps become a
  // couple of hundred.  A tap counts where its own blur disc reaches this pixel (a scatter read as a gather); what lies
  // behind a sharper pixel may not spread over it.  A map of the largest blur in each 8 px tile sizes the disc and lets
  // the sharp parts of the picture skip the work.  The focus is where the middle of the picture is — the median of nine
  // depths, eased like an eye finding its range — or the distance a still names.  R.lens = { tour, walk, shot, focus }.
  const DOFC = `
uniform vec4 uDof;                                                           // blur px·m, largest radius px, focus named in metres (0: the middle of the picture), spare
uniform sampler2D tFocus;
float cocAt(float z, float fd){ float k = uDof.x * (fd - 1.0 / z); return clamp(k < 0.0 ? k * 0.6 : k, -uDof.y, uDof.y); }      // + behind the focus, − in front of it (held back: a walk is not a macro shot)
float blurR(float k){ return max(abs(k) - 0.4, 0.0); }                                              // under half a pixel is sharp
`;
  const focusFS = `//#include head
//#include frame
in vec2 vUv; out vec4 o; uniform sampler2D tDepth, tPrev; uniform float uDt; uniform vec4 uDof;
#define s2(a, b) { float t = a; a = min(t, b); b = max(t, b); }
#define mn3(a, b, c) s2(a, b); s2(a, c);
#define mx3(a, b, c) s2(b, c); s2(a, c);
#define mnmx3(a, b, c) mx3(a, b, c); s2(a, b);
#define mnmx4(a, b, c, d) s2(a, b); s2(c, d); s2(a, c); s2(b, d);
#define mnmx5(a, b, c, d, e) s2(a, b); s2(c, d); mn3(a, c, e); mx3(b, d, e);
#define mnmx6(a, b, c, d, e, f) s2(a, d); s2(b, e); s2(c, f); mn3(a, b, c); mx3(d, e, f);
void main(){
  float v[9]; vec2 j = vec2(fract(uFrame * 0.61803), fract(uFrame * 0.75488)) - 0.5, asp = vec2(uRes.y / uRes.x, 1.0);
  for (int i = 0; i < 9; i++) { vec2 g = vec2(float(i % 3), float(i / 3)) - 1.0; v[i] = 1.0 / viewZ(textureLod(tDepth, vec2(0.5, 0.5) + (g * 0.034 + j * 0.022) * asp, 0.0).r); }
  mnmx6(v[0], v[1], v[2], v[3], v[4], v[5]); mnmx5(v[1], v[2], v[3], v[4], v[6]); mnmx4(v[2], v[3], v[4], v[7]); mnmx3(v[3], v[4], v[8]);
  float target = uDof.z > 0.0 ? 1.0 / uDof.z : clamp(v[4], 1.0 / 400.0, 1.0 / 0.7);                 // in dioptres: that is the scale a lens moves on
  float prev = texture(tPrev, vec2(0.5)).r; if (prev <= 0.0) prev = target;
  o = vec4(mix(prev, target, sat(1.0 - exp(-uDt * 3.2))), 0.0, 0.0, 1.0);
}`;
  const dofTileFS = `//#include head
//#include frame
${DOFC}
in vec2 vUv; out vec4 o; uniform sampler2D tDepth;
void main(){ float fd = texture(tFocus, vec2(0.5)).r, m = 0.0;
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) m = max(m, blurR(cocAt(viewZ(textureLod(tDepth, vUv + (vec2(float(i), float(j)) - 1.5) * 2.0 * uRes.zw, 0.0).r), fd)));
  o = vec4(m / uDof.y, 0.0, 0.0, 1.0); }`;
  const dofSpreadFS = `//#include head
in vec2 vUv; out vec4 o; uniform sampler2D tSrc; uniform vec4 uT;                                    // 1/size of the tile map, the largest radius in tiles
void main(){ float m = 0.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { float s = textureLod(tSrc, vUv + vec2(float(i), float(j)) * uT.xy, 0.0).r; if (s * uT.z > float(max(abs(i), abs(j))) - 1.0) m = max(m, s); }   // a blur reaches only as far as its radius
  o = vec4(m, 0.0, 0.0, 1.0); }`;
  const dofFS = `//#include head
//#include hash
//#include frame
${DOFC}
in vec2 vUv; out vec4 o; uniform sampler2D tSrc, tDepth, tTile;
void main(){
  vec3 c0 = textureLod(tSrc, vUv, 0.0).rgb; float fd = texture(tFocus, vec2(0.5)).r;
  float z0 = viewZ(textureLod(tDepth, vUv, 0.0).r), r0 = blurR(cocAt(z0, fd)), R = max(texture(tTile, vUv).r * uDof.y, r0);
  if (R < 0.5) { o = vec4(c0, 1.0); return; }
  float n0 = ign(gl_FragCoord.xy + mod(uFrame, 64.0) * vec2(5.588, 3.193)), n1 = fract(n0 * 7.31 + 0.37 + mod(uFrame, 16.0) * 0.618);
  float w0 = 1.0 / (r0 * r0 + 1.0), ws = w0, wt = R * R / float(DOF_TAPS); vec3 acc = c0 * w0;
  for (int i = 0; i < DOF_TAPS; i++) {
    float rr = sqrt((float(i) + n1) / float(DOF_TAPS)) * R, a = float(i) * 2.39996323 + n0 * TAU; vec2 uv = vUv + vec2(cos(a), sin(a)) * rr * uRes.zw;
    float z = viewZ(textureLod(tDepth, uv, 0.0).r), r = blurR(cocAt(z, fd)); if (z > z0) r = min(r, r0 * 2.0);          // what is behind does not spread over what is sharper in front
    float w = sat(r - rr + 0.5) * wt / (r * r + 1.0);
    acc += min(textureLod(tSrc, uv, 0.0).rgb, vec3(DOF_MAX)) * w; ws += w; }
  o = vec4(acc / ws, 1.0);
}`;

  // ── targets ─────────────────────────────────────────────────────────────────────────────────────────────────────
  const disp = (x) => { if (!x) return; if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); };
  // the lens.  amount: the blur radius of what is infinitely far, as a part of the picture's height, when the focus is
  // at 1 m (so 0.026 → 0.26 % of the height with the focus at 10 m: a fast cinema lens, not a miniature).  tour / walk /
  // shot: how much of it each way of looking gets (0 … 1 and beyond).  focus: metres, for a still (0: the middle).
  const LZ = (R.lens = { on: false, amount: 0.026, max: 0.013, tour: 1, walk: 0, shot: 0, focus: 0, k: 0 });
  R.resize = (W, H) => {
    const G = LR.gpu; R.W = Math.max(8, W | 0); R.H = Math.max(8, H | 0); G.renderer.setSize(R.W, R.H, false);
    [R.histA, R.histB, R.mbRT].forEach(disp); (R.bloom || []).forEach(disp); R.mbRT = null;
    if (R.mbOn) R.mbRT = LR.rt(R.W, R.H, { type: G.hdrType });
    R.histA = LR.rt(R.W, R.H, { type: G.hdrType }); R.histB = LR.rt(R.W, R.H, { type: G.hdrType }); R.histValid = false;
    R.bloom = []; let bw = R.W >> 1, bh = R.H >> 1; for (let i = 0; i < G.tier.bloom && bw > 4 && bh > 4; i++) { R.bloom.push(LR.rt(bw, bh, { type: G.hdrType })); bw >>= 1; bh >>= 1; }
    R.bloomUp = R.bloom.slice(0, -1).map((b) => LR.rt(b.width, b.height, { type: G.hdrType }));
    PU.uOut.value.set(R.W, R.H, 1 / R.W, 1 / R.H);
    R.setScale(R.scale, true);
  };
  R.setScale = (s, force) => {
    const G = LR.gpu; R.giOn = G.tier.gi > 0 && !LR.off.has('gi'); s = LR.clamp(s, 0.35, LR.RENDER ? 2 : 1);      /* (a film drawn frame by frame may draw bigger than its picture and shrink it: supersampling, for what moves and so gets no help from the history) */ const w = Math.max(8, Math.round(R.W * s)), h = Math.max(8, Math.round(R.H * s));
    if (!force && w === R.w && h === R.h) return; R.scale = s; R.w = w; R.h = h;
    [R.gbuf, R.hdr, R.ao, R.aoB, R.air, R.copy, R.gi, R.giB, R.dofRT, R.dofTile, R.dofTileB, R.skyA, R.skyB, R.skyF].forEach(disp);
    const dt = new T.DepthTexture(w, h); dt.type = T.UnsignedIntType; dt.format = T.DepthFormat; dt.minFilter = dt.magFilter = T.NearestFilter;
    R.gbuf = LR.rt(w, h, { count: 3, depth: true, depthTexture: dt, filter: T.NearestFilter });
    R.hdr = LR.rt(w, h, { type: G.hdrType });
    const hw = Math.max(4, w >> 1), hh = Math.max(4, h >> 1);
    R.ao = LR.rt(hw, hh, { format: T.RedFormat, filter: T.NearestFilter }); R.aoB = LR.rt(hw, hh, { format: T.RedFormat, filter: T.NearestFilter });
    R.air = LR.rt(hw, hh, { type: G.hdrType, filter: T.NearestFilter }); R.copy = LR.rt(hw, hh, { type: G.hdrType });
    if (R.skyCOn) { const dv = G.tier.name === 'medium' ? 4 : 3, sw = Math.max(4, Math.ceil(w / dv)), sh = Math.max(4, Math.ceil(h / dv)); R.skyA = LR.rt(sw, sh, { type: G.hdrType }); R.skyB = LR.rt(sw, sh, { type: G.hdrType }); R.skyCWas = false; }
    if (R.giOn) { R.gi = LR.rt(hw, hh, { type: G.hdrType, filter: T.NearestFilter }); R.giB = LR.rt(hw, hh, { type: G.hdrType, filter: T.NearestFilter }); }
    if (R.lens.on) { const tw = Math.max(1, Math.ceil(w / 8)), th = Math.max(1, Math.ceil(h / 8)); R.dofRT = LR.rt(w, h, { type: G.hdrType }); R.dofTile = LR.rt(tw, th, { format: T.RedFormat, filter: T.NearestFilter }); R.dofTileB = LR.rt(tw, th, { format: T.RedFormat }); }
    PU.tG0.value = R.gbuf.textures[0]; PU.tG1.value = R.gbuf.textures[1]; PU.tG2.value = R.gbuf.textures[2]; PU.tDepth.value = dt; PU.tAir.value = R.air.texture; PU.tHDR.value = R.hdr.texture; PU.tCur.value = R.hdr.texture; PU.tCopy.value = R.copy.texture;
    PU.uHalf.value.set(hw, hh, 1 / hw, 1 / hh); U.uRes.value.set(w, h, 1 / w, 1 / h);
  };

  R.initPost = () => {
    PR.init();
    const G = LR.gpu, tier = G.tier, S = SKY(); R.giOn = tier.gi > 0 && !LR.off.has('gi');
    LZ.amount = 0.026 * LR.qn('dof', 1); LZ.on = tier.name !== 'low' && G.halfFloat && !LR.off.has('dof') && LZ.amount > 0;
    const white = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true; R.white = white; const black = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true; R.black = black;
    PU.uEnvMips.value = LR.sky.envMips; PU.uSharp.value = tier.taaSharp; PU.tCanopy.value = white;
    const aoQ = [[2, 3], [2, 3], [2, 4], [3, 5]][tier.ao];
    R.mAO = LR.pass(aoFS, Object.assign(LR.uni(FRAME), { tDepth: PU.tDepth, tG1: PU.tG1, uHalf: PU.uHalf }), { defines: { AO_SLICES: aoQ[0], AO_STEPS: aoQ[1] } });
    R.mAOB = LR.pass(aoBlurFS, Object.assign(LR.uni(FRAME), { tDepth: PU.tDepth, tAO: v(null), uHalf: PU.uHalf }));
    if (R.giOn) { R.mGI = LR.pass(giFS, Object.assign(LR.uni(FRAME), { tDepth: PU.tDepth, tG1: PU.tG1, tG2: PU.tG2, tHist: v(null), uHalf: PU.uHalf }), { defines: { GI_RAYS: tier.gi | 0, GI_STEPS: 8, GI_DEBUG: LR.qn('gidbg', 0) | 0 } }); R.mGIB = LR.pass(giBlurFS, Object.assign(LR.uni(FRAME), { tDepth: PU.tDepth, tGI: v(null), uHalf: PU.uHalf })); }
    R.mAir = LR.pass(airFS, Object.assign(LR.uni(FRAME + ' ' + AIRU + ' ' + SHU), S, { tDepth: PU.tDepth, uHalf: PU.uHalf, uEnvMips: PU.uEnvMips, tCanopy: PU.tCanopy, uCanopyRect: PU.uCanopyRect, uCanopy: PU.uCanopy, uShaft: PU.uShaft, uAirGlow: PU.uAirGlow, uLampPos: PU.uLampPos, uLampDir: PU.uLampDir, uLampCol: PU.uLampCol, uLampN: PU.uLampN, uLightPos: PU.uLightPos, uLightCol: PU.uLightCol, uLightN: PU.uLightN, uFlashP: PU.uFlashP, uFlashC: PU.uFlashC, uFlashK: PU.uFlashK, uAerial: PU.uAerial, uSearchP: PU.uSearchP, uSearchD: PU.uSearchD, uSearchK: PU.uSearchK, tBeam: PU.tBeam, uBeamMat: PU.uBeamMat, uBeamIdx: PU.uBeamIdx, uBeamNF: PU.uBeamNF, uShAt: PU.uShAt }), { defines: { AIR_STEPS: tier.vol, AIR_REACH: '150.0', SHAFT_STEPS: LR.off.has('shafts') ? 0 : tier.vol >= 24 ? 36 : tier.vol >= 16 ? 28 : tier.vol >= 12 ? 20 : 0 } });
    // WebGPU: the near air from a volume filled by compute shaders (74_froxel), not walked per pixel
    if (LR.froxel.init(R, R.mAir.uniforms)) { R.mAir.defines.FROXEL = 1; R.mAir.uniforms.tFroxel = LR.froxel.tFroxel; R.mAir.uniforms.uFx = LR.froxel.uFx; R.mAir.needsUpdate = true; }
    const gssr = !!(LR.ssr && LR.ssr.want()); if (gssr) LR.ssr.init();      // WebGPU: the wet ground's reflections from 78_ssr, in place of the mirror below
    // the sky's clouds as volumes on the live page (not low; ?off=skyc for the flat layer): steps by tier
    R.skyCOn = tier.name !== 'low' && !LR.off.has('skyc');
    if (R.skyCOn) { const nz = LR.cloud && LR.cloud.noise && !LR.off.has('sky3d') ? LR.cloud.noise() : null;      /* (the bank's noise volumes: Perlin-Worley cumulus; ?off=sky3d for the old stacked-slice noise) */
      R.mSkyC = LR.pass(skyCloudFS, Object.assign(LR.uni(FRAME + ' ' + AIRU), S, { tSkyHist: v(null), uSkyHistOk: v(0) }, nz ? { tSkyN3: v(nz.n3), tSkyDet: v(nz.det) } : {}), { defines: Object.assign({ SKYC_PASS: 1, CLOUD_STEPS: { medium: 24, high: 36 }[tier.name] || 44 }, nz ? { SKY3D: 1 } : {}) });
      /* (a film: the same pass at full size, a fixed start along each ray and no history — each frame stands alone — and the film's
         steps; the light pass cannot read the two noise volumes itself: it is at WebGPU's sixteen textures) */
      R.mSkyCF = nz ? LR.pass(skyCloudFS, Object.assign({}, R.mSkyC.uniforms, { tSkyHist: v(null), uSkyHistOk: v(0) }), { defines: { SKYC_PASS: 1, SKYC_FILM: 1, CLOUD_STEPS: 56, SKY3D: 1 } }) : null;
      R.mSkyLay = LR.pass(skyLayFS, Object.assign(LR.uni(FRAME + ' ' + AIRU), { tDepth: PU.tDepth, tSkyC: v(null), uFlashP: PU.uFlashP, uFlashK: PU.uFlashK, uFlashC: PU.uFlashC, uLampPos: PU.uLampPos, uLampDir: PU.uLampDir, uLampCol: PU.uLampCol, uLampN: PU.uLampN, uLightPos: PU.uLightPos, uLightCol: PU.uLightCol, uLightN: PU.uLightN, uSearchP: PU.uSearchP, uSearchD: PU.uSearchD, uSearchK: PU.uSearchK, tBeam: PU.tBeam, uBeamMat: PU.uBeamMat, uBeamIdx: PU.uBeamIdx, uBeamNF: PU.uBeamNF, uShAt: PU.uShAt }), { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor }); }
    R.mLight = LR.pass(lightFS, Object.assign(LR.uni(FRAME + ' ' + AIRU + ' ' + SHU + ' uShadowZ uTopo uTopoRect uTopoUnder'), S, { tG0: PU.tG0, tG1: PU.tG1, tG2: PU.tG2, tDepth: PU.tDepth, tAO: PU.tAO, tAir: PU.tAir, uHalf: PU.uHalf, uEnvMips: PU.uEnvMips, tCanopy: PU.tCanopy, uCanopyRect: PU.uCanopyRect, uCanopy: PU.uCanopy, uLightPos: PU.uLightPos, uLightCol: PU.uLightCol, uLightBnc: PU.uLightBnc, uLightN: PU.uLightN, uLampPos: PU.uLampPos, uLampDir: PU.uLampDir, uLampCol: PU.uLampCol, uLampN: PU.uLampN, uFill: PU.uFill, tGI: PU.tGI, uBounce: PU.uBounce, tHist: gssr ? LR.ssr.U.tSSR : PU.tHistL, uHistOk: PU.uHistOk, uFlashP: PU.uFlashP, uFlashC: PU.uFlashC, uFlashK: PU.uFlashK, uZenFill: PU.uZenFill, uSearchP: PU.uSearchP, uSearchD: PU.uSearchD, uSearchK: PU.uSearchK, tBeam: PU.tBeam, uBeamMat: PU.uBeamMat, uBeamIdx: PU.uBeamIdx, uBeamNF: PU.uBeamNF, uShAt: PU.uShAt, uSkyC: PU.uSkyC }), { defines: Object.assign(R.skyCOn ? { SKYC: 1 } : {}, tier.name === 'low' || LR.off.has('pcss') ? {} : { PCSS: 1, PCSS_TAPS: tier.name === 'medium' ? 8 : tier.name === 'high' ? 12 : 16, PCSS_ANGLE: (Math.tan((LR.qn('pcss', 1.4) * Math.PI) / 360)).toFixed(5), PCSS_WIDTH: '0.3' }, { SHADOW_TAPS: tier.shadowTaps, SKY_REACH: LR.off.has('skyshare') ? 0 : tier.gi >= 3 ? 3 : tier.ao > 0 ? 2 : 0, SKY_CONE: LR.off.has('skyshare') || LR.off.has('skycone') || !(tier.ao > 0) ? 0 : tier.gi >= 3 ? 8 : 6, CONE_STEPS: tier.gi >= 3 ? 8 : 6, LIGHT_BOUNCE: LR.off.has('lbounce') || !(tier.gi >= 2) ? 0 : 1, CONTACT_STEPS: LR.off.has('contact') ? 0 : tier.contact | 0, MIRROR_STEPS: LR.off.has('mirror') || gssr ? 0 : tier.mirror | 0, MIRROR_REACH: '90.0', MIRROR_FINE: tier.mirror >= 24 ? 5 : tier.mirror >= 18 ? 4 : 3 }, gssr ? { GSSR: 1 } : {}, LR.qn('dbg', 0) ? { DEBUG_VIEW: LR.qn('dbg', 0) } : {}) });
    R.mTAA = LR.pass(taaFS, Object.assign(LR.uni(FRAME), { tCur: PU.tCur, tHist: PU.tHist, tDepth: PU.tDepth, uJit: PU.uJit, uBlend: PU.uBlend, uOut: PU.uOut, uUp: PU.uUp, tVel: { value: R.black }, uMove: { value: new T.Vector4(0, 0, 0, 0) } }), { defines: LR.off.has('cubic') ? {} : { HIST_CUBIC: 1 } });
    R.mCopy = LR.pass(copyFS, { tSrc: v(null) });
    // the local shadow atlas: one depth texture (compared in hardware; a WebGPU stage reads sixteen textures at most), always
    // bound — a map not drawn this frame is just not asked.  Its bottom row: the two beams' maps (high and ultra tiers and films;
    // ?beamsh=0 or ?off=beamshadow: none), side by side, B² each.  Above them, cube faces of F² for the nearest lamps and fires
    // (R.pointShadows; ?off=pointshadow: none): eight to a row, six rows — eight lights, of which a tier uses 4 (medium), 6 (high),
    // 8 (ultra, films); none on low.  Atlas 1024 (medium) · 1536 (high) · 2048 (ultra, films): B a quarter of it, F an eighth.
    { const bOk = !LR.off.has('beamshadow') && LR.q('beamsh') !== '0' && (tier.name === 'high' || tier.name === 'ultra' || LR.RENDER); BS.on = bOk;
      const pN = LR.off.has('pointshadow') || tier.name === 'low' ? 0 : LR.RENDER || tier.name === 'ultra' ? 8 : tier.name === 'high' ? 6 : 4; PS.n = pN;
      const A = !bOk && !pN ? 16 : LR.RENDER || tier.name === 'ultra' ? 2048 : tier.name === 'high' ? 1536 : 1024;
      const dt = new T.DepthTexture(A, A); dt.type = T.UnsignedIntType; dt.format = T.DepthFormat; dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter;
      BS.rt = LR.rt(A, A, { format: T.RedFormat, type: T.UnsignedByteType, depth: true, depthTexture: dt, filter: T.NearestFilter });
      BS.A = A; BS.s0 = A / 4; PS.F = A / 8; PS.g = 1 + 4 / PS.F;      /* (the guard: two texels each side, as a share of the 90° view's half-width) */
      { const r = G.renderer; r.setRenderTarget(BS.rt); r.clear(true, true, false); r.setRenderTarget(null); }      /* (set up now, whether or not one is ever drawn: a shadow sampler bound to a depth texture never allocated is an invalid draw, and the light pass came out black on the tiers that draw none) */
      PU.tBeam.value = BS.rt.depthTexture; PU.uBeamIdx.value.set(-1, -1, 1 / BS.s0, 0); PU.uShAt.value.set(0.25, 0.125, PS.g, 1 / PS.F);
      BS.cams = [0, 1].map(() => new T.PerspectiveCamera(30, 1, 1, 100)); PS.cam = new T.PerspectiveCamera((Math.atan(PS.g) * 360) / Math.PI, 1, 0.05, 10); PS.cam.matrixAutoUpdate = false; PS.slots = new Array(pN).fill(null); PS.dirty = new Array(pN).fill(true); }
    // the shutter: on the higher tiers (or ?mblur=1); used in films (R.film, ?film=1) — or always with ?mblur=1
    { const mq = LR.q('mblur'); R.mbForce = mq === '1'; R.mbOn = !LR.off.has('mblur') && mq !== '0' && G.halfFloat && (R.mbForce || tier.name === 'high' || tier.name === 'ultra');
      if (R.mbOn) { R.mMB = LR.pass(mbFS, Object.assign(LR.uni(FRAME), { tSrc: v(null), tDepth: PU.tDepth, tVel: v(null), tVelTile: v(null), uVelOn: v(0), uMBlur: PU.uMBlur, uOut: PU.uOut, uMBInv: v(new T.Matrix4()), uMBPrev: v(new T.Matrix4()) }));
        R.mVelTile = LR.pass(velTileFS, { tVel: v(null) }); R.velOn = !LR.off.has('mvel'); if (R.W) R.mbRT = R.mbRT || LR.rt(R.W, R.H, { type: G.hdrType }); } }
    if (LZ.on) { LZ.focA = LR.rt(1, 1, { type: G.hdrType, filter: T.NearestFilter }); LZ.focB = LR.rt(1, 1, { type: G.hdrType, filter: T.NearestFilter });
      R.mFocus = LR.pass(focusFS, Object.assign(LR.uni(FRAME), { tDepth: PU.tDepth, tPrev: v(null), uDt: PU.uDt, uDof: PU.uDof }));
      R.mDofTile = LR.pass(dofTileFS, Object.assign(LR.uni(FRAME), { tDepth: PU.tDepth, tFocus: PU.tFocus, uDof: PU.uDof }));
      R.mDofSpread = LR.pass(dofSpreadFS, { tSrc: v(null), uT: v(new T.Vector4()) });
      R.mDof = LR.pass(dofFS, Object.assign(LR.uni(FRAME), { tSrc: PU.tHDR, tDepth: PU.tDepth, tTile: v(null), tFocus: PU.tFocus, uDof: PU.uDof }), { defines: { DOF_TAPS: tier.name === 'medium' ? 9 : tier.name === 'high' ? 14 : 22, DOF_MAX: '24.0' } }); }
    R.mDown = LR.pass(downFS, { tSrc: v(null), uT: v(new T.Vector4()), uFirst: v(0) });
    R.mUp = LR.pass(upFS, { tSrc: v(null), tAdd: v(null), uT: v(new T.Vector4()) });
    R.adaptA = LR.rt(1, 1, { type: G.hdrType, filter: T.NearestFilter }); R.adaptB = LR.rt(1, 1, { type: G.hdrType, filter: T.NearestFilter });
    R.mAdapt = LR.pass(adaptFS, { tSrc: v(null), tPrev: v(null), uExposure: PU.uExposure, uKey: PU.uKey, uDt: PU.uDt, uBlack: PU.uBlack });
    R.mFinal = LR.pass(finalFS, { tColor: v(null), tBloom: PU.tBloom, tGhost: v(R.black), uLens: v(LR.off.has('lens') || tier.name === 'low' ? new T.Vector4(0, 0, 0, 0) : new T.Vector4(LR.qn('lensca', 0.008), LR.qn('ghost', 0), LR.qn('halo', 0), LR.qn('halation', 0.06))), tAdapt: PU.tAdapt, uOut: PU.uOut, uExposure: PU.uExposure, uBloomMix: PU.uBloomMix, uSharp: PU.uSharp, uTime: U.uTime, uGrade: PU.uGrade, uSplit: PU.uSplit, uTintG: PU.uTintG, uLiftG: PU.uLiftG, uScout: PU.uScout, uBlack: PU.uBlack });
  };

  // nearest lamps and fires → the lighting pass
  const lv = new T.Vector3();
  let BNC = -1;
  R.gatherLights = (cam, time) => {
    if (BNC < 0) BNC = LR.qn('lbounce', 1);      // ?lbounce=k: the lamps' floor bounce k times as strong (0: none)
    const all = LR.world.lights, on = U.uWx2.value.z, max = Math.min(MAXL, LR.gpu.tier.lights), list = [];
    for (let i = 0; i < all.length; i++) { const l = all[i]; const k = l.kind === 'fire' ? Math.max(on, l.day || 0.35) : on; if (k < 0.01) continue; const dx = l.x - cam.position.x, dy = l.y - cam.position.y, dz = l.z - cam.position.z, d = LR.hyp(dx, dy, dz); if (d > 75 + l.r) continue; l._d = d; l._k = k; list.push(l); }
    list.sort((a, b) => a._d - a.r * 1.5 - (b._d - b.r * 1.5)); const n = Math.min(max, list.length);
    // of those, only the ones whose reach comes into the picture are handed to the passes: every pixel walks this list
    const SH = LR.render.shadow, cull = !LR.off.has('lightcull'); if (cull) SH.look(cam, 0); let nv = 0, rn = 0;
    for (const l of list) l._i = -1;
    for (let j = 0; j < n; j++) { const l = list[j];
      if (l._fy === undefined) l._fy = LR.player && LR.player.groundAt ? LR.player.groundAt(l.x, l.z, l.y).y : LR.land.h(l.x, l.z);      // the floor under it (the deck, the slab, else the land), once
      if (cull && !SH.seen(l.x, l.y, l.z, l.r, 0) && !SH.seen(l.x, l._fy, l.z, l.r * 0.78, 0)) continue; const i = (l._i = nv++); if (j < 8) rn = nv; const f = 1 + l.flicker * (Math.sin(time * 9.1 + l.phase) * 0.5 + Math.sin(time * 14.7 + l.phase * 2.3) * 0.3 + Math.sin(time * 3.3 + l.phase * 0.7) * 0.4);
      const p = l.power * l._k * f * LR.sm(75 + l.r, 55, l._d); PU.uLightPos.value[i].set(l.x, l.y, l.z, l.r); PU.uLightCol.value[i].set(l.color[0] * p, l.color[1] * p, l.color[2] * p, 0);
      PU.uLightBnc.value[i].set(l._fy, (l.bounce !== undefined ? l.bounce : 1.0) * BNC, 0, 0); }
    PU.uLightN.value = nv; PU.uRainLN.value = rn; R.info.lights = n; R.pickPointShadows(list, n, nv);
    // moving lamps (LR.mech fills R.lamps each frame): the nearest and brightest
    const lamps = LR.off.has('lamps') ? [] : (R.lamps || []).filter((l) => l.power > 0.002); for (const l of lamps) { l._d = LR.hyp(l.p[0] - cam.position.x, l.p[1] - cam.position.y, l.p[2] - cam.position.z); l._s = l.power * (l.beam ? 6 : 1) / (1 + l._d * 0.02); } lamps.sort((a, b) => b._s - a._s);
    const mm = Math.min(MAXP, lamps.length); let m = 0; for (let j = 0; j < mm; j++) { const l = lamps[j]; l._i = -1; if (cull && !SH.seen(l.p[0], l.p[1], l.p[2], l.range, 0)) continue; const i = (l._i = m++); PU.uLampPos.value[i].set(l.p[0], l.p[1], l.p[2], l.self ? -l.range : l.range);      /* a negative range marks the eye's own lamp (lampAir) */ PU.uLampDir.value[i].set(l.d[0], l.d[1], l.d[2], l.beam ? Math.cos(l.cone) : 2); PU.uLampCol.value[i].set(l.color[0] * l.power, l.color[1] * l.power, l.color[2] * l.power, l.eye ? 0 : l.spill === undefined ? (l.beam ? 0.06 : 1) : l.spill); }      /* (from inside its own head a lamp lights no halo round the lens) */
    PU.uLampN.value = m; R.info.lamps = mm;
    // the one or two brightest machine beams among them get a shadow map this frame (never the walker's own torch)
    BS.pick = []; if (BS.on) for (let i = 0; i < mm && BS.pick.length < 2; i++) { const l = lamps[i]; if (l.beam && !l.self && !l.arc && l.unit && l.unit.shadows && l.power > 0.05) BS.pick.push({ i: l._i, l }); }
    BS.pick = BS.pick.filter((q) => q.i > -1);      /* (picked from the whole list, so turning the head does not hand a shadow from one beam to another) */
  };

  // ── the machines' shadows in their own beams ───────────────────────────────────────────────────────────────────
  // A giant's eye lamp shines down past its own legs; unshadowed, its beam lit the air behind them and every leg in front of
  // that glow read as a pale flat cut-out.  So each frame the one or two brightest machine beams in the lamp list are given
  // a depth map: a perspective camera at the lamp looking down its beam (field of view: the cone and a margin), drawing every
  // machine near it (each unit's middle level of detail, skinned with the same bones and material as its sun shadow).  The
  // air pass asks it at every step along the beam, the lighting pass at what the beam lights.  Near plane past the lamp's own
  // housing.  Two maps of 384² (512² on ultra and in films), a few skinned meshes each: well inside any frame budget.
  // The lamp sits in its machine's head, behind a hood: seen from the lamp, the housing round it fills most of the map.  So the
  // map is drawn with a material of its own (the same skinning) that leaves out everything within a clear radius of the
  // lamp — the head and hood, a few metres — and keeps the legs and works out where the beam crosses them.
  const beamVS = `//#include head
//#include frame
in vec3 position; in float bone; uniform mat4 projectionMatrix, viewMatrix; uniform highp sampler2D tBones; uniform vec4 uBone; out vec3 vW;
void main(){ ivec2 q = ivec2(int(bone + 0.5) * 3, int(uBone.x + 0.5)); vec4 r0 = texelFetch(tBones, q, 0), r1 = texelFetch(tBones, q + ivec2(1, 0), 0), r2 = texelFetch(tBones, q + ivec2(2, 0), 0);
  vW = vec3(dot(r0.xyz, position) + r0.w, dot(r1.xyz, position) + r1.w, dot(r2.xyz, position) + r2.w); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`;
  const beamFS = `precision highp float; in vec3 vW; uniform vec4 uBeamClip; out vec4 o; void main(){ if (distance(vW, uBeamClip.xyz) < uBeamClip.w) discard; o = vec4(1.0); }`;
  const BS = (R.beamSh = { on: false, pick: [], rts: null, cams: null, scene: null, size: 384, drew: 0, clip: { value: new T.Vector4() } }), bsT = new T.Vector3(), bsUp = new T.Vector3(),
    bsBias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const bsF = new T.Frustum(), bsM = new T.Matrix4();
  R.beamShadows = () => {
    const idx = PU.uBeamIdx.value; idx.x = -1; idx.y = -1; BS.drew = 0; if (!BS.on || !BS.pick.length || !LR.mech || !LR.mech.boneTex) return;
    if (!BS.scene) { BS.scene = new T.Scene(); BS.meshes = []; for (const u of LR.mech.units) { if (!u.shadows || !u.shadows.length || !u.uBone) continue; const src = u.shadows[Math.min(1, u.shadows.length - 1)];
      const mat = LR.material({ vertexShader: beamVS, fragmentShader: beamFS, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 2.5, uniforms: Object.assign(LR.uni(FRAME), { tBones: { value: LR.mech.boneTex }, uBone: u.uBone, uBeamClip: BS.clip }) }), m = new T.Mesh(src.geometry, mat);
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; BS.scene.add(m); BS.meshes.push({ u, m }); } }
    const r = LR.gpu.renderer; r.getClearColor(clr0); const ca0 = r.getClearAlpha();
    r.setClearColor(0xffffff, 1); BS.rt.scissor.set(0, 0, BS.s0 * 2, BS.s0); BS.rt.scissorTest = true; r.setRenderTarget(BS.rt); r.clear(true, true, false); BS.rt.scissorTest = false;      /* (its own row only: the cube faces above it are kept from frame to frame) */
    BS.pick.forEach(({ i, l }, k) => {
      const c = BS.cams[k], R0 = (l.unit.K && l.unit.K.radius) || 4, near = 0.25, far = Math.max(near + 5, l.range || 60), d = l.d; BS.clip.value.set(l.p[0], l.p[1], l.p[2], LR.clamp(R0 * 0.12, 0.6, 5));
      c.fov = Math.min(150, (Math.acos(Math.cos(l.cone) * 0.97) * 2 * 180) / Math.PI * 1.1 + 4);      /* (the cone's soft edge reaches out to acos(0.97·cos): the map covers all it lights) */ c.aspect = 1; c.near = near; c.far = far; c.updateProjectionMatrix();
      c.position.set(l.p[0], l.p[1], l.p[2]); bsUp.set(0, 1, 0); if (Math.abs(d[1]) > 0.95) bsUp.set(1, 0, 0); c.up.copy(bsUp); c.lookAt(bsT.set(l.p[0] + d[0], l.p[1] + d[1], l.p[2] + d[2])); c.updateMatrixWorld(true);
      bsF.setFromProjectionMatrix(bsM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      for (const e of BS.meshes) { const u = e.u, b = u.pose && u.pose.W && u.pose.W.body; e.m.visible = !!b && u.lod >= 0 && !u.fly && LR.hyp(b.p[0] - l.p[0], b.p[1] - l.p[1], b.p[2] - l.p[2]) < far + ((u.K && u.K.radius) || 4) * 1.5 && (!u.ball || bsF.intersectsSphere(u.ball)); }
      BS.rt.viewport.set(k * BS.s0, 0, BS.s0, BS.s0); r.setRenderTarget(BS.rt); r.render(BS.scene, c);
      PU.uBeamMat.value[k].copy(bsBias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      if (k === 0) { idx.x = i; PU.uBeamNF.value.x = near; PU.uBeamNF.value.y = far; } else { idx.y = i; PU.uBeamNF.value.z = near; PU.uBeamNF.value.w = far; } BS.drew++; });
    BS.rt.viewport.set(0, 0, BS.A, BS.A); r.setClearColor(clr0, ca0); R.info.beamShadows = BS.drew;
  };
  const clr0 = new T.Color();

  // ── the near lights' shadows ─────────────────────────────────────────────────────────────────────────────────────
  // Lamps and fires lit everything in their reach, through walls: a camp fire under a slab lit the far side of the pillar it
  // stood behind, a lamp in the workshop the yard outside.  So the nearest of them (PS.n by tier) each keep a cube of depth
  // maps in the atlas (R.gatherLights picks them and hands the lighting pass each one's slot in uLightCol.a): six faces, the
  // casters the sun's shadows draw (W.shadowScene: ruins, props, trees, the machines).  A light stands still, so its cube is
  // drawn once, when it takes a slot, and again only while a machine is near it (its legs moving through the light); at most
  // PS.per lights a frame live (every one in a still or a film).  A cube face is a 90° camera with a guard round it; the
  // lighting pass works out the face and its place in the atlas itself (pointVis in the beamsh chunk).
  const PS = (R.pointSh = { n: 0, F: 128, g: 1, cam: null, slots: [], dirty: [], per: 2, drew: 0 }), psF = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]],
    psX = new T.Vector3(), psY = new T.Vector3(), psZ = new T.Vector3(),
    // how far from the light its cube starts: past a lamp's own shade or cage (a fire has none; W.light({ shadowNear }) to say)
    psNear = (l) => Math.min(0.95, l.shadowNear !== undefined ? l.shadowNear : l.kind === 'fire' ? 0.08 : 0.42);
  // which of the gathered lights (the nearest first) hold a slot: the first PS.n that are lit; a light that left the set gives its slot up
  R.pickPointShadows = (list, n, nv) => {
    if (!PS.n) return; const want = list.slice(0, Math.min(n, PS.n)), keep = new Set(want);
    for (let k = 0; k < PS.n; k++) if (PS.slots[k] && !keep.has(PS.slots[k])) PS.slots[k] = null;
    for (const l of want) if (!PS.slots.includes(l)) { const k = PS.slots.indexOf(null); if (k < 0) break; PS.slots[k] = l; PS.dirty[k] = true; }
    for (let i = 0; i < nv; i++) PU.uLightCol.value[i].w = 0;
    for (let k = 0; k < PS.n; k++) { const l = PS.slots[k]; if (!l || PS.dirty[k] === true) continue; const i = l._i;      /* (never drawn yet: unshadowed this frame; one waiting to be drawn again keeps the cube it has) */ if (i > -1) PU.uLightCol.value[i].w = k + 1 + psNear(l); }
  };
  R.pointShadows = () => {
    PS.drew = 0; if (!PS.n) return; const r = LR.gpu.renderer, units = (LR.mech && LR.mech.units) || [], per = LR.RENDER ? PS.n : PS.per;
    // a machine near a light: its cube is drawn again (the light's reach and the machine's size apart)
    for (let k = 0; k < PS.n; k++) { const l = PS.slots[k]; if (!l || PS.dirty[k]) continue; for (const u of units) { const b = u.pose && u.pose.W && u.pose.W.body; if (!b || u.lod < 0) continue;
      if (LR.hyp(b.p[0] - l.x, b.p[1] - l.y, b.p[2] - l.z) < l.r + ((u.K && u.K.radius) || 4) * 1.6 + 2) { PS.dirty[k] = 'near'; break; } } }
    const near = PS.slots.filter((l, k) => l && PS.dirty[k]); if (!near.length) return;
    r.getClearColor(clr0); const ca0 = r.getClearAlpha(); r.setClearColor(0xffffff, 1); const c = PS.cam, F = PS.F, SH = LR.render.shadow; c.layers.set(0); c.layers.enable(SH.n + 1);
    // (what is listed for the cubes: the copies within reach of any light about to be drawn)
    { const test = (x, y, z, q) => { for (const l of near) if (LR.hyp(x - l.x, y - l.y, z - l.z) < l.r + q) return true; return false; }; for (const s of SH.sets) s.fill(SH.n, test); }
    for (let k = 0; k < PS.n && PS.drew < per; k++) { const l = PS.slots[k]; if (!l || !PS.dirty[k]) continue;
      c.near = psNear(l); c.far = Math.max(1, l.r); c.updateProjectionMatrix();
      for (let f = 0; f < 6; f++) { const e = psF[f], fi = k * 6 + f, x = (fi % 8) * F, y = BS.s0 + Math.floor(fi / 8) * F;
        psZ.set(-e[0], -e[1], -e[2]); psY.set(e[3], e[4], e[5]); psX.crossVectors(psY, psZ);      /* (the camera looks down its −z: z is the face's axis reversed, x = y × z) */
        c.matrix.makeBasis(psX, psY, psZ); c.matrix.setPosition(l.x, l.y, l.z); c.updateMatrixWorld(true);
        BS.rt.viewport.set(x, y, F, F); BS.rt.scissor.set(x, y, F, F); BS.rt.scissorTest = true; r.setRenderTarget(BS.rt); r.clear(true, true, false); r.render(LR.world.shadowScene, c); }
      PS.dirty[k] = false; PS.drew++; }
    BS.rt.scissorTest = false; BS.rt.viewport.set(0, 0, BS.A, BS.A); r.setRenderTarget(null); r.setClearColor(clr0, ca0); R.info.pointShadows = PS.drew;
  };

  // lightning: the scene's flash (uWx2.w — the strongest of what every driver set this frame) given a place to come from.
  // Candidates: the sky's own report (LR.flashLight = { p, i }, a strike in a realm's cloud), the far bolt (63_glow), a flash
  // in the deck (25_weather, live); without the sky's report, the brightest flash inside 64_cloud's bank.  The place is the
  // brightest one's; the strength the largest.  No place known: straight up, far — light from the whole deck.
  R.gatherFlash = (cam) => {
    const I0 = U.uWx2.value.w; let p = null, bi = 0; const cand = (q, i) => { if (q && i > bi) { p = q; bi = i; } };
    const fl = LR.flashLight; if (fl && fl.p && fl.i > 0) cand(fl.p, fl.i);
    const g = LR.vfx && LR.vfx.glow && LR.vfx.glow.flash; if (g && g.i > 0) cand(g.p, g.i);
    const sh = LR.wx.sheet; if (sh && sh.i > 0) cand(sh.p, sh.i);
    if (!fl && LR.cloud && LR.cloud.strike && LR.cloud.U && LR.cloud.U.uFl) { let w = 0, q = null; for (const f of LR.cloud.U.uFl.value) if (f.w > w) { w = f.w; q = [f.x, f.y, f.z]; } if (q && I0 > bi) { p = q; bi = I0; } }
    const I = Math.max(I0, bi); if (!p) p = [cam.position.x, cam.position.y + 900, cam.position.z];
    PU.uFlashP.value.set(p[0], p[1], p[2], I > 0.002 ? I : 0); R.info.flash = I;
    // the sky's searchlight (64_cloud publishes LR.searchBeam = { p, dir, angle°, i }), read defensively
    const sb = LR.searchBeam, ok = sb && sb.p && sb.dir && sb.i > 0.05 && !LR.off.has('search'); if (ok) { const d = sb.dir, l = LR.hyp(d[0], d[1], d[2]) || 1; PU.uSearchP.value.set(sb.p[0], sb.p[1], sb.p[2], Math.cos(((sb.angle || 6) * Math.PI) / 180)); PU.uSearchD.value.set(d[0] / l, d[1] / l, d[2] / l, sb.i); } else PU.uSearchD.value.w = 0;
  };

  // ── where a frame's time goes (?prof=1, shown in the numbers panel) ─────────────────────────────────────────────
  // GPU time a pass, measured by the graphics card itself (EXT_disjoint_timer_query_webgl2 — desktop Chrome and Edge
  // have it, Safari and Firefox mostly not: then only the CPU side is shown).  One query is open at a time; results come
  // back a few frames late and are smoothed.  R.prof.ms = { shadows, gbuffer, ao, air, bounce, light, forward, lens, resolve, bloom, final }
  const PR = (R.prof = { on: LR.q('prof') === '1' || LR.q('prof') === 'true', ms: {}, cpu: {}, pend: [], cur: null, ext: null, order: ['shadows', 'gbuffer', 'ao', 'air', 'bounce', 'light', 'forward', 'lens', 'resolve', 'bloom', 'final'] });
  PR.init = () => { if (!PR.on) return; const gl = LR.gpu.renderer.getContext(); PR.gl = gl; PR.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); };
  PR.begin = (name) => { if (!PR.on) return; PR.end(); PR.cur = { name, t0: performance.now(), q: null };
    if (PR.ext && PR.pend.length < 40) { const q = PR.gl.createQuery(); PR.gl.beginQuery(PR.ext.TIME_ELAPSED_EXT, q); PR.cur.q = q; } };
  PR.end = () => { const c = PR.cur; if (!c) return; PR.cur = null; const dt = performance.now() - c.t0; PR.cpu[c.name] = PR.cpu[c.name] === undefined ? dt : PR.cpu[c.name] * 0.9 + dt * 0.1;
    if (c.q) { PR.gl.endQuery(PR.ext.TIME_ELAPSED_EXT); PR.pend.push(c); } };
  PR.poll = () => { if (!PR.ext) return; const gl = PR.gl, bad = gl.getParameter(PR.ext.GPU_DISJOINT_EXT);
    while (PR.pend.length && gl.getQueryParameter(PR.pend[0].q, gl.QUERY_RESULT_AVAILABLE)) { const c = PR.pend.shift(); if (!bad) { const ms = gl.getQueryParameter(c.q, gl.QUERY_RESULT) / 1e6; PR.ms[c.name] = PR.ms[c.name] === undefined ? ms : PR.ms[c.name] * 0.9 + ms * 0.1; } gl.deleteQuery(c.q); } };
  PR.text = () => { const src = PR.ext ? PR.ms : PR.cpu, rows = PR.order.filter((k) => src[k] !== undefined); if (!rows.length) return ''; let sum = 0; for (const k of rows) sum += src[k];
    return `\n${PR.ext ? 'GPU' : 'CPU side'} ${sum.toFixed(1)} ms\n` + rows.map((k) => `${k} ${src[k].toFixed(2)}`).join('\n'); };

  // bloom weights, narrowest level first: (0.1, 0.15, 0.2, 0.25, 0.3, …) normalised
  const BW = {}; R.bloomW = (n) => BW[n] || (BW[n] = (() => { const w = Array.from({ length: n }, (_, i) => 0.1 + 0.05 * Math.min(i, 4) + 0.02 * Math.max(0, i - 4)), s = w.reduce((a, b) => a + b, 0); return w.map((x) => x / s); })());
  // ── one frame ───────────────────────────────────────────────────────────────────────────────────────────────────
  const P0 = new T.Matrix4(), VPu = new T.Matrix4(), prevVP = new T.Matrix4(), mbPrev = new T.Matrix4(), eyeWas = new T.Vector3();
  // the mean, over where a sample can fall, of the weight exp(-2.29 d²) a canvas pixel gives a sample d canvas pixels away,
  // when a frame pixel is `up` canvas pixels wide — the resolve divides by it, so the blend keeps its average
  const erf = (x) => { const t = 1 / (1 + 0.3275911 * x); return 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); };
  const upMean = (up) => { const a = (Math.sqrt(Math.PI / 2.29) * erf((Math.sqrt(2.29) * up) / 2)) / up; return a * a; };
  // the machines' own motion, for the shutter: drawn again into a small target with this frame's bones and the last's
  const VL = { scene: null, meshes: [], VPc: { value: new T.Matrix4() }, VPp: { value: new T.Matrix4() }, K: { value: 0 } };
  R.velocity = (cam, prevVP, near) => {      // (near: live play — only the walker on the smaller tiers, and no tiles)
    const M = LR.mech, r = LR.gpu.renderer; if (!M || !M.boneTex || !M.bonePrevTex || !M.units.length) return false;
    if (!VL.scene) { VL.scene = new T.Scene(); for (const u of M.units) { if (!u.meshes || !u.uBone) continue; u.meshes.forEach((src, i) => {
      const mat = LR.material({ vertexShader: velVS, fragmentShader: velFS, side: T.DoubleSide, uniforms: Object.assign(LR.uni(FRAME), { tBones: { value: M.boneTex }, tBonesPrev: { value: M.bonePrevTex }, uBone: u.uBone, uVPc: VL.VPc, uVPp: VL.VPp, uVelK: VL.K, tDepth: PU.tDepth }) });
      const m = new T.Mesh(src.geometry, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; VL.scene.add(m); VL.meshes.push({ src, m, u }); }); } }
    let any = false; for (const e of VL.meshes) { const v = e.src.visible && (!near || e.u.avatar || (near > 1 && e.u.pose && e.u.pose.W && e.u.pose.W.body && LR.hyp(e.u.pose.W.body.p[0] - cam.position.x, e.u.pose.W.body.p[2] - cam.position.z) < 90)); e.m.visible = v; any = any || v; }
    if (near && !any) return false;
    if (!R.velRT || R.velRT.width !== R.w || R.velRT.height !== R.h) { disp(R.velRT); disp(R.velTile); R.velRT = LR.rt(R.w, R.h, { type: T.HalfFloatType, depth: true, filter: T.NearestFilter }); R.velTile = LR.rt(Math.ceil(R.w / 16), Math.ceil(R.h / 16), { type: T.HalfFloatType, filter: T.NearestFilter }); }
    VL.VPc.value.copy(VPu); VL.VPp.value.copy(prevVP); VL.K.value = R.histValid ? 1 : 0;      // (after a cut nothing has moved yet)
    r.setRenderTarget(R.velRT); r.setClearColor(0x000000, 0); r.clear(true, true, false); if (any) r.render(VL.scene, cam);
    if (!near) { R.mVelTile.uniforms.tVel.value = R.velRT.texture; LR.blit(R.mVelTile, R.velTile); }
    return true;
  };
  R.draw = (cam, time, dt) => {
    const G = LR.gpu, r = G.renderer, W = LR.world, taa = !LR.off.has('taa');
    R.frame++; r.info.reset();
    cam.updateMatrixWorld(); cam.updateProjectionMatrix(); P0.copy(cam.projectionMatrix); VPu.multiplyMatrices(P0, cam.matrixWorldInverse);
    // resolving up to a larger canvas (never in a still, which averages its frames): more places for the sample to fall
    // the more canvas pixels a frame pixel covers, and textures read as fine as the canvas asks (uLod)
    const up = R.W / R.w, tu = taa && up > 1.02 && !(LR.RENDER && !R.film) && !LR.off.has('taau'), cyc = !tu || up < 1.3 ? 16 : up < 1.7 ? 24 : up < 2.2 ? 32 : 48;
    PU.uUp.value.set(up, upMean(up), tu ? 1 : 0); U.uLod.value = taa && up > 1.02 && !LR.off.has('lodbias') ? Math.max(-1.6, -Math.log2(up)) : 0;
    const k = R.frame % cyc, jx = taa ? LR.halton(k + 1, 2) - 0.5 : 0, jy = taa ? LR.halton(k + 1, 3) - 0.5 : 0;
    cam.projectionMatrix.elements[8] += (2 * jx) / R.w; cam.projectionMatrix.elements[9] += (2 * jy) / R.h;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    U.uProj.value.copy(cam.projectionMatrix); U.uInvProj.value.copy(cam.projectionMatrixInverse); U.uView.value.copy(cam.matrixWorldInverse);
    U.uViewProj.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uInvViewProj.value.copy(U.uViewProj.value).invert();
    // (a film's sub-frame — the same instant drawn again with another jitter, so the history resolves what moved: R.sub — keeps
    // the shutter's previous camera from the last real frame, or a sub-frame would see no motion and blur nothing)
    if (!LR.RENDER) { if (eyeWas.distanceTo(cam.position) > 8) R.histValid = false; eyeWas.copy(cam.position); }      // (the eye has jumped)
    if (!R.sub) mbPrev.copy(R.histValid ? prevVP : VPu);
    if (R.mMB) { R.mMB.uniforms.uMBPrev.value.copy(mbPrev); R.mMB.uniforms.uMBInv.value.copy(VPu).invert(); }
    U.uPrevViewProj.value.copy(R.histValid ? prevVP : VPu); prevVP.copy(VPu);
    PU.uJit.value.set(-jx / R.w, -jy / R.h);
    U.uCamPos.value.copy(cam.position); U.uNearFar.value.set(cam.near, cam.far); U.uTime.value = time; U.uFrame.value = R.frame; PU.uDt.value = LR.RENDER && !R.film ? 10 : dt;
    R.gatherLights(cam, time); R.gatherFlash(cam); R.beamShadows(); R.pointShadows();
    // shadows, then the G-buffer
    PR.poll(); PR.begin('shadows');
    R.updateShadows(cam, LR.RENDER || R.frame < 3); R.info.shadowCalls = r.info.render.calls;      // of the frame's draw calls, how many were shadows (a still draws every cascade, the live page one or two a frame)
    PR.begin('gbuffer');
    r.setRenderTarget(R.gbuf); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(W.scene, cam);
    R.info.calls = r.info.render.calls; R.info.tris = r.info.render.triangles;
    // the machines' motion, while the jitter is on (it lines up with the G-buffer), for the shutter below
    const shutter = !!(R.mMB && R.mbRT && (R.mbForce || R.film || (LR.cine && LR.cine.on)));
    if (R.mMB) { const ok = shutter && R.velOn && R.velocity(cam, mbPrev); R.mMB.uniforms.uVelOn.value = ok ? 1 : 0; if (ok) { R.mMB.uniforms.tVel.value = R.velRT.texture; R.mMB.uniforms.tVelTile.value = R.velTile.texture; } }
    // occlusion and air at half size
    PR.begin('ao');
    if (G.tier.ao > 0 && !LR.off.has('ao')) { LR.blit(R.mAO, R.ao); R.mAOB.uniforms.tAO.value = R.ao.texture; LR.blit(R.mAOB, R.aoB); PU.tAO.value = R.aoB.texture; } else PU.tAO.value = R.white;
    PR.begin('air');
    if (LR.froxel.on) LR.froxel.run(R, R.histValid && taa);
    LR.blit(R.mAir, R.air);
    PR.begin('bounce');
    // bounce: from last frame's picture (none on the first frame after a cut)
    if (R.giOn && R.histValid && taa) { R.mGI.uniforms.tHist.value = (R.frame & 1 ? R.histB : R.histA).texture; LR.blit(R.mGI, R.gi); R.mGIB.uniforms.tGI.value = R.gi.texture; LR.blit(R.mGIB, R.giB); PU.tGI.value = R.giB.texture; } else PU.tGI.value = R.black;
    if (LR.probes && (LR.probes.on || LR.probes.init(R))) LR.probes.run(R, cam, !(R.histValid && taa));      // WebGPU: what the screen's bounce cannot see, from probes (79_probes)
    { const ok = R.histValid && taa; PU.tHistL.value = ok ? (R.frame & 1 ? R.histB : R.histA).texture : R.black; PU.uHistOk.value = ok ? 1 : 0; }
    PR.begin('light');
    if (LR.many && LR.many.on) LR.many.run(R);      // WebGPU: thousands of small lights, tiled (76_lights)
    if (LR.ssr && LR.ssr.on) LR.ssr.run(R);         // WebGPU: glossy reflections traced and pooled (78_ssr)
    { const film = !!(LR.cloud && LR.cloud.film), sc = R.skyCOn && (!film || R.mSkyCF) && U.uCloud.value.x > 0.02; PU.uSkyC.value = sc ? 1 : 0;      // (a film: the full-size pass below; ?off=sky3d keeps the light pass's own)
      if (sc && film) { if (!R.skyF || R.skyF.width !== R.hdr.width || R.skyF.height !== R.hdr.height) { if (R.skyF) R.skyF.dispose(); R.skyF = LR.rt(R.hdr.width, R.hdr.height, { type: LR.gpu.hdrType }); }
        LR.blit(R.mSkyCF, R.skyF); R.mSkyLay.uniforms.tSkyC.value = R.skyF.texture; }
      else if (sc) { const a = R.frame & 1 ? R.skyA : R.skyB, b = R.frame & 1 ? R.skyB : R.skyA; R.mSkyC.uniforms.tSkyHist.value = b.texture; R.mSkyC.uniforms.uSkyHistOk.value = R.skyCWas && R.histValid && taa ? 1 : 0; LR.blit(R.mSkyC, a); R.mSkyLay.uniforms.tSkyC.value = a.texture; }
      LR.blit(R.mLight, R.hdr); if (sc) LR.blit(R.mSkyLay, R.hdr); R.skyCWas = sc && !film; }
    if (LR.many && LR.many.on) LR.many.add(R);
    PR.begin('forward');
    if (LR.fx && LR.fx.step) LR.fx.step(cam, dt);                                    // (WebGPU: the rain moved against this frame's depth)
    if (LR.parts && LR.parts.step) LR.parts.step(cam, dt);                           // (WebGPU: leaves and snow, the same way: 77_particles)
    if (LR.ripples && LR.ripples.step) LR.ripples.step(cam, dt);                       // (WebGPU: what went into the water: 56_ripples)
    if (LR.grassBend && LR.grassBend.step) LR.grassBend.step(cam, dt);                 // (WebGPU: what went through the grass: 53_grassbend)
    // see-through things: water reads a half-size copy of the lit picture
    if (W.forward.children.length) { R.mCopy.uniforms.tSrc.value = R.hdr.texture; LR.blit(R.mCopy, R.copy); r.setRenderTarget(R.hdr); r.render(W.forward, cam); }
    // what is drawn over the lit world and its see-through things, still on the frame's jitter (lib/64_cloud: a cloud bank, its lightning)
    if (R.after) for (const f of R.after) f(cam, time, dt);
    cam.projectionMatrix.copy(P0); cam.projectionMatrixInverse.copy(P0).invert();
    // resolve onto the canvas grid
    // the lens: on the tour, in a still that asks for it, or while walking if it was switched on (L)
    PR.begin('lens');
    { const still = LR.RENDER && !R.film, want = !LZ.on ? 0 : still ? LZ.shot : LR.player && LR.player.touring ? LZ.tour : LZ.walk; LZ.k = still ? want : LR.damp(LZ.k, want, 1.3, dt);
      if (LZ.on && LZ.k > 0.02) { PU.uDof.value.set(LZ.amount * LZ.k * R.h, Math.min(16, Math.max(2, LZ.max * R.h * Math.min(1.6, Math.max(1, LZ.k)))), still ? LZ.focus : 0, 0);
        const a = R.frame & 1 ? LZ.focA : LZ.focB, b = R.frame & 1 ? LZ.focB : LZ.focA; R.mFocus.uniforms.tPrev.value = b.texture; LR.blit(R.mFocus, a); PU.tFocus.value = a.texture;
        LR.blit(R.mDofTile, R.dofTile); R.mDofSpread.uniforms.tSrc.value = R.dofTile.texture; R.mDofSpread.uniforms.uT.value.set(1 / R.dofTile.width, 1 / R.dofTile.height, PU.uDof.value.y / 8, 0); LR.blit(R.mDofSpread, R.dofTileB);
        R.mDof.uniforms.tTile.value = R.dofTileB.texture; LR.blit(R.mDof, R.dofRT); PU.tCur.value = R.dofRT.texture; } else PU.tCur.value = R.hdr.texture; }
    PR.begin('resolve');
    let colorTex; if (taa) { const live = !LR.RENDER && !shutter, on = live && R.histValid && !LR.off.has('bodyvel') && R.velocity(cam, mbPrev, G.tier.name === 'high' || G.tier.name === 'ultra' ? 2 : 1), q = R.mTAA.uniforms; q.uMove.value.set(on ? 1 : 0, 1, 0.92 * LR.sat((Math.abs((R.info.flash || 0) - (R.flashWas || 0)) - 0.03) / 0.17), 0); R.flashWas = R.info.flash || 0      /* (the night-safe slack in films too: after a flash the last frame hung in the dark one as violet and green stains, WS 2026-12-24) */; q.tVel.value = on ? R.velRT.texture : R.black; }
    if (taa) { const dst = R.frame & 1 ? R.histA : R.histB, src = R.frame & 1 ? R.histB : R.histA; PU.tHist.value = src.texture; PU.uBlend.value = R.histValid ? (LR.RENDER && !R.film ? Math.max(0.06, 1 / Math.min(R.frame, 16)) : 0.1) : 1; LR.blit(R.mTAA, dst); R.histValid = true; colorTex = dst.texture; }
    else colorTex = R.hdr.texture;
    // the shutter (films): 180°, at most 24 px of a 960 px picture whatever its size, as many taps as the pixel budget allows
    if (shutter) { const px = R.W * R.H; PU.uMBlur.value.set(1, 0.5, 24 * R.W / 960, Math.max(4, Math.min(10, Math.floor(2.4e7 / px))));
      R.mMB.uniforms.tSrc.value = colorTex; LR.blit(R.mMB, R.mbRT); colorTex = R.mbRT.texture; }
    // bloom
    PR.begin('bloom');
    const B = R.bloom, BU = R.bloomUp;
    if (B.length && !LR.off.has('bloom')) {
      let src = colorTex, sw = R.W, sh = R.H;
      for (let i = 0; i < B.length; i++) { R.mDown.uniforms.tSrc.value = src; R.mDown.uniforms.uT.value.set(1 / sw, 1 / sh, 0, 0); R.mDown.uniforms.uFirst.value = i === 0 ? 1 : 0; LR.blit(R.mDown, B[i]); src = B[i].texture; sw = B[i].width; sh = B[i].height; }
      // the levels are weighted toward the wide ones (a lamp in wet air glares: its light spreads far, not in a tight ring),
      // and the weights sum to one, so a broad bright field blooms into itself and only what stands out of its surround spreads
      const n = B.length, wt = R.bloomW(n);
      let up = B[n - 1];
      for (let i = n - 2; i >= 0; i--) { R.mUp.uniforms.tSrc.value = up.texture; R.mUp.uniforms.tAdd.value = B[i].texture; R.mUp.uniforms.uT.value.set(1 / up.width, 1 / up.height, wt[i], i === n - 2 ? wt[n - 1] : 1); LR.blit(R.mUp, BU[i]); up = BU[i]; }
      PU.tBloom.value = up.texture;
      const a = R.frame & 1 ? R.adaptA : R.adaptB, b = R.frame & 1 ? R.adaptB : R.adaptA; R.mAdapt.uniforms.tSrc.value = B[Math.max(0, B.length - 2)].texture; R.mFinal.uniforms.tGhost.value = B[Math.min(2, B.length - 1)].texture; R.mAdapt.uniforms.tPrev.value = b.texture; LR.blit(R.mAdapt, a); PU.tAdapt.value = a.texture;
    } else { PU.tBloom.value = colorTex; PU.tAdapt.value = R.white; R.mFinal.uniforms.tGhost.value = R.black; }
    PR.begin('final');
    R.mFinal.uniforms.tColor.value = colorTex;
    r.setRenderTarget(null); r.setViewport(0, 0, R.W, R.H); LR.blit(R.mFinal, null);
    PR.end();
    R.info.allCalls = r.info.render.calls;
    if (r.isWebGPU) r.flush();                                  // WebGPU: the frame goes to the GPU now (a still is read right after)
  };
}
