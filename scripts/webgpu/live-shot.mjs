// node scripts/webgpu/live-shot.mjs <realm> <out-prefix> '<poses JSON>' [--webgl] [--q "tod=22&wx=clear"] [--size 960x540] [--wait 8]
// The walk itself (not ?render=1): what only the live page has — the walker's own torch, its body in third person.  The tour
// is stopped; for each pose { x, z, yaw (deg), pitch (deg), wait (s), eye: 'first' | 'third', set: "<expression; LR in scope>" } the
// walker is put there, the page runs --wait seconds of its own frames, and the canvas is saved as <out-prefix><i>.png with
// the median luminance and the share under 0.06 (as look-stats.mjs measures them).  Console errors are printed.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const [realm, prefix, posesJ] = args; if (!realm || !prefix || !posesJ) { console.log('usage: live-shot.mjs <realm> <out-prefix> <poses JSON> [--webgl] [--q ...] [--size WxH] [--wait s]'); process.exit(1); }
const wg = !args.includes('--webgl'), [W, H] = opt('size', '960x540').split('x').map(Number), poses = JSON.parse(posesJ), wait = Number(opt('wait', 8));
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist'].concat(wg ? ['--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']) });
const p = await b.newPage({ viewport: { width: W, height: H } }), errs = new Map();
p.on('console', (m) => { if (m.type() === 'error') errs.set(m.text().slice(0, 200), (errs.get(m.text().slice(0, 200)) || 0) + 1); }); p.on('pageerror', (e) => errs.set('page: ' + e.message.slice(0, 200), 1));
await p.goto(pathToFileURL(join(resolve(realm), 'index.html')).href + `?tour=0&auto=0${wg ? '&gpu=webgpu' : ''}${opt('q') ? '&' + opt('q') : ''}`);
for (let i = 0; i < 450; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
const failed = await p.evaluate(() => window.FAILED || (window.realm ? null : 'never ready')); if (failed) { console.log('FAILED', failed); for (const [e, n] of errs) console.log(n + '×', e); await b.close(); process.exit(1); }
for (let i = 0; i < poses.length; i++) {
  const o = poses[i];
  console.log('  ' + await p.evaluate((o) => {
    const LR = window.realm.LR, P = LR.player; P.stopTour && P.stopTour(); if (o.eye && P.view !== o.eye) P.setView(o.eye);
    P.place(o.x, o.z, o.yaw || 0); P.pitch = (o.pitch || 0) * Math.PI / 180;
    let s = ''; if (o.set) { try { s = String(eval(o.set)); } catch (e) { s = 'set error ' + e.message; } } return 'pose ' + JSON.stringify(o) + (s ? ' → ' + s : '');
  }, o));
  const f0 = await p.evaluate(() => window.realm.LR.render.frame); await new Promise((r) => setTimeout(r, (o.wait !== undefined ? o.wait : wait) * 1000));
  const shot = await p.screenshot({ type: 'png', timeout: 300000 }); writeFileSync(`${prefix}${i}.png`, shot);
  const st = await p.evaluate(async (b64) => {
    const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 320; c.height = Math.round(320 * im.height / im.width);
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data, L = []; let dark = 0;
    for (let k = 0; k < d.length; k += 4) { const l = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255; L.push(l); if (l < 0.06) dark++; }
    L.sort((a, b) => a - b); const R = window.realm.LR.render; return { med: L[L.length >> 1], dark: dark / L.length, frame: R.frame, lampgi: R.info.lampgi, lamps: R.info.lamps };
  }, shot.toString('base64'));
  console.log(`${prefix}${i}.png  median ${st.med.toFixed(3)} · near-black ${(st.dark * 100).toFixed(0)} % · frames ${st.frame - f0} · lamps ${st.lamps} · lamp bounce ${st.lampgi}`);
}
for (const [e, n] of errs) console.log(n + '×', e);
await b.close();
