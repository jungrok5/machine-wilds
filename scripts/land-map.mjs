// machine-wilds · land-map.mjs — a realm's height function seen from above, lit from one side and coloured by height:
// the way to judge a land's shape (noise-grid blocks, table-tops, gullies that read as worms) before it is on screen.
//   node scripts/land-map.mjs <realm-dir> [--win x0,z0,size] [--n 512] [--out out/land-map.jpg]
//                             [--file src/10_land.js] [--fn V.base] [--cut "V.land = () =>"] [--core lib/00_core.js] [--peaks]
// --peaks: the highest point in each ring of distance from the origin, its height over the origin's ground and the angle it
// stands above the horizon there (a range that rises past ~12° a kilometre or two off walls the sky away).
// The realm's source file is read up to --cut (what comes after needs the page) and --fn is evaluated in it, with LR
// from --core (so a second checkout's core can be compared).  Prints the time per height and the range.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] !== undefined ? args[i + 1] : d; };
const dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : 'examples/iron-valley'), here = dirname(fileURLToPath(import.meta.url));
const [X0, Z0, SZ] = opt('win', '-4096,-4096,8192').split(',').map(Number), N = +opt('n', 512), S = SZ / N;
const out = resolve(opt('out', join(dir, 'out', 'land-map.jpg')));
globalThis.location = { search: '', hash: '' };
const LR = new Function('THREE', 'window', 'document', readFileSync(resolve(opt('core', join(here, '..', 'lib', '00_core.js'))), 'utf8') + '; return LR;')({}, globalThis, undefined);
const src = readFileSync(join(dir, opt('file', 'src/10_land.js')), 'utf8').split(opt('cut', 'V.land = () =>'))[0];
const fn = new Function('LR', src + '; return ' + opt('fn', 'V.base') + ';')(LR);
const H = new Float32Array(N * N); let lo = 1e9, hi = -1e9; const t0 = performance.now();
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const h = fn(X0 + i * S, Z0 + j * S); H[j * N + i] = h; if (h < lo) lo = h; if (h > hi) hi = h; }
console.log(`${((performance.now() - t0) / (N * N) * 1000).toFixed(2)} µs a height · ${lo.toFixed(0)}..${hi.toFixed(0)} m · ${S.toFixed(1)} m a pixel`);
if (args.includes('--peaks')) { const h0 = fn(0, 0), rings = [500, 1000, 1500, 2000, 3000, 4000, 6000, 8192], best = rings.map(() => null);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = X0 + i * S, z = Z0 + j * S, d = Math.hypot(x, z), r = rings.findIndex((v) => d < v), h = H[j * N + i];
    if (r > 0 && (!best[r] || h > best[r].h)) best[r] = { x, z, d, h, a: Math.atan2(h - h0, d) * 180 / Math.PI }; }
  best.forEach((b, r) => b && console.log(`${rings[r - 1]}–${rings[r]} m: ${b.h.toFixed(0)} m at ${b.x.toFixed(0)},${b.z.toFixed(0)} (${(b.d / 1000).toFixed(2)} km, ${(b.h - h0).toFixed(0)} m over the origin, ${b.a.toFixed(1)}°)`)); }
const img = Buffer.alloc(N * N * 3);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, t = (H[k] - lo) / (hi - lo || 1);
  const dx = (H[j * N + Math.min(i + 1, N - 1)] - H[j * N + Math.max(i - 1, 0)]) / (2 * S), dz = (H[Math.min(j + 1, N - 1) * N + i] - H[Math.max(j - 1, 0) * N + i]) / (2 * S);
  const l = Math.hypot(dx, 1, dz), sh = Math.max(0.08, (dx * 0.6 + 0.6 + dz * 0.5) / l / 0.95);      // lit from −x, −z and above
  img[k * 3] = Math.min(255, 255 * (0.25 + 0.75 * t) * sh); img[k * 3 + 1] = Math.min(255, 255 * (0.35 + 0.55 * t) * sh); img[k * 3 + 2] = Math.min(255, 255 * (0.55 - 0.35 * t) * sh); }
mkdirSync(dirname(out), { recursive: true }); const ppm = out.replace(/\.\w+$/, '') + '.ppm';
writeFileSync(ppm, Buffer.concat([Buffer.from(`P6 ${N} ${N} 255\n`), img]));
if (!out.endsWith('.ppm')) { execSync(`ffmpeg -loglevel error -y -i "${ppm}" -q:v 3 "${out}"`); execSync(`rm -f "${ppm}"`); }
console.log(out);
