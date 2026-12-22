// machine-wilds · 54_debris — what lies on the ground: pebbles, stones, twigs, fallen leaves, cones and rubble chips, as
// real little meshes with their own shadows, placed the way the grass is (52_grass): from the instance number on a
// world-fixed grid of cells round the eye, each piece kept or dropped by what the land's maps say the ground is there.
// Nothing is stored.  A painted ground carries the stones of a track and the leaves of a wood as a picture; up close a
// picture is flat and a game's ground is not — this is what stands out of it.
//   where            splat.r dirt → pebbles, a few stones · splat.b leaf litter → leaves, twigs, cones · cover.b shore → many
//                    pebbles, rounder · splat.g paving → rubble chips, blown leaves · grass hides most of it (fewer drawn)
//   two layers       near (0.5 m cells, to ~11 m): pebbles, leaves, cones, chips — small things, shrinking out before a
//                    pixel would lose them · far (1 m cells, to ~30 m): stones and twigs, with a shadow in the nearest cascade
//   ?off=debris      none of it (to compare) · ?debris=0.5 density
//   LR.render.info.grass.debrisN / debrisF   triangles submitted
{
  const T = THREE;
  const DB = (LR.debris = { kinds: { pebble: 0, stone: 1, twig: 2, leaf: 3, cone: 4, chip: 5 } });

  // ── the pieces, made once in code ────────────────────────────────────────────────────────────────────────────
  // a lumpy sphere: an icosahedron split `detail` times, pushed out by a few random lobes and cut by a few planes (angular
  // stones); returned as flat arrays of position and normal (smooth) and the index
  const lump = (detail, seed, o = {}) => {
    const g = new T.IcosahedronGeometry(1, detail), G = g.attributes.position, r = LR.rng(seed);
    // IcosahedronGeometry is non-indexed: merge shared corners so the normals come out smooth
    const key = new Map(), up = [], ix = [];
    for (let i = 0; i < G.count; i++) { const k = [G.getX(i), G.getY(i), G.getZ(i)].map((v) => Math.round(v * 1e4)).join(','); let j = key.get(k); if (j === undefined) { j = up.length / 3; key.set(k, j); up.push(G.getX(i), G.getY(i), G.getZ(i)); } ix.push(j); }
    const src = new T.BufferGeometry(); src.setAttribute('position', new T.Float32BufferAttribute(up, 3)); src.setIndex(ix); const A = src.attributes.position;
    const lobes = Array.from({ length: 4 }, () => { const v = new T.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize(); return [v, r.range(0.06, 0.2) * (o.lobe || 1)]; });
    const cuts = Array.from({ length: o.cuts || 0 }, () => { const v = new T.Vector3(r() * 2 - 1, r() * 1.4 - 0.4, r() * 2 - 1).normalize(); return [v, r.range(0.62, 0.86)]; });
    const v = new T.Vector3();
    for (let i = 0; i < A.count; i++) {
      v.fromBufferAttribute(A, i); const n = v.clone().normalize(); let k = 1;
      for (const [d, a] of lobes) k += a * Math.max(0, n.dot(d)) ** 2 - a * 0.3;
      if (o.bumps) k *= 1 + o.bumps * Math.sin(n.x * 17 + seed) * Math.sin(n.y * 13) * Math.sin(n.z * 15 + 1.3);
      v.copy(n).multiplyScalar(k);
      for (const [d, c] of cuts) { const h = v.dot(d); if (h > c) v.addScaledVector(d, c - h); }      // a broken face
      A.setXYZ(i, v.x, v.y, v.z);
    }
    src.computeVertexNormals();
    const idx = Array.from(src.index.array);
    return { pos: Array.from(A.array), nrm: Array.from(src.attributes.normal.array), idx };
  };
  // a twig: a bent tapered tube (5 sides) and, in the branched one, a side shoot.  position = the centre line (length units,
  // x along it, z across it on the ground), normal = the way out from the centre line, aux = the taper there
  const twig = (seed, branched) => {
    const r = LR.rng(seed), pos = [], nrm = [], aux = [], idx = [], S = 5;
    const tube = (pts, t0, t1) => {
      const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, sx = -tz / tl, sz = tx / tl;
        const tp = t0 + (t1 - t0) * (i / (pts.length - 1));
        for (let k = 0; k < S; k++) { const an = (k / S) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an); pos.push(pts[i][0], 0, pts[i][1]); nrm.push(sx * s, c, sz * s); aux.push(tp); }
      }
      for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < S; k++) { const a = base + i * S + k, b = base + i * S + ((k + 1) % S), c = a + S, d = b + S; idx.push(a, c, b, b, c, d); }
    };
    const bend = r.range(0.03, 0.09) * (r() < 0.5 ? -1 : 1), wig = r.range(0.01, 0.025), ph = r() * 6;
    const main = Array.from({ length: 7 }, (_, i) => { const u = i / 6 - 0.5; return [u, bend * (1 - 4 * u * u) + wig * Math.sin(u * 19 + ph)]; });
    tube(main, 1, 0.45);
    if (branched) { const at = 1 + Math.floor(r() * 3), o = main[at], an = r.range(0.45, 0.8) * (r() < 0.5 ? -1 : 1), len = r.range(0.22, 0.38);
      tube(Array.from({ length: 4 }, (_, i) => { const t = (i / 3) * len; return [o[0] + Math.cos(an) * t, o[1] + Math.sin(an) * t + 0.02 * Math.sin(i * 2.1)]; }), 0.62, 0.28); }
    return { pos, nrm, aux, idx };
  };
  // a fallen leaf: pointed at both ends, cupped across and arched along (they dry that way); length units, double-sided
  const leaf = (seed) => {
    const r = LR.rng(seed), pos = [], idx = [], R = 6, Cn = 3, cup = r.range(0.2, 0.7), arch = r.range(-0.04, 0.06), twist = r.range(-0.15, 0.15), wd = r.range(0.17, 0.27);
    for (let i = 0; i <= R; i++) { const u = i / R - 0.5, w = wd * Math.pow(Math.sin(Math.PI * (u + 0.5)), 0.75) + 0.004;
      for (let j = 0; j < Cn; j++) { const v = (j / (Cn - 1)) * 2 - 1, z = v * w; pos.push(u, cup * z * z * 2.2 + arch * (1 - 4 * u * u) + twist * u * v * w, z); } }
    for (let i = 0; i < R; i++) for (let j = 0; j < Cn - 1; j++) { const a = i * Cn + j, b = a + 1, c = a + Cn, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return { pos, nrm: Array.from(g.attributes.normal.array), idx };
  };
  // a cell's worth: slots of [kind, mesh]; every vertex carries (slot, kind, taper, 0)
  const cellGeo = (slots) => {
    const P = [], N = [], K = [], I = [];
    slots.forEach(([kind, m], s) => { const o = P.length / 3; P.push(...m.pos); N.push(...m.nrm); for (let i = 0; i < m.pos.length / 3; i++) K.push(s, kind, m.aux ? m.aux[i] : 1, 0); for (const i of m.idx) I.push(o + i); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 4));
    g.setIndex(new T.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
    g.userData.tris = I.length / 3; return g;
  };

  // ── the shaders ────────────────────────────────────────────────────────────────────────────────────────────────
  const VS = (PLACE) => `//#include head
//#include hash
//#include frame
${PLACE}
in vec3 position; in vec3 normal; in vec4 aK;
uniform vec4 uDebris;                         // density · near-layer shrink band (m) · 0 · 0
out vec3 vCol; out vec3 vN; out vec4 vP; out vec3 vO; flat out vec4 vM;
float hAt(vec2 xz){ return textureLod(uHeight, ((xz + uHRect.x) * uHRect.y + 0.5) * uHRect.z, 0.0).r; }
void main(){
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCol = vec3(0.0); vN = vec3(0.0, 1.0, 0.0); vP = vec4(0.0); vO = vec3(0.0); vM = vec4(0.0);
  vec2 cell = instCell(); float slot = aK.x, kind = aK.y;
  vec3 h1 = hash32(cell + slot * vec2(13.17, 7.31) + 0.53), h2 = hash32(cell * 1.618 + slot * vec2(3.71, 19.3) + 5.1), h3 = hash32(cell * 2.317 + slot * 5.17 + 8.7);
  vec2 xz = (cell + h1.xy) * uRing.x; float d = distance(xz, uCamPos.xz);
  if (d > uRing.z + 1.0 || offView(xz, d)) return;
  Ground g = groundAt(xz);
  vec4 sp = textureLod(uSplat, (xz - uLandRect.xy) * uLandRect.zw + landWarp(xz) * uLandRect.zw, 0.0);
  float dirt = sp.r, pav = sp.g, lit = sp.b, grass = sp.a, shore = smoothstep(0.1, 0.5, g.cover.b);
  // pieces gather: a slow field per kind decides where they lie thick and where the ground is clean
  float cl = textureLod(uNoise, xz * 0.21 + kind * 0.173, 0.0).g * 0.6 + textureLod(uNoise, xz * 0.83 + kind * 0.31, 0.0).b * 0.4;
  float pr = kind < 0.5 ? dirt * 0.55 + shore * 1.1 + pav * 0.25 + lit * 0.12
           : kind < 1.5 ? dirt * 0.16 + shore * 0.4 + pav * 0.08 + lit * 0.07
           : kind < 2.5 ? lit * 0.5 + dirt * 0.07
           : kind < 3.5 ? lit * 0.35 + dirt * 0.22 + pav * 0.22 + grass * 0.10      // (the litter's own scan is leaves already)
           : kind < 4.5 ? lit * 0.24
           :              pav * 0.55 + dirt * 0.05;
  pr *= mix(0.2, 1.75, smoothstep(0.32, 0.72, cl));
  pr *= 1.0 - 0.85 * smoothstep(0.45, 0.9, grass) * (kind > 2.5 && kind < 3.5 ? 0.4 : 1.0);           // standing grass hides what lies under it
  float sn = uWx.z * g.open;
  pr *= mix(1.0, kind > 0.5 && kind < 1.5 ? 0.8 : 0.0, smoothstep(0.08, 0.45, sn));                    // snow buries the small things; stones show
  pr *= g.inside * (1.0 - g.built) * step(uWaterY + 0.03, g.y) * uDebris.x;
  if (h1.z >= pr) return;
  // the near layer's small things shrink away before the layer ends, each at its own distance (no ring edge)
  float s = smoothstep(uRing.z, uRing.z - uDebris.y * (0.5 + h3.x), d);
  if (s < 0.02) return;
  // the ground's slope under the piece
  float e = 0.35, hx = hAt(xz + vec2(e, 0.0)) - hAt(xz - vec2(e, 0.0)), hz = hAt(xz + vec2(0.0, e)) - hAt(xz - vec2(0.0, e));
  vec3 up = normalize(vec3(-hx, 2.0 * e, -hz));
  float yaw = h2.z * TAU; vec3 f = vec3(cos(yaw), 0.0, sin(yaw));
  if (kind < 1.5 || kind > 4.5) up = normalize(up + vec3(h3.y - 0.5, 0.0, h3.z - 0.5) * (kind > 0.5 ? 0.5 : 0.3));      // stones lie as they fell
  vec3 rt = normalize(f - up * dot(f, up)), fw = cross(rt, up);
  vec3 sc, lp, n = normal; float lift;
  if (kind < 2.5 && kind > 1.5) {                                            // twig: centre line × length, the tube × thickness
    float L = (0.14 + 0.46 * pow(h2.x, 1.4)) * s, th = (0.0035 + 0.0075 * h2.y) * (0.6 + 0.6 * L / 0.6) * s;
    lp = vec3(position.x * L, th * 0.8, position.z * L) + normal * th * aK.z; sc = vec3(1.0); lift = -0.004;
  } else {
    float R; vec3 asp;
    if (kind < 0.5) { R = (0.009 + 0.036 * pow(h2.x, 2.6)) * mix(1.0, 1.5, shore); asp = vec3(1.0 + 0.35 * h3.z, mix(0.38, 0.7, h2.y) * mix(1.0, 0.85, shore), 1.0 - 0.15 * h3.z); }
    else if (kind < 1.5) { R = 0.06 + 0.16 * pow(h2.x, 1.8); asp = vec3(1.0 + 0.4 * h3.z, mix(0.38, 0.66, h2.y), 0.85); }
    else if (kind < 3.5) { R = 0.045 + 0.05 * h2.x; asp = vec3(1.0); }
    else if (kind < 4.5) { R = 0.024 + 0.016 * h2.x; asp = vec3(1.0, 0.55, 0.55); }
    else { R = 0.022 + 0.07 * pow(h2.x, 1.6); asp = vec3(1.0 + 0.4 * h3.z, mix(0.35, 0.6, h2.y), 1.0); }
    sc = asp * R * s; lp = position * sc; n = normal / max(asp, vec3(0.05));
    lift = kind > 2.5 && kind < 3.5 ? 0.003 : kind > 3.5 && kind < 4.5 ? sc.y * 0.75 : sc.y * mix(-0.4, 0.25, h3.x * h3.x);     // sunk into the earth, a leaf just on it
  }
  vec3 p = vec3(xz.x, g.y + lift, xz.y) + rt * lp.x + up * lp.y + fw * lp.z;
  vN = normalize(rt * n.x + up * n.y + fw * n.z);
  vO = vec3(lp.x, lp.y, lp.z) + vec3(h1.xy * 31.0, h2.x * 17.0).xzy;
  // colour by kind: stone greys and browns, bark, the leaves of the year, concrete and brick
  float late = uWx.w, wet = uWx.x;
  vec3 c;
  if (kind < 1.5) { c = h3.z < 0.38 ? vec3(0.10, 0.096, 0.09) : h3.z < 0.7 ? vec3(0.11, 0.088, 0.066) : h3.z < 0.9 ? vec3(0.055, 0.053, 0.05) : vec3(0.15, 0.137, 0.115); c *= (0.7 + 0.35 * h2.y) * (kind > 0.5 ? 0.85 : 0.8);
    c = mix(mix(c * 0.55, vec3(0.034, 0.018, 0.007), 0.5), c * 2.3, shore); }      // dusty with the earth they lie in (mud_forest is ~0.03): a little lighter than it, never a pale egg.  On the shore they are the gravel's own stones, washed and as light as it is: as dark as the mud's they read as holes
  else if (kind < 2.5) { c = h3.z < 0.85 ? vec3(0.07, 0.05, 0.036) * (0.7 + 0.6 * h2.y) : vec3(0.2, 0.19, 0.17); }
  else if (kind < 3.5) { float k = h3.z; c = k < 0.3 ? vec3(0.17, 0.10, 0.05) : k < 0.55 ? vec3(0.28, 0.19, 0.10) : k < 0.75 ? vec3(0.14, 0.12, 0.06) : k < 0.9 ? vec3(0.36, 0.25, 0.09) : vec3(0.30, 0.11, 0.05);
    c = mix(c, h3.y < 0.5 ? vec3(0.55, 0.38, 0.06) : vec3(0.48, 0.15, 0.04), smoothstep(0.2, 0.5, late) * (1.0 - smoothstep(0.6, 0.9, late)) * step(0.55, h2.y) * 0.8); c *= (0.75 + 0.5 * h2.y) * 0.6; }      // (the litter scan's leaves are ~0.07: a fresh leaf a little brighter, not lit up)
  else if (kind < 4.5) c = vec3(0.11, 0.065, 0.035) * (0.8 + 0.4 * h2.y);
  else c = (h3.z < 0.5 ? vec3(0.30, 0.29, 0.27) : h3.z < 0.8 ? vec3(0.27, 0.12, 0.07) : vec3(0.08, 0.08, 0.08)) * 0.55;      // as dark as the dirty concrete and the asphalt they broke from
  vCol = c;
  vM = vec4(kind + (kind < 1.5 ? 0.4 * shore : 0.0), lit, sn, wet);      // (the fraction: how much of the ground here is gravel)
  // ao: the underside of a piece and its foot in the earth are dark
  float foot = kind > 1.5 && kind < 3.5 ? 0.75 + 0.25 * smoothstep(-1.0, 1.0, dot(normal, vec3(0.0, 1.0, 0.0))) : mix(0.35 + 0.2 * shore * step(kind, 1.5), kind < 0.5 ? 0.8 + 0.2 * shore : 1.0, smoothstep(-0.6, 0.7, position.y));      // a pebble sits in the earth's own shade
  vP = vec4(foot, kind > 2.5 && kind < 3.5 ? 0.35 : 0.0, mix(kind > 2.5 && kind < 4.5 ? 0.8 : 0.88, 0.32, wet), distance(p, uCamPos));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
  const FS = `//#include head
//#include hash
//#include pack
//#include frame
//#include gout
in vec3 vCol; in vec3 vN; in vec4 vP; in vec3 vO; flat in vec4 vM;
void main(){
  if (vP.w < 0.35) discard;                                                  // nothing against the lens
  float kind = floor(vM.x + 0.05), gravel = kind < 1.5 ? fract(vM.x + 0.0001) * 2.5 : 0.0; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  // grain of its own: the noise read in the piece's own frame (it turns with it), at two sizes
  vec4 n1 = texture(uNoise, vO.xz * 9.0 + vO.y * 5.3), n2 = texture(uNoise, vO.zy * 31.0 + vO.x * 7.1);
  vec3 alb = vCol * (0.72 + 0.56 * n1.r) * (0.88 + 0.24 * n2.g);
  vec2 g = vec2(n2.r - n2.b, n1.g - n1.a) * (kind < 1.5 || kind > 4.5 ? 0.55 : kind < 2.5 ? 0.35 : 0.2);
  vec3 tx = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), ty = cross(N, tx);
  N = normalize(N + tx * g.x + ty * g.y);
  if (kind > 0.5 && kind < 1.5) {                                            // moss on the tops of stones in the wood
    float m = smoothstep(0.35, 0.8, N.y) * smoothstep(0.25, 0.7, vM.y) * smoothstep(0.35, 0.6, n1.b);
    alb = mix(alb, vec3(0.035, 0.05, 0.016) * (0.8 + 0.5 * n2.a), m); }
  if (kind > 1.5 && kind < 2.5) alb *= 0.8 + 0.4 * smoothstep(0.3, 0.7, sin(vO.x * 140.0 + n1.r * 6.0) * 0.5 + 0.5);      // bark rings across the twig
  if (kind > 2.5 && kind < 3.5) alb *= 0.85 + 0.3 * smoothstep(0.02, 0.0, abs(vO.z - 0.0));                                  // the midrib
  if (kind < 1.5 || kind > 4.5) alb = mix(mix(vec3(0.03, 0.016, 0.006), alb * 0.6, gravel), alb, smoothstep(0.35, 0.85, vP.x));      // earth clings to the lower half
  float wet = vM.w; alb *= 1.0 - 0.38 * wet;
  float snow = vM.z * smoothstep(0.4, 0.85, N.y) * (kind > 0.5 && kind < 1.5 ? 1.0 : 0.6); alb = mix(alb, vec3(0.86, 0.89, 0.93), snow);
  writeG(alb, vP.x, N, mix(mix(vP.z, 0.75, snow), vP.z, 0.0), 0.0, vP.y * (1.0 - snow), 0.0, snow);
}`;
  const SFS = `precision highp float; out vec4 o;
void main(){ ${'${SHADOW}'} }`;

  // ── the layers, made by 52_grass's init (it owns the tiles, the land's maps and the per-frame tile lists) ──────────
  DB.layers = ({ layer, PLACE, occ, tier, low }) => {
    const dens = LR.qn('debris', 1) * (low ? 0.6 : 1); if (!(dens > 0)) return;
    const vs = VS(PLACE), sfs = SFS.replace('${SHADOW}', LR.SHADOW_OUT), K = DB.kinds;
    const P = [0, 1, 2, 3].map((i) => lump(0, 11 + i, { lobe: 1.5, cuts: 2 + (i % 3) })), S = [0, 1].map((i) => lump(1 - i, 31 + i, { lobe: 1.6, cuts: 4 + i })), C = [lump(0, 51, { bumps: 0.14 })], X = [0, 1].map((i) => lump(0, 61 + i, { lobe: 1.6, cuts: 3 }));
    // (a pebble or a cone is a few centimetres: 20 triangles each; 80 doubled the ground's cost for nothing seen)
    const Lf = [0, 1, 2].map((i) => leaf(71 + i)), Tw = [twig(81, false), twig(82, true)];
    // the medium tier (an ordinary Mac) draws fewer candidates a cell; low draws only the far layer's stones and twigs
    const med = tier.name === 'medium', near = (med ? [[K.pebble, P[0]], [K.pebble, P[2]], [K.leaf, Lf[0]], [K.leaf, Lf[2]], [K.cone, C[0]], [K.chip, X[0]]]
      : [[K.pebble, P[0]], [K.pebble, P[1]], [K.pebble, P[2]], [K.pebble, P[3]], [K.leaf, Lf[0]], [K.leaf, Lf[1]], [K.leaf, Lf[2]], [K.cone, C[0]], [K.chip, X[0]], [K.chip, X[1]]]);
    const far = [[K.stone, S[0]], [K.stone, S[1]], [K.twig, Tw[0]], [K.twig, Tw[1]]];
    const rN = low ? 8 : med ? 9 : 11, rF = low ? 14 : med ? 18 : 24,      /* (a 20 cm stone 25 m off is a few pixels: the far ring's reach is most of its cost) */ U = (band) => ({ uDebris: { value: new T.Vector4(dens, band, 0, 0) } });
    if (!low) layer('debrisN', cellGeo(near), vs, FS, {}, 8, 0.5, [0, 0, rN], [0, 0, 0, 1], occ, { uniforms: U(3.5), order: -1, top: 0.4 });
    layer('debrisF', cellGeo(far), vs, FS, {}, 8, 1.0, [0, 0, rF], [0, 0, 0, 1], occ, { uniforms: U(6), order: -1, top: 0.6 });
    if (tier.cascades >= 3 && !LR.off.has('shadow')) {
      const sh = layer('debrisShadow', cellGeo(far), vs, sfs, { NOCULL: 1 }, 8, 1.0, [0, 0, 400], [0, 0, 0, 1], occ, { uniforms: U(6), shadow: true, reach: 14, top: 0.6 });
      const c0 = LR.render.shadow.cams[0]; sh.mesh.onBeforeRender = (r, s, cam, geo) => { geo.instanceCount = cam === c0 ? sh.count * sh.cells : 0; };
    }
  };
}
