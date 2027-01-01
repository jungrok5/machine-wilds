// machine-wilds · 64_cloud — a cloud of its own round something that lives in the sky (a realm's airship), and the
// lightning in it.  Drawn after the lit world and its see-through things, before the picture is resolved:
//   · the bank: towering cloud round its host, after the way games draw volumetric cloud (Nubis): a footprint whose edge
//     wanders, a weather map laid flat in it (how much of each column is cloud, how high its tower goes), a height gradient
//     (a flat base that churns — the gondola dips through it now and then — billowing tops, in a storm an anvil and scud
//     under the base), a Perlin-Worley base shape from a 64³ tileable texture made on the graphics card, eroded at its edges
//     by a Worley fbm a seventh of the size pushed about by a curl of the noise (wisps at the base, cauliflower above).
//     Lit by the key light through a short march toward it — three octaves of multiple scattering, a forward and a back
//     lobe (the silver edge when backlit), powder (dark edges toward the light), the light that has diffused through —
//     by the sky by height, and from inside by lightning (through the cloud between, and past the hull's real shape: on a
//     flash's frames the hull's shadow mesh is drawn into a small depth map from the flash, so fins, engines and rods cast
//     shafts through the lit cloud), by its town's glow, its red beacons and its searchlight's cone after dark.  Rain hangs
//     under a storm's base as grey curtains.  Its propellers' wash stirs the base; now and then (from the clock) it thins
//     between the eye and a part of the hull for a few seconds.  Marched in long steps through empty air and short ones in
//     cloud, jittered each frame and joined to the frames before (reprojected, clamped to the neighbourhood: about eight
//     frames' worth at no extra steps), within a budget of rays and steps per tier whatever the screen.  Joined to the
//     picture with the depth, so a hull inside it is hidden by what is in front of it.  What stands under it loses some of
//     its sun (its shadow over the valley, softened when the sun is low).  The weather sets it: broken cumulus on a clear
//     day (the host a pale shape in it), thinner at golden hour, heavier in overcast and mist; in rain a dark storm whose
//     base rises just under the envelope, so the gondola town hangs out of it.
//   · a film (trailer.mjs, cut.mjs; ?cloudq=film for a still) draws it as Nubis does, at a cost a live page could not pay
//     (CLOUD_FILM, the tier QF): a 128³ base volume and a 32³ detail volume (cells of 3–12 m), both baked once; erosion
//     that bites deep (the lobes take up to two thirds of the edge's margin, the detail works their rims — the Worley fbm
//     stretched to its full range first, or every threshold is the same and nothing is carved), a margin of fixed depth
//     so the outline is carved too, an opaque body; single scattering that carves sunlit bulges and shadowed folds, the
//     scattered light weighted by how likely it is to be in-scattered (thin edges and the base darker, billow middles
//     bright); steps of 1–3 m inside, a fixed white jitter (the same in every frame: nothing to flicker) and the light's
//     jitter changing along the ray; clear air round the eye.  Each frame stands alone; ?sub=N sub-frames of the same
//     instant are averaged in place, ?cloudsubs=N marches each pixel N times (three in a lightning flash's frames, whose thin
//     lit cloud round the hull speckled with one).  The live tiers are untouched.
//   · strikes (rain): flashes inside the bank that light it from within — the host's own body casts its shadow into the lit
//     cloud, and a burst walks along it bow to stern behind it as the eye sees it (60–120 m back, a little above), true dark
//     between the pulses, so for a moment its silhouette stands in the glow — bolts from the cloud to its lightning rods with restrikes,
//     arcs crawling down its conductors after, and discharges from the wire it trails to the ground.  Every strike lights
//     the host's hull (a lamp), the cloud and the whole scene (the flash every pass reads, uWx2.w) for its frames.
//   All of it is a pure function of the clock (and of the eye, for which flash goes behind the hull): a film frame is the
//   same whenever it is drawn.
// API ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
//   LR.cloud.host = { unit: 'name', offset: [x, y, z] (the bank's centre from the host's origin, world axes), radii: [x, -, z] (its footprint),
//                     hulls: [[cx, cy, cz, rx, ry, rz]…] (≤ 2, body frame: what casts its shadow in the flashes),
//                     rods: [[x, y, z]…] tips · wires: [[[x, y, z]…]…] conductors (body frame) · trail: { bone, at } the wire's end ·
//                     glow: [x, y, z] its town's lights · beacons: [[x, y, z]…] (each with a turning shade 'shade_i') ·
//                     search: { bone, at, dir, cone° } its searchlight, a cone of light through the cloud after dark }
//   LR.cloud.strikes = [t | { t, kind: 'cloud'|'rod'|'ground', rod }]   strikes a film can count on (any weather)
//   LR.cloud.strikeAt(time) → the strike lighting that time (or null) · LR.cloud.state(time) → the bank's numbers for that weather
//   LR.flashLight = { p, i } the brightest flash this frame (0 when none) · LR.searchBeam = { p, dir, angle°, i } its searchlight —
//   for the passes that light surfaces and the air from them
//   ?off=cloud leaves the bank and its lightning out · ?strike=t:kind:rod,… adds strikes · ?clouddbg=1…5 shows what the march sees (5: the light cache)
//   ?cloudq=film draws a still with the film's cloud (and the film's sky clouds, lib/20_sky.js) · ?cloudsubs=N
{
  const T = THREE, CL = (LR.cloud = { host: null, strikes: [], on: false });
  const h1 = (a, b = 0) => LR.hash2(Math.floor(a) * 7919 + 31, b * 104729 + 11);
  // the tiers: the bank's picture as a share of the frame, steps through it, steps toward the light, and the most pixels it
  // may have whatever the screen (a 5K display at a share of 0.5 is 3.7 million rays: long enough for a GPU's watchdog to
  // kill the page — Chrome then blocks WebGL for the site until the browser restarts)
  const Q = { low: [0.34, 22, 3, 0.12e6], medium: [0.5, 32, 4, 0.22e6], high: [0.5, 42, 4, 0.34e6], ultra: [0.5, 54, 5, 0.5e6] };
  // (with the light cache a step costs one fetch toward the sun, not four or five taps: high and ultra spend that on a sharper picture)
  const QC = { high: [0.62, 42, 4, 0.55e6], ultra: [0.72, 54, 5, 0.85e6] }, qOf = t => (CL.lcOn && QC[t]) || Q[t];
  // a film drawn frame by frame (trailer.mjs: ?render=1 and the film playing) has no GPU watchdog and no frame time: the cloud at the
  // picture's own resolution and twice the steps — at half resolution a moving camera sees its jitter as a grain of blocks
  const QF = [1, 200, 7, 4.2e6];      // (film: CLOUD_FILM — a 128³ base and a 32³ detail volume, steps of a few metres inside, a fixed jitter that cannot flicker)

  // ── the weather → the bank ─────────────────────────────────────────────────────────────────────────────────────────
  // σ: extinction (1/m) at full density · cover: how much of the noise is cloud · base: the flat underside, in the bank's own
  // units (−1 its lowest) · dark: how much light the storm swallows · erode: how ragged its edges are
  CL.state = () => { const W = LR.wx, rain = W.rain || 0, cloud = W.cloud || 0, fog = (W.cur && W.cur.fog) || 0.001, mist = LR.sm(0.004, 0.012, fog) * (1 - rain);
    const over = LR.sm(0.45, 0.95, cloud) * (1 - rain);
    // σ: extinction at full density (1/m) · cover: the share of the noise that is cloud · base, top: its underside and its
    // highest towers, metres from the host · storm: how much light it swallows · erode: how ragged the edges · anvil, scud,
    // shafts: the storm's spreading top, the rags under its base, the rain hanging from it
    const sy = LR.U.uSunDir.value.y, golden = LR.sm(0.32, 0.06, sy) * LR.sm(-0.06, 0.04, sy) * (1 - rain) * (1 - 0.6 * over), thin = 1 - 0.2 * golden;      // (at golden hour the bank thins round the hull: the sun through it)
    return { sigma: (0.055 + 0.005 * over + 0.005 * mist + 0.02 * rain) * thin, cover: Math.min(0.94, (0.58 + 0.12 * over + 0.15 * mist + 0.32 * rain) * (1 - 0.06 * golden)), base: -42 - 4 * over - 6 * mist + 28 * LR.sm(0.3, 0.9, rain),      // (in rain the base comes up under the envelope: the gondola town hangs out of it)
      top: 105 + 35 * over + 15 * mist + 150 * rain, storm: Math.min(1, 0.12 + 0.35 * over + 0.2 * mist + 0.8 * rain), erode: 0.42 - 0.08 * rain, anvil: LR.sm(0.4, 0.9, rain), scud: LR.sm(0.3, 0.8, rain) * 0.9, shafts: LR.sm(0.45, 0.9, rain) }; };

  // ── strikes ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  // one burst in each 6.5 s slot that rain grants it (more of them the heavier the rain), and the film's own
  const SLOT = 6.5, KINDS = ['cloud', 'cloud', 'cloud', 'rod', 'rod', 'ground'];
  // (never more than three flashes in a second: five in eight tenths of one, over the whole sky, is what can bring on a seizure in someone
  // photosensitive — broadcasters' and WCAG 2.3.1's line, measured by scripts/flash-check.py, 2026-12-24)
  const make = (t0, seed, kind, rod, first) => { const k = kind || KINDS[Math.floor(h1(seed, 3) * KINDS.length)], s = { t0, seed, kind: k, rod: rod === undefined ? Math.floor(h1(seed, 4) * 5) : rod, side: h1(seed, 5) < 0.5 ? -1 : 1, pulses: [], strokes: [] };
    if (k === 'cloud') { let t = 0; const n = 2 + Math.floor(h1(seed, 6) * 2), dir = h1(seed, 8) < 0.5 ? 1 : -1, x0 = (h1(seed, 9) - 0.5) * 30;
      for (let i = 0; i < n; i++) { t += i ? 0.22 + 0.1 * h1(seed, 10 + i) : 0; s.pulses.push({ t, len: 0.06 + 0.06 * h1(seed, 20 + i), I: 0.6 + 0.4 * h1(seed, 30 + i), along: x0 + dir * (i - (n - 1) / 2) * 45, at: [(h1(seed, 40 + i) - 0.5), (h1(seed, 50 + i) - 0.3), (h1(seed, 60 + i) - 0.5)], reveal: first || h1(seed, 70 + i) < 0.7 }); } s.dur = t + 0.2; }
    else { let t = 0; const n = 2 + Math.floor(h1(seed, 6) * 2); for (let i = 0; i < n; i++) { t += i ? 0.05 + 0.14 * h1(seed, 10 + i) : 0; s.strokes.push({ t, I: i ? 0.5 + 0.4 * h1(seed, 30 + i) : 1 }); }
      s.top = [(h1(seed, 41) - 0.5) * 90, 55 + 40 * h1(seed, 42), (h1(seed, 43) - 0.5) * 90]; s.ground = [(h1(seed, 44) - 0.5) * 60, 0, (h1(seed, 45) - 0.5) * 60]; s.crawl = 0.55 + 0.35 * h1(seed, 46);
      s.pulses.push({ t: 0, len: t + 0.12, I: 1, at: null, reveal: true }); s.dur = Math.max(t + 0.35, s.crawl + 0.25); }
    return s; };
  CL.strikeAt = (time) => { let best = null;
    for (const e of CL.strikes) { const o = typeof e === 'number' ? { t: e } : e; if (time >= o.t && time < o.t + 1.8) { const s = make(o.t, Math.round(o.t * 10) % 997, o.kind, o.rod, true);      /* (a film's own strike: its first flash is the one behind the hull) */ if (time < o.t + s.dur && (!best || s.t0 > best.t0)) best = s; } }
    if (best) return best; const rain = LR.wx.rain || 0; if (rain < 0.45) return null; const chance = 0.25 + 0.65 * LR.sm(0.45, 0.95, rain), k = Math.floor(time / SLOT);
    for (const kk of [k, k - 1]) { if (h1(kk, 1) > chance) continue; const t0 = kk * SLOT + 0.4 + h1(kk, 2) * (SLOT - 1.8), s = make(t0, kk % 997); if (time >= t0 && time < t0 + s.dur) return clash(t0 - 1, t0 + s.dur + 1) ? null : s; } return null; };
  // (not within a second of a bolt over the valley, 63_glow: the two together flashed five times in one)
  const clash = (a, b) => { const VX = LR.vfx; if (!VX || !VX.boltAt) return false; for (let t = a; t < b; t += 0.1) if (VX.boltAt(t)) return true; return false; };
  // how bright a stroke is at an age (s), frame by frame at 24 a second: on, nearly off, on, a tail
  const FL = [1.0, 0.25, 0.8, 0.32, 0.12, 0.04, 0];
  const strokeI = (age) => { if (age < 0) return 0; const a = age * 24, i = Math.floor(a); return i > 6 ? 0 : FL[i] * (0.85 + 0.15 * h1(Math.floor(age * 48), 9)); };
  const pulseI = (p, age, seed) => { const a = age - p.t; if (a < 0 || a > p.len + 0.05) return 0; const env = a < p.len ? 1 : Math.pow(1 - (a - p.len) / 0.05, 2); return p.I * env * (0.55 + 0.45 * h1(Math.floor(a * 60) + seed * 13, 77)); };      // (a short afterglow, then true dark till the next)

  // ── shaders ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  // the noise: four tileable fields in one 64³ texture — r a Perlin-Worley (round billows with gaps between), g b a Worley
  // fbm at three frequencies each (the erosion), all repeating across the cube's faces
  const noiseFS = `//#include head
//#include hash
in vec2 vUv; out vec4 o; uniform float uZ;
vec3 hp(vec3 c, float P){ return hash33(mod(c, P) + P * 3.17); }
float worley(vec3 p, float P){ vec3 q = p * P, i = floor(q), f = fract(q); float md = 9.0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 of = vec3(float(x), float(y), float(z)); vec3 d = of + hp(i + of, P) - f; md = min(md, dot(d, d)); }
  return 1.0 - sqrt(md); }
float grad(vec3 c, vec3 f, float P){ vec3 g = hp(c, P) * 2.0 - 1.0; return dot(normalize(g + 1e-4), f); }
float perlin(vec3 p, float P){ vec3 q = p * P, i = floor(q), f = fract(q), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = grad(i, f, P), b = grad(i + vec3(1, 0, 0), f - vec3(1, 0, 0), P), c = grad(i + vec3(0, 1, 0), f - vec3(0, 1, 0), P), d = grad(i + vec3(1, 1, 0), f - vec3(1, 1, 0), P);
  float e = grad(i + vec3(0, 0, 1), f - vec3(0, 0, 1), P), f1 = grad(i + vec3(1, 0, 1), f - vec3(1, 0, 1), P), g = grad(i + vec3(0, 1, 1), f - vec3(0, 1, 1), P), h = grad(i + vec3(1, 1, 1), f - vec3(1, 1, 1), P);
  return mix(mix(mix(a, b, u.x), mix(c, d, u.x), u.y), mix(mix(e, f1, u.x), mix(g, h, u.x), u.y), u.z) * 0.5 + 0.5; }
float wfbm(vec3 p, float P){ return worley(p, P) * 0.625 + worley(p, P * 2.0) * 0.25 + worley(p, P * 4.0) * 0.125; }
float remap(float v, float a, float b, float c, float d){ return c + (v - a) / (b - a) * (d - c); }
void main(){
  vec3 p = vec3(vUv, uZ);
  float pf = perlin(p, 4.0) * 0.6 + perlin(p, 8.0) * 0.28 + perlin(p, 16.0) * 0.12; pf = sat((pf - 0.5) * 1.7 + 0.5);
  float w = wfbm(p, 4.0), pw = sat(remap(pf, -(1.0 - w) * 0.9, 1.0, 0.0, 1.0));
  o = vec4(pw, wfbm(p, 3.0), wfbm(p, 6.0), wfbm(p, 12.0));
}`;
  // the detail: a 32³ volume of finer Worley (r: puffy fbm at 2–8 cells, g: at 4–16, b: a Perlin for the wisps), tiling
  const detFS = noiseFS.replace(/void main\(\)\{[\s\S]*$/, `void main(){ vec3 p = vec3(vUv, uZ);
  o = vec4(wfbm(p, 2.0), wfbm(p, 4.0), perlin(p, 4.0) * 0.65 + perlin(p, 8.0) * 0.35, 1.0); }`);
  // the bank, marched
  const CHUNK = `
uniform highp sampler3D tN3, tDet; uniform vec4 uBC, uBR, uBP, uBW, uBQ, uBV, uGap; uniform mat4 uShip; uniform vec4 uHullC[2], uHullR[2];
uniform vec4 uFl[3], uGl[3], uGlC[3], uSp, uSd, uClr; uniform sampler2D tFD; uniform mat4 uFVP; uniform vec4 uFI;
float remap(float v, float a, float b, float c, float d){ return c + (v - a) / (b - a) * (d - c); }
#if defined(CLOUD_FILM) || defined(CLOUD_SHARP)
#define DENS_FILM 1
#endif
uniform vec4 uLCLo, uLCSz;
#ifdef LCACHE
// the light cache (lcFS): for each 7 m cell of the bank's box, what reaches it of the key light past the cloud beyond its first six
// metres, at three octaves of scattering (each through less of the cloud), and how open the sky above it is
uniform highp sampler3D tLC;
vec4 lcAt(vec3 p){ return textureLod(tLC, (p - uLCLo.xyz) * uLCSz.xyz, 0.0); }
#endif
// the bank: a footprint (an ellipse whose edge wanders) and in it columns of their own — how much of each is cloud, how high its
// tower goes (a weather map: two fields of the noise, laid flat) — under a flat base that churns, a storm's top spreading into
// an anvil, and rags of scud under its base.  h: 0 at the base, 1 at the highest tops.  The noise travels with the bank.
float shapeAt(vec3 p, out float h, out float scud){
  float soft = 0.07;
  vec4 wm = textureLod(tN3, vec3((p.xz - uBW.xz) * 0.0011, 0.29), 0.0);
  float base = uBR.z + (wm.a - 0.5) * 8.0 + 3.0 * sin(uBW.w * 0.09 + wm.r * 6.283);      // (it churns: the gondola dips through it now and then)
  // (a storm's base is ragged: cut at one height, the flash behind it lit flat-bottomed slabs with corners, like torn paper)
  if (uBP.z > 0.05 && p.y < uBR.z + 46.0) { vec4 rg = textureLod(tN3, vec3((p.xz - uBW.xz) * 0.0065, 0.41 + p.y * 0.0022), 0.0); base += uBP.z * ((rg.r - 0.5) * 34.0 + rg.b * 8.0); soft = 0.07 + 0.13 * uBP.z; }
  h = (p.y - base) / (uBR.w - base);
  float sm2 = textureLod(tN3, vec3((p.xz - uBW.xz) * 0.0007, 0.63), 0.0).r;      // (a smooth field for the outline and the towers: Worley ridges made thin curved walls of cloud)
  float spread = 1.0 + uBQ.x * 0.5 * smoothstep(0.6, 0.9, h), r = length((p.xz - uBC.xz) / uBR.xy) / spread + (sm2 - 0.66) * 0.9;
  float foot = smoothstep(1.0, 0.5, r), topH = mix(0.55, 1.0, sat((wm.r - 0.6) * 3.0 + 0.5)) * mix(0.8, 1.0, smoothstep(1.0, 0.2, r)); topH = mix(topH, 1.0, uBQ.x * 0.5);
  float grad = smoothstep(-0.01, soft, h) * (1.0 - smoothstep(topH * 0.72, topH, h));      // (full up the tower, rounded off at its top: towers, not a band with wisps over it)
  grad = max(grad, uBQ.x * smoothstep(0.8, 0.88, h) * (1.0 - smoothstep(0.94, 1.0, h)) * smoothstep(1.3, 0.7, r));      // the anvil
  scud = uBQ.y * foot * smoothstep(-0.16, -0.05, h) * (1.0 - smoothstep(-0.03, 0.02, h));
  return foot * grad;
}
// how much of a flash at f reaches p past the host's hull (the hull's two ellipsoids; softer the further the shadow has gone)
float shipLit(vec3 p, vec3 f){ vec3 a = (uShip * vec4(p, 1.0)).xyz, b = (uShip * vec4(f, 1.0)).xyz; float lit = 1.0;
  for (int i = 0; i < 2; i++) { if (uHullR[i].w < 0.5) continue; vec3 A = (a - uHullC[i].xyz) / uHullR[i].xyz, B = (b - uHullC[i].xyz) / uHullR[i].xyz, d = B - A; float t = clamp(-dot(A, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
    float soft = 0.08 + 0.25 * t * length(d) / 6.0; lit = min(lit, smoothstep(1.0 - soft, 1.0 + soft, length(A + d * t))); }
  return lit; }
// the brightest flash's own view of the hull, from where it is: a point further from the flash than the hull's surface there
// is in its shadow — every fin, engine car, rod and cable casts a shaft through the lit cloud
float flashSeen(vec3 p){ vec4 c = uFVP * vec4(p, 1.0); if (c.w <= 0.0) return 1.0; vec3 q = c.xyz / c.w; vec2 uv = q.xy * 0.5 + 0.5; if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  float z = q.z * 0.5 + 0.5, lit = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)) - 0.5; lit += step(z - 0.0004, textureLod(tFD, uv + o * uFI.y, 0.0).r); } return lit * 0.25; }
float densAt(vec3 p, float h, float sh, float scud, bool fine){
  vec3 np = (p - uBW.xyz) * uBC.w; vec4 n = textureLod(tN3, np, 0.0);
  // the masses: the Perlin-Worley, cut by its Worley cells and brought to about even odds (measured: coverage c fills about c)
  float base = sat((n.r - 0.5) * 2.6); base = remap(base, (1.0 - n.g) * 0.55, 1.0, 0.0, 1.0); base = sat((base + 0.3) / 0.86);
  // round the host the cloud never opens a hole in a storm (a gap travelling with it would stay in front of it for minutes);
  // on a clear day less so — the cumulus breaks and the hull shows between its towers
  vec3 hl = (uShip * vec4(p, 1.0)).xyz; float lr = length((hl + vec3(0.0, 14.0, 0.0)) / vec3(120.0, 60.0, 78.0));
#ifdef DENS_FILM
  lr += (0.62 - n.g) * 0.9 + (0.55 - n.b) * 0.35;      // (a film: the core round the hull lobed by the noise's own cells, not a smooth egg the erosion cannot reach)
#endif
  float core = smoothstep(1.0, 0.3, lr), ck = 0.3 + 0.7 * uBP.z;
  base = mix(base, 0.45 + 0.55 * base, core * ck); float cov = min(0.98, uBP.y * max(sh, core * 0.95 * ck) + core * 0.25 * ck + uBP.z * 0.3 * sh * (1.0 - smoothstep(0.04, 0.3, h)));
#ifdef DENS_FILM
  float d = sat((base - (1.0 - cov)) / 0.24);      // (a margin of fixed depth: where the outline's coverage runs out the edge stays soft enough for the erosion to carve, not a cliff it cannot bite)
#else
  cov *= mix(smoothstep(0.12, 0.55, sh), 1.0, max(core * ck, uBP.z));      // (on a clear day the bank ends in its own billows: past them its noise left loose scraps, smooth as pebbles, cut out against the sky)
  float d = remap(base, 1.0 - cov, 1.0, 0.0, 1.0);
#endif
  if (scud > 0.001) d = max(d, remap(base, 1.0 - scud * 0.55, 1.0, 0.0, 0.7));      // (guarded: with no scud the remap divided by zero — NaN where the noise peaked, seen as rings and bubbles)
  d = max(d, core * smoothstep(0.35, 1.0, uBP.z) * 0.75 * smoothstep(0.0, 0.06, h));
#ifndef DENS_FILM
  d *= mix(0.7, 1.0, sat(h * 3.0));
#endif
  for (int e = 0; e < 4; e++) { vec3 v = hl - vec3(e < 2 ? 9.6 : -16.4, -28.6, (e == 0 || e == 2) ? -23.0 : 23.0); float a = -v.x, rho = length(v.yz);
    d *= 1.0 - 0.45 * (1.0 - uBP.z) * smoothstep(0.0, 5.0, a) * (1.0 - smoothstep(15.0, 60.0, a)) * (1.0 - smoothstep(3.0 + a * 0.06, 6.0 + a * 0.12, rho)); }      // (the propellers' wash stirring the base)
#ifdef CLOUD_FILM
  d *= smoothstep(20.0, 130.0, distance(p, uCamPos));      // (a film: clear air round the eye — inside the bank it flies between masses that stand out, not through a soup)
#else
  d *= mix(0.4, 1.0, smoothstep(15.0, 70.0, distance(p, uCamPos)));
#endif      // (thinner round the eye: the near air is not a white wall)
  if (uGap.w > 0.0) { float gl = length(p - uGap.xyz) / 85.0; d *= 1.0 - uGap.w * 0.7 * exp(-gl * gl * 2.5); }      // (a glimpse: the cloud thinning for a few seconds)
  if (uClr.w > 0.0) { vec3 a = uClr.xyz, b = uCamPos; vec3 ab = b - a; float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 0.6); float r = length(p - (a + ab * t)); d *= 1.0 - uClr.w * (1.0 - smoothstep(45.0, 95.0, r)) * smoothstep(0.0, 0.05, t); }      // (a strike's clearing: the cloud between the eye and the hull thins, so the hull stands black in the glow)
  if (d <= 0.0) return 0.0;
#ifndef CLOUD_CHEAP
  if (fine) {      // cauliflower: lobes carved by a puffy Worley fbm at 10–40 m (high in each cell's middle, eroding along the cells' borders) —
    // wispy instead in the bottom 15 %, where a weak curl of the noise pushes it about
#ifdef DENS_FILM
    float low = 1.0 - smoothstep(0.0, 0.045, h), wisp = low * low;      // (a film: only the last few metres of the base ragged — seen from below the bank is towers' bulging sides, cauliflower)
#else
    float low = 1.0 - smoothstep(0.0, 0.15, h), wisp = low * low;
#endif      // (wisps only in the base: eroding cells' middles anywhere else leaves their walls — rings and bubbles)
    vec3 cu = (textureLod(tN3, np * 1.9 + 0.37, 0.0).gba - 0.5) * 0.03 * wisp;
    vec4 m = textureLod(tN3, np * 2.6 + cu + vec3(0.0, uBW.w * 0.004, uBW.w * 0.002), 0.0); float puff = m.g * 0.55 + m.b * 0.3 + m.a * 0.15;
#ifdef DENS_FILM
    puff = sat((puff - 0.5) * 3.0 + 0.5);      // (a Worley fbm sits in a narrow band round a half: stretched to the full range, or every threshold is the same and nothing is carved)
#endif
#ifdef DENS_FILM
    // a film bites deep: the lobes take up to two thirds of the edge's soft margin (cauliflower 10–40 m), then a second, finer
    // scale (cells of 3–12 m from the detail volume) works their rims — puffy everywhere but the base — so the outline is
    // billows down to the pixel, not a smooth iso-surface; the body far inside (d near 1) is untouched
    d = remap(d, mix(1.0 - puff, puff, wisp) * mix(0.62, 0.4, uBP.z), 1.0, 0.0, 1.0);
#else
    puff = sat((puff - 0.5) * 2.4 + 0.5);      // (as in the film: spread over its range, or nothing is carved and a cloud is a pebble)
    d = remap(d, mix(1.0 - puff, puff, wisp) * mix(0.6, uBP.w * 0.75, uBP.z), 1.0, 0.0, 1.0);      // (before the body is made opaque: the lobes carve the outline itself)
#endif
#ifdef DENS_FILM
    if (d > 0.0) { vec4 q = textureLod(tDet, (p - uBW.xyz) / 34.0 + cu * 12.0 + vec3(0.0, uBW.w * 0.02, uBW.w * 0.011), 0.0); float fp = sat((q.r * 0.65 + q.g * 0.35 - 0.5) * 3.0 + 0.5);
      d = remap(d, mix(1.0 - fp, q.b, wisp) * mix(0.42, 0.3, uBP.z), 1.0, 0.0, 1.0); }
#endif
  }
#endif
#ifdef DENS_FILM
  d = sat(d * mix(12.0, 3.0, uBP.z));      // (the erosion did the shaping: this only makes the body opaque a few metres in, a defined silhouette)
#else
  d = sat((d * mix(2.6, 1.15, uBP.z) - 0.07 * (1.0 - uBP.z)) * mix(3.2, 1.2, uBP.z));      // (opaque fast: a cumulus is clear air or white, not a film)
#endif
  return max(d, 0.0) * uBP.x;
}
`;
  const cloudFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include air
//#include sky
//#include searchair
in vec2 vUv; out vec4 o; uniform sampler2D tDepth; uniform float uEnvMips;
${CHUNK}
#ifndef FINE_L
#define FINE_L 1
#endif
#ifndef SUBS
#define SUBS 1
#endif
#ifdef CLOUD_FILM
#define SHAFT_N 32      // (a film's rain curtains: a still frame has no history to smooth ten samples' grain)
#else
#define SHAFT_N 10
#endif
uniform float uFJ, uFJn;
float hgp(float mu, float g){ float g2 = g * g; return (1.0 - g2) / (4.0 * PI * pow(1.0 + g2 - 2.0 * g * mu, 1.5)); }
vec2 hitBox(vec3 ro, vec3 rd, vec3 lo, vec3 hi){ vec3 iv = 1.0 / rd, a = (lo - ro) * iv, b = (hi - ro) * iv, mn = min(a, b), mx = max(a, b); return vec2(max(max(mn.x, mn.y), mn.z), min(min(mx.x, mx.y), mx.z)); }
// optical depth toward the key light: steps each twice the last, the first with the fine detail, the rest coarse
float lightOD(vec3 p, float jit){ float od = 0.0, t = 0.0;
#ifdef CLOUD_FILM
  float ds = 2.5; const float GROW = 1.85;      // (the first metres finely: the sunlit rim is a few metres deep)
#else
  float ds = 6.0; const float GROW = 2.1;
#endif
  for (int i = 0; i < LIGHT_STEPS; i++) { vec3 q = p + uSunDir * (t + ds * (0.3 + 0.4 * jit)); float h, sc, sh = shapeAt(q, h, sc); if (sh + sc > 0.001) od += densAt(q, h, sh, sc, i < FINE_L) * ds; t += ds; ds *= GROW; }
  return od; }
void main(){
  float d = textureLod(tDepth, vUv, 0.0).r; bool sky = d >= 0.999999;
  vec3 wp = worldAt(vUv, sky ? 0.99999 : d), rd = wp - uCamPos; float dist = length(rd); rd /= dist; if (sky) dist = 1e6;
  vec3 lo = vec3(uBC.x - uBR.x * 1.25, uBR.z - 30.0 - 50.0 * uBP.z, uBC.z - uBR.y * 1.25), hi = vec3(uBC.x + uBR.x * 1.25, uBR.w + 6.0, uBC.z + uBR.y * 1.25);
  // what stands under the bank or in it loses some of its sun (the cloud's shadow over the valley, the hull darkened inside it)
  float keep = 1.0;
  if (!sky) { vec2 hs = hitBox(wp, uSunDir, lo, hi); if (hs.y > max(hs.x, 0.0)) { float a = max(hs.x, 0.0), b = min(hs.y, a + 500.0), od = 0.0; vec3 sx = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0))), sy = cross(sx, uSunDir);
      for (int i = 0; i < 8; i++) { float fi = float(i), ang = fi * 2.39996, rr = 18.0 * sqrt((fi + 0.5) / 8.0); vec3 q = wp + uSunDir * mix(a, b, (fi + 0.5) / 8.0) + (sx * cos(ang) + sy * sin(ang)) * rr; float h, sc, sh = shapeAt(q, h, sc); if (sh + sc > 0.001) od += densAt(q, h, sh, sc, false); } od *= (b - a) / 8.0;
      /* (each sample a little to the side of the ray, in a disc 36 m across: the shadow is the cloud averaged over that, not its
         detail cut sharp — with four samples straight up the ray its edge was a crisp polygon a few metres across underfoot) */
      keep = mix(1.0, exp(-od * 0.8), 0.75 * (1.0 - uCloud.x * uCloud.w * 0.8) * smoothstep(0.06, 0.3, uSunDir.y)); } }
  #ifdef CLOUD_FILM
  float jit = hash12(gl_FragCoord.xy + 17.0), mu = dot(rd, uSunDir);      // (fixed in the frame, white: a gradient noise's diagonals showed as a moiré on a still frame with no history to hide them)
