// machine-wilds · grassbend-probe.mjs — WebGPU: does the grass part and stay pressed where something walks through it
// (lib/53_grassbend)?
//   node scripts/webgpu/grassbend-probe.mjs <realm> <out-prefix> [--cam "-86.2,49.9,270,-14"] [--ahead 3.2] [--r 0.75]
//        [--crush 0.6] [--frames 60] [--after 120] [--flut 0] [--up m] [--q "..."]
// Settles a summer still, then walks one presser (a disc --r metres across, leaving the grass --crush flat) across the
// view --ahead metres in front of the camera over --frames frames, and lets it go for --after frames.  Saves
// <out-prefix>before.png and <out-prefix><frame>.png along the way; --flut 1 makes it a wing downdraft (no crush) that
// hovers in the middle instead.  With ?grassbend=0 in --q it draws the same frames without the field, to compare.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const [realm, prefix] = args; if (!realm || !prefix) { console.log('usage: grassbend-probe.mjs <realm> <out-prefix> [--cam x,z,yaw,pitch] [--ahead m] [--r m] [--crush 0..1] [--frames n] [--after n] [--flut 0|1] [--q ...]'); process.exit(1); }
const cam = opt('cam', '-86.2,49.9,270,-14').split(',').map(Number), ahead = +opt('ahead', 3.2), R = +opt('r', 0.75), crush = +opt('crush', 0.6), flut = +opt('flut', 0);
const N = +opt('frames', 60), after = +opt('after', 120), size = opt('size', '960x540').split('x').map(Number);
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader'] });
const p = await b.newPage({ viewport: { width: size[0], height: size[1] } }), errs = [];
p.on('console', (m) => { if (m.type() === 'error') { errs.push(m.text().slice(0, 300)); console.log('console:', m.text().slice(0, 600)); } }); p.on('crash', () => console.log('page crashed')); b.on('disconnected', () => console.log('browser gone')); p.on('pageerror', (e) => errs.push('page: ' + e.message.slice(0, 300)));
await p.goto(pathToFileURL(join(resolve(realm), 'index.html')).href + `?render=1&w=${size[0]}&h=${size[1]}&frames=2&gpu=webgpu${opt('q') ? '&' + opt('q') : ''}`);
for (let i = 0; i < 450; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
const on = await p.evaluate(() => !!(window.realm && window.realm.LR.grassBend && window.realm.LR.grassBend.on)); console.log('grass bend field:', on ? 'on' : 'off');
const snap = async (o) => p.evaluate(async (o) => { const v = document.getElementById('veil'); if (v) v.remove(); window.realm.shot(o); }, o);
const save = async (name) => { const url = await p.evaluate(() => window.realm.canvas.toDataURL('image/png')); writeFileSync(`${prefix}${name}.png`, Buffer.from(url.split(',')[1], 'base64')); };
await snap(Object.assign({ cam, tod: 14, weather: 'clear', season: 0.3, frames: 20 }, opt('up') ? { up: +opt('up') } : {})); await save('before');
console.log('grass layers reading it:', JSON.stringify(await p.evaluate(() => { const LR = window.realm.LR, G = LR.grass; return G && G.layers ? G.layers.map((l) => [l.name, l.mat.uniforms.uBendRect ? l.mat.uniforms.uBendRect.value.toArray().map((v) => +v.toFixed(4)) : null, l.mat.uniforms.tBend ? l.mat.uniforms.tBend.value === LR.grassBend.field().texture : null]) : null; })));
// the presser: across the view from left to right (or hovering in the middle), --ahead metres out
await p.evaluate(([cam, ahead, R, crush, flut, N]) => { const LR = window.realm.LR, a = cam[2] * Math.PI / 180, fx = Math.sin(a), fz = -Math.cos(a), sx = Math.cos(a), sz = Math.sin(a);
  const W = window.__gb = { k: 0 }; if (!LR.grassBend) return;
  LR.grassBend.probe = () => { if (W.k > N) return []; const u = flut ? 0 : (W.k / N - 0.5) * 2 * 3.5, x = cam[0] + fx * ahead + sx * u, z = cam[1] + fz * ahead + sz * u; return [{ x, z, r: R, s: 1, crush, flut }]; }; }, [cam, ahead, R, crush, flut, N]);
// the field read back: the mean and the largest lean (x, z) and flatness over the whole field (every third cell)
const field = () => p.evaluate(async () => { const LR = window.realm.LR; if (!LR.grassBend || !LR.grassBend.field) return null; const m = await LR.gpu.renderer.debugMean(LR.grassBend.field()); return m && { mean: m.mean.slice(0, 3), max: m.max.slice(0, 3) }; });
const at = new Set([Math.round(N / 2), N, N + 15, N + 60, N + after]);
for (let k = 0; k <= N + after; k++) { await p.evaluate((k) => { window.__gb.k = k; }, k); await snap({ frames: 1, keep: true }); if (at.has(k)) { await save(String(k)); console.log('frame', k, 'field', JSON.stringify(await field())); } }
if (errs.length) console.log('errors:', errs.slice(0, 5).join('\n  '));
await b.close();
