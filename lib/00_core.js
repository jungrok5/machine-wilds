// machine-wilds · 00_core — the namespace, numbers, seeded randomness, CPU noise, tracks, hooks, URL options.
// Sources are plain scripts joined in name order inside one module: everything hangs off LR.
const LR = { VERSION: '1.0', THREE };
{
  const q = new URLSearchParams(location.search);
  LR.q = (k, d) => (q.has(k) ? q.get(k) : d);
  LR.ASSETS = typeof REALM_ASSETS !== 'undefined' ? REALM_ASSETS : null;       // assets/manifest.json: what fetch-assets.mjs downloaded
  LR.qn = (k, d) => (q.has(k) && q.get(k) !== '' && isFinite(+q.get(k)) ? +q.get(k) : d);
  LR.RENDER = q.get('render') === '1';                                   // still mode: no clock, frames on request
  LR.off = new Set((q.get('off') || '').split(',').filter(Boolean));     // ?off=ao,gi,skyshare,vol,shafts,taa,bloom,grass,shadow,contact,mirror,fx,water,ssr,audio

  LR.TAU = Math.PI * 2;
  LR.clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  LR.hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);      // (Math.hypot guards against numbers no valley has, and leaves garbage behind on every call: what runs each frame uses this)
  LR.sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  LR.lerp = (a, b, t) => a + (b - a) * t;
  LR.sm = (a, b, x) => { const t = LR.sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  LR.remap = (x, a, b, c, d) => c + (d - c) * LR.sat((x - a) / (b - a));
  LR.ease = (t) => t * t * (3 - 2 * t);
  LR.damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
  LR.wrapPi = (a) => { a = (a + Math.PI) % LR.TAU; if (a < 0) a += LR.TAU; return a - Math.PI; };

  // seeded randomness: r() in [0,1), r.range(a,b), r.int(n), r.pick(list), r.sign(), r.gauss(), r.fork(tag)
  const strHash = (s) => { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  LR.rng = (seed = 1) => {
    let a = (typeof seed === 'number' ? seed : strHash(seed)) >>> 0 || 1;
    const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.range = (lo, hi) => lo + (hi - lo) * r();
    r.int = (n) => Math.floor(r() * n);
    r.pick = (l) => l[Math.floor(r() * l.length)];
    r.sign = () => (r() < 0.5 ? -1 : 1);
    r.chance = (p) => r() < p;
    r.gauss = () => (r() + r() + r() + r() - 2) / 2;                      // ~N(0, .29), clipped to ±1
    r.fork = (tag) => LR.rng(strHash(tag + ':' + a));
    return r;
  };
  LR.strHash = strHash;

  // CPU noise (value noise with quintic fade) — used for land, planting, layout.  Not for shaders.
  const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  LR.hash2 = h2;
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  LR.noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi);
    const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;      // 0..1
  };
  LR.fbm = (x, y, oct = 5, gain = 0.5, lac = 2.03) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * LR.noise(x, y); n += a; x = x * lac + 17.3; y = y * lac - 9.1; a *= gain; } return s / n; };
  // gullies down a slope (after Clay John's "Eroded Terrain Noise", the idea of Fewes): in each cell of a jittered grid,
  // stripes across the fall line, blended by distance — so they run downhill; each octave follows the slope the octaves
  // before it made, so gullies branch as they climb.  World units: (x, z) metres, (gx, gz) the slope there (rise per metre),
  // cell the first octave's cell (m), amp its depth (m).  → [height (m, about ±amp·1.5), d/dx, d/dz].  No slope, no gullies.
  LR.erode = (x, z, gx, gz, cell, amp, oct = 3, o = {}) => {
    const S = o.stripes || 1.25, B = o.branch === undefined ? 1.2 : o.branch, gain = o.gain || 0.45, TAU = Math.PI * 2; let h = 0, hx = 0, hz = 0, c = cell, A = amp;
    const steep = LR.sat(Math.hypot(gx, gz) * 2.2);
    for (let k = 0; k < oct; k++) {
      const sx = gx + hx * B, sz = gz + hz * B, dx = sz * S, dz = -sx * S;          // across the fall line
      const px = x / c, pz = z / c, ix = Math.floor(px), iz = Math.floor(pz), fx = px - ix, fz = pz - iz; let v = 0, vx = 0, vz = 0, wt = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const qx = fx - i - h2(ix + i, iz + j + 911) * 0.5 - 0.25, qz = fz - j - h2(ix + i + 577, iz + j) * 0.5 - 0.25, w = Math.exp(-(qx * qx + qz * qz) * 2), m = (qx * dx + qz * dz) * TAU;
        wt += w; v += Math.cos(m) * w; const s = -Math.sin(m) * w * TAU / c; vx += s * dx; vz += s * dz; }
      h += A * v / wt * steep; hx += A * vx / wt * steep; hz += A * vz / wt * steep; c *= 0.5; A *= gain; }
    return [h, hx, hz];
  };
  // value noise with its slope: [v (−1..1), dv/dx, dv/dy]
  LR.noised = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fade(fx), v = fade(fy), du = 30 * fx * fx * (fx * (fx - 2) + 1), dv = 30 * fy * fy * (fy * (fy - 2) + 1);
    const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1), k1 = b - a, k2 = c - a, k4 = a - b - c + d;
    return [(a + k1 * u + k2 * v + k4 * u * v) * 2 - 1, 2 * du * (k1 + k4 * v), 2 * dv * (k2 + k4 * u)]; };
  // mountains (after Inigo Quilez's terrain: each octave is damped where the octaves before it are steep, so the slopes stay
  // clean and the detail gathers on the crests and in the valley floors; each octave turned, so no grid).  About −1..1
  LR.range = (x, y, oct = 7) => { let s = 0, b = 0.5, dx = 0, dy = 0;
    for (let i = 0; i < oct; i++) { const n = LR.noised(x, y); dx += n[1]; dy += n[2]; s += b * n[0] / (1 + dx * dx + dy * dy); b *= 0.5; const tx = 1.6 * x - 1.2 * y + 5.2, ty = 1.2 * x + 1.6 * y + 1.7; x = tx; y = ty; }
    return s; };
  LR.ridge = (x, y, oct = 5) => { let s = 0, a = 0.5, n = 0, w = 1; for (let i = 0; i < oct; i++) { let v = 1 - Math.abs(LR.noise(x, y) * 2 - 1); v *= v * w; w = LR.sat(v * 2); s += a * v; n += a; x = x * 2.07 + 5.2; y = y * 2.07 + 1.7; a *= 0.5; } return s / n; };

  // keyframe track: LR.track([[t, v], …]) → f(t); v is a number or an array; smooth between keys
  LR.track = (keys, smooth = true) => (t) => {
    if (t <= keys[0][0]) return keys[0][1]; const L = keys[keys.length - 1]; if (t >= L[0]) return L[1];
    let i = 1; while (keys[i][0] < t) i++; const A = keys[i - 1], B = keys[i]; let u = (t - A[0]) / (B[0] - A[0]); if (smooth) u = LR.ease(u);
    return Array.isArray(A[1]) ? A[1].map((a, k) => a + (B[1][k] - a) * u) : A[1] + (B[1] - A[1]) * u;
  };

  // colour: '#rrggbb' or [r,g,b] 0..1 sRGB → linear [r,g,b]
  LR.rgb = (c) => { if (typeof c === 'string') { const n = parseInt(c.slice(1), 16); c = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; } return c.map((v) => Math.pow(v, 2.2)); };
  LR.mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // hooks: LR.on('frame', fn, order) — lower order runs first.  LR.emit('frame', …)
  const hooks = {};
  // a file from another server, asked for again when it is refused (a busy CDN answers 429 now and then): get(url) resolves to
  // the thing, or to null or throws; the second time jsDelivr's copy of the repository is read from GitHub itself.  One that
  // took long to fail (nothing arrived at all) is not asked for again.
  LR.tries = async (url, get) => { let err = null; for (let i = 0; i < 4; i++) { if (i) await new Promise((r) => setTimeout(r, [0, 700, 2500, 6000][i] * (0.7 + 0.6 * Math.random()))); const t0 = Date.now(), gh = i % 2 === 1 && /^https:\/\/cdn\.jsdelivr\.net\/gh\/([^@]+)@([^/]+)\/(.*)$/.exec(url);
      try { err = null; const v = await get(gh ? `https://raw.githubusercontent.com/${gh[1]}/${gh[2]}/${gh[3]}` : url); if (v) return v; } catch (e) { err = e; } if (!/^https?:/.test(url) || Date.now() - t0 > 35000) break; } if (err) throw err; return null; };
  LR.on = (name, fn, order = 50) => { (hooks[name] = hooks[name] || []).push({ fn, order }); hooks[name].sort((a, b) => a.order - b.order); };
  LR.emit = (name, ...a) => { const l = hooks[name]; if (l) for (let i = 0; i < l.length; i++) l[i].fn(...a); };

  // progress for the veil
  LR.progress = (f, label) => { const b = document.querySelector('#bar i'); if (b) b.style.width = Math.round(f * 100) + '%'; const s = document.getElementById('step'); if (s && label) s.textContent = label; };
  LR.fail = (msg) => { window.FAILED = String(msg); const e = document.getElementById('err'); if (e) e.textContent = String(msg); console.error(msg); };
  // let the page paint between heavy steps
  LR.breath = () => (LR.RENDER ? Promise.resolve() : new Promise((r) => setTimeout(r, 0)));
  LR.log = (...a) => { if (LR.q('log')) console.log('[lr]', ...a); };
}