#else
  float jit = fract(ign(gl_FragCoord.xy) + mod(uFrame, 64.0) * 0.6180339), mu = dot(rd, uSunDir);
#endif
  vec3 sunC = uSunCol * PI * mix(1.0, 0.3, smoothstep(-0.02, -0.2, uSunDirT.y)) * (1.0 - 0.85 * uBP.z * uBP.z), skyUp = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0), skyLow = envAt(normalize(vec3(rd.x, 0.05, rd.z)), uEnvMips - 1.0);
  vec3 ground = vec3(0.085, 0.09, 0.085) * (uSunCol * max(uSunDir.y, 0.0) * (1.0 - uCloud.x * uCloud.w) + skyUp * 0.6), flash = uWx2.w * vec3(0.55, 0.62, 0.95) * 0.12;      // (lit from inside by its flashes, below: the scene's flash is only a tint here)
  vec3 S = vec3(0.0); float T = 1.0, tw = 0.0, ws = 0.0;
  vec2 th = hitBox(uCamPos, rd, lo, hi); float t0 = max(th.x, 0.0), t1 = min(th.y, dist);
  if (t1 > t0) {
    // marched in long steps through empty air and short ones inside the cloud (the budget is in steps, not metres)
    // (a film marches each pixel SUBS times, its jitters spread evenly, and averages them: a still dither, finer than a pixel)
    vec3 Sacc = vec3(0.0); float Tacc = 0.0, jit0 = jit;
    float nSub = min(float(SUBS), max(1.0, uFJn)); for (int sb = 0; sb < SUBS; sb++) { if (float(sb) >= nSub) break; jit = fract(jit0 + float(sb) / nSub + uFJ); S = vec3(0.0); T = 1.0;
#ifdef CLOUD_FILM
    float big = clamp((t1 - t0) / (float(STEPS) * 0.5), 2.0, 10.0), t = t0 + big * jit, empty = 9.0; const float IN = 0.3;
#else
    float big = clamp((t1 - t0) / (float(STEPS) * 0.55), 3.0, 25.0), t = t0 + big * jit, empty = 9.0; const float IN = 0.5;
#endif
    for (int i = 0; i < STEPS; i++) {
      if (t >= t1) break; vec3 p = uCamPos + rd * t; float h, sc, sh = shapeAt(p, h, sc);
      if (sh + sc < 0.001) { t += big; continue; }
      float dn = densAt(p, h, sh, sc, true); float ds = big * (empty < 3.0 || dn > 0.0 ? IN : 1.0);
      if (dn <= 0.0) { empty += 1.0; t += ds; continue; } empty = 0.0;
      #ifdef CLOUD_FILM
      float od = lightOD(p, fract(jit * 7.31 + float(i) * 0.6180339));      // (the light's jitter changes along the ray: one per pixel lit whole pixels brighter or darker)
#elif defined(LCACHE)
      // the light from the cache past six metres; the first six walked here with the fine detail (the sunlit rim is a few metres deep)
      vec4 lc = lcAt(p + uSunDir * 6.0); float od = 0.0; { vec3 q = p + uSunDir * (1.5 + 3.0 * jit); float h2, sc2, sh2 = shapeAt(q, h2, sc2); if (sh2 + sc2 > 0.001) od = densAt(q, h2, sh2, sc2, true) * 6.0; }
#else
      float od = lightOD(p, jit);
#endif
#ifdef LCACHE
#ifdef CLOUD_DEBUG
      if (uBQ.w > 4.5) { o = vec4(lc.rgb * 0.25, 0.0); return; }      // ?clouddbg=5: what the light cache lets through, at the first cloud on the ray
#endif
      float odT = od - log(max(lc.r, 0.004));
#else
      float odT = od;
#endif
      float pw = 1.0 - exp(-dn * 90.0);
      // the key light: three octaves of scattering (each lets more through, spreads wider), a forward and a back lobe — the
      // silver edge when it is lit from behind — dark edges toward the light where little has scattered yet (powder), and the
      // light that has diffused through a thick cloud (single scattering alone leaves it grey)
#ifdef CLOUD_FILM
      // a film: the octaves fall off faster (single scattering carves the lobes: sunlit bulges, shadowed folds), and the light
      // that has scattered is weighted by how likely it is to be in-scattered here (Nubis: thin outer edges and the base dark,
      // deep billow middles bright) — the form a flat multiple-scattering glow washes out
      float dnn = dn / uBP.x, ip = (0.06 + pow(dnn, mix(0.45, 1.8, sat((h - 0.3) / 0.55)))) * pow(sat((h - 0.01) / 0.13) * 0.85 + 0.15, 0.8);
      vec3 sun = vec3(0.0); float A = 1.0, Bx = 1.0, Cg = 1.0; for (int k = 0; k < 3; k++) { sun += A * mix(mix(hgp(mu, 0.82 * Cg), hgp(mu, -0.25 * Cg), 0.2), 0.0796, 0.4) * exp(-od * Bx) * (k == 0 ? 1.0 : ip * 1.4); A *= 0.32; Bx *= 0.5; Cg *= 0.5; }
      sun *= 2.6;      // (half the light is spread evenly — a thick cloud scatters it many times — and the energy that bouncing keeps: sunlit sides bright against the sky, shadowed ones grey)
#elif defined(LCACHE)
      vec3 sun = vec3(0.0); float A = 1.0, Bx = 1.0, Cg = 1.0; for (int k = 0; k < 3; k++) { sun += A * mix(hgp(mu, 0.82 * Cg), hgp(mu, -0.25 * Cg), 0.2) * exp(-od * Bx) * (k == 0 ? lc.r : k == 1 ? lc.g : lc.b); A *= 0.5; Bx *= 0.4; Cg *= 0.5; }
#else
      vec3 sun = vec3(0.0); float A = 1.0, Bx = 1.0, Cg = 1.0; for (int k = 0; k < 3; k++) { sun += A * mix(hgp(mu, 0.82 * Cg), hgp(mu, -0.25 * Cg), 0.2) * exp(-od * Bx); A *= 0.5; Bx *= 0.4; Cg *= 0.5; }
#endif
      sun = sunC * (sun * mix(1.0, pw, 0.45 * sat(0.6 - mu)) + 1.4 * hgp(mu, 0.93) * exp(-odT * 0.7) * (1.0 - 0.7 * pw) + 0.04 * exp(-odT * 0.25) * (0.5 + 0.5 * pw));      // (the silver edge: light through its thin rim when the sun is behind it)
      // the sky's light by height: as bright as the sky over it at the tops, dark at the base, a little from the land under it
      float hh = sat(h); vec3 amb = mix(ground * 0.8 + skyLow * 0.06, skyUp * 0.78 + skyLow * 0.1, hh) * (1.0 - 0.6 * uBP.z * (1.0 - hh)) * (0.55 + 0.45 * pw) + flash;
#ifdef CLOUD_FILM
      amb *= 0.35 + 0.5 * ip;      // (the sky's light reaches the folds and the base less: form, not a grey glow)
#elif defined(LCACHE)
      amb *= 0.4 + 0.6 * lc.a;      // (as much as the cloud above leaves open: the folds and the base under a tower darker)
#endif
      vec3 inner = vec3(0.0);
      for (int k = 0; k < 3; k++) { if (uFl[k].w <= 0.0) continue; vec3 v = uFl[k].xyz - p; float l = length(v); float vis = k == 0 && uFI.x > 0.5 ? flashSeen(p) : shipLit(p, uFl[k].xyz);
        float odf = 0.0; if (k == 0 && vis > 0.01) { for (int j = 1; j <= 2; j++) { vec3 q = p + v * (float(j) / 3.0); float hq, sq, shq = shapeAt(q, hq, sq); if (shq + sq > 0.001) odf += densAt(q, hq, shq, sq, false); } odf *= l / 3.0; }      // (the cloud between: billows stand in relief)
        float ms = exp(-odf * 0.6) + 0.5 * exp(-odf * 0.24) + 0.25 * exp(-odf * 0.1);      // (three octaves: light that has scattered goes further)
        inner += vec3(0.74, 0.82, 1.0) * uFl[k].w * 4.5 * ms * exp(-l / 110.0) / (1.0 + l * l / 14400.0) * vis; }
      { float m = max(inner.b, 1e-4); inner *= 2.4 / (2.4 + m); }      // (a soft knee: hot, never paper white — at most about 2.4 from the flashes)
      for (int k = 0; k < 3; k++) { if (uGlC[k].w <= 0.0) continue; vec3 v = uGl[k].xyz - p; float l = length(v); inner += uGlC[k].rgb * uGlC[k].w * exp(-l / uGl[k].w) / (1.0 + l * l * 0.004); }
      if (uSd.w > 0.0) { vec3 v = p - uSp.xyz; float l = length(v); vec3 lv = v / max(l, 1e-3); float cs = dot(lv, uSd.xyz); if (cs > uSp.w) inner += vec3(1.0, 0.93, 0.8) * uSd.w * smoothstep(uSp.w, mix(uSp.w, 1.0, 0.5), cs) * (0.3 + hgp(dot(lv, -rd), 0.6) * 6.0) / (1.0 + l * l * 0.0004) * exp(-l * 0.004); }
      vec3 L = sun + amb + inner; float a = exp(-dn * ds), w = T * (1.0 - a); S += w * L; tw += w * t; ws += w; T *= a; t += ds;
      if (T < 0.01) break;
    }
    Sacc += S; Tacc += T; }
    S = Sacc / nSub; T = Tacc / nSub; jit = jit0;
    if (ws > 1e-5) { float tm = tw / ws, Tf = exp(-fogDepth(uCamPos, rd, tm)); vec3 hz = envAt(normalize(vec3(rd.x, 0.10 + max(rd.y, 0.0) * 0.5, rd.z)), 2.5); S = S * Tf + (1.0 - T) * (1.0 - Tf) * hz;
      S += (1.0 - T) * searchAir(rd, tm, jit); }      // (the searchlight in the air before the bank: without it the beam swept over the trees and the sky behind them stayed black, 2027-01-01)
  }
  // the rain hanging from it: grey curtains under the base, in streaks that drift (closed form in six samples of a flat noise)
  if (uBQ.z > 0.01) { float yb = uBR.z + 4.0, yg = uBV.y; vec2 hs = hitBox(uCamPos, rd, vec3(lo.x, yg, lo.z), vec3(hi.x, yb, hi.z)); float s0 = max(hs.x, 0.0), s1 = min(hs.y, dist);
    if (s1 > s0) { float Tr = 1.0, ds = (s1 - s0) / float(SHAFT_N); vec3 Sr = vec3(0.0), grey = (skyUp * 0.2 + ground * 0.5 + flash * 0.4) * (1.0 - 0.4 * uBP.z);
      for (int i = 0; i < SHAFT_N; i++) { vec3 p = uCamPos + rd * (s0 + (float(i) + fract(jit + float(i) * 0.6180339)) * ds); vec2 q = (p.xz - uBC.xz) / uBR.xy; float f = smoothstep(0.85, 0.35, length(q));
        float col = textureLod(tN3, vec3((p.xz - uBW.xz) * vec2(0.006, 0.011) + vec2(p.y * 0.0006, 0.0), 0.71), 0.0).r, streak = smoothstep(0.6, 0.8, col);      // (the smooth channel: Worley cells made blocky curtains)
        // (a shaft is seen from afar, as a grey column on the land: from under it, looking up, the same streaks stood overhead as
        // white brush strokes a hundred metres tall — Look 4.  So: not near, and not looking up more than some 10°: under it the rain
        // is the near streaks and the far sheets' work)
        float dn = uBQ.z * 0.012 * f * streak * smoothstep(yg + 25.0, yg + 110.0, p.y) * (0.55 + 0.45 * smoothstep(yb - 90.0, yb, p.y)) * smoothstep(90.0, 260.0, length(p.xz - uCamPos.xz)) * smoothstep(0.3, 0.1, rd.y), a = exp(-dn * ds); Sr += Tr * (1.0 - a) * grey; Tr *= a; }
      float Tf = exp(-fogDepth(uCamPos, rd, (s0 + s1) * 0.5)); Sr *= Tf;
      if (uCamPos.y < yb) { S = Sr + Tr * S; } else { S = S + T * Sr; } T *= Tr; } }
  o = vec4(S, T * keep);
