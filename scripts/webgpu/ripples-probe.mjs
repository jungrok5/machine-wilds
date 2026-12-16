// machine-wilds · ripples-probe.mjs — WebGPU: does the water ring and wake where something goes into it (lib/56_ripples)?
//   node scripts/webgpu/ripples-probe.mjs <realm> <out-prefix> [--cam "122,112,0,-16"] [--up 2.6] [--ahead 12] [--r 1.2]
//        [--d 0.15] [--mode drop|walk|beat|none] [--frames 40] [--after 120] [--at px,py] [--every 0] [--t s] [--wet 0..1: wet ground and puddles] [--tod 14] [--wx clear] [--q "..."]
// Settles a still over the tarn, then puts one presser --ahead metres in front of the camera: drop — a foot goes in and
// stands --frames frames, then lifts; walk — it wades across the view over --frames frames; beat — a wing downdraft hovers
// there; none — no presser, only what the realm's machines do from clock --t (scripts/wet-steps.mjs finds when their
// feet are in water).  Then lets the water go on for --after frames (--every n: save every n-th frame as well).  Saves <out-prefix>before.png and <out-prefix><frame>.png along the
// way and prints the field's mean and largest height, speed and slope.  With ripples=0 in --q it draws the same frames
// without the field, to compare.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const [realm, prefix] = args; if (!realm || !prefix) { console.log('usage: ripples-probe.mjs <realm> <out-prefix> [--cam x,z,yaw,pitch] [--up m] [--ahead m] [--r m] [--d m] [--mode drop|walk|beat] [--frames n] [--after n] [--q ...]'); process.exit(1); }
const cam = opt('cam', '122,112,0,-16').split(',').map(Number), ahead = +opt('ahead', 12), R = +opt('r', 1.2), D = +opt('d', 0.15), mode = opt('mode', 'drop');
const at = opt('at') ? opt('at').split(',').map(Number) : null;      // --at px,py: put the presser on the land under that pixel (a puddle seen in a --q ripdbg=1 picture: green)
const N = +opt('frames', 40), after = +opt('after', 120), size = opt('size', '960x540').split('x').map(Number);
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader'] });
const p = await b.newPage({ viewport: { width: size[0], height: size[1] } }), errs = [];
p.on('console', (m) => { if (m.type() === 'error') { errs.push(m.text().slice(0, 300)); console.log('console:', m.text().slice(0, 600)); } }); p.on('crash', () => console.log('page crashed')); b.on('disconnected', () => console.log('browser gone')); p.on('pageerror', (e) => errs.push('page: ' + e.message.slice(0, 300)));
await p.goto(pathToFileURL(join(resolve(realm), 'index.html')).href + `?render=1&w=${size[0]}&h=${size[1]}&frames=2&gpu=webgpu${opt('q') ? '&' + opt('q') : ''}`);
for (let i = 0; i < 450; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
const on = await p.evaluate(() => !!(window.realm && window.realm.LR.ripples && window.realm.LR.ripples.on)); console.log('ripple field:', on ? 'on' : 'off');
const snap = async (o) => p.evaluate(async (o) => { const v = document.getElementById('veil'); if (v) v.remove(); window.realm.shot(o); }, o);
const save = async (name) => { const url = await p.evaluate(() => window.realm.canvas.toDataURL('image/png')); writeFileSync(`${prefix}${name}.png`, Buffer.from(url.split(',')[1], 'base64')); };
await snap(Object.assign({ cam, tod: +opt('tod', 14), weather: opt('wx', 'clear'), frames: 20 }, opt('up') ? { up: +opt('up') } : {}, opt('t') ? { t: +opt('t') } : {}, opt('wet') ? { wet: +opt('wet'), puddle: +opt('wet') } : {})); await save('before');
const spot = at && await p.evaluate((at) => { const LR = window.realm.LR, c = window.realm.canvas, V = LR.cam.position.constructor, o = LR.cam.position.clone(), d = new V((at[0] / c.width) * 2 - 1, 1 - (at[1] / c.height) * 2, 0.5).unproject(LR.cam).sub(o).normalize();
  for (let t = 0.5; t < 400; t += 0.05) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= LR.land.h(x, z)) return [x, z]; } return null; }, at);
if (at) console.log('the land under', at.join(','), spot ? `is x ${spot[0].toFixed(1)} z ${spot[1].toFixed(1)}` : 'is not in view');
await p.evaluate(([cam, ahead, R, D, mode, N, spot]) => { const LR = window.realm.LR, a = cam[2] * Math.PI / 180, fx = Math.sin(a), fz = -Math.cos(a), sx = Math.cos(a), sz = Math.sin(a);
  const W = window.__rp = { k: 0 }; if (!LR.ripples) return;
  if (mode === 'none') return;
  LR.ripples.probe = () => { if (W.k > N) return []; const u = mode === 'walk' ? (W.k / N - 0.5) * 2 * 5 : 0, x = (spot ? spot[0] : cam[0] + fx * ahead) + sx * u, z = (spot ? spot[1] : cam[1] + fz * ahead) + sz * u;
    return [{ x, z, r: R, d: D * (mode === 'drop' ? Math.min(1, W.k / 4) : 1), beat: mode === 'beat' ? 1 : 0 }]; }; }, [cam, ahead, R, D, mode, N, spot]);
// where the presser is in the picture (and the ground under it): a ring judged by eye has to be looked for there
if (!at) console.log('presser at', await p.evaluate(([cam, ahead]) => { const LR = window.realm.LR, a = cam[2] * Math.PI / 180, x = cam[0] + Math.sin(a) * ahead, z = cam[1] - Math.cos(a) * ahead, y = LR.land.h(x, z);
  const v = new LR.cam.position.constructor(x, y, z).project(LR.cam), c = window.realm.canvas; return `x ${x.toFixed(1)} z ${z.toFixed(1)} ground ${y.toFixed(2)} · px ${Math.round((v.x + 1) / 2 * c.width)},${Math.round((1 - v.y) / 2 * c.height)}`; }, [cam, ahead]));
const field = () => p.evaluate(async () => { const LR = window.realm.LR; if (!LR.ripples || !LR.ripples.field) return null; const m = await LR.gpu.renderer.debugMean(LR.ripples.field()); return m && { mean: m.mean.map((v) => +v.toFixed(4)), max: m.max.map((v) => +v.toFixed(4)) }; });
const every = +opt('every', 0), saveAt = new Set([3, 8, N, N + 6, N + 15, N + 30, N + 60, N + after]); if (every) for (let k = 0; k <= N + after; k += every) saveAt.add(k);
for (let k = 0; k <= N + after; k++) { await p.evaluate((k) => { window.__rp.k = k; }, k); await snap({ frames: 1, keep: true }); if (saveAt.has(k)) { await save(String(k)); console.log('frame', k, 'field', JSON.stringify(await field())); } }
if (errs.length) console.log('errors:', errs.slice(0, 5).join('\n  '));
await b.close();
