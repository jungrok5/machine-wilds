// machine-wilds · 55_water — still and running water drawn after the lit world: it bends what is under it, takes the
// colour of its depth, mirrors the sky, glints in the sun, rings in the rain and freezes over in winter.
// LR.water.pond(level, [x0, z0, x1, z1]) · LR.water.stream([[x, z, y], …], width) · LR.water.disc(x, y, z, r)
{
  const T = THREE;
  const WA = (LR.water = { parts: [], tris: 0, color: [0.010, 0.030, 0.026], clarity: 1.5 });
  const put = (P, F, I, pts, flow) => { const b = P.length / 3; for (const p of pts) { P.push(p[0], p[1], p[2]); F.push(flow ? p[3] : 0, flow ? p[4] : 0, flow ? 1 : 0); } return b; };
  WA.pond = (level, rect) => { const [x0, z0, x1, z1] = rect; WA.parts.push({ kind: 'pond', level, rect }); return level; };
  // a ribbon following the stream: water level given per point; u across (−1..1), v metres along
  WA.stream = (pts, width, o = {}) => { WA.parts.push({ kind: 'stream', pts, width, speed: o.speed || 1.1 }); LR.world.sounds.push(...pts.filter((p, i) => i % (o.soundEvery || 4) === 1).map((p) => ({ x: p[0], y: p[2], z: p[1], kind: 'stream', r: 24, gain: 0.8 }))); };
  WA.disc = (x, y, z, r) => { WA.parts.push({ kind: 'disc', x, y, z, r }); };
  // water level at a point (for the walker and for sounds): the highest water surface above the bed there, or −∞
  // (asked several times a frame, by the walker, its splashes and every foot: a stream's box is looked at before its bends)
  const boxOf = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p.pts) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } const w = p.width * 0.75; return (p.box = [a - w, b - w, c + w, d + w]); };
  WA.levelAt = (x, z) => { let best = -1e9; for (let k = 0; k < WA.parts.length; k++) { const p = WA.parts[k];
    if (p.kind === 'pond') { const r = p.rect, m = p.pool; if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3] && p.level > best && (!m || m.on[Math.round((z - m.z0) / m.q) * m.w + Math.round((x - m.x0) / m.q)])) best = p.level; }
    else if (p.kind === 'stream') { const y = WA.streamAt(p, x, z); if (y > best) best = y; } } return best; };
  WA.streamAt = (p, x, z) => { let best = -1e9; const r = p.box || boxOf(p), P = p.pts, w = p.width * 0.75; if (x < r[0] || z < r[1] || x > r[2] || z > r[3]) return best;
    for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1]; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t;
      if (ex * ex + ez * ez < w * w) { let y = a[2] + (b[2] - a[2]) * t; if (p.rows) { const s = p.rows.seg[i], f = t * s[1], n = Math.min(Math.floor(f), s[1] - 1), R = p.rows; y = R[s[0] + n].y + (R[s[0] + n + 1].y - R[s[0] + n].y) * (f - n); } if (y > best) best = y; } } return best; };

  // A pond is given as a level and a rectangle, but water lies only where the ground holds it: from the deepest point of the rectangle
  // outwards over ground below the level, and no further than where a brook takes it down.  Ground that is lower still but beyond the rim (a
  // valley side) is dry: a sheet drawn there hangs in the air, and `levelAt` would have the walker wade through a wood.  `on`: 1 water, 2 the
  // bank round it (BANK metres of ground above the level, whose wet band is drawn from the sheet).  Called once the land's heights are final.
  const BANK = 3;
  // A stream's levels are given at its bends, but between them the land may lie lower than the straight line from one to the next, or fall
  // away beyond a bank: there the ribbon hung over the slope.  Each row of it is looked at across: its level comes down under the lower of its
  // two banks (never under its bed), and its edge stops at the bank's crest.  rows: [{ x, z, y, tx, tz, a, b }] a, b: how far it reaches left and right
  const across = (p) => { const L = LR.land, hw = p.width / 2 + 2.4, rows = [], seg = []; for (let i = 0; i < p.pts.length - 1; i++) { const a = p.pts[i], c = p.pts[i + 1], A0 = p.pts[Math.max(i - 1, 0)], D = p.pts[Math.min(i + 2, p.pts.length - 1)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 2)); seg.push([rows.length, n]);      // (finely, so the ribbon follows its bends)
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; const cr = (q) => 0.5 * (2 * a[q] + (-A0[q] + c[q]) * t + (2 * A0[q] - 5 * a[q] + 4 * c[q] - D[q]) * t2 + (-A0[q] + 3 * a[q] - 3 * c[q] + D[q]) * t3); rows.push({ x: cr(0), z: cr(1), y: a[2] + (c[2] - a[2]) * t }); } } { const e = p.pts[p.pts.length - 1]; rows.push({ x: e[0], z: e[1], y: e[2] }); }
    rows.forEach((q, i) => { const nx = rows[Math.min(i + 1, rows.length - 1)], pv = rows[Math.max(i - 1, 0)], tx = nx.x - pv.x, tz = nx.z - pv.z, l = Math.hypot(tx, tz) || 1; q.tx = tx / l; q.tz = tz / l; });
    const STEP = 0.35, N = Math.floor(hw / STEP), g = (q, s) => L.h(q.x - q.tz * s, q.z + q.tx * s);
    const want = rows.map((q) => { let bed = 1e9, lo = -1e9, hi = -1e9; for (let k = -N; k <= N; k++) { const s = k * STEP, h = g(q, s); if (Math.abs(s) < p.width * 0.3) bed = Math.min(bed, h); if (s <= -p.width * 0.2) lo = Math.max(lo, h); if (s >= p.width * 0.2) hi = Math.max(hi, h); } return Math.max(Math.min(q.y, Math.min(lo, hi) - 0.05), bed + 0.1); });
    rows.forEach((q, i) => { let sum = 0, w = 0; for (let k = -2; k <= 2; k++) { const v = want[i + k]; if (v === undefined) continue; sum += v * (3 - Math.abs(k)); w += 3 - Math.abs(k); } q.y = Math.min(q.y, sum / w, want[i] + 0.05); });
    for (const q of rows) for (const [side, key] of [[-1, 'a'], [1, 'b']]) { let bank = false, reach = hw; for (let k = 1; k <= N; k++) { const h = g(q, side * k * STEP); if (h >= q.y) bank = true; else if (bank) { reach = (k - 1) * STEP; break; } } q[key] = reach; }
    rows.seg = seg; p.rows = rows; };
  WA.settle = () => { const L = LR.land, q = L.res; for (const p of WA.parts) if (p.kind === 'stream') across(p);
    for (const p of WA.parts) { if (p.kind !== 'pond') continue; const [x0, z0, x1, z1] = p.rect, w = Math.round((x1 - x0) / q) + 1, h = Math.round((z1 - z0) / q) + 1, on = new Uint8Array(w * h), H = new Float32Array(w * h); let low = 0;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; H[k] = L.h(x0 + i * q, z0 + j * q); if (H[k] < H[low]) low = k; }
      const mid = Math.round((h - 1) / 2) * w + Math.round((w - 1) / 2); if (H[mid] < p.level) low = mid;      // (the middle, when it is under water: the lowest ground may be the valley beyond the rim)
      const runs = WA.parts.filter((s) => s.kind === 'stream'), taken = (k) => { const x = x0 + (k % w) * q, z = z0 + Math.floor(k / w) * q; for (const s of runs) { const y = WA.streamAt(s, x, z); if (y > -1e8 && y < p.level - 0.06) return true; } return false; };
      if (H[low] < p.level) { on[low] = 1; const Q = [low]; while (Q.length) { const k = Q.pop(), i = k % w, j = (k - i) / w; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= w || v >= h) continue; const n = v * w + u; if (on[n] || H[n] >= p.level || taken(n)) continue; on[n] = 1; Q.push(n); } } }
      let edge = []; for (let k = 0; k < on.length; k++) if (on[k]) edge.push(k);
      for (let s = 0; s < BANK / q; s++) { const next = []; for (const k of edge) { const i = k % w, j = (k - i) / w; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= w || v >= h) continue; const n = v * w + u; if (on[n] || H[n] < p.level) continue; on[n] = 2; next.push(n); } } edge = next; }
      p.pool = { on, w, h, q, x0, z0 }; } };

  const VS = `//#include head
in vec3 position; in vec3 flow; uniform mat4 projectionMatrix, viewMatrix; out vec3 vWorld; out vec3 vFlow;
void main(){ vWorld = position; vFlow = flow; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
  const FS = `//#include head
