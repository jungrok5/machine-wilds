// machine-wilds · parts-probe.mjs — WebGPU: does a footfall throw the lying leaves up (lib/77_particles)?
//   node scripts/webgpu/parts-probe.mjs <realm> <out-prefix> [--cam "-150,118,90,-20"] [--ahead 3.5] [--kind leaves] [--q "..."]
// Settles a still in autumn (or snow with --kind snow), then puts one footfall (1 m foot, 40 t) on the ground --ahead metres
// in front of the camera and steps the page a frame at a time.  It reads the particle buffers back and prints, at each
// step, how many lie within 2 m of the foot and how many are in the air going faster than 1 m/s; and saves
// <out-prefix><frame>.png at 0, 4, 10, 20 and 40 frames after the footfall.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const [realm, prefix] = args; if (!realm || !prefix) { console.log('usage: parts-probe.mjs <realm> <out-prefix> [--cam x,z,yaw,pitch] [--ahead m] [--kind leaves|snow]'); process.exit(1); }
const cam = opt('cam', '-150,118,90,-20').split(',').map(Number), ahead = +opt('ahead', 3.5), kind = opt('kind', 'leaves');
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = [];
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', (e) => errs.push('page: ' + e.message.slice(0, 200)));
await p.goto(pathToFileURL(join(resolve(realm), 'index.html')).href + `?render=1&w=960&h=540&frames=2&gpu=webgpu${opt('q') ? '&' + opt('q') : ''}`);
for (let i = 0; i < 450; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
const ok = await p.evaluate(() => !!(window.realm && window.realm.LR.parts && window.realm.LR.parts.on)); if (!ok) { console.log('no GPU particles on this page', errs.slice(0, 3)); await b.close(); process.exit(1); }
const snap = async (o) => p.evaluate(async (o) => { const v = document.getElementById('veil'); if (v) v.remove(); window.realm.shot(o); }, o);
await snap({ cam, tod: 14, weather: kind === 'snow' ? 'snow' : 'clear', season: kind === 'snow' ? 0 : 0.55, frames: 30 });
// the foot: on the ground, ahead of the camera
const F = await p.evaluate(([cam, ahead]) => { const LR = window.realm.LR, a = cam[2] * Math.PI / 180, x = cam[0] + Math.sin(a) * ahead, z = cam[1] - Math.cos(a) * ahead; return { x, y: LR.land.h(x, z), z }; }, [cam, ahead]);
const count = () => p.evaluate(async ([F, kind]) => { const LR = window.realm.LR, s = LR.parts.sys[kind], r = LR.gpu.renderer;
  const P = await r.debugBuffer(s.aP, s.N * 4), V = await r.debugBuffer(s.aV, s.N * 4); let lie = 0, fly = 0;
  for (let i = 0; i < s.N; i++) { const dx = P[i * 4] - F.x, dz = P[i * 4 + 2] - F.z, d = Math.hypot(dx, dz), sp = Math.hypot(V[i * 4], V[i * 4 + 1], V[i * 4 + 2]);
    if (V[i * 4 + 3] > 0.5 && d < 2) lie++; if (V[i * 4 + 3] < 0.5 && sp > 1 && d < 5) fly++; }
  return { lie, fly }; }, [F, kind]);
console.log('foot at', F.x.toFixed(1), F.y.toFixed(2), F.z.toFixed(1), ' before:', JSON.stringify(await count()));
await p.evaluate((F) => { const M = window.realm.LR.mech, t0 = window.realm.LR.wx.time; let real = [];
  Object.defineProperty(M, 'impacts', { configurable: true, get: () => real.concat([{ x: F.x, y: F.y, z: F.z, age: window.realm.LR.wx.time - t0, size: 1.0, tonnes: 40 }]), set: (v) => { real = v; } }); }, F);
const at = new Set([0, 4, 10, 20, 40]);
for (let k = 0; k <= 40; k++) {
  await snap({ frames: 1 });
  if (at.has(k)) { const url = await p.evaluate(() => window.realm.canvas.toDataURL('image/png')); writeFileSync(`${prefix}${k}.png`, Buffer.from(url.split(',')[1], 'base64')); console.log('frame', k, JSON.stringify(await count())); }
}
if (errs.length) console.log('errors:', errs.slice(0, 5).join('\n  '));
await b.close();