#ifdef CLOUD_DEBUG
  if (uBQ.w > 1.5) o = vec4(vec3(T) * 0.25, 0.0);      // ?clouddbg=2: what the bank lets through
#endif
}`;
  // the light cache, slice by slice: from each cell's middle toward the key light, past the first six metres, steps each 1.45× the
  // last out to about a kilometre (the far side of the bank — the live march alone saw a hundred metres of it), and up, for the sky
  const lcFS = `//#include head
//#include hash
//#include frame
//#include air
in vec2 vUv; out vec4 o; uniform float uZ;
${CHUNK}
void main(){
  vec3 p = uLCLo.xyz + vec3(vUv, uZ) / uLCSz.xyz; float od = 0.0, t = 6.0, ds = 5.0;
  for (int i = 0; i < 12; i++) { vec3 q = p + uSunDir * (t + ds * 0.5); float h, sc, sh = shapeAt(q, h, sc); if (sh + sc > 0.001) od += densAt(q, h, sh, sc, false) * ds; t += ds; ds *= 1.45; }
  float up = 0.0; t = 4.0; ds = 8.0; for (int i = 0; i < 5; i++) { vec3 q = p + vec3(0.0, t + ds * 0.5, 0.0); float h, sc, sh = shapeAt(q, h, sc); if (sh + sc > 0.001) up += densAt(q, h, sh, sc, false) * ds; t += ds; ds *= 1.8; }
  o = vec4(exp(-od), exp(-od * 0.4), exp(-od * 0.16), exp(-up * 0.5));
}`;
  // few steps a ray: each frame's march is jittered and joined to the frames before, reprojected (the bank's own distance
  // where it is sky), clamped to what this frame's neighbourhood allows — about eight frames' worth, at no extra steps
  const tempFS = `//#include head
