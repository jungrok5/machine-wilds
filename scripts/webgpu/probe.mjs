// node scripts/webgpu/probe.mjs <realm> <code.js> [webgl|webgpu|both] [extra query] — runs an async function body in the
// built page on each backend (after READY) and prints what it returns, with the console's errors.  In the body: LR, r (the
// renderer), R (LR.render), and mean(rt, k) → the mean of each channel of a target's colour texture k on either backend.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path'; import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url); const { execSync } = require('node:child_process');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const [realmArg, codeFile, which = 'both', extra = ''] = process.argv.slice(2);
if (!realmArg || !codeFile) { console.log('usage: probe.mjs <realm> <code.js> [webgl|webgpu|both] [extra query]'); process.exit(1); }
const realm = resolve(realmArg), code = readFileSync(codeFile, 'utf8');
export const WEBGPU_ARGS = ['--allow-file-access-from-files', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader'];
const PRE = `const LR = window.realm.LR, r = LR.gpu.renderer, R = LR.render;
const h2f = (x) => { const s = x >> 15, e = (x >> 10) & 31, m = x & 1023; return (s ? -1 : 1) * (e === 0 ? m / 1024 / 16384 : e === 31 ? 0 : Math.pow(2, e - 15) * (1 + m / 1024)); };
const mean = async (rt, k = 0) => { if (r.isWebGPU) return (await r.debugMean(rt, k)).mean;
  const w = rt.width, h = rt.height, t = (rt.textures || [rt.texture])[k], half = t.type === 1016, f = t.type === 1015, ch = t.format === 1028 ? 1 : t.format === 1030 ? 2 : 4;
  const arr = half ? new Uint16Array(w * h * 4) : f ? new Float32Array(w * h * 4) : new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, arr, undefined, k);
  const s = [0, 0, 0, 0]; let n = 0; for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { n++; for (let c = 0; c < 4; c++) { const v = arr[(y * w + x) * 4 + c]; s[c] += half ? h2f(v) : f ? v : v / 255; } }
  return s.slice(0, ch).map((v) => +(v / n).toFixed(4)); };
`;
const b = await chromium.launch({ args: WEBGPU_ARGS });
for (const gpu of which === 'both' ? ['webgl', 'webgpu'] : [which]) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = new Map();
  p.on('console', (m) => { if (m.type() === 'error') { const k = m.text().slice(0, 400); errs.set(k, (errs.get(k) || 0) + 1); } }); p.on('pageerror', (e) => errs.set('pageerror ' + e.message, 1));
  await p.goto(pathToFileURL(join(realm, 'index.html')).href + `?render=1&w=640&h=360&frames=2&scan=0&gpu=${gpu}${extra ? '&' + extra : ''}`);
  for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
  const res = await p.evaluate(async (src) => { try { return await (new Function('return (async () => {' + src + '})()'))(); } catch (e) { return 'threw: ' + e.message; } }, PRE + code);
  console.log(gpu + ':', JSON.stringify(res)); for (const [k, n] of errs) console.log('  ' + n + '×', k);
  await p.close();
}
await b.close();
