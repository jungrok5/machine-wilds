// machine-wilds · 70_render — what is drawn into the G-buffer (built things, the land), the cascaded sun shadow with
// staggered updates, and the top-down rain map (which surfaces have open sky above them).
{
  const T = THREE, U = LR.U;
  const R = (LR.render = { frame: 0, scale: 1, info: {} });
  const FRAME = 'uTime uFrame uRes uCamPos uNearFar uViewProj uInvViewProj uPrevViewProj uView uProj uInvProj uWx uWx2 uWind uNoise uLod';
  R.FRAME = FRAME;

  // ── built things ────────────────────────────────────────────────────────────────────────────────────────────────
  const worldVS = `//#include head
//#include frame
//#include wind
in vec3 position; in vec4 normal; in vec2 uv; in vec4 color; in vec4 meta;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
out vec3 vWorld; out vec3 vN; out vec2 vUv; out vec4 vCol; flat out vec4 vMeta;
#ifdef SKIN
// a machine: every vertex rides one bone; the bone's place this frame is three texels (the rows of a 3 × 4 matrix that
// takes the rest pose to the world) in the row of the texture that is this machine's
in float bone; uniform highp sampler2D tBones; uniform vec4 uBone; out vec3 vRest;
in vec4 edge; out vec4 vEdge; out vec3 vRestN;      // where on its panel (lib/30_geo, in cm), and its normal in the machine's own space
#endif
void main(){
  vec3 p = position, nrm = normal.xyz; int flags = int(meta.y + 0.5);
#ifdef KINETIC
  p = (modelMatrix * vec4(p, 1.0)).xyz; nrm = mat3(modelMatrix) * nrm;
#endif
#ifdef SKIN
  { ivec2 q = ivec2(int(bone + 0.5) * 3, int(uBone.x + 0.5)); vec4 r0 = texelFetch(tBones, q, 0), r1 = texelFetch(tBones, q + ivec2(1, 0), 0), r2 = texelFetch(tBones, q + ivec2(2, 0), 0);
    vRest = position; vRestN = normal.xyz; vEdge = edge * 0.01; p = vec3(dot(r0.xyz, position) + r0.w, dot(r1.xyz, position) + r1.w, dot(r2.xyz, position) + r2.w); nrm = vec3(dot(r0.xyz, nrm), dot(r1.xyz, nrm), dot(r2.xyz, nrm)); }
#endif
  if ((flags & 4) != 0) { float w = meta.w / 255.0, g = gustAt(p.xz, uTime), ph = dot(p.xz, vec2(1.7, 2.3));
    p.xz += uWind.xy * (g * 0.32 + sin(uTime * 3.1 + ph + p.y * 2.0) * 0.05 * (0.5 + uWind.z)) * w; p.y += sin(uTime * 2.3 + ph) * 0.03 * w; }
  vWorld = p; vN = nrm; vUv = uv; vCol = color; vMeta = meta;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
  const worldFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include mats
//#include weather
//#include gout
in vec3 vWorld; in vec3 vN; in vec2 vUv; in vec4 vCol; flat in vec4 vMeta;
uniform vec4 uMatP[48]; uniform vec4 uMatQ[48];
#ifdef SKIN
in vec3 vRest; uniform vec4 uBone, uSoil;      // stains, moss and grain are laid in the machine's own space: they walk with it
in vec4 vEdge; in vec3 vRestN;
#define SP vRest
// a run of rust or washed dirt under an edge: ac metres along the edge, un metres below it; one in share of the cells cw wide has one, up to len long,
// widest where it starts, wandering a little, thin at its end.  px metres a pixel: finer than that it is its mean
float runDown(float ac, float un, float cw, float share, float len, float px, float sd){ float c = floor(ac / cw), f = ac / cw - c; vec3 r = hash32(vec2(c + 0.5, sd)); float t = un / max(len * (0.2 + 0.8 * r.y * r.y), 0.02);
  float far = share * 0.2 * (1.0 - smoothstep(0.0, 0.6, un / max(len, 0.02))), on = step(r.x, share) * step(t, 1.0), w = mix(0.22, 0.05, sqrt(min(t, 1.0))) * (0.6 + 0.8 * r.z), aa = max(px / cw, 0.05);
  float d = abs(f - (0.35 + 0.3 * r.z) - 0.05 * sin(un / cw * 2.1 + r.y * 40.0)); return mix(on * (1.0 - smoothstep(w - aa, w + aa, d)) * (1.0 - t * t), far, smoothstep(0.12, 0.35, px / cw)); }
#else
#define SP vWorld
#endif
void main(){
  float layer = floor(vMeta.x + 0.5); int li = int(layer), flags = int(vMeta.y + 0.5);
  vec3 Ng = normalize(vN); if (!gl_FrontFacing && (int(vMeta.y + 0.5) & 16) == 0) Ng = -Ng;      // (a leaf is lit as the clump it is in, whichever side is seen: turned over, half of them were black)
  mat3 tbn = cotFrame(Ng, vWorld, vUv);
  vec2 uv = vUv; vec4 P = uMatP[li], Q = uMatQ[li];
#ifdef NOTILE_B
  // a floor or a wall wider than its scan showed the scan again every three metres: a scan with no rows (uMatQ.z < 0) is laid as
  // patches a stride or two across, each from another place on it, and two patches meet along their own grain (the higher wins)
  float ntF = 0.0, ntI = 0.0; vec2 ntX = dFdx(vUv) * LODK, ntY = dFdy(vUv) * LODK, ntB = vec2(0.0); mat2 ntR = mat2(1.0), ntS = mat2(1.0); bool nt = Q.z < 0.0;
  if (nt) { float k = textureLod(uNoise, vUv * 0.07 + 0.17, 0.0).r * 13.0, i = floor(k), i2 = i + 1.0; ntF = k - i; if (ntF > 0.5) { i2 = i; i += 1.0; ntF = 1.0 - ntF; }
    ntI = i; float sp = abs(Ng.y) > 0.7 ? 2.39996 : 0.0, t = i * sp, t2 = i2 * sp;      // (what lies flat is turned as well; on a wall the stains run down)
    ntR = mat2(cos(t), sin(t), -sin(t), cos(t)); ntS = mat2(cos(t2), sin(t2), -sin(t2), cos(t2)); ntB = fract(i2 * vec2(0.618034, 0.414214)); uv = ntR * vUv + fract(i * vec2(0.618034, 0.414214)); }
#endif
#ifdef POM
  // relief: walk the eye's ray down through the height field (eight layers, then one interpolation) so stones stand
  // out of their joints and slide against each other as you pass
  if (P.w > 0.0) { vec3 V = normalize(uCamPos - vWorld); vec3 vt = vec3(dot(V, tbn[0]), dot(V, tbn[1]), dot(V, tbn[2])); float fade = smoothstep(24.0, 9.0, distance(uCamPos, vWorld));
    if (fade > 0.0 && vt.z > 0.02) { vec2 gx = dFdx(vUv) * LODK, gy = dFdy(vUv) * LODK, shift = vt.xy / max(vt.z, 0.3) * P.w * fade * 1.6;
#ifdef NOTILE_B
      shift = ntR * shift; gx = ntR * gx; gy = ntR * gy;
#endif
      vec2 st = shift / 8.0, cu = uv + shift * 0.38;
      float cur = 0.0, dep = 1.0 - textureGrad(uMatA, vec3(cu, layer), gx, gy).a, prevDep = dep;
      for (int i = 0; i < 8; i++) { if (cur >= dep) break; cu -= st; cur += 0.125; prevDep = dep; dep = 1.0 - textureGrad(uMatA, vec3(cu, layer), gx, gy).a; }
      float after = dep - cur, before = prevDep - cur + 0.125; uv = mix(cu, cu + st, sat(after / min(after - before, -1e-4))); } }
#endif
#ifdef NOTILE_B
  vec4 a, b;
  if (nt) { vec2 gx = ntR * ntX, gy = ntR * ntY; a = textureGrad(uMatA, vec3(uv, layer), gx, gy); b = textureGrad(uMatB, vec3(uv, layer), gx, gy); b.xy = transpose(ntR) * (b.xy * 2.0 - 1.0) * 0.5 + 0.5;      // (the copy's normal turned back)
    if (ntF > 0.28) { vec2 u2 = ntS * (vUv + transpose(ntR) * (uv - ntR * vUv - fract(ntI * vec2(0.618034, 0.414214)))) + ntB; gx = ntS * ntX; gy = ntS * ntY; vec4 a2 = textureGrad(uMatA, vec3(u2, layer), gx, gy), b2 = textureGrad(uMatB, vec3(u2, layer), gx, gy); b2.xy = transpose(ntS) * (b2.xy * 2.0 - 1.0) * 0.5 + 0.5;
      float w = (ntF - 0.28) / 0.44; w = w * w * (3.0 - 2.0 * w); float wa = (1.0 - w) * exp2(5.0 * (a.a - 0.5)), wb = w * exp2(5.0 * (a2.a - 0.5)); w = wb / max(wa + wb, 1e-4); a = mix(a, a2, w); b = mix(b, b2, w); } }
  else { a = texture(uMatA, vec3(uv, layer), uLod); b = texture(uMatB, vec3(uv, layer), uLod); }
#else
  vec4 a = texture(uMatA, vec3(uv, layer), uLod), b = texture(uMatB, vec3(uv, layer), uLod);      // uLod: as fine as the canvas asks, when the frame is smaller than the canvas
#endif
  vec3 tint = vCol.rgb * 2.0; tint *= tint;
  if (Q.z > 0.0) tint = mix(vec3(1.0), tint, smoothstep(0.36, 0.47, a.a));               // where the paint has flaked the wood is its own colour
  vec3 albedo = a.rgb * a.rgb * tint;
  vec3 N = normalize(tbn * nrmDec(b.xy));
  float rough = b.z, ao = b.w * vCol.a, emis = 0.0, metal = Q.x, snow = 0.0, h = a.a;
  // at arm's length a baked texel is a centimetre wide and the surface goes smooth: a fine grain on top (normal, tone,
  // roughness) holds it together until the eye is against the wall
  { float near = smoothstep(8.0, 1.6, distance(uCamPos, vWorld)); if (near > 0.0) {      // (one small tile of noise laid edge to edge stood in rows, a hand apart, like a weave wherever the light grazed:
      // so two of it, turned and at sizes that do not divide each other, and more of one here and of the other there)
      vec2 ut = mat2(0.79, 0.613, -0.613, 0.79) * uv; float wd = texture(uNoise, ut * 1.37 + 0.2).r; vec4 d1 = mix(texture(uNoise, uv * 11.3), texture(uNoise, ut * 7.9 + 0.17), smoothstep(0.35, 0.65, wd)), d2 = 0.5 + (texture(uNoise, ut * 43.0 + 0.31) + texture(uNoise, uv * 29.7) - 1.0) * 0.7;
      vec2 dg = vec2(d1.r - d1.g + (d2.b - d2.a) * 0.7, d1.b - d1.a + (d2.r - d2.g) * 0.7) * 0.5 * near * (1.0 - metal * 0.6) * (1.0 - 0.8 * Q.w);      // (rolled steel under paint lies flat: with a wall's grain the sun drew pale blotches a hand wide on every plate)
      N = normalize(N + tbn[0] * dg.x + tbn[1] * dg.y); albedo *= 1.0 + (d2.r - 0.5) * 0.18 * near; rough = sat(rough + (d1.g - 0.5) * 0.14 * near); } }
  // nothing built is clean: grime where it is creased or low, and broad stains so no wall is one flat colour
  { vec4 st = texture(uNoise, SP.xz * 0.063 + SP.y * 0.097), st2 = texture(uNoise, vec2(SP.x + SP.z, SP.y) * 0.31);
    float grime = smoothstep(1.0, 0.5, vCol.a) * (0.55 + 0.45 * st2.g);
    albedo *= mix(vec3(1.0), vec3(0.62, 0.57, 0.50), grime * 0.6 * (1.0 - metal));
    albedo *= 0.86 + 0.26 * st.r; rough = min(1.0, rough + grime * 0.1); }
#ifdef SKIN
  // a machine left out for decades: where the kit has aged it (the vertex's alpha) the steel under the paint and behind the
  // shells comes through as rust that has run down from seams and fittings — long streaks, laid in the machine's own space
  // A works material (uMatQ.w, its wear) is worn by where it is, not by a noise: paint goes first at its edges and corners
  // (the panel coordinates the kit wrote, lib/30_geo), rust lifts the paint beside them and runs down the face from every seam
  // and top edge in streaks a hand wide and half a metre to two long, grime lies along a face's foot and in the low places of
  // its grain, water stands on what faces up.  wear 1: painted steel · 0.5: plate gone to rust (darker, wet runs) · 0.25: a shell
  // or concrete (chips to what is under it, stains).  Age (the kit's vertex alpha) sets how far it has gone.
  if (Q.w > 0.0 && (flags & 64) == 0) {
    vec4 e = vEdge; vec3 nR = normalize(vRestN); float dE = max(0.0, min(min(e.x, e.y - e.x), min(e.z, e.w - e.z))), under = max(0.0, e.w - e.z), over = max(0.0, e.z);
    float age = sat((1.0 - vCol.a) * 1.7), stand = 1.0 - smoothstep(0.4, 0.8, abs(nR.y)), top = smoothstep(0.6, 0.9, nR.y);
    // A big face is not one sheet: it is plates a stride across, laid like bricks (LR.Geo's own coordinates say where each face
    // begins and ends, so a dome is plated round its curve).  Each has its own coat — one in twelve is a later patch in primer —
    // and sits a degree or two off its neighbour, dished between its rivets, so that no two throw the sky back alike; between
    // them a dark lap, its rivets, and what has run out of it.  Steel only (wear over 0.4): no plates on concrete or on a pipe.
    // ('no edge this way' is 300 m divided by the kit's edgeK, up to 2.2: anything over 100 is it)
    vec4 dw = vec4(dFdx(vEdge.xz), dFdy(vEdge.xz)); float dI = 9.0, lapY = 9.0, pp = max(max(length(dw.xy), length(dw.zw)), 1e-5);
    if (Q.w > 0.4) { vec2 A = vEdge.yw, q = vEdge.xz, n = vec2(A.x > 1.7 && A.x < 100.0 ? exp2(floor(log2(A.x / 1.15) + 0.5)) : 1.0, A.y > 1.7 && A.y < 100.0 ? exp2(floor(log2(A.y / 1.15) + 0.5)) : 1.0);
      if (n.x * n.y > 1.5) { vec2 f = q / A * n; if (n.x > 1.5) f.x += 0.5 * mod(floor(f.y), 2.0); vec2 c = floor(f), sz = A / n, l = (f - c) * sz, d2 = vec2(n.x > 1.5 ? min(l.x, sz.x - l.x) : 9.0, n.y > 1.5 ? min(l.y, sz.y - l.y) : 9.0);
        vec3 r = hash32(c * 1.7 + floor(A * 1.9) * 3.1 + floor(nR.xz * 1.4 + 0.5) * 11.0); dI = min(d2.x, d2.y); lapY = n.y > 1.5 && c.y < n.y - 0.5 ? sz.y - l.y : 9.0;
        albedo *= 0.86 + 0.28 * r.x; albedo *= mix(vec3(1.0), vec3(1.07, 0.98, 0.9), r.y); if (r.z > 0.92) albedo = mix(albedo, vec3(0.16, 0.15, 0.14) * (0.8 + 0.4 * h), 0.72); rough = sat(rough + (r.y - 0.5) * 0.2);
        vec2 g = (r.xy - 0.5) * 0.075 + vec2(n.x > 1.5 ? l.x / sz.x - 0.5 : 0.0, n.y > 1.5 ? l.y / sz.y - 0.5 : 0.0) * 0.085;
        // and it has been knocked: shallow dents from a hand to an arm across, and a long buckle here and there — by the face's own coordinates, so they stay put
        { vec2 q1 = mat2(0.86, 0.51, -0.51, 0.86) * q + r.xy * 7.0; vec4 k1 = texture(uNoise, q1 * 0.19), k2 = texture(uNoise, q1.yx * 0.53 + 0.3); float hit = smoothstep(0.45, 0.62, k1.b);
          g += ((k1.rg - 0.5) * 0.34 + (k2.ga - 0.5) * 0.30 * hit) * smoothstep(0.10, 0.02, pp); }
        float w = 0.006, lap = (1.0 - smoothstep(w * 0.6, w * 0.6 + max(pp, 0.003), dI)) * min(1.0, 3.0 * w / pp); g += (d2.x < d2.y ? vec2(sign(l.x - sz.x * 0.5), 0.0) : vec2(0.0, sign(l.y - sz.y * 0.5))) * -0.55 * (1.0 - smoothstep(w, w * 3.0, dI)) * smoothstep(0.012, 0.004, pp);
#ifndef WEAR_LOW
        float kr = smoothstep(0.0085, 0.004, pp); if (kr > 0.0 && dI < 0.07) { float along = d2.x < d2.y ? l.y : l.x; vec2 rv = vec2(dI - 0.045, (fract(along / 0.115) - 0.5) * 0.115); float rl = length(rv) / 0.0135; if (rl < 1.6) { vec2 rd = d2.x < d2.y ? vec2(rv.x * sign(sz.x * 0.5 - l.x), rv.y) : vec2(rv.y, rv.x * sign(sz.y * 0.5 - l.y)); if (rl < 1.0) g -= rd / 0.0135 * 0.9 * kr; albedo *= 1.0 - 0.4 * kr * smoothstep(1.6, 1.05, rl) * smoothstep(0.8, 1.05, rl); } }
#endif
        albedo *= 1.0 - 0.7 * lap; ao *= 1.0 - 0.4 * lap; N = reliefN(N, g, dw.xy, dw.zw, dFdx(vWorld), dFdy(vWorld)); } }
    dE = min(dE, dI * 2.4 + 0.004); under = min(under, lapY * 1.7);      // (the laps wear and bleed as an edge does, less far)
    vec4 w1 = texture(uNoise, SP.xz * 1.3 + SP.y * 1.1 + 0.21), w2 = texture(uNoise, SP.xz * 5.3 - SP.y * 4.7 + 0.57), w3 = texture(uNoise, SP.xz * 19.0 + SP.y * 17.0 + 0.33);
    // (how wide the paint has gone at an edge is a share of its plate, no more: at a hull's width a bracket was all wear, a blotch with no plate left in it;
    // and it ends in a broken line a few millimetres sharp, not in a haze)
    float rag = (w1.r - 0.5) * 0.8 + (w2.g - 0.5) * 0.6, ew = min((0.018 + 0.085 * age) * (0.55 + 0.9 * w1.b), 0.13 * min(e.y, e.w) + 0.004), ed = ew * (0.34 - 1.5 * rag + 1.3 * (w3.r - 0.5)), ea = max(pp, ew * 0.07);
    float chip = 1.0 - smoothstep(-ea, ea, dE - ed), lip = chip * (1.0 - smoothstep(-ea, ea, dE - ed * 0.35));
    // (wear narrower than a pixel or two is not drawn as itself: a rubbed edge on a rivet or a fitting 30 m off, bare steel under
    // a lamp, glinted on and off from frame to frame as the machine moved — fade it to what it averages to)
    { float pw = max(fwidth(dE), 1e-5); float okE = smoothstep(0.8, 2.5, ew / pw), okL = smoothstep(0.8, 2.5, ew * 0.3 / pw); chip *= mix(0.35, 1.0, okE); lip *= okL; }
    float halo = (1.0 - smoothstep(ew, ew * 3.2 + 0.05, dE + rag * ew * 1.6)) * (1.0 - chip);
    // what runs out of a seam is a run: it starts at the edge, a finger wide, narrows and stops, with bare plate between it and the next.  (Noise drawn out
    // along the face covered it from side to side, and a bracket was a sawn plank, a leg bamboo: the ninth review.)  No longer than most of its own face
    float across = abs(nR.x) > abs(nR.z) ? SP.z : SP.x, pa = max(fwidth(SP.x) + fwidth(SP.z), 1e-5), face = min(e.w, 3.0) * 0.7;
    float drip = max(runDown(across, under, 0.16, 0.30, min(face, 0.35 + 1.3 * age), pa, 3.0), runDown(across + 0.03, under, 0.055, 0.26, min(face, 0.12 + 0.45 * age), pa, 11.0)) * (0.7 + 0.5 * w2.b) * stand * smoothstep(0.0, 0.25, age + 0.1);
    float foot = (1.0 - smoothstep(0.0, 0.1 + 0.22 * age, over + rag * 0.04)) * stand, pit = smoothstep(0.62, 0.8, w1.g * 0.6 + (0.6 - h) * 0.9) * top * age;
    vec3 rustC = mix(vec3(0.15, 0.058, 0.026), vec3(0.29, 0.125, 0.048), w2.r * 0.5 + w3.a * 0.5) * (0.6 + 0.4 * w1.a + 0.4 * w3.r);
    if (Q.w > 0.75) { albedo = mix(albedo, albedo * vec3(0.70, 0.52, 0.38), halo * 0.65 * smoothstep(0.0, 0.3, age));
      float r = max(max(chip * 0.92, drip * 0.8), pit * 0.85); albedo = mix(albedo, rustC, r); rough = mix(rough, 0.9, r); metal *= 1.0 - r;
      float bare = max(lip * smoothstep(0.42, 0.5, w2.a * 0.7 + w3.g * 0.3) * 0.85, chip * smoothstep(0.56, 0.60, w1.a * 0.4 + w2.b * 0.3 + w3.b * 0.3) * 0.6) * (1.0 - drip); albedo = mix(albedo, vec3(0.24, 0.238, 0.235) * (0.75 + 0.4 * w1.g), bare); metal = mix(metal, 0.8, bare); rough = mix(rough, 0.5, bare); }      // the very edge rubbed to bare steel
    else if (Q.w > 0.4) { albedo *= mix(1.0, 0.55, drip * 0.85); albedo = mix(albedo, albedo * vec3(1.25, 1.1, 0.95) + vec3(0.02, 0.012, 0.006), chip * 0.5); rough = mix(rough, 0.6, drip * 0.5); }      // old rust: runs darker and wet, edges flaking lighter
    else { albedo = mix(albedo, vec3(0.13, 0.125, 0.12) * (0.7 + 0.6 * w2.a), chip * 0.75); albedo *= mix(vec3(1.0), vec3(0.68, 0.6, 0.5), max(drip * 0.7, halo * 0.3)); }      // a shell chips to what is under it; rust from the fittings stains it
    albedo *= mix(vec3(1.0), vec3(0.42, 0.37, 0.31), foot * 0.75); rough = min(1.0, rough + foot * 0.12); ao *= 1.0 - foot * 0.35;
  }
  if (Q.y > 0.0 && Q.w == 0.0 && (flags & 64) == 0) { float age = smoothstep(0.93, 0.5, vCol.a); if (age > 0.0) {
      vec4 r1 = texture(uNoise, vec2((SP.x + SP.z * 0.8) * 0.23, SP.y * 0.13) + 0.37), r2 = texture(uNoise, SP.xz * 0.41 + SP.y * 0.33);
      float fineR = texture(uNoise, SP.xz * 2.9 + SP.y * 2.3).b;      // the edge of a rust patch is ragged at the width of a finger
      float rust = smoothstep(0.545, 0.635, r1.r * 0.62 + r2.g * 0.20 + fineR * 0.18 + age * 0.22 - 0.06) * smoothstep(0.0, 0.3, age);      // patches, a little taller than wide
      albedo = mix(albedo, vec3(0.15, 0.062, 0.03) * (0.65 + 0.7 * r2.b), rust * 0.9); rough = mix(rough, 0.92, rust); metal *= 1.0 - rust * 0.85; } }
  // what the weather has left on every part but a lens, laid in the machine's own space so it walks with it: no two
  // hand-spans of a coat catch the light alike (tone and roughness broken at a stride and a palm); a panel darkens toward
  // its foot, where what runs down it settles; streaks a finger wide hang under every top edge where the rain has washed
  // the dirt down a standing face; dust lies on what faces up (mud, in the rain); mud is thrown up the legs from the ground
  // (uSoil.x: how high, in the rest frame where the ground is y = 0; 0 for what flies); what the rain
  // leaves on it comes after (rainSkin).  All of it matte: an old machine has lost its shine (FEEDBACK, 2026-11-29), only water on it is smooth.
  if ((flags & 64) == 0) {
    vec3 nR = normalize(vRestN); vec4 e = vEdge; float age = sat((1.0 - vCol.a) * 1.7 + 0.25), over = max(0.0, e.z), under = max(0.0, e.w - e.z), wet = sat(uWx.x * 1.4);
    float stand = 1.0 - smoothstep(0.4, 0.8, abs(nR.y)), top = smoothstep(0.35, 0.85, nR.y), fs = length(fwidth(SP));
    vec4 b0 = texture(uNoise, SP.xz * 0.083 + SP.y * 0.071 + 0.37), b1 = texture(uNoise, SP.xz * 0.37 + SP.y * 0.29 + 0.13), b2 = texture(uNoise, SP.xz * 2.1 - SP.y * 1.7 + 0.61);
    rough = sat(rough + (b1.r - 0.5) * 0.18 + (b2.g - 0.5) * 0.1 + (b0.a - 0.5) * 0.1);
    albedo *= (0.84 + 0.32 * b0.b) * (0.93 + 0.14 * b1.b); albedo = mix(albedo, albedo * vec3(0.86, 0.78, 0.64), smoothstep(0.5, 0.8, b0.r * 0.7 + b2.a * 0.3) * 0.55);      // and broad tea-coloured stains
    float settle = (1.0 - smoothstep(0.0, 0.3 + 1.2 * age, over + (b2.b - 0.5) * 0.35)) * stand * (0.45 + 0.55 * b1.g);
    albedo *= mix(vec3(1.0), vec3(0.62, 0.56, 0.48), settle * 0.65);
    float across = abs(nR.x) > abs(nR.z) ? SP.z : SP.x, pa = max(fwidth(SP.x) + fwidth(SP.z), 1e-5);
    float streak = runDown(across + 0.07, under, 0.23, 0.34, min(min(e.w, 4.0) * 0.8, 0.5 + 1.8 * age), pa, 23.0) * (0.55 + 0.6 * b2.a) * stand;      // the washed dirt: wider, longer and softer than the rust, and as far apart (runDown keeps its mean where a run is thinner than a pixel)
    albedo *= mix(vec3(1.0), mix(vec3(0.60, 0.56, 0.50), vec3(0.50, 0.47, 0.43), wet), streak * (0.45 + 0.4 * age)); rough = mix(rough, min(1.0, rough + 0.1), streak);
    float dust = top * smoothstep(0.42, 0.7, b1.a * 0.55 + b2.r * 0.3 + age * 0.3 - (h - 0.5) * 0.5) * (1.0 - uWx.z);
    albedo = mix(albedo, mix(vec3(0.27, 0.235, 0.19), vec3(0.10, 0.08, 0.06), wet) * (0.85 + 0.3 * b2.a), dust * 0.45); rough = mix(rough, mix(0.95, 0.6, wet), dust * 0.75); metal *= 1.0 - dust * 0.7;
    if (uSoil.x > 0.0) { float y = SP.y / uSoil.x + (b1.g - 0.5) * 0.3;
#ifdef WEAR_LOW
      float spk = 0.0;      // (the low tier keeps the caked band and leaves out the spatter and the threads of rain)
#else
      float spk = texture(uNoise, SP.xz * 17.0 + SP.y * 13.1 + 0.19).r * 0.6 + texture(uNoise, SP.xz * 41.0 - SP.y * 37.0 + 0.71).g * 0.4;
#endif
      float thr = mix(0.6, 0.9, smoothstep(0.1, 1.0, y)), mud = max(1.0 - smoothstep(0.04, 0.14, y + (b2.r - 0.5) * 0.08), smoothstep(thr, thr + 0.05, spk) * step(y, 1.0) * smoothstep(0.04, 0.01, fs));
      albedo = mix(albedo, vec3(0.11, 0.085, 0.06) * (0.8 + 0.4 * b2.b) * mix(1.0, 0.7, wet), mud * 0.75); rough = mix(rough, mix(0.92, 0.55, wet), mud); metal *= 1.0 - mud; ao *= 1.0 - mud * 0.15; }
    rough = max(rough, 0.42 * (1.0 - metal));      // (no painted face smoother than this: the rain's own sheen comes after, in applyWeather)
  }
#endif
#ifndef SKIN
  // painted plate that stands in the weather (a cabinet, a mast): rust eats up from the foot of it (the vertex's ao), breaks out in a few
  // places higher; what has run from it is a faint stain (along the face by the face's own plane: a rounded box's normal turns a few degrees, and 100 m from the middle that slid the noise by metres and drew every spot out into a stripe)
  if (Q.w > 0.9 && abs(Ng.y) < 0.8) { vec3 fg = cross(dFdx(vWorld), dFdy(vWorld)); float al = dot(vWorld.xz, normalize(vec2(-fg.z, fg.x) + 1e-9)), low = smoothstep(0.97, 0.62, vCol.a), n1 = texture(uNoise, vec2(al * 0.47, vWorld.y * 0.31) + vMeta.z * 0.017).r, n2 = texture(uNoise, vec2(al, vWorld.y) * 1.9 + 0.3).g, n3 = texture(uNoise, vec2(al, vWorld.y) * 7.3).b;
    float eat = n1 * 0.45 + n2 * 0.35 + n3 * 0.2 + low * low * 0.20, rust = smoothstep(0.645, 0.675, eat), lift = smoothstep(0.615, 0.645, eat) - rust;
    float th = texture(uNoise, vec2(al * 3.1, vWorld.y * 0.16) + 0.6).r * 0.7 + n3 * 0.1 + n1 * 0.2, run = smoothstep(0.58, 0.80, th);
    albedo *= mix(vec3(1.0), vec3(0.70, 0.60, 0.48), run * (0.12 + 0.28 * low)); albedo *= 1.0 + 0.12 * lift; albedo = mix(albedo, mix(vec3(0.17, 0.072, 0.034), vec3(0.07, 0.034, 0.022), n2) * (0.7 + 0.6 * n3), rust * 0.92); rough = mix(rough, 0.92, max(rust, run * 0.4)); N = normalize(mix(N, normalize(N + tbn[0] * (n3 - 0.5) * 0.9 + tbn[1] * (n2 - 0.5) * 0.9), rust)); }
#endif
  // old plaster lets go: where it is low, creased or simply unlucky a patch has fallen and the brick behind shows
  if (li == PLASTER_LAYER) {
    vec2 wq = vec2(vWorld.x * -Ng.z + vWorld.z * Ng.x, vWorld.y);                           // along the wall, up the wall
    float big = texture(uNoise, wq * 0.043 + 0.13).b, mid = texture(uNoise, wq * 0.21 + 0.4).r, fine = texture(uNoise, wq * 1.1).g;
    float lost = smoothstep(0.405, 0.45, big * 0.62 + mid * 0.30 + fine * 0.07 + (1.0 - vCol.a) * 0.22 - 0.26);
    if (lost > 0.0) {
      vec2 bu = wq * 0.72; vec4 ba = texture(uMatA, vec3(bu, float(BRICK_LAYER)), uLod), bb = texture(uMatB, vec3(bu, float(BRICK_LAYER)), uLod);
      float rim = lost * (1.0 - lost) * 4.0;
      albedo = mix(albedo, ba.rgb * ba.rgb * (0.78 + 0.3 * mid), lost) * (1.0 - 0.45 * rim);
      N = normalize(mix(N, tbn * nrmDec(bb.xy), lost)); rough = mix(rough, bb.z, lost); ao *= mix(1.0, 0.86 * bb.w, lost); h = mix(h, ba.a * 0.6, lost);
    }
  }
  // moss and damp where things face north-ish, sit low, or hold water
  if (Q.y > 0.0) {
    vec4 nz = texture(uNoise, SP.xz * 0.13 + SP.y * 0.09), nz2 = texture(uNoise, SP.xz * 0.021 + SP.y * 0.013 + 0.4);
    vec3 nW = Ng;
#ifdef SKIN
    nW = normalize(vRestN);      // (a machine's moss keeps to the faces it grew on: by the world's normal it slid in and out across a swinging leg, frame by frame)
#endif
    float shade = sat(0.5 - nW.z * 0.5) * 0.5 + sat(nW.y) * 0.25;                           // north faces and tops keep damp
    float m = Q.y * (nz2.r * 1.1 + shade * 0.5 - 1.02) + (nz.g - 0.5) * 0.5 - (h - 0.42) * 1.15 + (1.0 - vCol.a) * (Q.w > 0.0 ? 0.3 : 0.75) + uWx.x * 0.08;      /* (a works material's age is even, not in patches: it must not turn into a coat of moss) */
    m = smoothstep(0.0, 0.2, m) * (1.0 - uWx.w * 0.5);
    if (m > 0.0) { vec4 ma = texture(uMatA, vec3(SP.xz * 0.9 + SP.y * 0.7, float(MOSS_LAYER))); albedo = mix(albedo, ma.rgb * ma.rgb * 0.7, m * 0.8); rough = mix(rough, 0.95, m); }
  }
  if ((flags & 1) != 0) {                                                   // a window: dark glass by day, lit from inside at night
    float seed = vMeta.z, on = step(hash11(seed * 7.13 + 2.0), uWx2.z * 1.25 - 0.12);
    float pane = smoothstep(0.92, 0.75, h);
    float flick = 0.86 + 0.14 * sin(uTime * (5.0 + hash11(seed) * 9.0) + seed) * sin(uTime * 2.3 + seed * 3.0);
    vec3 warm = mix(vec3(1.0, 0.52, 0.18), vec3(1.0, 0.72, 0.38), hash11(seed * 3.7));
    float inner = 0.55 + 0.45 * vnoise(vUv * 2.2 + seed);
    float lit = on * pane * inner * flick * smoothstep(0.0, 0.4, uWx2.z);
    albedo = mix(albedo, warm, lit); emis = lit * 1.5; rough = mix(rough, 0.3, lit);
  }
  if ((flags & 8) != 0) { float g = (vMeta.w / 255.0) * uWx2.z; albedo = mix(albedo, vec3(1.0, 0.62, 0.26), sat(g * 1.5)); emis = max(emis, g * 5.0); }
  if ((flags & 32) != 0) { float f = 0.75 + 0.25 * sin(uTime * 11.0 + vWorld.x * 3.0) * sin(uTime * 7.3 + vWorld.z * 2.0); // (embers: a crust of ash with the glow in its cracks, not a lamp)
    vec4 e1 = texture(uNoise, vWorld.xz * 2.3 + vWorld.y * 1.7), e2 = texture(uNoise, vWorld.zx * 7.9 - vWorld.y * 5.0); float cr = smoothstep(0.47, 0.66, e1.g * 0.5 + e2.r * 0.5 + 0.05 * sin(uTime * 1.7 + e1.b * 20.0));
    albedo = mix(vec3(0.030, 0.026, 0.024) * (0.5 + 1.6 * e2.g), vec3(1.0, 0.30, 0.055), cr); emis = (vMeta.w / 255.0) * 5.0 * f * cr * cr; rough = 0.95; }
#ifdef SKIN
#ifndef WEAR_LOW
  // at arm's length: the baked paint and its streaks are centimetres wide, and a hull three metres off was a blur.  Chips from a pinhead to a fingernail, down to
  // the primer and the rust under it, and hair-thin scuffs, laid on the face it looks along; each goes before it is finer than a pixel.  Not on the walker
  { float nearM = smoothstep(11.0, 4.0, distance(uCamPos, vWorld)); if (nearM > 0.0 && uBone.w < 0.5 && (flags & 104) == 0) {
      vec3 an = abs(vRestN); vec2 mq = an.x > an.y && an.x > an.z ? vRest.zy : an.y > an.z ? vRest.xz : vRest.xy, mr = mat2(0.94, 0.34, -0.34, 0.94) * mq; vec2 mw = (texture(uNoise, mq * 3.1).rg - 0.5) * 0.034 + (texture(uNoise, mr * 11.0 + 0.4).ba - 0.5) * 0.012;      /* (the lattice's squares showed in a chip's outline: its ground is bent first) */ float mp = max(length(dFdx(vRest)), length(dFdy(vRest)));
      float where_ = texture(uNoise, mq * 0.19 + 0.37).g * 0.65 + texture(uNoise, mr * 0.83).r * 0.35, c1 = vnoise((mr + mw) * 46.0) * 0.6 + vnoise((mq + mw.yx) * 121.0 + 7.0) * 0.4, th = mix(0.82, 0.56, smoothstep(0.42, 0.60, where_)), aa = clamp(mp * 40.0, 0.02, 0.3);
      float chipN = smoothstep(th - aa * 0.5, th + aa * 0.5, c1) * smoothstep(0.012, 0.004, mp) * nearM, rimN = smoothstep(th - aa * 0.5 - 0.06, th, c1) * smoothstep(0.012, 0.004, mp) * nearM - chipN;
      vec2 sg = floor(mr / 0.31), sf = mr / 0.31 - sg; float sa = hash11(sg.x * 3.7 + sg.y * 11.3 + 0.5) * 3.1416; vec2 sq = mat2(cos(sa), sin(sa), -sin(sa), cos(sa)) * (sf - 0.5) * 0.31;      /* a hand's breadth of scuffs lies one way, the next another: all one way they were the grain of a plank */
      float sc = vnoise(vec2(sq.x * 9.0, sq.y * 190.0) + sg * 7.0) * smoothstep(0.5, 0.2, length(sf - 0.5)) * step(0.45, hash11(sg.x * 5.1 - sg.y * 2.3 + 9.0)), scuff = smoothstep(0.74, 0.90, sc) * smoothstep(0.004, 0.0015, mp) * nearM;
      vec3 under_ = mix(vec3(0.085, 0.038, 0.02), vec3(0.17, 0.075, 0.032), vnoise(mq * 210.0)); float mk = 1.0 - 0.55 * metal;
      albedo = mix(albedo, under_, chipN * 0.85 * mk); albedo *= 1.0 - 0.22 * max(rimN, 0.0); albedo = mix(albedo, albedo * 1.5 + 0.02, scuff * 0.5); rough = mix(rough, 0.92, chipN * mk); rough = mix(rough, 0.45, scuff * 0.4); metal *= 1.0 - chipN * 0.6; ao *= 1.0 - 0.25 * chipN; } }
#endif
  // a lens: its colour rides the vertex, its strength the machine.  Near, it is a glass and not a white disc: a small hot filament behind
  // fluted glass, dark toward the rim, a rubber ring that holds it.  Far off (a flute narrower than a pixel) it is its mean
  if ((flags & 64) != 0) { float rl = length(vUv - 0.5) * 2.0, pw = max(fwidth(rl), 1e-4), nearK = smoothstep(0.30, 0.08, pw), st = fract(vUv.x * 11.0), band = abs(fract(vUv.y * 3.0) - 0.5) * 2.0, step7 = (0.35 + 0.65 * sin(st * 3.1416)) * smoothstep(1.0, 0.93, band), glass = smoothstep(0.93, 0.93 - max(0.03, pw), rl);
    // (by day the lamp is a spark behind dark, bulging glass with the sky in it: with the night's glow and a pale body it was a sawn log, 2026-12-24)
    float face = mix(0.10, 2.4, uWx2.z) * (0.05 + 0.20 * mix(0.45, step7, smoothstep(0.14, 0.05, pw)) * (1.0 - 0.6 * rl)) + mix(1.5, 5.3, uWx2.z) * exp(-rl * rl * mix(70.0, 26.0, uWx2.z));
    { vec3 dx = dFdx(vWorld), dy = dFdy(vWorld); vec2 ux = dFdx(vUv), uy = dFdy(vUv); vec3 Tu = dx * uy.y - dy * ux.y, Tv = dy * ux.x - dx * uy.x; float dt = ux.x * uy.y - ux.y * uy.x; Tu *= sign(dt); Tv *= sign(dt); vec2 q = (vUv - 0.5) * 2.0;
      vec3 tu = normalize(Tu + vec3(1e-7)), rad = tu * q.x + normalize(Tv + vec3(1e-7)) * q.y; N = normalize(N + (rad * 0.55 + tu * 0.7 * (st - 0.5) * smoothstep(0.14, 0.05, pw)) * nearK * glass); }      /* (flutes, as in a lorry's lamp, in three bands: rings round a bright middle were the end of a log, whatever their colour) */
    emis = (vMeta.w / 255.0) * uBone.y * mix(1.0, face, nearK) * mix(1.0, glass, nearK); albedo = mix(tint, mix(vec3(0.018), mix(vec3(0.05, 0.055, 0.06), tint, 0.25) * mix(0.35 + 0.5 * step7, 0.18 + 0.3 * step7, uWx2.z), glass), nearK); rough = mix(0.25, mix(0.8, 0.07, glass), nearK); metal = 0.0; }
  // the walker's fault (uBone.z, lib/63_glow): its skin electrified for a moment — a cyan rim where it turns from the eye and
  // thin veins of light crawling over it in its own space, a new pattern every frame
  if (uBone.z > 0.001) { vec3 Vv = normalize(uCamPos - vWorld); float fr = pow(1.0 - abs(dot(N, Vv)), 2.2), tk = floor(uTime * 24.0);
    vec2 a1 = vRest.xy * 9.0 + vRest.z * 3.1 + tk * 1.37, a2 = vRest.zy * 13.0 - vRest.x * 2.3 + tk * 2.11; float v1 = abs(vnoise(a1) - 0.5), v2 = abs(vnoise(a2) - 0.5);
    float vein = (1.0 - smoothstep(0.0, 0.022, v1)) * step(0.55, vnoise(a1 * 0.37 + 5.0)) + (1.0 - smoothstep(0.0, 0.018, v2)) * step(0.62, vnoise(a2 * 0.29 + 9.0)) * 0.8;
    // (veins only on the walker's own body (uBone.w), and not where one is thinner than a pixel. On a giant the same noise, cut
    // at a giant's size and new every frame, read as cyan specks over its whole head — snow, not veins (N1, 2026-12-03); its arcs
    // and the rim glow carry the fault)
    vein *= uBone.w * (1.0 - smoothstep(0.12, 0.45, max(length(fwidth(a1)), length(fwidth(a2)))));
    float e = uBone.z * (fr * 0.55 + vein * 1.2); albedo = mix(albedo, vec3(0.08, 0.42, 1.0), sat(e * 1.6)); emis = max(emis, e * 2.6); }
#endif
  if ((flags & 2) == 0) snow = applyWeather(albedo, N, rough, ao, h, vWorld, Ng, P.x, P.y, P.z);
#ifndef WEAR_LOW
  // water on it (05_glsl, rainSkin): on a machine in its own space, so that nothing swims over it as it walks
  if ((flags & 66) == 0 && uWx.x > 0.02 && snow < 0.5)
#ifdef SKIN
    rainSkin(albedo, N, rough, vRest, normalize(vRestN), vWorld, Ng, P.x);
#else
    rainSkin(albedo, N, rough, vWorld, Ng, vWorld, Ng, P.x);
#endif
#endif
  float trans = (flags & 128) != 0 ? 0.85 : (flags & 16) != 0 ? 0.4 : 0.0;      // (128: canvas — the light pass lets the sun through it: an envelope glows when the sun is behind it)
  writeG(albedo, ao, N, rough, metal, trans, emis, snow);
}`;
  const matParams = () => { const P = LR.mat.params, Q = []; for (let i = 0; i < 48; i++) { const d = LR.mat.defs[i]; Q.push(new T.Vector4(d ? d.metal || 0 : 0, d ? d.moss || 0 : 0, d ? d.paint || (d.nt ? -1 : 0) : 0, d ? d.wear || 0 : 0)); } return { uMatP: { value: P }, uMatQ: { value: Q } }; };
  const defs = () => ({ SNOW_LAYER: LR.mat.L('snow'), MOSS_LAYER: LR.mat.L('moss'), PLASTER_LAYER: LR.mat.L('plaster'), BRICK_LAYER: LR.mat.L('brick') });
  const cache = {};
  R.matWorld = (o = {}) => {
    const key = 'w' + (o.double ? 'd' : 's') + (o.kinetic ? 'k' : ''); if (cache[key]) return cache[key];
    const d = defs(); if (LR.gpu.tier.pom) d.POM = 1; if (LR.gpu.tier.name === 'low') d.WEAR_LOW = 1; if (o.kinetic) d.KINETIC = 1; if (LR.gpu.tier.name !== 'low' && !LR.off.has('notile')) d.NOTILE_B = 1; const rip = LR.ripplesWanted && LR.ripplesWanted(); if (rip) Object.assign(d, LR.ripples.DEFS);
    return (cache[key] = LR.material({ vertexShader: worldVS, fragmentShader: worldFS, defines: d, side: o.double ? T.DoubleSide : T.FrontSide,
      uniforms: Object.assign(LR.uni(FRAME + ' uMatA uMatB uTopo uTopoRect' + (rip ? ' uRipple uRipRect' : '')), matParams()) }));
  };
  // a machine's own material (one per unit: its row in the bone texture and its lights' strength are its own uniforms)
  R.matMech = (o) => { const d = defs(); d.SKIN = 1; if (LR.gpu.tier.name === 'low') d.WEAR_LOW = 1; return LR.material({ vertexShader: worldVS, fragmentShader: worldFS, defines: d, side: T.DoubleSide,
    uniforms: Object.assign(LR.uni(FRAME + ' uMatA uMatB uTopo uTopoRect'), matParams(), { tBones: o.tBones, uBone: o.uBone, uSoil: o.uSoil || { value: new T.Vector4(0, 0, 0, 0) } }) }); };
  R.matMechShadow = (o) => LR.material({ vertexShader: shadowVS, fragmentShader: shadowFS, defines: { BUILT: 1, SKIN: 1 }, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.6, polygonOffsetUnits: 2.5, uniforms: Object.assign(LR.uni(FRAME), { tBones: o.tBones, uBone: o.uBone }) });
  // depth only, for the shadow atlas
  const shadowVS = `//#include head
//#include frame
//#include wind
in vec3 position; in vec4 meta; uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
#ifdef SKIN
in float bone; uniform highp sampler2D tBones; uniform vec4 uBone;
#endif
void main(){ vec3 p = position;
#ifdef KINETIC
  p = (modelMatrix * vec4(p, 1.0)).xyz;
#endif
#ifdef SKIN
  { ivec2 q = ivec2(int(bone + 0.5) * 3, int(uBone.x + 0.5)); vec4 r0 = texelFetch(tBones, q, 0), r1 = texelFetch(tBones, q + ivec2(1, 0), 0), r2 = texelFetch(tBones, q + ivec2(2, 0), 0);
    p = vec3(dot(r0.xyz, position) + r0.w, dot(r1.xyz, position) + r1.w, dot(r2.xyz, position) + r2.w); }
#endif
#ifdef BUILT
  int flags = int(meta.y + 0.5); if ((flags & 4) != 0) { float w = meta.w / 255.0, g = gustAt(p.xz, uTime); p.xz += uWind.xy * g * 0.32 * w; }
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`;
  const shadowFS = `precision highp float; out vec4 o; void main(){ ${LR.SHADOW_OUT} }`;
  R.matShadow = (o = {}) => {
    const key = 's' + (o.terrain ? 't' : 'b') + (o.kinetic ? 'k' : '') + (o.back ? 'x' : ''); if (cache[key]) return cache[key];             // back: only the faces turned from the light (a stand-in hull that must not shade what it stands for)
    return (cache[key] = LR.material({ vertexShader: shadowVS, fragmentShader: shadowFS, defines: Object.assign(o.terrain ? {} : { BUILT: 1 }, o.kinetic ? { KINETIC: 1 } : {}), side: o.terrain ? T.FrontSide : o.back ? T.BackSide : T.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: o.terrain ? 2.5 : 1.6, polygonOffsetUnits: o.terrain ? 4 : 2.5, uniforms: LR.uni(FRAME) }));
  };
  R.matTopo = () => cache.topo || (cache.topo = LR.material({ side: T.DoubleSide,
    // what sways in the wind is no roof (flags, washing, pot plants, hanging signs): it keeps nothing under it dry
    vertexShader: `precision highp float; in vec3 position; in vec4 meta; uniform mat4 projectionMatrix, viewMatrix; out float vY; out float vSway; void main(){ vY = position.y; vSway = (int(meta.y + 0.5) & 4) != 0 ? 1.0 : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `precision highp float; in float vY; in float vSway; out vec4 o; void main(){ if (vSway > 0.5) discard; o = vec4(vY, 0.0, 0.0, 1.0); }`, uniforms: {} }));

  // ── the land ────────────────────────────────────────────────────────────────────────────────────────────────────
  // one colour law for grass, shared by the ground under it and the blades on it
  LR.chunk.grasscol = `
vec3 grassTint(vec2 xz, float tall){
  float a = texture(uNoise, xz * 0.0041).r, b = texture(uNoise, xz * 0.019 + 0.3).g, c = texture(uNoise, xz * 0.083 + 0.7).b;
  vec3 lush = vec3(0.070, 0.132, 0.034), mid = vec3(0.110, 0.158, 0.046), dry = vec3(0.215, 0.200, 0.078), deep = vec3(0.040, 0.088, 0.030);
  vec3 col = mix(lush, mid, smoothstep(0.3, 0.7, a)); col = mix(col, dry, smoothstep(0.52, 0.9, b * 0.6 + a * 0.4) * (0.35 + 0.5 * tall)); col = mix(col, deep, smoothstep(0.6, 0.95, c) * 0.5);
  float s = uWx.w;                                                          // toward winter: straw, then grey-brown
  col = mix(col, vec3(0.22, 0.19, 0.07), smoothstep(0.15, 0.6, s + (a - 0.5) * 0.3)); col = mix(col, vec3(0.13, 0.11, 0.07), smoothstep(0.6, 1.0, s) * 0.7);
  return col * (0.85 + 0.3 * c);
}`;
  const landVS = `//#include head
in vec3 position; in vec4 normal; in vec4 biome; uniform mat4 projectionMatrix, viewMatrix;
out vec3 vWorld; out vec3 vN; out vec4 vBiome;
void main(){ vWorld = position; vN = normal.xyz; vBiome = biome; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
  const landFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include mats
//#include weather
//#include grasscol
//#include gout
in vec3 vWorld; in vec3 vN; in vec4 vBiome;
uniform sampler2D uSplat, uCover; uniform vec4 uLandRect; uniform float uWaterY; uniform vec4 uMatP[48];
uniform vec4 uTiles;                                                         // 1/tile of turf, dirt, cobble, litter
uniform vec4 uTiles2;                                                        // 1/tile of rock, gravel · grass reach · 1/tile of moss
#ifdef PRINTS
uniform vec4 uPrint[NPRINT], uPrintB[NPRINT]; uniform vec4 uMPrint[NMP], uMToes[NMP], uMPrintB[NMP];
#endif
vec3 gAlb; vec3 gNt; float gRough, gAo, gH, gPor, gPud;
float hb(float w, float hNew, float hOld){ return sat((w - 0.5) * 2.3 + (hNew - hOld) * 1.1 * (1.0 - abs(w * 2.0 - 1.0)) + 0.5); }
#ifdef NOTILE
// A tile laid edge to edge shows its repeat from any height: the same dark stone every two metres.  Copies moved by an
// offset alone still kept their grain's direction, and a road's cracks stood in rows of parallel lines.  So each layer is
// laid as hexagons (Mikkelsen's hex-tile bombing): three copies at the corners of a triangle grid, each turned (a layer
// that may: uSpin) and moved at random, joined along whichever stands taller, so the join runs round stones and clods.
uniform float uSpin[48];
void hexGrid(vec2 p, out vec3 w, out vec2 v1, out vec2 v2, out vec2 v3){
  vec2 k = vec2(p.x, 1.15470054 * p.y - 0.57735027 * p.x), b = floor(k); vec3 t = vec3(fract(k), 0.0); t.z = 1.0 - t.x - t.y;
  float s = step(0.0, -t.z), s2 = 2.0 * s - 1.0; w = vec3(-t.z * s2, s - t.y * s2, s - t.x * s2);
  v1 = b + vec2(s); v2 = b + vec2(s, 1.0 - s); v3 = b + vec2(1.0 - s, s); }
mat2 hexRot(vec2 v, float layer){ float a = hash12(v + layer * 7.31) * 6.2831853 * uSpin[int(layer)]; float c = cos(a), n = sin(a); return mat2(c, n, -n, c); }
vec2 hexOff(vec2 v, float layer){ return hash22(v * 1.37 + layer * 3.17); }
// the corner nearest p: one copy, for the relief march
void ntTop(vec2 p, float layer, out mat2 R, out vec2 o){ vec3 w; vec2 v1, v2, v3; hexGrid(p, w, v1, v2, v3);
  vec2 v = w.x >= w.y && w.x >= w.z ? v1 : (w.y >= w.z ? v2 : v3); R = hexRot(v, layer); o = hexOff(v, layer); }
// one corner's copy, added in by its weight: its nearness cubed, raised by how tall it stands there, then squared (the taller
// copy takes the join).  No arrays and no swizzle written into one: WebGPU's translator (naga) refuses both
// The colour and height of all three first; the normals (the second map) only of the copies that make up more than a
// five-hundredth of the join — mostly one or two of them, and less than that is under what eight bits hold
float hexTap(float layer, vec2 uv, vec2 dx, vec2 dy, vec2 v, float c, out mat2 R, out vec2 u, inout vec4 a){
  R = mat2(1.0); u = uv; if (c < 0.004) return 0.0;
  R = hexRot(v, layer); u = R * uv + hexOff(v, layer);
  vec4 A = textureGrad(uMatA, vec3(u, layer), R * dx, R * dy); float w = c * exp2(9.0 * A.a); w *= w; a += A * w; return w; }
void hexNrm(float layer, vec2 u, vec2 dx, vec2 dy, mat2 R, float w, inout vec4 b){
  vec4 B = textureGrad(uMatB, vec3(u, layer), R * dx, R * dy); vec2 n = transpose(R) * (B.xy * 2.0 - 1.0);      // the copy's normal turned back into the ground's frame
  b += vec4(n * 0.5 + 0.5, B.zw) * w; }
void ntRead(float layer, vec2 uv, vec2 dx, vec2 dy, vec2 p, out vec4 a, out vec4 b){
  vec3 w; vec2 v1, v2, v3; hexGrid(p, w, v1, v2, v3);
  vec3 c = w * w * w; c /= c.x + c.y + c.z; mat2 R1, R2, R3; vec2 u1, u2, u3;
  a = vec4(0.0); b = vec4(0.0);
  float w1 = hexTap(layer, uv, dx, dy, v1, c.x, R1, u1, a), w2 = hexTap(layer, uv, dx, dy, v2, c.y, R2, u2, a), w3 = hexTap(layer, uv, dx, dy, v3, c.z, R3, u3, a);
  float ws = max(w1 + w2 + w3, 1e-12), t = ws * 0.002, wb = 0.0; a /= ws;
  if (w1 > t) { hexNrm(layer, u1, dx, dy, R1, w1, b); wb += w1; }
  if (w2 > t) { hexNrm(layer, u2, dx, dy, R2, w2, b); wb += w2; }
  if (w3 > t) { hexNrm(layer, u3, dx, dy, R3, w3, b); wb += w3; }
  b /= max(wb, 1e-12); }
// two copies moved by a slow noise: the turf's far copy, wide patches
float ntPick(vec2 p, float layer, out vec2 oa, out vec2 ob){
  p += layer * 13.7; float k = vnoise(p) * 0.62 + vnoise(p * 2.7 + 5.3) * 0.38, l = k * 7.0, i = floor(l);
  oa = hash22(vec2(i, layer + 0.5)); ob = hash22(vec2(i + 1.0, layer + 0.5)); return l - i; }
#endif
vec2 gSx;      // where the ground's layers are read: the land's x and z, or on a steep face its side (main)
void lay(float layer, float w, vec2 uv, vec2 dx, vec2 dy){
#ifdef NOTILE
  vec4 a, b; ntRead(layer, uv, dx, dy, gSx * NT_PATCH, a, b);
#else
  vec4 a = textureGrad(uMatA, vec3(uv, layer), dx, dy), b = textureGrad(uMatB, vec3(uv, layer), dx, dy);
#endif
  float m = hb(w, a.a, gH); vec4 P = uMatP[int(layer)];
  gAlb = mix(gAlb, a.rgb * a.rgb, m); gNt = mix(gNt, nrmDec(b.xy), m); gRough = mix(gRough, b.z, m); gAo = mix(gAo, b.w, m); gH = mix(gH, a.a, m); gPor = mix(gPor, P.x, m); gPud = mix(gPud, P.y, m);
}
// a street is relaid in stretches by different hands: other sizes, other directions.  → uv of the cobble layer at xz; J: d uv / d xz
vec2 pavUV(vec2 xz, out mat2 J){ float pn = texture(uNoise, xz * 0.031 + 0.21).r; J = mat2(uTiles.z);
  if (pn > 0.57) J = mat2(0.80, 0.60, -0.60, 0.80) * (uTiles.z * 1.31); else if (pn < 0.34) J = mat2(0.94, -0.34, 0.34, 0.94) * (uTiles.z * 0.83);
  return J * xz + (pn > 0.57 ? vec2(0.37) : vec2(0.0)); }
#ifdef POM
float pomH(float layer, vec2 uv, vec2 gx, vec2 gy, mat2 R, vec2 o){ return textureGrad(uMatA, vec3(R * uv + o, layer), R * gx, R * gy).a; }
#endif
#ifdef FAR_ERODE
// the gullies the far mesh is too coarse to carry: the rule of LR.erode (00_core) at the next octaves down, stripes across
// the fall line in a jittered grid, each octave following the slope the ones before made.  An octave fades out before its
// cell is fourteen pixels wide (at seven, a range 7 km off was combed in even white stripes).  → x: height (m), yz: its slope
vec3 erodeG(vec2 p, vec2 g, float cell, float amp, float fade){
  vec3 h = vec3(0.0); float c = cell, A = amp;
  for (int k = 0; k < FAR_ERODE; k++) {
    vec2 sl = g + h.yz * 1.2, dir = vec2(sl.y, -sl.x) * 1.25, q = p / c, ip = floor(q), fp = q - ip; vec3 va = vec3(0.0); float wt = 0.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), pp = fp - o - 0.25 - hash22(ip + o) * 0.5;
      float w = exp(-dot(pp, pp) * 2.0), m = dot(pp, dir) * 6.2832; wt += w; va += vec3(cos(m), -sin(m) * dir * (6.2832 / c)) * w; }
    h += A * (va / wt) * smoothstep(fade * 0.5, fade, c); c *= 0.5; A *= 0.45; }
  return h;
}
#endif
void main(){
  vec3 Ng = normalize(vN); float dist = distance(vWorld, uCamPos), inner = vBiome.a, eh = 0.0;
#ifdef FAR_ERODE
  { float wE = (1.0 - inner) * smoothstep(600.0, 1000.0, length(vWorld.xz)), px = max(length(dFdx(vWorld)), length(dFdy(vWorld)));
    if (wE > 0.0) { vec2 g = -Ng.xz / max(Ng.y, 0.25); vec3 e = erodeG(vWorld.xz, g, 65.0, 2.6, px * 14.0) * wE * sat(length(g) * 2.2);
      eh = e.x; g += e.yz; Ng = normalize(vec3(-g.x, 1.0, -g.y)); } }
#endif
  vec2 luv = (vWorld.xz - uLandRect.xy) * uLandRect.zw; vec4 sp = texture(uSplat, luv + landWarp(vWorld.xz) * uLandRect.zw), cv = texture(uCover, luv);
  vec2 xz = vWorld.xz, dx = dFdx(xz) * LODK, dy = dFdy(xz) * LODK;
#ifdef POM
  // relief underfoot: the eye's ray walked down into the strongest painted layer's height (eight steps), and every layer is
  // read where the ray meets it — the stones of a track, the clods of bare earth and the leaves of the litter stand out of the
  // ground and slide against each other as the walker passes.  Within 20 m, and not under snow.
  { float wl = sp.b, wd = sp.r, wv = sp.g, wg = cv.b, wm = max(max(wl, wd), max(wv, wg));
    vec3 V = normalize(uCamPos - vWorld); float vn = dot(V, Ng), fade = smoothstep(20.0, 7.0, dist) * smoothstep(0.25, 0.6, wm) * smoothstep(0.70, 0.80, Ng.y) * inner * (1.0 - uWx.z);
    if (fade > 0.0 && vn > 0.04) {
      float layer, dep; mat2 J; vec2 uv0;
      if (wm == wv) { layer = float(L_COBBLE); dep = 0.06; uv0 = pavUV(xz, J); }
      else if (wm == wg) { layer = float(L_GRAVEL); dep = 0.05; J = mat2(uTiles2.y); uv0 = xz * uTiles2.y; }
      else if (wm == wd) { layer = float(L_DIRT); dep = 0.06; J = mat2(uTiles.y); uv0 = xz * uTiles.y; }
      else { layer = float(L_LITTER); dep = 0.05; J = mat2(uTiles.w); uv0 = xz * uTiles.w; }
      vec2 dirM = -(V.xz - Ng.xz * vn) / max(vn, 0.35), st = J * dirM * (dep / 8.0), gx = J * dx, gy = J * dy, o = vec2(0.0); mat2 R = mat2(1.0);
#ifdef NOTILE
      ntTop(xz * NT_PATCH, layer, R, o);
#endif
      vec2 cu = uv0; float cur = 0.0, dD = 1.0 - pomH(layer, cu, gx, gy, R, o), prevD = dD, tHit = 0.0;
      for (int i = 0; i < 8; i++) { if (cur >= dD) break; cu += st; cur += 0.125; prevD = dD; dD = 1.0 - pomH(layer, cu, gx, gy, R, o); }
      if (cur >= dD && cur > 0.0) { float before = prevD - (cur - 0.125), after = dD - cur; tHit = cur - 0.125 + 0.125 * sat(before / max(before - after, 1e-4)); } else tHit = cur;
      xz += dirM * dep * tHit * fade; } }
#endif
  vec4 nz = texture(uNoise, xz * 0.031);
  float slope = 1.0 - Ng.y;
  // read from above, a bank steeper than 45° drags its leaves and grit out into streaks, two to four times as long as they are wide.  There
  // the layers are read from the side: height stands in for whichever of x and z the face looks along, its sign such that the relief keeps
  // its frame (tbn).  One read either way; where it changes over, the edge is as ragged as the ground
  gSx = xz;
  if (Ng.y < 0.80) { vec4 e = texture(uNoise, vec2(xz.x + vWorld.y, xz.y - vWorld.y) * 0.37); if (Ng.y + (e.r - 0.5) * 0.16 < 0.707) { float dyx = dFdx(vWorld.y) * LODK, dyy = dFdy(vWorld.y) * LODK;
    if (abs(Ng.x) + (e.g - 0.5) * 0.25 > abs(Ng.z)) { float f = Ng.x > 0.0 ? -1.0 : 1.0; gSx.x = f * vWorld.y; dx.x = f * dyx; dy.x = f * dyy; }
    else { float f = Ng.z > 0.0 ? -1.0 : 1.0; gSx.y = f * vWorld.y; dx.y = f * dyx; dy.y = f * dyy; } } }
  // what lies on the turf, and which of it lies thick enough to hide all below: lay()'s join is exactly 0 under a weight of
  // 0.144 and exactly 1 over 0.856 whatever the heights, so what cannot be seen is not read (a wood's floor under its litter
  // was six texture reads of turf first).  over: the last layer that covers, counted 1 moss, 2 litter … 6 rock
  // laid: 1 wherever the painted maps reach, to eight metres short of their edge.  (The fine rings of the mesh end at 256 m, the maps at 320: with
  // inner in its place the band between was bare lime turf from the air, till the far wood's paint took over)
  vec2 le = min(luv, 1.0 - luv); float laid = max(inner, smoothstep(0.0, 0.0125, min(le.x, le.y)));
  float grassy = mix(1.0, sp.a, laid);
  float wLit = sp.b * laid, wDirt = sp.r * laid, wPav = sp.g * laid, wShore = cv.b * laid;
  // nothing trodden has a ruled edge.  (The noise tile repeats every 1 / scale metres: read at 0.83 and 0.21 — nearly four
  // to one, both square to the world — it laid the edge of every yard and path out as a lattice of green and brown blotches
  // 1.2 m apart, plain from above.  Three reads, each turned its own way, at scales in no simple ratio, repeat nowhere.)
  { float rag = (texture(uNoise, mat2(0.8, -0.6, 0.6, 0.8) * gSx * 0.83 + 0.13).r * 0.35 + texture(uNoise, mat2(0.38, 0.92, -0.92, 0.38) * gSx * 0.59 + 0.71).g * 0.25
      + texture(uNoise, mat2(0.96, 0.28, -0.28, 0.96) * xz * 0.193 + 0.3).b * 0.4 - 0.5) * 1.25;
    wDirt = sat(wDirt + rag * 1.5 * wDirt * (1.0 - wDirt) * 4.0); wPav = sat(wPav + rag * 0.8 * wPav * (1.0 - wPav) * 4.0); }
  { float worn = texture(uNoise, xz * 0.017 + 0.61).g * 0.65 + nz.a * 0.35; float gap = smoothstep(0.54, 0.74, worn) * wPav; wPav *= 1.0 - gap * 0.55; wDirt = max(wDirt, gap * 0.8); }   // worn paving: earth shows through
  float wRock = smoothstep(0.30, 0.52, slope + (nz.r - 0.5) * 0.16) * mix(1.0, 0.0, wPav);
  float wMoss = 0.0;
#ifdef L_MOSS
  // where grass is thin, no blades stand: the ground there was the turf's colour law alone, flat green smears.  It is moss,
  // old thatch and twigs (a scan), in patches, and the same moss creeps into the leaf litter of the wood
  { float mn = texture(uNoise, mat2(0.6, 0.8, -0.8, 0.6) * xz * 0.071 + 0.4).b * 0.6 + texture(uNoise, mat2(0.96, -0.28, 0.28, 0.96) * gSx * 0.23 + 0.1).r * 0.4;
    float thin = smoothstep(0.03, 0.2, grassy) * (1.0 - smoothstep(0.42, 0.8, grassy));
    wMoss = laid * sat(thin * (0.6 + 0.8 * smoothstep(0.25, 0.6, mn)) + wLit * smoothstep(0.55, 0.75, mn) * 0.6) * (1.0 - wPav);
  }
#endif
  // bare earth is not one brown: what the machines tread keeps open down its middle, and between moss and old thatch come back in
  // patches of three to eight metres; the open earth is a pale dry crust on its rises and dark and damp in its hollows.
  // (Past thirty metres its grain is gone, and a track, a mound were smooth brown dough)
  float crust = 0.5;
  if (wDirt > 0.03) { float p1 = texture(uNoise, mat2(0.88, 0.47, -0.47, 0.88) * xz * 0.0137 + 0.27).g, p2 = texture(uNoise, mat2(0.31, -0.95, 0.95, 0.31) * xz * 0.0531 + 0.09).r, p3 = texture(uNoise, mat2(-0.64, 0.77, -0.77, -0.64) * xz * 0.187).b;
    crust = sat((p2 * 0.45 + p3 * 0.35 + p1 * 0.2 - 0.5) * 2.6 + 0.5);
#ifdef L_MOSS
    float back = smoothstep(0.52, 0.62, p1 * 0.5 + p2 * 0.34 + p3 * 0.16) * (1.0 - wPav) * (1.0 - wShore) * (1.0 - 0.5 * smoothstep(0.8, 1.0, sp.r)); wMoss = max(wMoss, back * wDirt * laid); wDirt *= 1.0 - 0.9 * back;
#endif
  }
  float over = wRock > 0.856 ? 6.0 : wPav > 0.856 ? 5.0 : wShore > 0.856 ? 4.0 : wDirt > 0.856 ? 3.0 : wLit > 0.856 ? 2.0 : wMoss > 0.856 ? 1.0 : 0.0;
  // turf: the grass colour law, with the texture as detail around it
  vec2 uvT = gSx * uTiles.x;
#ifdef NOTILE
  vec4 ta = vec4(0.0), tb = vec4(0.5, 0.5, 0.0, 0.0), ta2 = vec4(0.0); if (over < 1.0) ntRead(float(L_TURF), uvT, dx * uTiles.x, dy * uTiles.x, gSx * NT_PATCH, ta, tb);
  if (over < 1.0 && dist > 12.0) { vec2 oa, ob, u2 = uvT * 0.19 + 0.37, gx = dx * uTiles.x * 0.19, gy = dy * uTiles.x * 0.19; float f = ntPick(xz * NT_PATCH * 0.23 + 31.0, float(L_TURF), oa, ob);       // the far copy: wider patches
    ta2 = mix(textureGrad(uMatA, vec3(u2 + oa, float(L_TURF)), gx, gy), textureGrad(uMatA, vec3(u2 + ob, float(L_TURF)), gx, gy), smoothstep(0.3, 0.7, f)); }
#else
  vec4 ta = texture(uMatA, vec3(uvT, float(L_TURF)), uLod), tb = texture(uMatB, vec3(uvT, float(L_TURF)), uLod);
  vec4 ta2 = texture(uMatA, vec3(uvT * 0.19 + 0.37, float(L_TURF)));
#endif
  vec3 detail = ta.rgb * ta.rgb / vec3(0.085, 0.150, 0.026); detail = mix(detail, ta2.rgb * ta2.rgb / vec3(0.085, 0.150, 0.026), smoothstep(12.0, 60.0, dist));
  vec3 gcol = grassTint(xz, cv.g) * clamp(detail, 0.35, 2.2);
  gcol = mix(vec3(0.085, 0.066, 0.045) * (0.7 + 0.6 * ta.a), gcol, smoothstep(0.02, 0.5, grassy));       // bare soil where nothing grows
  // under standing grass the ground is dark earth and old thatch: the blades carry the green and the gaps give it depth;
  // beyond the reach of the blades the ground takes the meadow's colour again
  { float blades = smoothstep(0.22, 0.7, grassy) * (1.0 - smoothstep(uTiles2.z * 0.22, uTiles2.z * 0.8, dist)) * step(1.0, uTiles2.z) * (1.0 - uWx.z);
    gcol = mix(gcol, mix(vec3(0.026, 0.028, 0.014), gcol, 0.22) * (0.7 + 0.6 * ta.a), blades * 0.9); }
  // a steep bank is no lawn: few blades hold there, and the turf's colour alone was a smooth green sheet.  Earth and thatch show between hand-wide tufts, darker under each
  { float bank = smoothstep(0.88, 0.72, Ng.y) * inner * (1.0 - uWx.z); if (bank > 0.01) { vec4 b1 = texture(uNoise, mat2(0.88, 0.47, -0.47, 0.88) * gSx * 0.47 + 0.31), b2 = texture(uNoise, mat2(0.31, -0.95, 0.95, 0.31) * gSx * 1.93 + 0.11);
      float tuft = smoothstep(0.40, 0.60, b1.g * 0.45 + b2.r * 0.35 + ta.a * 0.20); gcol = mix(gcol, mix(vec3(0.050, 0.036, 0.022) * (0.55 + 0.9 * b2.b), gcol * (0.55 + 0.75 * b2.r), tuft), bank * 0.9); } }
  gAlb = gcol; gNt = nrmDec(tb.xy); gRough = tb.z; gAo = mix(tb.w, 1.0, smoothstep(8.0, 40.0, dist)); gH = ta.a; gPor = 0.6; gPud = 0.5 * (1.0 - smoothstep(0.1, 0.6, grassy));
#ifdef L_MOSS
  if (wMoss > 0.144 && over < 2.0) lay(float(L_MOSS), wMoss, gSx * uTiles2.w, dx * uTiles2.w, dy * uTiles2.w);
#endif
  // a wood's floor is not one drift of leaves of one size: here broad new leaves, there last year's crushed small, and between them old mould, needles and damp,
  // almost black, in patches from a stride to a room across (three reads turned their own ways, no tile in common)
  if (wLit > 0.144 && over < 3.0) { vec4 f1 = texture(uNoise, mat2(0.71, 0.70, -0.70, 0.71) * xz * 0.0573 + 0.41), f2 = texture(uNoise, mat2(-0.36, 0.93, -0.93, -0.36) * xz * 0.231 + 0.17); float f3 = texture(uNoise, mat2(0.90, -0.44, 0.44, 0.90) * gSx * 1.07 + 0.77).r;
    float small = smoothstep(0.44, 0.56, f1.g * 0.6 + f2.b * 0.3 + f3 * 0.1);
    if (small < 0.856) lay(float(L_LITTER), wLit, gSx * uTiles.w * 0.86, dx * uTiles.w * 0.86, dy * uTiles.w * 0.86);
    const mat2 LT = mat2(0.60, 0.80, -0.80, 0.60) * 1.93; if (small > 0.144) lay(float(L_LITTER), small < 0.856 ? wLit * small : wLit, LT * gSx * uTiles.w, LT * dx * uTiles.w, LT * dy * uTiles.w);
    float mould = smoothstep(0.50, 0.64, f1.r * 0.45 + f2.g * 0.35 + f3 * 0.2 + (0.5 - gH) * 0.16) * smoothstep(0.2, 0.7, wLit) * 0.86;
    gAlb *= mix(vec3(0.54, 0.51, 0.48), vec3(0.92, 0.84, 0.74), f2.r) * mix(1.0, 0.86, small);
    if (mould > 0.144) { lay(float(L_DIRT), mould, gSx * uTiles.y * 1.37, dx * uTiles.y * 1.37, dy * uTiles.y * 1.37); gAlb *= mix(vec3(1.0), vec3(0.50, 0.42, 0.34), mould); gRough = mix(gRough, 0.92, mould); } }
  if (wDirt > 0.144 && over < 4.0) lay(float(L_DIRT), wDirt, gSx * uTiles.y, dx * uTiles.y, dy * uTiles.y);
  gAlb *= mix(vec3(1.0), mix(vec3(0.60, 0.585, 0.57), vec3(1.42, 1.38, 1.30), crust), smoothstep(0.1, 0.6, wDirt) * 0.85);
  if (wShore > 0.144 && over < 5.0) lay(float(L_GRAVEL), wShore, gSx * uTiles2.y, dx * uTiles2.y, dy * uTiles2.y);
  if (wPav > 0.144 && over < 6.0) {                                                       // a street is relaid in stretches by different hands: other sizes, other directions
    mat2 J; vec2 uc = pavUV(xz, J); lay(float(L_COBBLE), wPav, uc, J * dx, J * dy); }
  if (wRock > 0.144) lay(float(L_ROCK), wRock, gSx * uTiles2.x, dx * uTiles2.x, dy * uTiles2.x);
  // the middle distance, ten metres to two hundred: a layer's own grain has melted into its mean there, and a bank of litter or
  // a trodden way was one smooth brown.  What the eye still sees of ground so far off is its larger litter: drifts of leaves and
  // damp hollows half a metre to four across, moss on the banks, a rise and a dip under a low light.  Two reads, turned, no tile in common
  { float mid = smoothstep(9.0, 26.0, dist) * (1.0 - smoothstep(170.0, 280.0, dist)) * laid * (1.0 - wPav);
    if (mid > 0.01) { vec4 m1 = texture(uNoise, mat2(0.77, 0.64, -0.64, 0.77) * xz * 0.087 + 0.19), m2 = texture(uNoise, mat2(-0.42, 0.91, -0.91, -0.42) * xz * 0.331 + 0.53);
      float soil = max(max(wDirt, wLit), 1.0 - grassy), k = mid * (0.35 + 0.65 * soil), cl = (m1.r - 0.5) * 1.5 + (m2.g - 0.5) * 1.1;
      gAlb *= exp2(cl * 1.5 * k); gAlb = mix(gAlb, vec3(0.040, 0.056, 0.019) * (0.6 + 0.9 * m2.r), smoothstep(0.53, 0.63, m1.b * 0.7 + m2.b * 0.3) * soil * mid * 0.75 * (1.0 - 0.6 * wShore));
      gNt = normalize(gNt + vec3((m1.g - 0.5) * 1.3 + (m2.r - 0.5) * 1.5, (m1.a - 0.5) * 1.3 + (m2.a - 0.5) * 1.5, 0.0) * k * 0.8); } }
  // past the reach of the blades and the ferns nothing stands on the ground, and from the air the wood had a bare orange floor and lime banks.
  // What is not drawn there is painted: a meadow is darker than its blades (they shade each other), and under the trees fern, seedling and moss
  // lie in drifts over the litter, thick where the ferns are planted (cv.a), thin elsewhere
  { float away = step(1.0, uTiles2.z) * smoothstep(uTiles2.z * 0.55, uTiles2.z * 1.25, dist) * laid * (1.0 - wPav) * (1.0 - wRock) * (1.0 - uWx.z);
    if (away > 0.01) { vec4 u1 = texture(uNoise, mat2(0.91, 0.41, -0.41, 0.91) * xz * 0.047 + 0.23), u2 = texture(uNoise, mat2(-0.57, 0.82, -0.82, -0.57) * xz * 0.209 + 0.67);
      float turf = smoothstep(0.3, 0.8, grassy) * (1.0 - wLit) * (1.0 - wDirt) * (1.0 - wShore), wood = (1.0 - turf) * (1.0 - 0.75 * wShore), n = u1.g * 0.55 + u2.r * 0.45;
      gAlb *= mix(vec3(1.0), vec3(0.62, 0.52, 0.72) * (0.65 + 0.7 * n), turf * away);
      float veg = sat((0.4 + 1.1 * cv.a + 0.35 * wLit) * smoothstep(0.36, 0.62, n)) * wood;
      gAlb = mix(gAlb * mix(vec3(1.0), vec3(0.74, 0.80, 0.86), wood * away), mix(vec3(0.016, 0.027, 0.009), vec3(0.050, 0.068, 0.021), u2.b) * (0.75 + 0.5 * u1.r), veg * away * 0.88);
      gNt = normalize(gNt + vec3(u2.r - 0.5, u2.a - 0.5, 0.0) * 1.4 * away * veg); } }
  // far country: forest as paint, bare rock, snow line
  float far = 1.0 - inner;
  if (far > 0.0 || vBiome.r + vBiome.g + vBiome.b > 0.003) {
    // The noise tile repeats every 32 m at the canopy's scale and 160 m at the next: on a hillside a kilometre off that is a grid of
    // dark blotches.  Each is read twice, the second copy turned and at a scale that does not divide the first, and the land is
    // painted in stands (runs of dark conifer, lighter broadleaf, a few hundred metres across) from a third, slower field.
    const mat2 R1 = mat2(0.80, 0.60, -0.60, 0.80), R2 = mat2(0.28, -0.96, 0.96, 0.28);
    vec4 fz = (mix(texture(uNoise, xz * 0.0062), texture(uNoise, R1 * xz * 0.00237 + 0.31), 0.5) - 0.5) * 1.4 + 0.5, fz2 = (mix(texture(uNoise, xz * 0.031 + 0.2), texture(uNoise, R2 * xz * 0.0127 + 0.57), 0.55) - 0.5) * 1.4 + 0.5;
    float canopy = sat(fz2.r * 0.6 + fz2.g * 0.4), stand = smoothstep(0.38, 0.66, texture(uNoise, R1 * xz * 0.0019 + 0.13).g * 0.6 + texture(uNoise, R2 * xz * 0.0052).b * 0.4);
    vec3 green = mix(mix(vec3(0.008, 0.019, 0.009), vec3(0.019, 0.037, 0.013), canopy), mix(vec3(0.018, 0.032, 0.013), vec3(0.033, 0.052, 0.019), canopy), stand) * (0.8 + 0.4 * fz.g);      // a wood seen from across a valley is dark: its crowns shade each other (spruce, not meadow)
    vec3 autumn = mix(vec3(0.16, 0.085, 0.022), vec3(0.20, 0.14, 0.03), fz.b), bare = vec3(0.075, 0.062, 0.050) * (0.8 + 0.4 * canopy);
    vec3 fc = mix(green, autumn, smoothstep(0.2, 0.55, uWx.w + (fz.r - 0.5) * 0.3) * 0.85); fc = mix(fc, mix(bare, green * 0.8, step(0.72, fz.a)), smoothstep(0.55, 0.95, uWx.w));
    float bd = (texture(uNoise, R2 * xz * 0.0091 + 0.21).g - 0.5) * 0.7 + (fz.r - 0.5) * 0.3, fw = smoothstep(0.2, 0.8, vBiome.r + bd * (1.0 - abs(vBiome.r * 2.0 - 1.0)));      // (a ragged edge to the far wood, not the mesh's triangles)
    gAlb = mix(gAlb, fc, fw); gRough = mix(gRough, 0.95, fw); gNt = normalize(mix(gNt, vec3((fz2.r - 0.5) * 1.6, (fz2.g - 0.5) * 1.6, 0.6), fw)); gAo = mix(gAo, 0.72 + 0.28 * canopy, fw);
    // crowns: the hills beyond the planted trees were lawn with trees stood on it.  Between them the wood goes on: crown beside crown,
    // each a dome four to nine metres across, lit on its own side and dark where it meets the next, a third of them conifer-dark.
    // (Gone before a crown is two pixels wide; the colour law above carries on from there)
    { float px = max(length(dFdx(vWorld.xz)), length(dFdy(vWorld.xz))), kc = fw * smoothstep(4.0, 1.4, px) * (1.0 - vBiome.b) * smoothstep(0.75, 0.4, uWx.w);
      if (kc > 0.02) { vec2 q = (xz + (vec2(fz2.r, fz2.b) - 0.5) * 11.0) / 6.2, ip = floor(q - 0.5), fp = q - ip, dc = vec2(0.0); float best = 9.0, sec = 9.0, id = 0.0;
        for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) { vec2 oo = vec2(float(i), float(j)); vec2 hh = hash22(ip + oo + 17.0); vec2 d = oo + 0.2 + 0.6 * hh - fp; float r = dot(d, d) * (0.6 + 0.9 * hh.y); if (r < best) { sec = best; best = r; dc = d; id = fract(hh.x * 7.13 + hh.y * 3.7); } else if (r < sec) sec = r; }
        float gap = smoothstep(0.0, 0.28, sec - best), dome = 1.0 - sat(best * 1.3);
        gAlb *= mix(1.0, mix(0.3, 1.0, gap) * (0.35 + 0.6 * dome) * mix(0.5, 1.25, id * id), kc); gNt = normalize(mix(gNt, vec3(-dc * 0.9 + (fz2.ga - 0.5) * 1.2, 0.85), kc * 0.8)); gAo *= mix(1.0, 0.35 + 0.65 * gap, kc); } }
    vec3 rc = mix(vec3(0.19, 0.185, 0.18), vec3(0.30, 0.27, 0.23), fz.r) * (0.7 + 0.6 * fz2.b);
    gAlb = mix(gAlb, rc, smoothstep(0.15, 0.85, vBiome.g - bd * 0.8 * (1.0 - abs(vBiome.g * 2.0 - 1.0))) * (1.0 - wRock));
    float scree = smoothstep(0.32, 0.55, slope + (fz.b - 0.5) * 0.35) * far * (1.0 - vBiome.r * 0.75) * (1.0 - vBiome.b);      // scree runs down the steeper far slopes, pale grey-brown
    gAlb = mix(gAlb, vec3(0.17, 0.16, 0.14) * (0.75 + 0.5 * fz2.a), scree * 0.7);
    // the worn faces: bare rock stands on the crests between gullies, the gullies hold shade, scree and, high up, snow; a face
    // too steep for snow sheds it (the snow line is a ragged edge down the gullies, not a contour)
    float crest = sat(eh / 3.0) * smoothstep(0.12, 0.4, slope), gully = sat(-eh / 3.0);
    gAlb = mix(gAlb, rc * 0.9, crest * 0.55 * (1.0 - vBiome.r * 0.5)); gAlb *= 1.0 - 0.28 * gully * far;
    float snowK = sat(vBiome.b * (1.0 + gully * 0.8) + (vBiome.b > 0.02 ? gully * 0.25 : 0.0) - smoothstep(0.62, 0.42, Ng.y) * 0.75 * far);
    gAlb = mix(gAlb, vec3(0.86, 0.89, 0.93), snowK); gRough = mix(gRough, 0.6, snowK);
  }
  // large-scale light and dark so tiling never shows
  float macro = mix(texture(uNoise, xz * 0.0031).g * 0.6 + nz.b * 0.4, texture(uNoise, mat2(0.28, -0.96, 0.96, 0.28) * xz * 0.00071 + 0.7).r, mix(0.4, 0.85, smoothstep(250.0, 1200.0, dist)));      /* (the 320 m tile fades out with distance: from far off it is a grid) */ gAlb *= mix(0.78, 1.18, macro);
  mat3 tbn = mat3(normalize(cross(vec3(0., 0., 1.), Ng)), normalize(cross(Ng, vec3(1., 0., 0.))), Ng);
  vec3 N = normalize(tbn * mix(gNt, vec3(0., 0., 1.), mix(smoothstep(500.0, 1500.0, dist) * 0.88, smoothstep(30.0, 140.0, dist) * 0.55, inner)));
  // the same fine grain underfoot, each octave only where a pixel still spans less than its grain: the finer one (4 cm
  // tile) seen past a couple of metres beat into rows of waves across wet asphalt, a moire the sky's glint lit up
  { float near = smoothstep(8.0, 1.6, dist) * inner, fp = pxFoot(vWorld, Ng), k1 = 1.0 - smoothstep(0.004, 0.012, fp), k2 = 1.0 - smoothstep(0.0012, 0.0035, fp);
    if (near * k1 > 0.0) { vec4 d1 = texture(uNoise, gSx * 7.3), d2 = k2 > 0.0 ? texture(uNoise, gSx * 26.0 + 0.31) : vec4(0.5);
      vec2 dg = vec2((d1.r - d1.g) * k1 + (d2.b - d2.a) * 0.7 * k2, (d1.b - d1.a) * k1 + (d2.r - d2.g) * 0.7 * k2) * 0.5 * near;
      N = normalize(N + tbn[0] * dg.x + tbn[1] * dg.y); gAlb *= 1.0 + (d2.r - 0.5) * 0.2 * near; gRough = sat(gRough + (d1.g - 0.5) * 0.14 * near); } }
#ifdef PRINTS
  // the walker's own prints, pressed into what gives: an oval hollow with the tread across it and a pushed-up rim — deeper in
  // snow and in the wet, shallow in soil and leaves, none on paving or rock.  Old ones fill in over a couple of minutes.  The
  // hollow bends the normal through its screen derivatives (outside any branch), so no gradient is worked out by hand.
  float prH = 0.0, prIn = 0.0, give = (1.0 - max(wPav, wRock)) * (1.0 - wShore * 0.5) * inner * (0.6 + 1.4 * uWx.z + 0.6 * uWx.x);
  if (dist < 40.0 && give > 0.02) for (int i = 0; i < NPRINT; i++) { vec4 P = uPrint[i]; vec2 d = xz - P.xy; if (dot(d, d) > 0.3) continue; float age = uTime - P.w; if (age < 0.0 || age > 150.0) continue;
    vec4 B = uPrintB[i]; vec2 f = vec2(cos(P.z), sin(P.z)), l = vec2(dot(d, f) - B.z, dot(d, vec2(-f.y, f.x))) / B.xy; float q = length(l); if (q > 1.45) continue;
    float fill = 1.0 - smoothstep(60.0, 150.0, age), inside = 1.0 - smoothstep(0.15, 1.0, q), rim = smoothstep(0.85, 1.1, q) * (1.0 - smoothstep(1.1, 1.45, q));      // a wide soft bowl: a narrow wall reads as a ring laid on the ground
    float tread = inside * (0.5 + 0.5 * sin(l.x * B.x * 50.0)) * 0.16;
    prH = min(prH, (-inside + tread + rim * 0.14) * fill); prIn = max(prIn, inside * fill); }
  // a machine's: the ball and its toes, cut into the ground a hand deep, packed dark, a crumbled lip pushed up round it
  float mpH = 0.0; if (dist < 50.0 && give > 0.02) { float cr = (texture(uNoise, xz * 0.9).r - 0.5) * 0.10 + (texture(uNoise, xz * 4.7 + 0.3).g - 0.5) * 0.09;
    for (int i = 0; i < NMP; i++) { vec4 P = uMPrint[i]; if (P.w <= 0.0) break; vec4 B = uMPrintB[i], A = uMToes[i]; vec2 d = xz - P.xy; float R = P.w + B.x + 0.6; if (dot(d, d) > R * R) continue;
      float c = cos(P.z), s = sin(P.z); vec2 l = vec2(d.x * c + d.y * s, -d.x * s + d.y * c); float sd = length(l) - P.w * 0.95;
      for (int k = 0; k < 4; k++) { float a = k == 0 ? A.x : k == 1 ? A.y : k == 2 ? A.z : A.w; if (a > 8.0) break; vec2 t = vec2(cos(a), sin(a)); float e = P.w * 0.75 + B.x * (abs(a) > 2.1 ? 0.62 : 1.0) * 0.92, q = clamp(dot(l, t), P.w * 0.4, e); sd = min(sd, length(l - t * q) - B.y * (1.0 - 0.3 * q / e)); }
      sd += cr * min(1.0, P.w * 2.0); float in1 = smoothstep(0.02, -0.07, sd) * B.z, lip = smoothstep(0.24, 0.04, sd) * B.z * (1.0 - in1); mpH = mpH < 0.0 || in1 > 0.0 ? min(mpH, -in1) : max(mpH, lip * 0.35); } }
  { float k = max(-mpH, 0.0) * min(give * 1.7, 1.0); gAlb = mix(gAlb, gAlb * 0.30 + vec3(0.020, 0.014, 0.009), k * 0.8); gRough = mix(gRough, 0.9, k); }
  N = normalize(mix(N, Ng, prIn * 0.7)); gAlb *= 1.0 - 0.38 * prIn * min(give * 1.6, 1.0);      // pressed flat, and darker (the damp side of the leaves, packed soil)
#endif
  // under the water line the bed is dark and wet
  float sub = smoothstep(0.62, 0.98, cv.b) * inner; gAlb *= mix(1.0, 0.45, sub); gRough = mix(gRough, 0.3, sub * 0.6);
  float ao = gAo; vec3 alb = gAlb; float rough = gRough;
  // (a lawn in the rain is not a mirror: the film is on blades that stand every way.  With the bare ground's wet gloss the turf between
  // them threw the grey sky back at a low angle and lay like snow, most of all on the low tier, where the blades are few)
  float turf = sat(grassy * 1.4) * (1.0 - max(max(wPav, wRock), max(wDirt, wShore))) * inner;
  float snow = applyWeather(alb, N, rough, ao, gH, vWorld, Ng, gPor, gPud * (1.0 - sub) * (1.0 - 0.8 * turf), mix(1.0, 0.75, vBiome.r) * (1.0 - smoothstep(0.9, 1.0, cv.b) * inner));     // snow lies on the shore, not on the bed
  { float k = turf * uWx.x * (1.0 - snow); rough = mix(rough, max(rough, 0.9), k); ao *= 1.0 - 0.4 * k; }
#ifdef PRINTS
  // the hollow is bent in after the weather (snow lays its own smooth normal), and a fresh print in the rain holds water: a flat
  // pool in its bottom (not over the tread ridges, where a mirror of the sky glinted white from pixel to pixel)
  { float H = prH * 0.03 * give + mpH * 0.09 * min(give, 1.0); vec3 sx = dFdx(vWorld), sy = dFdy(vWorld), R1 = cross(sy, N), R2 = cross(N, sx); float det = dot(sx, R1);
    vec3 grad = sign(det) * (dFdx(H) * R1 + dFdy(H) * R2); if (prIn > 0.0 || prH < 0.0 || mpH != 0.0) N = normalize(abs(det) * N - grad);
    alb *= mix(vec3(1.0), vec3(0.8, 0.86, 0.95), prIn * snow); ao *= 1.0 - 0.35 * max(prIn, -mpH);      // the floor of a hollow sees less of the sky
    float pool = smoothstep(-0.75, -0.95, prH) * smoothstep(0.1, 0.5, uWx.y) * (1.0 - snow); N = normalize(mix(N, Ng, pool)); rough = mix(rough, 0.06, pool * 0.85); alb *= mix(1.0, 0.7, pool); }
#endif
  rough = specAA(N, rough);
  writeG(alb, ao, N, rough, 0.0, 0.0, 0.0, snow);
}`;
  R.matTerrain = () => {
    if (cache.land) return cache.land; const M = LR.mat, Ld = LR.land;
    const d = Object.assign(defs(), { L_TURF: M.L('turf'), L_DIRT: M.L('dirt'), L_COBBLE: M.L('cobble'), L_LITTER: M.L('litter'), L_ROCK: M.L('rock'), L_GRAVEL: M.L('gravel') });
    if (M.id.groundmoss !== undefined && !LR.off.has('groundmoss')) d.L_MOSS = M.L('groundmoss');      // moss where grass is thin: a realm's 'groundmoss' (?off=groundmoss to compare)
    if (LR.gpu.tier.pom && !LR.off.has('landpom')) d.POM = 1;      // relief underfoot (?off=landpom to compare)
    if (LR.gpu.tier.name !== 'low' && !LR.off.has('prints')) { d.PRINTS = 1; d.NPRINT = Ld.NPRINT; d.NMP = Ld.NMP; }      // the walker's prints (?off=prints)
    // the far faces' gullies (?off=erode to compare): octaves by tier
    if (!LR.off.has('erode')) d.FAR_ERODE = { low: 1, medium: 2 }[LR.gpu.tier.name] || 3;
    // every tier but low lays each ground layer as turned hexagons so its tile never shows a repeat (?off=notile to compare);
    // NT_PATCH: hexagon corners per metre.  A layer turns unless it has a direction (cobbles in rows, rock in its beds): spin
    if (LR.gpu.tier.name !== 'low' && !LR.off.has('notile')) { d.NOTILE = 1; d.NT_PATCH = (LR.qn('ntpatch', 0.45)).toFixed(4); }
    const rip = LR.ripplesWanted && LR.ripplesWanted(); if (rip) Object.assign(d, LR.ripples.DEFS);
    return (cache.land = LR.material({ vertexShader: landVS, fragmentShader: landFS, defines: d,
      uniforms: Object.assign(LR.uni(FRAME + ' uMatA uMatB uTopo uTopoRect' + (rip ? ' uRipple uRipRect' : '')), matParams(), Ld.U, Ld.prints.U, {
        uSpin: { value: Array.from({ length: 48 }, (_, i) => { const m = M.defs[i]; return m && (m.spin !== undefined ? m.spin : !/^(cobble|rock)$/.test(m.name)) ? 1 : 0; }) },
        uTiles: { value: new T.Vector4(1 / M.tile('turf'), 1 / M.tile('dirt'), 1 / M.tile('cobble'), 1 / M.tile('litter')) }, uTiles2: { value: new T.Vector4(1 / M.tile('rock'), 1 / M.tile('gravel'), LR.off.has('grass') ? 0 : LR.gpu.tier.grassDist, M.id.groundmoss !== undefined ? 1 / M.tile('groundmoss') : 0) } }) }));
  };

  // ── the rain map: looking straight down, the height of the highest built surface ────────────────────────────────
  // .r: the highest built surface.  .g: the underside of what is overhead — the lowest face turned down that is more than a
  // metre off the ground (a roof, a slab, a beam; not the foot of the floor slab); 500: nothing overhead.  So a column of
  // the world is one solid slab [.g, .r], and the light pass can tell a roof with open sides (the sky comes in under its
  // eaves) from open ground (75_post, skyCone).  Looked at from straight above or below an upright face has no area, so the
  // walls (W.solids: long thin boxes) come in as .b, the distance to the nearest one in metres (to 8), and .a, a wall's top
  // where one stands: a ray walks toward the sky in strides as long as the way is clear and cannot step over a wall.
  const underVS = `precision highp float; in vec3 position; in vec4 normal; in vec4 meta; uniform mat4 projectionMatrix, viewMatrix; out vec3 vP; out float vNy; out float vSway;
void main(){ vP = position; vNy = normal.y; vSway = (int(meta.y + 0.5) & 4) != 0 ? 1.0 : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
  const underFS = `precision highp float; in vec3 vP; in float vNy; in float vSway; out vec4 o; uniform sampler2D uHeight; uniform vec4 uLandRect;
void main(){ if (vSway > 0.5 || vNy > -0.5) discard; float g = textureLod(uHeight, (vP.xz - uLandRect.xy) * uLandRect.zw, 0.0).r; if (vP.y < g + 1.0) discard; o = vec4(vP.y, 0.0, 0.0, 1.0); }`;
  const joinFS = `//#include head
in vec2 vUv; out vec4 o; uniform highp sampler2D tTop, tUnder, tWall, uHeight; uniform vec4 uLandRect, uTR;
void main(){ float top = textureLod(tTop, vUv, 0.0).r, un = textureLod(tUnder, vec2(1.0 - vUv.x, vUv.y), 0.0).r;      // (looking up, x runs the other way)
  vec2 xz = uTR.xy + vUv / uTR.zw; float g = textureLod(uHeight, (xz - uLandRect.xy) * uLandRect.zw, 0.0).r, wd = textureLod(tWall, vUv, 0.0).r;
  if (un > 400.0 && top > g + 0.5) un = g - 10.0;           // a solid thing with nothing under it (a block, a heap, a stair): ground to top
  o = vec4(top, un, wd, wd < 0.01 ? max(top, g + 2.5) : 0.0); }`;
  R.bakeTopo = (half = 192) => {
    const G = LR.gpu, size = G.tier.topo, r = G.renderer, W = LR.world, LU = LR.land && LR.land.U;
    const mk = (f) => LR.rt(size, size, { type: T.HalfFloatType, format: f || T.RedFormat, depth: true, filter: T.LinearFilter });
    const top = mk(), rt = LU && !LR.off.has('skycone') ? mk(T.RGBAFormat) : top;
    const cam = new T.OrthographicCamera(-half, half, half, -half, 0.5, 600); cam.position.set(0, 400, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    r.setRenderTarget(top); r.setClearColor(new T.Color(-500, 0, 0), 1); r.clear(true, true, false); r.render(W.topoScene, cam);
    // looking down with up = -z: texture u runs with +x, v runs with -z → flip v in the rect
    U.uTopoRect.value.set(-half, half, 1 / (2 * half), -1 / (2 * half));
    if (rt !== top) {
      const under = mk(), cu = new T.OrthographicCamera(-half, half, half, -half, 0.5, 1200); cu.position.set(0, -500, 0); cu.up.set(0, 0, -1); cu.lookAt(0, 0, 0); cu.updateMatrixWorld(); cu.updateProjectionMatrix();
      const um = LR.material({ side: T.DoubleSide, vertexShader: underVS, fragmentShader: underFS, uniforms: { uHeight: LU.uHeight, uLandRect: LU.uLandRect } }), swap = [];
      W.topoScene.traverse((m) => { if (m.isMesh) { swap.push([m, m.material]); m.material = um; } });
      r.setClearColor(new T.Color(500, 0, 0), 1); r.setRenderTarget(under); r.clear(true, true, false); r.render(W.topoScene, cu);
      for (const [m, mat] of swap) m.material = mat;
      // the walls: every long, thin solid box, drawn a texel wider than it is so a ray stepping through cannot miss it
      const n = size, px = (2 * half) / n, wall = new Uint8Array(n * n);
      for (const b of W.solids) { if (b.hx === undefined || b.mech) continue; const thin = Math.min(b.hx, b.hz), long = Math.max(b.hx, b.hz); if (thin > 0.35 || long < 0.5) continue;
        const ex = Math.abs(b.c) * b.hx + Math.abs(b.s) * b.hz + px, ez = Math.abs(b.s) * b.hx + Math.abs(b.c) * b.hz + px;
        const i0 = Math.max(0, Math.floor((b.x - ex + half) / px)), i1 = Math.min(n - 1, Math.ceil((b.x + ex + half) / px)), j0 = Math.max(0, Math.floor((half - (b.z + ez)) / px)), j1 = Math.min(n - 1, Math.ceil((half - (b.z - ez)) / px));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = -half + (i + 0.5) * px - b.x, z = half - (j + 0.5) * px - b.z, lx = x * b.c - z * b.s, lz = x * b.s + z * b.c;
          if (Math.abs(lx) <= b.hx + px && Math.abs(lz) <= b.hz + px) wall[j * n + i] = 255; } }
      // distance to the nearest wall: two passes of a 3-4 chamfer (within a few per cent of the true distance), capped at 8 m
      const D = new Float32Array(n * n), BIG = 8 / px, a1 = 1, a2 = Math.SQRT2;
      for (let i = 0; i < n * n; i++) D[i] = wall[i] ? 0 : BIG;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let d = D[k]; if (d === 0) continue;
        if (i > 0) d = Math.min(d, D[k - 1] + a1); if (j > 0) { d = Math.min(d, D[k - n] + a1); if (i > 0) d = Math.min(d, D[k - n - 1] + a2); if (i < n - 1) d = Math.min(d, D[k - n + 1] + a2); } D[k] = d; }
      for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let d = D[k]; if (d === 0) continue;
        if (i < n - 1) d = Math.min(d, D[k + 1] + a1); if (j < n - 1) { d = Math.min(d, D[k + n] + a1); if (i < n - 1) d = Math.min(d, D[k + n + 1] + a2); if (i > 0) d = Math.min(d, D[k + n - 1] + a2); } D[k] = d; }
      for (let i = 0; i < n * n; i++) D[i] = Math.min(8, D[i] * px);
      const wt = new T.DataTexture(D, n, n, T.RedFormat, T.FloatType); wt.minFilter = wt.magFilter = T.NearestFilter; wt.flipY = false; wt.needsUpdate = true;
      const jm = LR.pass(joinFS, { tTop: { value: top.texture }, tUnder: { value: under.texture }, tWall: { value: wt }, uHeight: LU.uHeight, uLandRect: LU.uLandRect, uTR: { value: U.uTopoRect.value.clone() } });
      LR.blit(jm, rt);
      LR.settle(() => { top.dispose(); under.dispose(); wt.dispose(); jm.dispose(); um.dispose(); });
    }
    r.setRenderTarget(null); r.setClearColor(0x000000, 1);
    U.uTopo.value = rt.texture; R.topo = rt; R.topoUnder = rt !== top; U.uTopoUnder.value = R.topoUnder ? 1 : 0;
  };

  // ── cascaded shadow atlas ───────────────────────────────────────────────────────────────────────────────────────
  const SH = (R.shadow = { cams: [], period: [1, 2, 4], last: [-99, -99, -99], splits: [] });
  R.initShadow = () => {
    const G = LR.gpu, n = G.tier.cascades, size = Math.min(G.tier.shadow, Math.floor(G.renderer.capabilities.maxTextureSize / n / 2) * 2);   // the atlas holds the cascades side by side
    const dt = new T.DepthTexture(size * n, size); dt.type = T.UnsignedIntType; dt.format = T.DepthFormat; dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter;
    SH.rt = LR.rt(size * n, size, { format: T.RGFormat, type: T.UnsignedByteType, depth: true, depthTexture: dt, filter: T.NearestFilter });               // colour: the depth again, readable (LR.SHADOW_OUT)
    SH.n = n; SH.size = size; U.uShadowMap.value = dt; U.uShadowZ.value = SH.rt.texture; U.uShadowInfo.value.set(n, 1 / size, 1, 0);
    for (let i = 0; i < n; i++) { const c = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); c.matrixAutoUpdate = false; c.layers.enable(i + 1); SH.cams.push(c); }
    const d = G.tier.shadowDist; SH.splits = n === 3 ? [0, d * 0.085, d * 0.3, d] : [0, d * 0.2, d];
  };
  // Which things can throw a shadow that is seen.  A caster matters to a cascade only if it is in the cascade's square and its
  // shadow — the caster carried along the sun's rays — comes into the picture; the square itself is a ball round a slice of the
  // view, so half of what stood in it (behind the eye, beside it, its shadow falling away) was drawn for nothing.  The test
  // errs on the side of drawing: SPARE metres round the view (the widest penumbra, the offset along the normal, what the eye
  // walks before the cascade is drawn again) and WIDE radians more of it for a cascade that is kept a few frames; an eye that
  // turned or went further than that has it drawn at once.  Instanced casters (47_models, 50_flora) register a set: fill(i,
  // test) lists the copies for cascade i in buffers of its own, and i = SH.n is the set the lamps' cubes draw (75_post).
  // ?off=shadowcull draws everything in the square, to compare.
  const SPARE = 4, WIDE = 0.14, NP = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0]);
  SH.sets = []; SH.kept = [];
  SH.look = (cam, wide) => { const th = Math.min(1.5, (cam.fov * Math.PI) / 360 + wide), aw = Math.min(1.5, Math.atan(Math.tan((cam.fov * Math.PI) / 360) * cam.aspect) + wide), e = cam.matrixWorld.elements, L = U.uSunDir.value, p = cam.position, l = L.length() || 1;
    const set = (q, r, u, b) => { const x = e[0] * r + e[4] * u + e[8] * b, y = e[1] * r + e[5] * u + e[9] * b, z = e[2] * r + e[6] * u + e[10] * b; q[0] = x; q[1] = y; q[2] = z; q[3] = SPARE - (x * p.x + y * p.y + z * p.z); q[4] = Math.max(0, -(x * L.x + y * L.y + z * L.z) / l); };      /* (a plane of the view, facing in, and how fast a shadow travelling from the sun comes back through it) */
    set(NP[0], 0, 0, -1); set(NP[1], Math.cos(aw), 0, -Math.sin(aw)); set(NP[2], -Math.cos(aw), 0, -Math.sin(aw)); set(NP[3], 0, Math.cos(th), -Math.sin(th)); set(NP[4], 0, -Math.cos(th), -Math.sin(th)); };
  SH.seen = (x, y, z, r, far = 900) => { for (let k = 0; k < 5; k++) { const q = NP[k]; if (x * q[0] + y * q[1] + z * q[2] + q[3] + q[4] * far + r < 0) return false; } return true; };
  let bx = 0, by = 0, bR = 0; const casts = (x, y, z, r) => Math.abs(x * lx.x + y * lx.y + z * lx.z - bx) < bR + r && Math.abs(x * ly.x + y * ly.y + z * ly.z - by) < bR + r && SH.seen(x, y, z, r), all = () => true;
  const v3 = (x, y, z) => new T.Vector3(x, y, z);
  const clr0 = new T.Color(), corners = [], ctr = v3(), lx = v3(), ly = v3(), lz = v3(), tmp = v3(), cf = v3(), cr = v3(), cu = v3(), bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  for (let i = 0; i < 8; i++) corners.push(v3());
  R.updateShadows = (cam, force) => {
    const r = LR.gpu.renderer, n = SH.n, L = U.uSunDir.value, strength = LR.sm(0.0, 0.25, LR.sky.keyPower || 1);
    U.uShadowInfo.value.z = LR.off.has('shadow') ? 0 : 1;
    if (LR.off.has('shadow')) return;
    lz.copy(L).normalize(); lx.set(0, 1, 0).cross(lz); if (lx.lengthSq() < 1e-6) lx.set(1, 0, 0); lx.normalize(); ly.copy(lz).cross(lx).normalize();
    const tf = Math.tan((cam.fov * Math.PI) / 360), asp = cam.aspect, f = cf.set(0, 0, -1).applyQuaternion(cam.quaternion), rt_ = cr.set(1, 0, 0).applyQuaternion(cam.quaternion), up = cu.set(0, 1, 0).applyQuaternion(cam.quaternion);
    let drew = 0; const cull = !LR.off.has('shadowcull'), stat = LR.world.shadowScene.children;
    for (let i = 0; i < n; i++) {
      const K = SH.kept[i] || (SH.kept[i] = { f: v3(), p: v3(1e9, 0, 0), fov: 0 });
      if (!force && R.frame - SH.last[i] < SH.period[i] && !(cull && i && (K.f.dot(f) < Math.cos(WIDE * 0.8) || K.p.distanceToSquared(cam.position) > 4 || cam.fov > K.fov + 2))) continue;
      K.f.copy(f); K.p.copy(cam.position); K.fov = cam.fov;
      SH.last[i] = R.frame;
      const a = SH.splits[i], b = SH.splits[i + 1];
      // a sphere round the slice: its size does not change as the eye turns, so the shadow does not crawl
      const hb = b * tf, wb = hb * asp, cz = Math.min(b, (a + b) / 2 + (wb * wb + hb * hb) / (2 * (b - a)) * 0.5);
      ctr.copy(cam.position).addScaledVector(f, cz);
      let rad = 0; for (const z of [a, b]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { tmp.copy(cam.position).addScaledVector(f, z).addScaledVector(rt_, sx * z * tf * asp).addScaledVector(up, sy * z * tf); rad = Math.max(rad, tmp.distanceTo(ctr)); }
      rad = Math.ceil(rad * 1.06 * 4) / 4;
      const tex = (2 * rad) / SH.size;
      let x = ctr.dot(lx), y = ctr.dot(ly), z = ctr.dot(lz); x = Math.round(x / tex) * tex; y = Math.round(y / tex) * tex;
      const c = SH.cams[i], D = 420;
      c.left = -rad; c.right = rad; c.top = rad; c.bottom = -rad; c.near = 0; c.far = 2 * D; c.updateProjectionMatrix();
      tmp.set(0, 0, 0).addScaledVector(lx, x).addScaledVector(ly, y).addScaledVector(lz, z + D);
      c.matrix.makeBasis(lx, ly, lz); c.matrix.setPosition(tmp); c.updateMatrixWorld(true);
      U.uShadowMat.value[i].copy(bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      U.uShadowTexel.value.setComponent(i, tex);
      SH.rt.viewport.set(i * SH.size, 0, SH.size, SH.size); SH.rt.scissor.set(i * SH.size, 0, SH.size, SH.size); SH.rt.scissorTest = true;
      r.setRenderTarget(SH.rt); r.getClearColor(clr0); const ca0 = r.getClearAlpha(); r.setClearColor(0xff0000, 1); r.clear(true, true, false); r.setClearColor(clr0, ca0);
      if (cull) SH.look(cam, i ? WIDE : 0); bx = x; by = y; bR = rad; const test = cull ? casts : all; for (const s of SH.sets) s.fill(i, test);
      if (cull) for (const o of stat) { if (o.userData.set) continue; const b = o.userData.ball || (o.frustumCulled && o.geometry.boundingSphere); if (b) { const q = b.center; o.layers.mask = casts(q.x, q.y, q.z, b.radius) ? 1 : 0; } }
      r.render(LR.world.shadowScene, c); drew++;
    }
    if (drew && cull) for (const o of stat) if (!o.userData.set) o.layers.mask = 1;
    R.info.shadowPasses = drew;
  };
}