//#include hash
//#include pack
//#include frame
//#include shadow
//#include shadowfast
//#include air
//#include sky
in vec3 vWorld; in vec3 vFlow; out vec4 o;
uniform sampler2D tDepth, tCopy; uniform mediump sampler2DArray uMatB; uniform float uEnvMips; uniform vec3 uWaterCol; uniform float uClarity;
uniform sampler2D uTopo; uniform vec4 uTopoRect;
#ifdef RIPPLE
//#include ripple
#endif
vec2 wn(vec2 uv){ return texture(uMatB, vec3(uv, float(WAVES_LAYER))).xy * 2.0 - 1.0; }
vec2 rippleLayer(vec2 p, float t){ vec2 ip = floor(p), fp = fract(p), acc = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 oo = vec2(float(i), float(j)); vec3 r = hash32(ip + oo); vec2 c = oo + r.xy - fp; float d = length(c), tt = fract(t * (0.7 + r.z * 0.6) + r.z * 7.0);
    float ring = sin(46.0 * (d - tt * 0.8)) * smoothstep(0.0, 0.08, tt) * (1.0 - tt) * (1.0 - tt) * smoothstep(0.11, 0.0, abs(d - tt * 0.8)); acc += c / max(d, 1e-4) * ring; }
  return acc; }
