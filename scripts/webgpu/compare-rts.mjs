// node scripts/webgpu/compare-rts.mjs <realm> [shot json] — the same still on WebGL and on WebGPU; every render target the
// frame keeps on LR.render (and a few elsewhere) read back on both and compared: where the two pictures part, and the
// two finals side by side (scratch png beside the realm's out/).
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path'; import { execSync } from 'node:child_process'; import { writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const realm = resolve(process.argv[2] || 'examples/iron-valley'), shot = JSON.parse(process.argv[3] || '{"frames":6,"tod":13,"weather":"clear"}'), extra = process.argv[4] || '', tag = process.argv[5] || '';
const out = join(realm, 'out', 'webgpu'); mkdirSync(out, { recursive: true });
const ARGS = ['--allow-file-access-from-files', '--enable-unsafe-webgpu', '--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--ignore-gpu-blocklist'];
const run = async (gpu) => {
  const b = await chromium.launch({ args: ARGS }), p = await b.newPage({ viewport: { width: 960, height: 540 } }), errs = new Map();
  p.on('console', (m) => { if (m.type() === 'error') { const k = m.text().slice(0, 300); errs.set(k, (errs.get(k) || 0) + 1); } });
  await p.goto(pathToFileURL(join(realm, 'index.html')).href + `?render=1&w=640&h=360&frames=2${/scan=/.test(extra) ? "" : "&scan=0"}&gpu=${gpu}&look=flat&froxel=0&gpurain=0${extra ? "&" + extra : ""}`, { timeout: 180000 });      /* (the WebGPU-only look, air and rain off: the same picture is compared) */
  for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
  const res = await p.evaluate(async (shot) => {
    const LR = window.realm.LR, r = LR.gpu.renderer, T = THREE_REF();
    function THREE_REF() { return null; }
    window.realm.shot(shot);
    const found = []; const walk = (o, path, d) => { if (!o || d > 2) return; for (const [k, v] of Object.entries(o)) { if (v && v.isWebGLRenderTarget && !found.find((f) => f.rt === v)) found.push({ name: path + k, rt: v }); else if (v && typeof v === 'object' && !Array.isArray(v) && !v.isTexture && !v.isObject3D && d < 2) walk(v, path + k + '.', d + 1); else if (Array.isArray(v)) v.forEach((x, i) => { if (x && x.isWebGLRenderTarget && !found.find((f) => f.rt === x)) found.push({ name: `${path}${k}[${i}]`, rt: x }); }); } };
    walk(LR.render, 'render.', 0); if (LR.sky) walk(LR.sky, 'sky.', 1); if (LR.flora && LR.flora.impRT) found.push({ name: 'flora.impRT', rt: LR.flora.impRT });
    const stats = {};
    for (const { name, rt } of found) {
      if (rt.isWebGLArrayRenderTarget || rt.isWebGL3DRenderTarget) continue;
      const w = rt.width, h = rt.height; if (w * h > 4e6) continue;
      let px; const isHalf = rt.texture.type === 1016, isF = rt.texture.type === 1015;
      try {
        if (r.isWebGPU) { const g = r._rtRes(rt).colors[0]; const bpp = { r8unorm: 1, rg8unorm: 2, rgba8unorm: 4, r16float: 2, rg16float: 4, rgba16float: 8, r32float: 4, rgba32float: 16 }[g.fmt] || 4; const bpr = Math.ceil(w * bpp / 256) * 256;
          const buf = r.device.createBuffer({ size: bpr * h, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); r.flush(); const e = r.device.createCommandEncoder(); e.copyTextureToBuffer({ texture: g.tex }, { buffer: buf, bytesPerRow: bpr }, [w, h]); r.device.queue.submit([e.finish()]); await buf.mapAsync(GPUMapMode.READ);
          const u8 = new Uint8Array(buf.getMappedRange()).slice(); buf.unmap(); buf.destroy(); px = { u8, bpr, bpp, fmt: g.fmt }; }
        else { const fmt = rt.texture.format, ch = fmt === 1028 ? 1 : fmt === 1030 ? 2 : 4; const arr = isHalf ? new Uint16Array(w * h * 4) : isF ? new Float32Array(w * h * 4) : new Uint8Array(w * h * 4); r.readRenderTargetPixels(rt, 0, 0, w, h, arr); px = { arr, ch: 4, half: isHalf, f: isF }; }
      } catch (e) { stats[name] = { err: e.message.slice(0, 120) }; continue; }
      // mean of the first channel, as a number 0..1 (or HDR)
      const h2f = (x) => { const s = x >> 15, e = (x >> 10) & 31, m = x & 1023; return (s ? -1 : 1) * (e === 0 ? m / 1024 / 16384 : e === 31 ? 0 : Math.pow(2, e - 15) * (1 + m / 1024)); };
      let sum = [0, 0, 0, 0], n = 0;
      for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
        n++;
        if (px.u8) { const o = y * px.bpr + x * px.bpp; const dv = new DataView(px.u8.buffer); const comps = px.fmt.startsWith('rgba') ? 4 : px.fmt.startsWith('rg') ? 2 : 1, cb = px.bpp / comps;
          for (let c = 0; c < comps; c++) sum[c] += cb === 1 ? px.u8[o + c] / 255 : cb === 2 ? h2f(dv.getUint16(o + c * 2, true)) : dv.getFloat32(o + c * 4, true); }
        else { const o = (y * w + x) * 4; for (let c = 0; c < 4; c++) { const v = px.arr[o + c]; sum[c] += px.half ? h2f(v) : px.f ? v : v / 255; } }
      }
      stats[name] = { w, h, mean: sum.map((v) => +(v / n).toFixed(4)) };
    }
    return { stats, url: window.realm.canvas.toDataURL('image/png') };
  }, shot);
  await b.close(); return { ...res, errs: [...errs] };
};
const A = await run('webgl'), B = await run('webgpu');
writeFileSync(join(out, tag + 'webgl.png'), Buffer.from(A.url.split(',')[1], 'base64')); writeFileSync(join(out, tag + 'webgpu.png'), Buffer.from(B.url.split(',')[1], 'base64'));
for (const k of Object.keys(A.stats)) { const a = A.stats[k], b = B.stats[k] || {}; const d = a.mean && b.mean ? Math.max(...a.mean.map((v, i) => Math.abs(v - b.mean[i]) / (Math.abs(v) + 0.02))) : 9; console.log((d > 0.15 ? '✗ ' : '  ') + k.padEnd(28), JSON.stringify(a.mean || a.err), JSON.stringify(b.mean || b.err)); }
for (const [e, n] of B.errs) console.log('webgpu error ×' + n, e);
console.log(join(out, tag + 'webgl.png'), join(out, tag + 'webgpu.png'));