//#include frame
in vec2 vUv; out vec4 o; uniform sampler2D tCur, tHist, tDepth; uniform vec4 uLow; uniform float uBlend, uSame; uniform vec3 uBankC;
void main(){ vec4 c = textureLod(tCur, vUv, 0.0), mn = c, mx = c;
  if (uSame > 0.5) { o = mix(c, textureLod(tHist, vUv, 0.0), 1.0 - uBlend); return; }      // (a film's sub-frame: the same instant, the same camera — a plain running mean)
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { if (i == 0 && j == 0) continue; vec4 q = textureLod(tCur, vUv + vec2(float(i), float(j)) * uLow.zw, 0.0); mn = min(mn, q); mx = max(mx, q); }
  float d = textureLod(tDepth, vUv, 0.0).r; vec3 wp = worldAt(vUv, min(d, 0.999999)), rd = normalize(wp - uCamPos); float l = min(length(wp - uCamPos), length(uBankC - uCamPos));
  vec4 pc = uPrevViewProj * vec4(uCamPos + rd * l, 1.0); vec2 puv = pc.xy / pc.w * 0.5 + 0.5; float ok = pc.w > 0.0 && puv.x > 0.0 && puv.y > 0.0 && puv.x < 1.0 && puv.y < 1.0 ? 1.0 : 0.0;
  vec4 hst = clamp(textureLod(tHist, puv, 0.0), mn - (mx - mn) * 0.35, mx + (mx - mn) * 0.35);
  o = mix(c, hst, ok * (1.0 - uBlend)); }`;
  // joined to the picture: four low-res samples, each counted by how well its depth agrees with this pixel's
  const joinFS = `//#include head