void main(){
  vec2 suv = gl_FragCoord.xy * uRes.zw; float dS = textureLod(tDepth, suv, 0.0).r, zS = viewZ(dS), zW = viewZ(gl_FragCoord.z);
  float en = texture(uNoise, vWorld.xz * 0.43 + 0.13).r * 0.6 + texture(uNoise, vWorld.xz * 1.7).g * 0.4;
  if (gl_FragCoord.z > dS) {      // the bank, in front of the water that goes on under it: how high it stands over the water says how wet it is —
    // a dark band a stride or two wide, frayed, not a dry shore cut off by a line
    // (land well under the level is no bank: it is a slope between the eye and a pool that lies higher, and painted wet it hung in the wood as a black slab)
    vec3 g = uCamPos + (vWorld - uCamPos) * (zS / max(zW, 1e-3)); float up = g.y - vWorld.y, reach = (0.05 + 0.17 * en) * (vFlow.z > 0.5 ? 1.0 : 0.8), wet = smoothstep(reach, reach * 0.25, up) * smoothstep(-0.16, -0.06, up) * (1.0 - smoothstep(0.3, 0.7, uWx.z)) * smoothstep(90.0, 60.0, zS);
    if (wet < 0.004) discard; vec3 dry = textureLod(tCopy, suv, 0.0).rgb; float l = dot(dry, vec3(0.3, 0.6, 0.1)); vec3 bank = mix(dry, max(mix(vec3(l), dry, 1.22), 0.0) * SHORE_WET, wet); float k = mix(1.0, SHORE_WET, wet) * 0.98; o = vec4(max(bank - dry * k, vec3(0.0)), 1.0 - k); return; }      // (a hair under the level by rounding is wet too: left out, it was a dry line)
  float thick = max(zS - zW, 0.0);
  vec3 Vv = uCamPos - vWorld; float dist = length(Vv); vec3 V = Vv / dist;
  // waves: two layers crossing; a stream's layers run with its current
  vec2 n2;
  if (vFlow.z > 0.5) { float sp = uTime * 0.12; vec2 uv = vec2(vFlow.x * 1.3, vFlow.y * 0.22); n2 = wn(uv + vec2(0.03 * sin(uTime * 0.7), -sp * 1.7)) * 0.9 + wn(uv * 2.3 + vec2(0.4, -sp * 3.1)) * 0.7; n2 = n2.x * vec2(1.0, 0.0) + n2.y * vec2(0.0, 1.0); }
  else { float w = 0.4 + uWind.z; n2 = (wn(vWorld.xz * 0.17 + uWind.xy * uTime * 0.035 * w) + wn(vWorld.xz * 0.43 - uWind.yx * uTime * 0.05 * w + 0.3) * 0.7) * (0.25 + 0.6 * uWind.z); }
  float open = 1.0; { vec2 tuv = (vWorld.xz - uTopoRect.xy) * uTopoRect.zw; float th = textureLod(uTopo, tuv, 0.0).r; open = smoothstep(1.1, 0.25, th - vWorld.y); }
  if (uWx2.x > 0.02) { vec3 up = vec3(0.0, 1.0, 0.0); float k1 = rippleKeep(vWorld, up, 0.053), k2 = rippleKeep(vWorld, up, 0.029); if (k1 > 0.0) n2 += (rippleLayer(vWorld.xz * 2.6, uTime * 1.1) * k1 + rippleLayer(vWorld.xz * 4.7 + 5.0, uTime * 1.4) * k2) * 0.5 * uWx2.x * open; }
#ifdef RIPPLE
  n2 -= rippleSlope(vWorld.xz) * (RIP_GAIN / 0.35);      // what went into it: its rings and wakes (56_ripples)
#endif
  float ice = smoothstep(0.62, 0.92, uWx.w) * (vFlow.z > 0.5 ? 0.55 : 1.0);
  n2 *= 1.0 - ice * 0.93;
  vec3 N = normalize(vec3(n2.x * 0.35, 1.0, n2.y * 0.35));
  float NoV = max(dot(N, V), 0.02);
  // what is under it, bent
  vec2 off = N.xz * 0.045 * sat(thick * 1.5) / max(zW * 0.12, 0.5);
  float dR = textureLod(tDepth, suv + off, 0.0).r; if (viewZ(dR) < zW) off = vec2(0.0); else thick = max(viewZ(dR) - zW, 0.0);
  vec3 under = textureLod(tCopy, suv + off, 0.0).rgb;
  float sh = shadowFast(vWorld + vec3(0.0, 0.05, 0.0)) * cloudShadow(vWorld);
  vec3 skyUp = envAt(vec3(0.0, 1.0, 0.0), uEnvMips - 1.0);
  vec3 body = uWaterCol * (uSunCol * (0.25 + 0.75 * sh) * max(uSunDir.y, 0.1) + skyUp * 1.6);
  float path = thick / max(NoV, 0.25);
  bool brook = vFlow.z > 0.5; if (brook) body *= vec3(1.05, 0.46, 0.22); else body *= vec3(1.15, 0.62, 0.42);      // (a wood's brook is steeped in leaves: clear and brown like weak tea over its own stones; greener than that it was mint milk; and a tarn in a bog is peat-dark: from the air it was a swimming pool)
  vec3 ext = exp(-path * (brook ? vec3(0.52, 0.47, 0.80) : vec3(0.95, 0.40, 0.46)) / max(uClarity * (vFlow.z > 0.5 ? 1.0 : 0.36), 0.05));      // still water is murkier than a running brook
  vec3 col = under * ext + body * (1.0 - ext);
  // the sky in it, and the sun
  vec3 Rr = reflect(-V, N); Rr.y = abs(Rr.y);
  vec3 refl = envAt(Rr, 0.6);
#if SSR_STEPS > 0
  { // what stands over the water, mirrored: the reflected ray marched through the depth buffer (trees, houses, the bridge);
    // steps grow with distance, a per-pixel offset turns the banding into grain the temporal resolve removes
    vec3 rd = normalize(vec3(Rr.x, max(Rr.y, 0.03), Rr.z)); float jit = hash12(gl_FragCoord.xy + fract(uTime * 7.31) * 113.0);
    float t = (0.22 + 0.02 * dist) * (1.0 + 0.35 * jit), tp = 0.0, hit = 0.0; vec3 q = vec3(0.0);
    for (int i = 0; i < SSR_STEPS; i++) {
      vec4 c = uViewProj * vec4(vWorld + rd * t, 1.0); if (c.w <= 0.0) break;
      q = c.xyz / c.w * 0.5 + 0.5; if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0 || q.z >= 1.0) break;
      float zs = viewZ(textureLod(tDepth, q.xy, 0.0).r), zr = viewZ(q.z);
      if (zr > zs && zr - zs < 0.8 + 0.55 * t) { hit = 1.0; break; }
      tp = t; t *= SSR_GROW;
    }
    if (hit > 0.0) {
      float a = tp, b = t;
      for (int j = 0; j < 5; j++) { float m = 0.5 * (a + b); vec4 c = uViewProj * vec4(vWorld + rd * m, 1.0); vec3 q2 = c.xyz / c.w * 0.5 + 0.5; if (viewZ(q2.z) > viewZ(textureLod(tDepth, q2.xy, 0.0).r)) { b = m; q = q2; } else a = m; }
      vec2 e = min(q.xy, 1.0 - q.xy); float k = smoothstep(0.0, 0.07, min(e.x, e.y)) * (1.0 - ice * 0.75);
      refl = mix(refl, min(textureLod(tCopy, q.xy, 0.0).rgb, vec3(24.0)), k);
    }
  }
