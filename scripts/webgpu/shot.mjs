// node scripts/webgpu/shot.mjs <realm> <out.png> [query] — open the built page on WebGPU (or ?gpu=webgl), wait until it is
import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
// ready, save a picture and print every console error.  In this container Chrome reaches WebGPU through SwiftShader on Vulkan.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }

const [realm, out, q = '', shotJ = '{"frames":6}'] = process.argv.slice(2), shotO = JSON.parse(shotJ);
export const WEBGPU_ARGS = ['--allow-file-access-from-files', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args: WEBGPU_ARGS });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
const errs = []; p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 600)); }); p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
const url = pathToFileURL(join(resolve(realm), 'index.html')).href + '?render=1&w=960&h=540&frames=2' + (q ? '&' + q : '');
await p.goto(url); const t0 = Date.now();
while (Date.now() - t0 < 900000) { const s = await p.evaluate(() => [window.READY === true, window.FAILED || null, (document.getElementById('veil') || {}).textContent || '']); if (s[0] || s[1]) { if (s[1]) errs.push('FAILED ' + s[1]); break; } await new Promise((r) => setTimeout(r, 2000)); }
console.log('ready after', ((Date.now() - t0) / 1000).toFixed(0), 's; gpu', await p.evaluate(() => (window.realm && window.realm.LR && window.realm.LR.gpu && ((window.realm.LR.gpu.webgpu ? 'webgpu ' : 'webgl ') + window.realm.LR.gpu.name)) || '?'));
const seen = new Map(); for (const e of errs) seen.set(e.slice(0, 200), (seen.get(e.slice(0, 200)) || 0) + 1);
for (const [e, n] of seen) console.log(n + '×', e);
try { const url = await p.evaluate((o) => { const v = document.getElementById('veil'); if (v) v.remove(); window.realm.shot(o); return window.realm.canvas.toDataURL('image/png'); }, shotO); (await import('node:fs')).writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); } catch (e) { console.log('no screenshot:', e.message.split('\n')[0]); }
await b.close();