//#include frame
in vec2 vUv; out vec4 o; uniform sampler2D tDepth, tCloud; uniform vec4 uLow;
void main(){ float z = viewZ(textureLod(tDepth, vUv, 0.0).r); vec2 f = vUv * uLow.xy - 0.5, b = floor(f), fr = f - b; vec4 acc = vec4(0.0); float ws = 0.0;
  for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { vec2 c = (b + vec2(float(i), float(j)) + 0.5) * uLow.zw; float zs = viewZ(textureLod(tDepth, c, 0.0).r);
    float w = (i == 0 ? 1.0 - fr.x : fr.x) * (j == 0 ? 1.0 - fr.y : fr.y); w = max(w / (0.02 + abs(zs - z) / z * 40.0), 1e-6); acc += textureLod(tCloud, c, 0.0) * w; ws += w; }
  o = acc / ws; }`;
  // bolts and arcs: jagged strands as camera-facing segments, a white core and a blue glow, dimmed by the bank between them and the eye
  const NS = 12, SEG = 24, BR = 8, NBR = 5;
  const boltVS = `//#include head
//#include hash
//#include frame
in vec3 position; in vec4 seg; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uSA[${NS}], uSB[${NS}], uSM[${NS}], uSC[${NS}]; uniform vec4 uBC, uBR, uBP; out vec2 vQ; out float vI; out float vCore; out float vArc;
vec3 jag(vec3 A, vec3 B, float i, float n, float seed, float amp, bool pinned, vec3 s1, vec3 s2){ vec2 acc = vec2(0.0), all = vec2(0.0);
  for (int m = 0; m < ${SEG}; m++) { if (float(m) >= n) break; vec2 r = hash22(vec2(seed * 1.37 + float(m) * 7.31, seed * 0.71 + 3.3)) - 0.5; if (float(m) < i) acc += r; all += r; }
  if (pinned) acc -= all * i / n; return mix(A, B, i / n) + (s1 * acc.x + s2 * acc.y) * amp; }
vec3 bez(vec3 A, vec3 M, vec3 B, float t){ float s = 1.0 - t; return A * s * s + M * 2.0 * s * t + B * t * t; }
vec3 trunk(vec3 A, vec3 M, vec3 B, float i, float n, float sd, float amp, vec3 s1, vec3 s2){ return jag(A, B, i, n, sd, amp, true, s1, s2) - mix(A, B, i / n) + bez(A, M, B, i / n); }
// how much of the bank lies between a point and the eye (its ellipsoid, at its mean density)
float bankT(vec3 p){ vec3 c = vec3(uBC.x, (uBR.z + uBR.w) * 0.5, uBC.z), r = vec3(uBR.x, (uBR.w - uBR.z) * 0.5, uBR.y); vec3 ro = (uCamPos - c) / r, e = (p - c) / r, d = e - ro; float a = dot(d, d), b = dot(ro, d), cc = dot(ro, ro) - 1.0, D = b * b - a * cc; if (D <= 0.0) return 1.0; D = sqrt(D);
  float s0 = clamp((-b - D) / a, 0.0, 1.0), s1 = clamp((-b + D) / a, 0.0, 1.0); return exp(-(s1 - s0) * length((p - uCamPos)) * uBP.x * uBP.y * 0.45); }
void main(){
  int k = int(seg.x + 0.5); vec4 A = uSA[k], B = uSB[k], Mc = uSM[k], C = uSC[k]; float I = A.w; vec4 OFF = vec4(2.0, 2.0, 2.0, 1.0); if (I <= 0.0) { gl_Position = OFF; return; }
  float i = seg.y, n = seg.z, br = seg.w; if (br > 0.5 && br > C.x + 0.5) { gl_Position = OFF; return; }
  float sd = B.w; vec3 d = B.xyz - A.xyz; float L = max(length(d), 1e-3); vec3 dn = d / L, toE = normalize(uCamPos - Mc.xyz), s1 = normalize(cross(dn, toE)), s2 = normalize(cross(dn, s1)); float amp = L * Mc.w, taper = 1.0;
  vec3 P0, P1;
  if (br < 0.5) { P0 = trunk(A.xyz, Mc.xyz, B.xyz, i, n, sd, amp, s1, s2); P1 = trunk(A.xyz, Mc.xyz, B.xyz, i + 1.0, n, sd, amp, s1, s2); taper = 1.0 - (i + 0.5) / n * C.z; I *= mix(1.0, taper, 0.6); }      // (C.z: how much the channel thins toward its far end)
  else { float at = 3.0 + floor(hash11(sd + br * 3.1) * (${SEG}.0 - 8.0)); vec3 o0 = trunk(A.xyz, Mc.xyz, B.xyz, at, ${SEG}.0, sd, amp, s1, s2), dir = normalize(dn * 0.75 + s1 * (br < 1.5 ? 0.8 : -0.8) * (0.5 + hash11(sd * 3.3 + br)) + s2 * (hash11(sd + br * 7.0) - 0.5));
    vec3 E = o0 + dir * L * (0.14 + 0.18 * hash11(sd + br * 9.0)); P0 = jag(o0, E, i, n, sd + br * 17.0, amp * 0.6, false, s1, s2); P1 = jag(o0, E, i + 1.0, n, sd + br * 17.0, amp * 0.6, false, s1, s2); taper = 1.0 - (i + 0.5) / n * 0.75; I *= 0.5 * taper; }
  vec3 sdir = P1 - P0; float sl = length(sdir); sdir /= max(sl, 1e-4); vec3 side = normalize(cross(sdir, normalize(uCamPos - P0)));
  // (px: about two pixels at that distance through this lens — reckoned for a wide one, a long lens saw a bolt forty metres thick)
  float dist = length(P0 - uCamPos), px = dist * 3.8 / (projectionMatrix[1][1] * uRes.y), core = max(C.y * 0.12, px * 0.7) * (0.55 + 0.45 * taper) * (br < 0.5 && C.w < 0.5 ? 1.8 : 1.0), w = core * (C.w > 0.5 ? 5.0 : 9.0);
  vec3 wp = mix(P0, P1, position.y * 0.5 + 0.5) + sdir * position.y * w * 0.5 + side * position.x * w;
  vQ = position.xy; vCore = w / core; vArc = C.w; vI = I * max(bankT(P0), C.w > 0.5 ? 0.3 : 0.05) * smoothstep(0.4, 1.5, dist);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }`;
  const boltFS = `//#include head
