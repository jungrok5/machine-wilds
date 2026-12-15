// machine-wilds · look-stats.mjs — stills and the numbers of their tones, on either backend, in one page load:
//   node scripts/look-stats.mjs <realm> <out-prefix> '<shots JSON array>' [--webgpu] [--q "tod=7&wx=clear"] [--size 960x540] [--eval "<expression; LR and r (the renderer) in scope>"] [--torch]
// Each shot is what window.realm.shot() takes ({ cam: [x, z, yaw, pitch, y], up, tod, weather, frames, t }); each is saved as
// <out-prefix><i>.png and measured the way the nest comparison was (references/LESSONS.md, "WebGPU works here"):
// the 2nd percentile, median and 98th percentile of luminance (display values 0–1), the share of the picture under 0.06
// (near black) and the mean saturation.  The page is the realm's built index.html (build.mjs first).
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const [realm, prefix, shotsJ] = args; if (!realm || !prefix || !shotsJ) { console.log('usage: look-stats.mjs <realm> <out-prefix> <shots JSON> [--webgpu] [--q ...] [--size WxH]'); process.exit(1); }
const wg = args.includes('--webgpu'), [W, H] = opt('size', '960x540').split('x').map(Number), shots = JSON.parse(shotsJ);
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'].concat(wg ? ['--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']) });
const p = await b.newPage({ viewport: { width: W, height: H } }), errs = new Map();
p.on('console', (m) => { if (m.type() === 'error') errs.set(m.text().slice(0, 200), (errs.get(m.text().slice(0, 200)) || 0) + 1); }); p.on('pageerror', (e) => errs.set('page: ' + e.message.slice(0, 200), 1));
await p.goto(pathToFileURL(join(resolve(realm), 'index.html')).href + `?render=1&w=${W}&h=${H}&frames=2${wg ? '&gpu=webgpu' : ''}${opt('q') ? '&' + opt('q') : ''}`);
for (let i = 0; i < 450; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
const failed = await p.evaluate(() => window.FAILED || (window.realm ? null : 'never ready')); if (failed) { console.log('FAILED', failed); for (const [e, n] of errs) console.log(n + '×', e); await b.close(); process.exit(1); }
// --torch: the walker's own lamp (its numbers from the live page: 48_mech_run's lamp list), held at the camera — a still can show
// what the torch lights, and what that lights, without the walk (render mode has no live walker)
if (args.includes('--torch')) await p.evaluate(() => { const LR = window.realm.LR;
  LR.on('frame', (t, dt, cam) => { if (!cam) return; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, fw = [-e[8], -e[9], -e[10]], rt = [e[0], e[1], e[2]];
    (LR.render.lamps = LR.render.lamps || []).push({ p: [0, 1, 2].map((i) => cam.position.getComponent(i) + rt[i] * 0.3 + fw[i] * 0.2 - (i === 1 ? 0.05 : 0)), d: fw, color: [1, 0.8, 0.56], power: 16, cone: 0.2967, range: 60, beam: true, self: true, eye: true }); }, 25); });
console.log('backend', await p.evaluate(() => (window.realm.LR.gpu.webgpu ? 'webgpu' : 'webgl') + ' · froxel ' + !!(window.realm.LR.froxel && window.realm.LR.froxel.on)));
for (let i = 0; i < shots.length; i++) {
  const r = await p.evaluate(async (o) => {
    const v = document.getElementById('veil'); if (v) v.remove(); window.realm.shot(o);
    const url = window.realm.canvas.toDataURL('image/png'), im = new Image(); im.src = url; await im.decode();
    const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * im.height / im.width); const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data, L = [], S = []; let dark = 0;
    for (let k = 0; k < d.length; k += 4) { const R = d[k] / 255, G = d[k + 1] / 255, B = d[k + 2] / 255, l = 0.2126 * R + 0.7152 * G + 0.0722 * B, mx = Math.max(R, G, B), mn = Math.min(R, G, B); L.push(l); S.push(mx > 0 ? (mx - mn) / mx : 0); if (l < 0.06) dark++; }
    L.sort((a, b) => a - b); const q = (f) => L[Math.min(L.length - 1, Math.floor(f * L.length))];
    const W = window.realm.LR.wx;
    return { wx: `rain ${(W.rain || 0).toFixed(2)} wet ${(W.wet || 0).toFixed(2)} puddle ${(W.puddle || 0).toFixed(2)} lamps ${(W.lampsOn || 0).toFixed(2)}`, url, p2: q(0.02), med: q(0.5), p98: q(0.98), dark: dark / L.length, sat: S.reduce((a, b) => a + b, 0) / S.length };
  }, shots[i]);
  if (opt('eval')) console.log('  eval:', await p.evaluate(async (x) => { try { const LR = window.realm.LR, r = LR.gpu.renderer; return JSON.stringify(await eval('(async () => (' + x + '))()')); } catch (e) { return 'error ' + e.message; } }, opt('eval')));
  writeFileSync(`${prefix}${i}.png`, Buffer.from(r.url.split(',')[1], 'base64'));
  console.log(`${prefix}${i}.png  p2 ${r.p2.toFixed(3)} · median ${r.med.toFixed(3)} · p98 ${r.p98.toFixed(3)} · near-black ${(r.dark * 100).toFixed(0)} % · saturation ${r.sat.toFixed(2)} · ${r.wx}`);
}
for (const [e, n] of errs) console.log(n + '×', e);
await b.close();
