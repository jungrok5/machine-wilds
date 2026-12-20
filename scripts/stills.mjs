// machine-wilds · stills.mjs — a fixed set of stills, drawn the same way each time, so a change to the look is judged on the
// same frames before and after (FEEDBACK: "judged on stills beside the same frame before").  The set is a JSON list:
//   [{ "name": "wood-floor", "cam": [x, z, yaw°, pitch°], "up": 1.7, "tod": 13, "weather": "clear", "wet": 0, "season": 0.3, "q": "q=medium" }, …]
//   node scripts/stills.mjs <realm-dir> [--set <realm>/look-set.json] [--out <realm>/out/stills/<name>] [--only a,b] [--size 1280x720]
//                           [--q "off=grass"] [--webgpu] [--frames 12]
// One browser draws the whole set (a shot's own "q" opens a second page with those options).  Then lay two runs side by side:
//   python3 scripts/sheet.py <before-dir> <after-dir> <sheet.jpg>
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { writeFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs'; import { execSync } from 'node:child_process';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] !== undefined ? args[i + 1] : d; };
const realm = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.'), setFile = opt('set', join(realm, 'look-set.json'));
const out = resolve(opt('out', join(realm, 'out', 'stills', 'now'))), [W, H] = opt('size', '1280x720').split('x').map(Number), frames = +opt('frames', 12);
const only = opt('only') ? opt('only').split(',') : null, webgpu = args.includes('--webgpu');
if (!existsSync(join(realm, 'index.html'))) { console.error('no index.html in ' + realm + ' (node scripts/build.mjs <realm>)'); process.exit(1); }
const set = JSON.parse(readFileSync(setFile, 'utf8')).filter((s) => !only || only.includes(s.name));
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'].concat(webgpu ? ['--enable-unsafe-webgpu', '--enable-features=Vulkan'] : []) });
const pages = new Map();
const open = async (q) => {
  if (pages.has(q)) return pages.get(q);
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.on('pageerror', (e) => console.log('page:', String(e).slice(0, 200)));
  await p.goto(pathToFileURL(join(realm, 'index.html')).href + `?render=1&w=${W}&h=${H}&frames=2&gpu=${webgpu ? 'webgpu' : 'webgl'}` + (opt('q') ? '&' + opt('q') : '') + (q ? '&' + q : ''), { timeout: 120000 });
  for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 1500)); }
  await p.evaluate(() => { const v = document.getElementById('veil'); if (v) v.remove(); });
  pages.set(q, p); return p;
};
// --find trees: per species how many are planted and five of them (x z y scale).
// --find dirt|paved|litter|shore: where that ground really lies (its cover over 0.7, little grass), a dozen spots spread over
// the land, to place a still on (prints x, z, the ground's own height)
if (opt('find') === 'trees') {                                    // --find trees: a few planted trees of each species, and the wood's edge
  const p = await open('');
  const rows = await p.evaluate(() => { const LR = window.realm.LR, F = LR.flora, by = {}, out = [];
    for (const i of F.inst) (by[i.sp] = by[i.sp] || []).push(i);
    for (const sp in by) { const l = by[sp]; out.push([sp, l.length, l.filter((i, k) => k % Math.max(1, Math.floor(l.length / 5)) === 0).slice(0, 5).map((i) => [+i.x.toFixed(1), +i.z.toFixed(1), +i.y.toFixed(1), +i.scale.toFixed(2), i.hero ? 'hero' : ''])]); }
    return out; });
  for (const [sp, n, l] of rows) console.log(sp.padEnd(8), String(n).padStart(5), ' ', l.map((v) => v.filter((x) => x !== '').join(' ')).join(' | '));
  await b.close(); process.exit(0);
}
if (opt('find')) {
  const p = await open('');
  const spots = await p.evaluate((kind) => { const L = window.realm.LR.land, cn = L.cn, ch = { dirt: ['splat', 0], paved: ['splat', 1], litter: ['splat', 2], shore: ['cover', 2] }[kind], out = [], taken = [];
    for (let t = 0; t < 40000 && out.length < 12; t++) { const i = Math.floor(Math.random() * cn), j = Math.floor(Math.random() * cn), k = (j * cn + i) * 4; if (L[ch[0]][k + ch[1]] < 180 || L.splat[k + 3] > 80) continue;
      const x = -L.half + i * 0.5, z = -L.half + j * 0.5; if (taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < 30)) continue; taken.push([x, z]); out.push([x, z, +L.h(x, z).toFixed(1)]); }
    return out; }, opt('find'));
  for (const s of spots) console.log(opt('find'), s.join(', '));
  await b.close(); process.exit(0);
}
for (const s of set) {
  const p = await open(s.q || ''), t0 = Date.now();
  const info = await p.evaluate((o) => window.realm.shot(o), { cam: s.cam, up: s.up === undefined ? 1.68 : s.up, tod: s.tod === undefined ? 13 : s.tod, weather: s.weather || 'clear', wet: s.wet || 0, puddle: s.puddle || 0, season: s.season, snow: s.snow, t: s.t || 0, frames: s.frames || frames });
  const url = await p.evaluate(() => window.realm.canvas.toDataURL('image/jpeg', 0.9));
  writeFileSync(join(out, s.name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  const g = info.grass || {}, dk = ((g.debrisN || 0) + (g.debrisF || 0)) / 1e6;
  console.log(`${s.name.padEnd(14)} ${((Date.now() - t0) / 1000).toFixed(0).padStart(3)} s  ${info.gpu} ${info.tier}  ground cover ${((g.tris || 0) / 1e6).toFixed(2)} M tris, of it debris ${dk.toFixed(2)} M`);
}
await b.close();