//#include frame
in vec2 vQ; in float vI; in float vCore; in float vArc; out vec4 o; uniform sampler2D tDepth;
void main(){ float zs = viewZ(textureLod(tDepth, gl_FragCoord.xy * uRes.zw, 0.0).r), zp = viewZ(gl_FragCoord.z); float tol = 0.4 + zp * 0.01; if (zp > zs + tol) discard;
  float x = abs(vQ.x) * vCore, c = exp(-x * x * 1.6), g = exp(-abs(vQ.x) * 3.0) * (1.0 - vQ.y * vQ.y * 0.3);
  vec3 cc = vArc > 0.5 ? vec3(0.8, 0.95, 1.0) : vec3(0.86, 0.9, 1.0), gc = vArc > 0.5 ? vec3(0.1, 0.55, 1.0) : vec3(0.42, 0.52, 1.0);
  o = vec4((cc * c * 90.0 + gc * (g * g * 9.0 + g * 1.4)) * vI, 0.0); }`;

  // ── setting up ──────────────────────────────────────────────────────────────────────────────────────────────────────
  const v = (value) => ({ value }), V4 = (n) => Array.from({ length: n }, () => new T.Vector4());
  const BU = { tN3: v(null), tDet: v(null), uBC: v(new T.Vector4()), uBR: v(new T.Vector4()), uBP: v(new T.Vector4()), uBW: v(new T.Vector4()), uBQ: v(new T.Vector4()), uShip: v(new T.Matrix4()), uHullC: v(V4(2)), uHullR: v(V4(2)), uFl: v(V4(3)), uGl: v(V4(3)), uGlC: v(V4(3)), uSp: v(new T.Vector4()), uSd: v(new T.Vector4()), uBV: v(new T.Vector4()), uGap: v(new T.Vector4()) };
  Object.assign(BU, { uLCLo: v(new T.Vector4()), uLCSz: v(new T.Vector4(1, 1, 1, 0)) });
  Object.assign(BU, { uFJ: v(0), uFJn: v(1), uClr: v(new T.Vector4()), tFD: v(null), uFVP: v(new T.Matrix4()), uFI: v(new T.Vector4()) });
  // a tileable volume baked once, slice by slice
  const bake = (N, fs) => { const rt3 = new T.WebGL3DRenderTarget(N, N, N, { format: T.RGBAFormat, type: T.UnsignedByteType, depthBuffer: false });
    const tex = rt3.texture; tex.wrapS = tex.wrapT = tex.wrapR = T.RepeatWrapping; tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    const mN = LR.pass(fs, { uZ: v(0) }); for (let z = 0; z < N; z++) { mN.uniforms.uZ.value = (z + 0.5) / N; LR.blit(mN, rt3, z); } LR.gpu.renderer.setRenderTarget(null); LR.settle(() => mN.dispose()); return tex; };
  // the noise volumes, baked once and shared: the bank's and the sky's cumulus (20_sky cloudsVol, under SKY3D) read the same two
  CL.noise = () => CL._noise || (CL._noise = { n3: bake(64, noiseFS), det: bake(32, detFS) });
  CL.U = BU; const sph = new T.Sphere(), frf = new T.Frustum(), pm = new T.Matrix4();
  CL.init = () => {
    if (LR.off.has('cloud') || !CL.host) return; const R = LR.render, G = LR.gpu, q = Q[G.tier.name] || Q.medium;
    // ?strike=12.5:rod:2,40:cloud — strikes at those clock times (to look at one in a still or live)
    for (const e of (LR.q('strike', '') || '').split(',').filter(Boolean)) { const [t, kind, rod] = e.split(':'); if (!isNaN(+t)) CL.strikes.push({ t: +t, kind: kind || undefined, rod: rod === undefined ? undefined : +rod }); }
    // the noise, once: 64 slices of the cube
    { const nz = CL.noise(); BU.tN3.value = nz.n3; BU.tDet.value = nz.det; } CL.q = q; CL.tier = Q[G.tier.name] ? G.tier.name : 'medium';
    const S = LR.sky.U;
    // the light cache: 96 × 32 × 80 cells over the bank's box, an eighth of its slices redone each frame (the bank drifts half a metre
    // in that time, a cell is seven); off on the low tier, and in a film, which marches its light exactly
    CL.lcOn = G.tier.name !== 'low' && !LR.off.has('lcache'); if (QC[G.tier.name] && CL.lcOn) CL.q = qOf(G.tier.name);
    if (CL.lcOn) { const N = CL.lcN = [96, 32, 80]; const rt3 = new T.WebGL3DRenderTarget(N[0], N[1], N[2], { format: T.RGBAFormat, type: T.UnsignedByteType, depthBuffer: false }), tex = rt3.texture;
      tex.wrapS = tex.wrapT = tex.wrapR = T.ClampToEdgeWrapping; tex.minFilter = tex.magFilter = T.LinearFilter; tex.generateMipmaps = false; CL.lcRT = rt3; BU.tLC = v(tex); CL.lcK = 0;
      CL.mLC = LR.pass(lcFS, Object.assign(LR.uni('uTime uFrame uRes uCamPos uNearFar uViewProj uInvViewProj uPrevViewProj uView uProj uInvProj uWx uWx2 uWind uNoise uFogCol uFog uSunDir uSunCol uSkyAmb uGroundAmb uCloud uCloudOff uLod'), BU, { uZ: v(0) })); }
    CL.mCloud = LR.pass(cloudFS, Object.assign(LR.uni('uTime uFrame uRes uCamPos uNearFar uViewProj uInvViewProj uPrevViewProj uView uProj uInvProj uWx uWx2 uWind uNoise uFogCol uFog uSunDir uSunCol uSkyAmb uGroundAmb uCloud uCloudOff uLod'), S, BU, { tDepth: R.U.tDepth, uEnvMips: R.U.uEnvMips, uSearchP: R.U.uSearchP, uSearchD: R.U.uSearchD, uSearchK: R.U.uSearchK }),
      { defines: Object.assign({ STEPS: q[1], LIGHT_STEPS: q[2] }, G.tier.name === 'low' ? { CLOUD_CHEAP: 1 } : {}, LR.q('clouddbg') ? { CLOUD_DEBUG: 1 } : {}, CL.lcOn ? { LCACHE: 1 } : {}, CL.lcOn && G.tier.name !== 'medium' ? { CLOUD_SHARP: 1 } : {}) });      /* (high and up: the film's carving — two scales of billows and a defined outline — paid for by the light cache) */
    CL.mJoin = LR.pass(joinFS, Object.assign(LR.uni('uTime uFrame uRes uCamPos uNearFar uViewProj uInvViewProj uPrevViewProj uView uProj uInvProj uWx uWx2 uWind uNoise uLod'), { tDepth: R.U.tDepth, tCloud: v(null), uLow: v(new T.Vector4()) }),
      { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.SrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    CL.mTemp = LR.pass(tempFS, Object.assign(LR.uni('uTime uFrame uRes uCamPos uNearFar uViewProj uInvViewProj uPrevViewProj uView uProj uInvProj uWx uWx2 uWind uNoise uLod'), { tDepth: R.U.tDepth, tCur: v(null), tHist: v(null), uLow: v(new T.Vector4()), uBlend: v(1), uSame: v(0), uBankC: v(new T.Vector3()) }));
    // the strands
    { const g = new T.BufferGeometry(), quad = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]; g.setAttribute('position', new T.BufferAttribute(new Float32Array(quad), 3));
      const per = SEG + NBR * BR, n = NS * per, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const s = Math.floor(i / per), r = i % per; a[i * 4] = s; if (r < SEG) { a[i * 4 + 1] = r; a[i * 4 + 2] = SEG; a[i * 4 + 3] = 0; } else { const b = Math.floor((r - SEG) / BR); a[i * 4 + 1] = (r - SEG) % BR; a[i * 4 + 2] = BR; a[i * 4 + 3] = 1 + b; } }
      const ig = new T.InstancedBufferGeometry(); ig.setAttribute('position', g.attributes.position); ig.setAttribute('seg', new T.InstancedBufferAttribute(a, 4)); ig.instanceCount = n;
      CL.SU = { uSA: v(V4(NS)), uSB: v(V4(NS)), uSM: v(V4(NS)), uSC: v(V4(NS)) };
      const m = LR.material({ vertexShader: boltVS, fragmentShader: boltFS, uniforms: Object.assign(LR.uni('uTime uFrame uRes uCamPos uNearFar uViewProj uInvViewProj uPrevViewProj uView uProj uInvProj uWx uWx2 uWind uNoise uLod'), CL.SU, { uBC: BU.uBC, uBR: BU.uBR, uBP: BU.uBP, tDepth: R.U.tDepth }), depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });      // (light added: alpha 0 — three's AdditiveBlending would scale it by that 0)
      const mesh = new T.Mesh(ig, m); mesh.frustumCulled = false; CL.boltScene = new T.Scene(); CL.boltScene.add(mesh); CL.boltMesh = mesh; LR.passes.push(m); }
    // the brightest flash's depth map of the hull (drawn only on a flash's frames: one small draw of the hull's shadow mesh)
    { const dt = new T.DepthTexture(384, 384); dt.type = T.UnsignedIntType; CL.fdRT = new T.WebGLRenderTarget(384, 384, { depthBuffer: true, depthTexture: dt }); BU.tFD.value = dt; CL.fdCam = new T.PerspectiveCamera(40, 1, 5, 800); CL.fdScene = new T.Scene(); }
    R.after = R.after || []; R.after.push(CL.draw); CL.on = true;
    LR.on('frame', CL.update, 29);
  };
  const size = () => { const R = LR.render, s0 = CL.q[0], cap = CL.q[3] || 0.3e6, s = Math.min(s0, Math.sqrt(cap / Math.max(1, R.w * R.h))), w = Math.max(8, Math.round(R.w * s)), h = Math.max(8, Math.round(R.h * s)); if (!CL.rt || CL.rt.width !== w || CL.rt.height !== h) { for (const r of [CL.rt, CL.hA, CL.hB]) if (r) r.dispose(); CL.rt = LR.rt(w, h, { type: LR.gpu.hdrType, filter: T.NearestFilter }); CL.hA = LR.rt(w, h, { type: LR.gpu.hdrType }); CL.hB = LR.rt(w, h, { type: LR.gpu.hdrType }); CL.hOk = false; } return CL.rt; };
  CL.draw = (cam, time) => {
    if (!CL.on || !CL.live || !CL.vis) return; const R = LR.render, r = LR.gpu.renderer, rt = size();
    if (BU.uFI.value.x > 0.5 && CL.fdMesh) { r.setRenderTarget(CL.fdRT); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(CL.fdScene, CL.fdCam); }
    CL.subK = CL.q === QF && R.sub && CL.hOk && R.histValid ? (CL.subK || 0) + 1 : 0; BU.uFJ.value = (CL.subK * 0.3819) % 1;      // (a film's sub-frames, ?sub=N: the same instant again with other jitters, averaged in place)
    if (CL.lcOn && !CL.film) { const N = CL.lcN, lo = BU.uLCLo.value, sz = BU.uLCSz.value, bc = BU.uBC.value, br = BU.uBR.value, all = LR.RENDER || !CL.lcBaked;
      if (all || CL.lcK % 8 === 0) { lo.set(bc.x - br.x * 1.25, br.z - 30, bc.z - br.y * 1.25, 0); sz.set(1 / (br.x * 2.5), 1 / (br.w + 6 - (br.z - 30)), 1 / (br.y * 2.5), 0); }      /* (the box moves with the bank once a round: half a metre stale at most) */
      const k0 = all ? 0 : (CL.lcK % 8) * (N[2] / 8), k1 = all ? N[2] : k0 + N[2] / 8; for (let z = k0; z < k1; z++) { CL.mLC.uniforms.uZ.value = (z + 0.5) / N[2]; LR.blit(CL.mLC, CL.lcRT, z); }
      CL.lcK++; CL.lcBaked = true; }
    LR.blit(CL.mCloud, rt);
    // joined to the frames before (a cut, or the first frame, starts afresh; a still averages its frames; a film keeps about eight)
    const U2 = CL.mTemp.uniforms, dst = CL.flip ? CL.hA : CL.hB, src = CL.flip ? CL.hB : CL.hA; CL.flip = !CL.flip; const fresh = !CL.hOk || !R.histValid; CL.n = fresh ? 1 : (CL.n || 1) + 1;
    U2.tCur.value = rt.texture; U2.tHist.value = src.texture; U2.uLow.value.set(rt.width, rt.height, 1 / rt.width, 1 / rt.height); U2.uSame.value = CL.subK > 0 ? 1 : 0; U2.uBlend.value = CL.subK > 0 ? 1 / (CL.subK + 1) : fresh || CL.q === QF ? 1 : LR.RENDER && !R.film ? Math.max(0.08, 1 / CL.n) : 0.14;      /* (a film's frame stands alone: history dragged over a moving ship and camera smears into streaks) */ U2.uBankC.value.set(BU.uBC.value.x, (BU.uBR.value.z + BU.uBR.value.w) * 0.5, BU.uBC.value.z);
    LR.blit(CL.mTemp, dst); CL.hOk = true;
    CL.mJoin.uniforms.tCloud.value = dst.texture; CL.mJoin.uniforms.uLow.value.set(rt.width, rt.height, 1 / rt.width, 1 / rt.height); LR.blit(CL.mJoin, R.hdr);
    if (CL.boltMesh.visible) { r.setRenderTarget(R.hdr); r.render(CL.boltScene, cam); }
  };

  // ── each frame: where the bank is, how thick, what lights it, the strike and its strands ──────────────────────────────
  const apply = (f, p) => [f.p[0] + f.x[0] * p[0] + f.y[0] * p[1] + f.z[0] * p[2], f.p[1] + f.x[1] * p[0] + f.y[1] * p[1] + f.z[1] * p[2], f.p[2] + f.x[2] * p[0] + f.y[2] * p[1] + f.z[2] * p[2]];
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const along = (pts, f) => { let L = 0; const acc = [0]; for (let i = 1; i < pts.length; i++) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); acc.push(L); } const s = LR.clamp(f, 0, 1) * L; let i = 1; while (i < acc.length - 1 && acc[i] < s) i++; return lerp3(pts[i - 1], pts[i], (s - acc[i - 1]) / Math.max(1e-6, acc[i] - acc[i - 1])); };
  let lastStrike = -1;
  CL.update = (time, dt, cam) => {
    const H = CL.host, u = H && LR.mech.units.find((q) => q.name === H.unit); CL.live = !!(u && u.pose); if (!CL.live) { LR.searchBeam = { p: [0, 0, 0], dir: [0, -1, 0], angle: 0, i: 0 }; LR.flashLight = { p: [0, 0, 0], i: 0 }; return; }
    // (not in view: no rays at all; a run of slow frames with it in view: a cheaper tier for the rest of the visit)
    { const B0 = u.pose.W.body, rmax = Math.max(...(H.radii || [260, 0, 210])) * 1.15 * (1 + 0.55 * (LR.wx.rain || 0)); sph.center.set(B0.p[0], B0.p[1], B0.p[2]); sph.radius = rmax * 1.1; cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frf.setFromProjectionMatrix(pm); CL.vis = frf.intersectsSphere(sph) && cam.position.distanceTo(sph.center) < 2600;
      if (((LR.RENDER && LR.render.film) || LR.q('cloudq', '') === 'film') && CL.q !== QF) { CL.q = QF; CL.film = true; if (!CL.n128) { CL.n128 = bake(128, noiseFS); } BU.tN3.value = CL.n128;      /* (?cloudq=film: a still drawn as a film draws it) */
        if (CL.mCloud.defines) { Object.assign(CL.mCloud.defines, { STEPS: QF[1], LIGHT_STEPS: QF[2], CLOUD_FILM: 1, FINE_L: 2, SUBS: 4 });      /* (marches a pixel, at most: uFJn says how many this frame — ?cloudsubs=N, and three in a flash's frames, whose thin lit cloud round the hull speckled) */ delete CL.mCloud.defines.CLOUD_CHEAP; delete CL.mCloud.defines.LCACHE; CL.mCloud.needsUpdate = true; } }
      if (CL.vis && !LR.RENDER) { CL.slow = dt > 0.12 ? (CL.slow || 0) + 1 : 0; if (CL.slow > 4) { const order = ['ultra', 'high', 'medium', 'low'], i = order.indexOf(CL.tier || 'high'); if (i < order.length - 1) { CL.tier = order[i + 1]; CL.q = qOf(CL.tier); if (CL.mCloud.defines) { CL.mCloud.defines.STEPS = CL.q[1]; CL.mCloud.defines.LIGHT_STEPS = CL.q[2]; CL.mCloud.needsUpdate = true; } } CL.slow = 0; } } }
    const B = u.pose.W.body, st = CL.state(), c = [B.p[0] + H.offset[0], B.p[1] + H.offset[1], B.p[2] + H.offset[2]], rr = H.radii;
    BU.uBC.value.set(c[0], c[1], c[2], 1 / 300); const wide = 1 + 0.55 * (LR.wx.rain || 0); BU.uBR.value.set(rr[0] * wide, rr[2] * wide, B.p[1] + st.base, B.p[1] + st.top);      /* (a storm's base spreads over the valley) */ BU.uBP.value.set(st.sigma, st.cover, st.storm, st.erode);
    BU.uBQ.value.set(st.anvil, st.scud, st.shafts, +LR.q('clouddbg', 0)); BU.uBV.value.set(0, LR.land.h(c[0], c[2]), 0, 0);
    // glimpses: now and then (a window of about seven seconds in each 41, from the clock) the cloud thins between the eye and a
    // part of the hull — the nose, the tail, the gondola, the spine — so a piece of something enormous shows, and closes again
    { const P = 41, k = Math.floor((time + 7) / P), f = time + 7 - k * P, env = LR.sm(0, 2.5, f) * (1 - LR.sm(6.5, 9.5, f)), part = [[42, 4, 0], [-44, 2, 0], [-4, -30, 0], [6, 16, 0]][Math.floor(h1(k, 91) * 4)], w = apply(B, part);
      const e = [cam.position.x - w[0], cam.position.y - w[1], cam.position.z - w[2]], l = Math.hypot(...e) || 1; BU.uGap.value.set(w[0] + (e[0] / l) * 38, w[1] + (e[1] / l) * 38, w[2] + (e[2] / l) * 38, l > 70 ? env * (h1(k, 92) < 0.8 ? 0.85 : 0) * (1 - 0.35 * st.storm) : 0); }
    // the noise travels with the bank at nine tenths of its pace (it overtakes its own cloud slowly) and boils upward
    BU.uBW.value.set(c[0] * 0.9, c[1] * 0.9 - time * 0.25, c[2] * 0.9, time);
    { const m = new T.Matrix4().set(B.x[0], B.y[0], B.z[0], B.p[0], B.x[1], B.y[1], B.z[1], B.p[1], B.x[2], B.y[2], B.z[2], B.p[2], 0, 0, 0, 1); BU.uShip.value.copy(m).invert(); }
    (H.hulls || []).forEach((hh, i) => { if (i > 1) return; BU.uHullC.value[i].set(hh[0], hh[1], hh[2], 0); BU.uHullR.value[i].set(hh[3], hh[4], hh[5], 1); });
    // its own lights in the cloud after dark: the town's warm glow under it and the red of its beacons as their shades come round
    const night = LR.wx.lampsOn || 0, gl = BU.uGl.value, glc = BU.uGlC.value; for (let i = 0; i < 3; i++) glc[i].w = 0;
    if (H.glow) { const p = apply(B, H.glow); gl[0].set(p[0], p[1], p[2], 80); glc[0].set(1.0, 0.55, 0.22, 0.01 + 0.07 * night); }      // (a soft warm bloom, not a lamp: between the strokes the storm stays near black)
    // the searchlight's cone (the host's beam lamp named in host.search), lit with the lamps
    BU.uSd.value.w = 0; LR.searchBeam = { p: [0, 0, 0], dir: [0, -1, 0], angle: 0, i: 0 }; if (H.search) { const f = u.pose.W[H.search.bone]; if (f) { const p = apply(f, H.search.at), d = [f.x[0] * H.search.dir[0] + f.y[0] * H.search.dir[1] + f.z[0] * H.search.dir[2], f.x[1] * H.search.dir[0] + f.y[1] * H.search.dir[1] + f.z[1] * H.search.dir[2], f.x[2] * H.search.dir[0] + f.y[2] * H.search.dir[1] + f.z[2] * H.search.dir[2]];
      BU.uSp.value.set(p[0], p[1], p[2], Math.cos(H.search.cone * Math.PI / 180)); BU.uSd.value.set(d[0], d[1], d[2], 0.03 + 2.2 * night); LR.searchBeam = { p, dir: d, angle: H.search.cone, i: 0.03 + 0.97 * night }; } }
    const toCam = (p) => { const dx = cam.position.x - p[0], dz = cam.position.z - p[2], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
    const blink = (i) => { const f = u.pose.W['shade_' + i]; if (!f) return 1; const p = f.p, d = toCam(p), hx = Math.hypot(f.x[0], f.x[2]) || 1; return 0.06 + 0.94 * LR.sm(0.55, 0.97, (f.x[0] * d[0] + f.x[2] * d[1]) / hx); };
    if (H.beacons) { [0, 1].forEach((bi, j) => { const p = apply(B, H.beacons[bi]); gl[j + 1].set(p[0], p[1], p[2], 35); glc[j + 1].set(1.0, 0.05, 0.02, (0.01 + 0.12 * night) * blink(bi)); });
      // and their lamps (light and halo) pulse with the shades
      for (const l of LR.render.lamps || []) if (l.unit === u && !l.beam && l.color[1] < 0.2 && l.color[0] > 0.9) { let bi = 0, bd = 1e9; H.beacons.forEach((b, i) => { const p = apply(B, b), d = Math.hypot(p[0] - l.p[0], p[1] - l.p[1], p[2] - l.p[2]); if (d < bd) { bd = d; bi = i; } }); l.power *= blink(bi); } }
    // ── the strike ──
    const s = CL.strikeAt(time), U = CL.SU; for (let i = 0; i < NS; i++) U.uSA.value[i].w = 0; for (let i = 0; i < 3; i++) BU.uFl.value[i].w = 0; let used = 0, flash = 0;
    if (s) { const age = time - s.t0, Bc = B, ship = Bc.p, d2e = Math.hypot(ship[0] - cam.position.x, ship[1] - cam.position.y, ship[2] - cam.position.z);
      if (s.t0 !== lastStrike) { lastStrike = s.t0; if (!LR.RENDER) LR.emit('thunder', d2e / 343, [ship[0], ship[1], ship[2]]); }
      const fl = BU.uFl.value; let nf = 0; const lamp = (p, I) => { LR.render.lamps = LR.render.lamps || []; LR.render.lamps.push({ p, d: [0, 1, 0], color: [0.75, 0.82, 1.0], power: I * 26000, cone: 0, range: 260, beam: false, unit: u, arc: true, spill: 1 }); };
      if (s.kind === 'cloud') {
        // flashes inside the bank; the one marked to reveal goes behind the hull as the eye sees it, so the hull stands black in it
        for (const p of s.pulses) { const I = pulseI(p, age, s.seed); if (I <= 0.01 || nf >= 3) continue; let P;
          if (p.reveal) { const e = [ship[0] - cam.position.x, ship[1] - cam.position.y, ship[2] - cam.position.z], l = Math.hypot(...e) || 1, bx = [Bc.x[0] * p.along, Bc.x[1] * p.along, Bc.x[2] * p.along], back = 85 + 30 * p.at[0];      /* (behind the hull as seen, 60–120 m, a little above, walking along it) */
            P = [ship[0] + bx[0] + (e[0] / l) * back, ship[1] + bx[1] + 18 + p.at[1] * 14, ship[2] + bx[2] + (e[2] / l) * back]; }
          else P = [c[0] + p.at[0] * rr[0] * 0.9, B.p[1] + 10 + p.at[1] * 60, c[2] + p.at[2] * rr[2] * 0.9];
          fl[nf++].set(P[0], P[1], P[2], I * (p.reveal ? 4.2 : 3.0)); lamp(P, I * 0.8); flash = Math.max(flash, I); } }
      else { // a stroke: from high in the bank to a rod (or from the trailing wire to the ground), restriking, then the charge crawls down
        let I = 0; for (const k of s.strokes) I = Math.max(I, strokeI(age - k.t) * k.I); const rod = H.rods[s.rod % H.rods.length];
        let A, Bp; if (s.kind === 'rod') { Bp = apply(Bc, rod); A = [Bp[0] + s.top[0], Bp[1] + s.top[1], Bp[2] + s.top[2]]; }
        else { const f = H.trail && u.pose.W[H.trail.bone]; A = f ? apply(f, H.trail.at) : apply(Bc, [0, -40, 0]); Bp = [A[0] + s.ground[0], LR.land.h(A[0] + s.ground[0], A[2] + s.ground[2]), A[2] + s.ground[2]]; }
        const glowI = I > 0.02 ? I : age < s.strokes[s.strokes.length - 1].t + 0.3 ? 0.08 : 0;
        if (glowI > 0) { const k = U.uSA.value[used], sd = s.seed * 3 + Math.min(s.strokes.length - 1, Math.floor(age / 0.08)) * 17; const M = lerp3(A, Bp, 0.5); M[0] += (h1(s.seed, 81) - 0.5) * 20; M[2] += (h1(s.seed, 82) - 0.5) * 20;
          k.set(A[0], A[1], A[2], glowI * 1.4); U.uSB.value[used].set(Bp[0], Bp[1], Bp[2], sd % 997); U.uSM.value[used].set(M[0], M[1], M[2], 0.075); U.uSC.value[used].set(s.kind === 'ground' ? NBR : 4 + Math.floor(h1(s.seed, 83) * 2), s.kind === 'ground' ? 1.1 : 0.9, s.kind === 'ground' ? 0.7 : 0.35, 0); used++;      /* (thick where it leaves the bank or the wire, thin where it lands; a discharge forks all the way down) */
          if (I > 0.05) { let top = s.kind === 'rod' ? lerp3(A, Bp, 0.25) : apply(Bc, [0, -10, 0]);
            if (s.kind === 'rod') { const e = [ship[0] - cam.position.x, 0, ship[2] - cam.position.z], l = Math.hypot(e[0], e[2]) || 1; top = [top[0] + (e[0] / l) * 75, top[1], top[2] + (e[2] / l) * 75]; }      /* (the channel's glow in the bank lies behind the hull as seen: the hull stands black against it) */
            fl[nf++].set(top[0], top[1], top[2], I * 3.0); lamp(lerp3(A, Bp, 0.6), I * (s.kind === 'rod' ? 0.45 : 1)); flash = Math.max(flash, I); } }
        // the charge running down the conductors (a rod strike) or up the wire (a discharge): short arcs travelling along them
        if (age < s.crawl + 0.15) { const wires = s.kind === 'rod' ? H.wires.map((w) => w.map((p) => apply(Bc, p))) : [];
          let path = null; if (s.kind === 'rod') { const sp = wires[0], dsc = wires[s.side < 0 ? 1 : 2], ri = sp.reduce((bi, p, i) => (Math.abs(p[0] - Bp[0]) < Math.abs(sp[bi][0] - Bp[0]) ? i : bi), 0), ji = sp.reduce((bi, p, i) => (Math.abs(p[0] - dsc[0][0]) < Math.abs(sp[bi][0] - dsc[0][0]) ? i : bi), 0);
              const run = ri <= ji ? sp.slice(ri, ji + 1) : sp.slice(ji, ri + 1).reverse(); path = [Bp, ...run, ...dsc]; }
            else { const f = u.pose.W; path = [A, apply(f[H.trail.bone], [0, 0, 0]), apply(f[H.trail.bone.replace(/\d+$/, '1')], [0, 0, 0]), apply(f[H.trail.bone.replace(/\d+$/, '0')], [0, 0, 0])]; }
          for (let j = 0; j < 4 && used < NS; j++) { const f0 = (age / s.crawl) * 1.1 - j * 0.09, f1 = f0 + 0.05 + 0.04 * h1(s.seed + j, 91); if (f1 < 0 || f0 > 1) continue; const a = along(path, f0), b = along(path, f1), m = lerp3(a, b, 0.5), off = 0.6 + 1.4 * h1(Math.floor(age * 30) + j, s.seed);
            m[1] += off * 0.6; m[0] += (h1(Math.floor(age * 30), j + 5) - 0.5) * off; const Ia = (0.5 + 0.5 * h1(Math.floor(age * 48), j + 11)) * (1 - LR.sm(0.7, 1, f0)) * 0.7;
            U.uSA.value[used].set(a[0], a[1], a[2], Ia); U.uSB.value[used].set(b[0], b[1], b[2], (Math.floor(age * 30) * 7 + j * 13 + s.seed) % 997); U.uSM.value[used].set(m[0], m[1], m[2], 0.16); U.uSC.value[used].set(1, 0.25, 0, 1); used++;
            if (j === 0) lamp(b, 0.4 * Ia); } } }      // (the crawl bright enough to light the rods and the hull's flank it runs down)
      // the whole scene lit by it, by how near the eye is
      if (flash > 0) { const k = flash * (s.kind === 'cloud' ? 0.16 : s.kind === 'rod' ? 0.12 + 0.18 * Math.exp(-d2e / 600) : 0.25 + 0.4 * Math.exp(-d2e / 600));      /* (a flash inside the cloud lights the land only through it: the hull stays dark against its glow) */ LR.wx.flash = Math.max(LR.RENDER ? 0 : LR.wx.flash, k * 0.85); LR.U.uWx2.value.w = Math.max(LR.U.uWx2.value.w, k * 0.85); } }
    BU.uFI.value.x = 0; { let bi = -1, bw = 0; for (let i = 0; i < 3; i++) if (BU.uFl.value[i].w > bw) { bw = BU.uFl.value[i].w; bi = i; }
      if (bi > 0) { const a = BU.uFl.value[0].clone(); BU.uFl.value[0].copy(BU.uFl.value[bi]); BU.uFl.value[bi].copy(a); }
      LR.flashLight = bw > 0 ? { p: [BU.uFl.value[0].x, BU.uFl.value[0].y, BU.uFl.value[0].z], i: Math.min(1.5, bw / 3.2) } : { p: [0, 0, 0], i: 0 };
      if (bw > 0 && u.shadows && u.shadows[1]) { if (!CL.fdMesh || CL.fdMesh.userData.u !== u) { if (CL.fdMesh) CL.fdScene.remove(CL.fdMesh); CL.fdMesh = new T.Mesh(u.shadows[1].geometry, u.shadows[1].material); CL.fdMesh.frustumCulled = false; CL.fdMesh.matrixAutoUpdate = false; CL.fdMesh.userData.u = u; CL.fdScene.add(CL.fdMesh); }
        const F = BU.uFl.value[0], C = CL.fdCam, dd = Math.hypot(F.x - B.p[0], F.y - B.p[1], F.z - B.p[2]); C.position.set(F.x, F.y, F.z); C.up.set(0, 1, 0); C.lookAt(B.p[0], B.p[1] - 10, B.p[2]); C.fov = Math.min(150, (2 * Math.atan(80 / Math.max(10, dd)) * 180) / Math.PI); C.near = Math.max(1, dd - 90); C.far = dd + 400; C.updateProjectionMatrix(); C.updateMatrixWorld();
        BU.uFVP.value.multiplyMatrices(C.projectionMatrix, C.matrixWorldInverse); BU.uFI.value.set(1, 1 / 384, 0, 0); } }
    BU.uClr.value.set(B.p[0], B.p[1] - 6, B.p[2], flash > 0.02 || (s && s.kind === 'cloud') ? 0.75 : 0);
    BU.uFJn.value = Math.max(LR.qn('cloudsubs', 1), flash > 0.02 ? 3 : 1);      // (from the first flash of a burst to its end)
    CL.boltMesh.visible = used > 0; CL.strike = s;
  };
  LR.on('init', () => CL.init(), 63);
}
