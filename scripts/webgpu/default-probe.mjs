// machine-wilds · default-probe.mjs — does the live page start on WebGPU by itself, and fall back to WebGL 2 when it fails?
//   node scripts/webgpu/default-probe.mjs <realm> [--soft]
// 1. the live page with no ?gpu, in a browser that has WebGPU: it should draw with WebGPU (LR.gpuAuto).  This container's
//    WebGPU is SwiftShader, a software adapter the page does not choose by default; without --soft the probe makes the adapter
//    say it is not one (an init script), so the default path itself is what is tried.  With --soft it is left as it is, and
//    the page should start on WebGL 2 instead.
// 2. the same page, its WebGPU device destroyed once it is up: it should reopen itself with ?gpu=webgl and draw.
// 3. ?gpu=webgl and a phone's user agent: WebGL 2 even though WebGPU is there.
// Prints one line per case and exits 1 if any is wrong.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), [realm] = args, soft = args.includes('--soft');
if (!realm) { console.log('usage: default-probe.mjs <realm> [--soft]'); process.exit(1); }
const FLAGS = ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'];
const url = pathToFileURL(join(resolve(realm), 'index.html')).href;
const notSoft = () => { try { const d = Object.getOwnPropertyDescriptor(GPUAdapterInfo.prototype, 'isFallbackAdapter'); if (d) Object.defineProperty(GPUAdapterInfo.prototype, 'isFallbackAdapter', { get: () => false }); } catch (e) { /* older browsers */ } };
let bad = 0;
const run = async (name, q, o = {}) => {
  const b = await chromium.launch({ args: FLAGS }), ctx = await b.newContext({ viewport: { width: 960, height: 540 }, userAgent: o.ua }), p = await ctx.newPage(), errs = [], warns = [];
  if (!soft) await p.addInitScript(notSoft);
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); if (m.type() === 'warning') warns.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => errs.push('page: ' + e.message.slice(0, 160)));
  const wait = async () => { for (let i = 0; i < 200; i++) { const s = await p.evaluate(() => (window.READY === true ? 'ready' : window.FAILED ? 'failed' : '')).catch(() => ''); if (s) return s; await new Promise((r) => setTimeout(r, 1500)); } return 'timeout'; };
  await p.goto(url + q + (q ? '&' : '?') + 'tour=0&auto=0&go=1');
  let st = await wait();
  if (o.lose && st === 'ready') { await p.evaluate(() => window.realm.LR.gpu.renderer.device.destroy()); await p.waitForURL(/gpu=webgl/, { timeout: 20000 }).catch(() => {}); await new Promise((r) => setTimeout(r, 1500)); st = await wait(); }
  const got = await p.evaluate(() => { const L = window.realm && window.realm.LR; return L && L.gpu ? { webgpu: !!L.gpu.webgpu, auto: !!L.gpuAuto, name: L.gpu.name } : null; }).catch(() => null);
  const wantGPU = o.want === 'webgpu', ok = st === 'ready' && got && got.webgpu === wantGPU && (!o.lose || /gpu=webgl/.test(p.url()));
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${st} · ${got ? (got.webgpu ? 'WebGPU' : 'WebGL 2') + (got.auto ? ' (default)' : '') + ' · ' + got.name : 'no renderer'}${o.lose ? ' · now at ' + p.url().split('?')[1] : ''}${errs.length && !ok ? ' · ' + errs.slice(0, 2).join(' | ') : ''}${warns.some((w) => /WebGPU/.test(w)) ? ' · ' + warns.find((w) => /WebGPU/.test(w)) : ''}`);
  await b.close();
};
await run('no ?gpu', '', { want: soft ? 'webgl' : 'webgpu' });
if (!soft) await run('device lost → WebGL 2', '', { want: 'webgl', lose: true });
await run('?gpu=webgl', '?gpu=webgl', { want: 'webgl' });
await run('a phone', '', { want: 'webgl', ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
console.log(bad ? `default-probe: ${bad} wrong` : 'default-probe OK'); process.exit(bad ? 1 : 0);
