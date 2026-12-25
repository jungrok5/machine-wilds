// machine-wilds · site-check.mjs — the check every site change ends with (CLAUDE.md): serves docs/, opens the walk at
// 1280 px and 390 px, the film (?film=1), the old address (demo/iron-valley/) and the medium and low tiers lit (not black), and prints for each: console errors,
// failed requests (404s), horizontal scroll, whether the world came up (window.READY), whether the old address forwarded.
//   node scripts/site-check.mjs [--wait 90] [--shots <dir>] [--port 8765]
// Exits 1 on an error, a failed request, a page wider than its window, a walk that never came up or an address that did
// not forward.  On a CPU (SwiftShader) the walk takes a minute or two to come up: --wait is how long to give it.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url)), docs = resolve(here, '..', 'docs');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] !== undefined ? args[i + 1] : d; };
const wgpu = args.includes('--webgpu'), wait = +opt('wait', 90) * 1000, shots = opt('shots', null), port = +opt('port', 8765);
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp' };
const server = createServer((req, res) => { if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }      /* (the full browser asks for it by itself; the site has none) */
  let p = join(docs, decodeURIComponent(req.url.split('?')[0])); if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html'); if (!p.startsWith(docs) || !existsSync(p)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(readFileSync(p)); }).listen(port);
if (shots) mkdirSync(shots, { recursive: true });
// --webgpu: the same pages drawn with WebGPU (?gpu=webgpu; in this container only SwiftShader's Vulkan gives a WebGPU canvas),
// and the page with no ?gpu, which should start on WebGPU by itself (scripts/webgpu/default-probe.mjs tries the fallbacks)
// (--webgpu off Linux: the full browser on the machine's own graphics card, Playwright 1.66 or later — the Vulkan switches leave Windows with no adapter,
// and its software adapter loses the device under this page)
const card = wgpu && process.platform !== 'linux';
const b = await chromium.launch({ ...(card ? { channel: 'chromium' } : {}), args: card ? ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist'] : wgpu ? ['--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
for (const [u, w, h, kind] of [['/', 1280, 720, 'walk'], ['/', 390, 844, 'walk'], ['/?film=1', 1280, 720, 'film'], ['/demo/iron-valley/', 1280, 720, 'forward'], ['/?q=medium&tod=13&wx=clear', 1280, 720, 'lit'], ['/?q=low&tod=13&wx=clear', 1280, 720, 'lit']].concat(wgpu ? [['/', 1280, 720, 'default'], ['/?tod=21&wx=rain', 1280, 720, 'compute'], ['/?tod=21.6&wx=clear&season=0.1', 1280, 720, 'lights'], ['/?tod=14&wx=clear&season=0.55', 1280, 720, 'parts'], ['/?tod=20.5&wx=rain&season=0.4', 1280, 720, 'ssr'], ['/?tod=15&wx=clear', 1280, 720, 'probes']] : [])) {      /* (compute: on WebGPU the froxel air and the GPU rain must still be running after the frames drawn — each turns itself off on a failure) */
  const p = await b.newPage({ viewport: { width: w, height: h } }), errs = [], fails = [];
  const beacon = /cloudflareinsights|Failed to load resource: net::ERR_FAILED/;      /* (the analytics beacon reports only from the site's own address: refused from localhost) */
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 429/.test(m.text()) && !(beacon.test(m.text()) && /cloudflareinsights/.test(m.text() + (m.location() && m.location().url || '')))) errs.push(m.text().slice(0, 160)); }); p.on('pageerror', (e) => errs.push('page: ' + String(e).slice(0, 160)));
  // (429: the CDN is busy; the page asks again, from GitHub itself — counted apart, and then every scan must have arrived)
  let busy = 0; p.on('response', (r) => { if (r.status() === 429) busy++; else if (r.status() >= 400) fails.push(r.status() + ' ' + r.url().slice(0, 120)); });
  // (default: no ?gpu at all — a desktop browser with WebGPU starts on it, LR.wantWebGPU.  This container's WebGPU is a software
  // adapter, which the page does not choose by itself; the adapter is made to say it is not one, so the default path is tried)
  if (kind === 'default') await p.addInitScript(() => { try { Object.defineProperty(GPUAdapterInfo.prototype, 'isFallbackAdapter', { get: () => false }); } catch (e) { /* older browsers */ } });
  let url = `${u}${kind === 'walk' || kind === 'default' ? '?go=1' : kind === 'lit' || kind === 'compute' || kind === 'lights' || kind === 'parts' || kind === 'ssr' || kind === 'probes' ? '&go=1' : ''}`; if (wgpu && kind !== 'forward' && kind !== 'default') url += (url.includes('?') ? '&' : '?') + 'gpu=webgpu';
  await p.goto(`http://localhost:${port}${url}`, { timeout: 120000 });
  if (kind === 'forward') await p.waitForTimeout(4000); else await p.waitForFunction(() => window.READY === true, null, { timeout: wait }).catch(() => {});
  if (kind !== 'forward') await p.waitForTimeout(3000);
  const info = await p.evaluate(() => ({ url: location.pathname + location.search, sw: document.documentElement.scrollWidth, ready: window.READY === true, lost: window.realm && window.realm.LR.models ? window.realm.LR.models.failed.length + (window.realm.LR.mat.missed || []).length : 0, webgpu: !!(window.realm && window.realm.LR.gpu.webgpu), auto: !!(window.realm && window.realm.LR.gpuAuto), compute: !!(window.realm && window.realm.LR.froxel && window.realm.LR.froxel.on && window.realm.LR.fx && typeof window.realm.LR.fx.step === 'function'), lights: !!(window.realm && window.realm.LR.many && window.realm.LR.many.on && window.realm.LR.many.active), parts: !!(window.realm && window.realm.LR.parts && window.realm.LR.parts.on && typeof window.realm.LR.parts.step === 'function'), ssr: !!(window.realm && window.realm.LR.ssr && window.realm.LR.ssr.on), probes: !!(window.realm && window.realm.LR.probes && window.realm.LR.probes.on), bend: !!(window.realm && window.realm.LR.grassBend && window.realm.LR.grassBend.on && typeof window.realm.LR.grassBend.step === 'function'), rip: !!(window.realm && window.realm.LR.ripples && window.realm.LR.ripples.on && typeof window.realm.LR.ripples.step === 'function') }));
  // (a lower tier's picture is lit: once a sampler bound to a texture never set up made every draw of the light pass invalid on
  // the medium and low tiers — no error in the console, a black world — while the high tier the other checks run on was fine;
  // a screenshot that times out reads as light 0: under a render on every core it takes minutes, so it is given five)
  if (kind === 'lit') { const png = (await p.screenshot({ type: 'png', timeout: 300000 }).catch(() => null)); info.noPic = !png; info.lum = png ? await p.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 160, 90); const d = x.getImageData(0, 0, 160, 90).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; return s / (d.length / 4); }, png.toString('base64')) : 0; }
  if (busy) console.log(`     (${busy} requests were answered 429 and asked for again; not arrived: ${info.lost})`);
  const ok = !errs.length && !fails.length && !info.lost && info.sw <= w && (kind === 'forward' ? !info.url.includes('/demo/') : info.ready) && (kind !== 'lit' || info.lum > 40) && (!wgpu || kind === 'forward' || info.webgpu) && (kind !== 'default' || info.auto) && (kind !== 'compute' || info.compute) && (kind !== 'lights' || info.lights) && (kind !== 'parts' || (info.parts && info.bend)) && (kind !== 'ssr' || (info.ssr && info.rip)) && (kind !== 'probes' || info.probes);
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${u} @${w}  ${kind === 'forward' ? 'now at ' + info.url : info.ready ? 'world up' : 'world NOT up after ' + wait / 1000 + ' s'} ${kind === 'lit' ? (info.noPic ? ' · NO PICTURE in five minutes (is the machine busy? run this alone)' : ' · light ' + Math.round(info.lum || 0)) : kind === 'default' ? ' · ' + (info.webgpu ? 'WebGPU' : 'WebGL 2') + (info.auto ? ' by default' : ' (not the default path)') : kind === 'compute' ? ' · froxel air and GPU rain ' + (info.compute ? 'running' : 'OFF') : kind === 'lights' ? ' · fireflies as lights ' + (info.lights ? 'running' : 'OFF') : kind === 'parts' ? ' · leaves as particles ' + (info.parts ? 'running' : 'OFF') + ' · grass bend ' + (info.bend ? 'running' : 'OFF') : kind === 'ssr' ? ' · reflections on wet ground ' + (info.ssr ? 'running' : 'OFF') + ' · water rings ' + (info.rip ? 'running' : 'OFF') : kind === 'probes' ? ' · light from probes ' + (info.probes ? 'running' : 'OFF') : ''} · width ${info.sw} · errors ${errs.length} · failed requests ${fails.length}${errs.length ? '\n     ' + errs.slice(0, 3).join('\n     ') : ''}${fails.length ? '\n     ' + fails.slice(0, 5).join('\n     ') : ''}`);
  if (shots) await p.screenshot({ path: join(shots, `site-${w}${kind === 'walk' ? '' : '-' + kind}.jpg`), type: 'jpeg', quality: 75, timeout: 90000 }).catch(() => console.log('     (screenshot timed out)'));
  await p.close();
}
await b.close(); server.close();
console.log((wgpu ? '[webgpu] ' : '') + (bad ? `site check: ${bad} page(s) failed` : 'site check OK')); process.exit(bad ? 1 : 0);