#endif
  float fr = 0.02 + 0.98 * pow(1.0 - NoV, 5.0);
  vec3 H = normalize(uSunDir + V); float nh = sat(dot(N, H)), a2 = 0.0016 + 0.02 * uWx2.x, dd = nh * nh * (a2 - 1.0) + 1.0;
  vec3 glint = uSunCol * min(a2 / (dd * dd), 900.0) * 0.02 * sh * fr * 8.0;
  col = mix(col, refl, fr) + glint;
  // foam where it is shallow and where it runs: scraps of it along the bank, torn by the noise and carried down, never a band
  // (a white rim half a metre wide made the brook a slab of pale stone); and at its very edge the water is a wet bank
  float fn = texture(uNoise, vWorld.xz * 0.9 + uTime * 0.03).r, fm = texture(uNoise, vFlow.z > 0.5 ? vec2(vFlow.x * 2.3 + 0.2, vFlow.y * 0.31 - uTime * 0.05) : vWorld.xz * 0.53 + 0.7).b, shore = smoothstep(vFlow.z > 0.5 ? 0.05 : 0.04, 0.0, abs(thick - 0.02) - fn * 0.02);
  float in0, down0; { float down = thick * max(NoV, 0.06), l = dot(under, vec3(0.3, 0.6, 0.1)); down0 = down; vec3 film = max(mix(vec3(l), under, 1.22), 0.0) * SHORE_WET;      // (the bank's own wet colour: no step where the two meet)
    in0 = smoothstep(0.0, 1.0, (down - 0.035 * en) / (0.03 + 0.10 * en)); col = mix(film, col, in0); }      // (a film over the stones first, then water. Told by how deep it is, not how far the eye looks through it: along the shore that was two centimetres, and a line)
  float foam = shore * in0 * smoothstep(0.62, 0.85, fm + (fn - 0.5) * 0.35) * smoothstep(0.5, 0.66, texture(uNoise, vWorld.xz * 6.1 + vec2(uTime * 0.02, 0.0)).b) * (vFlow.z > 0.5 ? 0.1 : 0.08);      // (scum in crumbs: joined up it drew a chalk line round the water)
  if (vFlow.z > 0.5) foam += smoothstep(0.6, 0.85, texture(uNoise, vec2(vFlow.x * 1.9, vFlow.y * 0.13 - uTime * 0.11)).g) * smoothstep(0.35, 0.7, fn) * smoothstep(0.50, 0.62, texture(uNoise, vec2(vFlow.x * 7.0, vFlow.y * 1.3 - uTime * 0.6)).r * 0.6 + texture(uNoise, vWorld.xz * 5.3 - uTime * 0.05).b * 0.4) * smoothstep(0.5, 0.15, thick) * 0.35 * (1.0 - abs(vFlow.x));      // (broken water, where it runs thin over the stones, in flecks: as whole patches of the noise it was pale blobs)
  col = mix(col, (uSunCol * (0.3 + 0.7 * sh) * 0.3 + skyUp * 0.9), sat(foam) * 0.8 * (1.0 - ice));
  // ice: a pale sheet with cracks, snow lying on it
  if (ice > 0.0) {
    float crack = smoothstep(0.03, 0.0, abs(texture(uNoise, vWorld.xz * 0.11).r - 0.5)) + smoothstep(0.02, 0.0, abs(texture(uNoise, vWorld.xz * 0.37 + 0.2).g - 0.5)) * 0.6;
    vec3 ia = mix(vec3(0.42, 0.55, 0.60), vec3(0.78, 0.86, 0.90), texture(uNoise, vWorld.xz * 0.06).b) ; ia = mix(ia, vec3(0.9, 0.95, 1.0), sat(crack) * 0.6);
    float snowOn = smoothstep(0.3, 0.8, uWx.z * open + texture(uNoise, vWorld.xz * 0.23).a * 0.4 - 0.2);
    ia = mix(ia, vec3(0.90, 0.93, 0.97), snowOn);
    vec3 lit = ia * (uSunCol * sat(uSunDir.y) * sh + skyUp * 1.5);
    vec3 icecol = mix(col * 0.55 + lit * 0.45, lit, 0.35 + 0.65 * snowOn) + refl * fr * (1.0 - snowOn) * 0.6 + glint * 0.3 * (1.0 - snowOn);
    col = mix(col, icecol, ice);
  }
  // air between the eye and the water
  // the copy it reads the bed from is half the picture's size: where the bed shows as it lies (a film, the first hand's depth of water) the picture
  // itself is kept, dimmed, and only the difference is laid over it, so the stones stay as sharp as those on the bank
  float keep = mix(SHORE_WET * 0.95, 0.9 * min(min(ext.r, ext.g), ext.b) * (1.0 - fr) * smoothstep(0.35, 0.05, down0), in0) * (1.0 - ice) * (1.0 - sat(foam) * 0.8);
  float od = fogDepth(uCamPos, -V, dist), Tf = exp(-od); col = col * Tf + envAt(normalize(vec3(-V.x, 0.1, -V.z)), 2.5) * (1.0 - Tf);
  col += uWx2.w * vec3(0.5, 0.6, 0.9) * 1.5 * fr;
  keep *= Tf; o = vec4(max(col - keep * textureLod(tCopy, suv, 0.0).rgb, vec3(0.0)), 1.0 - keep);
}`;
  WA.build = () => {
    if (!WA.parts.length || LR.off.has('water')) return;
    const P = [], F = [], I = [], L = LR.land;
    for (const p of WA.parts) {
      if (p.kind === 'pond') { if (!p.pool) WA.settle(); const { on, w, h, q, x0, z0 } = p.pool, id = new Map();      // metre squares over the water and its bank, none beyond
        const at = (i, j) => { i = Math.min(i, w - 1); j = Math.min(j, h - 1); const k = j * w + i; let v = id.get(k); if (v === undefined) { v = P.length / 3; P.push(x0 + i * q, p.level, z0 + j * q); F.push(0, 0, 0); id.set(k, v); } return v; };
        for (let j = 0; j < h - 1; j += 2) for (let i = 0; i < w - 1; i += 2) { let all = true; for (let v = j; v <= Math.min(j + 2, h - 1) && all; v++) for (let u = i; u <= Math.min(i + 2, w - 1); u++) if (!on[v * w + u]) { all = false; break; } if (!all) continue; const a = at(i, j), b = at(i + 2, j), c = at(i, j + 2), d = at(i + 2, j + 2); I.push(a, c, b, b, c, d); } }
      else if (p.kind === 'disc') { const n = 20, b = P.length / 3; P.push(p.x, p.y, p.z); F.push(0, 0, 0); for (let i = 0; i <= n; i++) { const a = (i / n) * LR.TAU; P.push(p.x + Math.cos(a) * p.r, p.y, p.z + Math.sin(a) * p.r); F.push(0, 0, 0); } for (let i = 0; i < n; i++) I.push(b, b + i + 2, b + i + 1); }
      else { if (!p.rows) across(p); const fine = p.rows, b = P.length / 3, hw = p.width / 2 + 2.4, cols = 6; let dist = 0;      // (under the banks too: their wet band is drawn from there)
        for (let i = 0; i < fine.length; i++) { const q = fine[i]; if (i > 0) dist += Math.hypot(q.x - fine[i - 1].x, q.z - fine[i - 1].z);
          for (let k = 0; k <= cols; k++) { const u = (k / cols) * 2 - 1, o = u * (u < 0 ? q.a : q.b); P.push(q.x - q.tz * o, q.y, q.z + q.tx * o); F.push(o / hw, dist, 1); } }
        for (let i = 0; i < fine.length - 1; i++) for (let k = 0; k < cols; k++) { const a = b + i * (cols + 1) + k; I.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('flow', new T.BufferAttribute(new Float32Array(F), 3)); g.setIndex(I); g.computeBoundingSphere();
    const rip = LR.ripplesWanted && LR.ripplesWanted();
    const R = LR.render, mat = LR.material({ vertexShader: VS, fragmentShader: FS, side: T.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, defines: Object.assign({ SHORE_WET: '0.52', WAVES_LAYER: LR.mat.L('waves'), SSR_STEPS: LR.off.has('ssr') ? 0 : LR.gpu.tier.ssr | 0, SSR_GROW: (1 + 5.8 / Math.max(LR.gpu.tier.ssr, 6)).toFixed(3) }, rip ? LR.ripples.DEFS : {}),
      uniforms: Object.assign(LR.uni(R.FRAME + ' uFogCol uFog uSunDir uSunCol uSkyAmb uGroundAmb uCloud uCloudOff uShadowMap uShadowMat uShadowInfo uShadowTexel uMatB uTopo uTopoRect' + (rip ? ' uRipple uRipRect' : '')), LR.sky.U, { tDepth: R.U.tDepth, tCopy: R.U.tCopy, uEnvMips: R.U.uEnvMips, uWaterCol: { value: new T.Vector3(...WA.color) }, uClarity: { value: WA.clarity } }) });
    const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = true; m.renderOrder = -10; m.name = 'water'; LR.world.forward.add(m); WA.mesh = m; WA.tris = I.length / 3;
  };
  LR.on('built', () => WA.build(), 20);
}
