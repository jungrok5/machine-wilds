// machine-wilds · webgpu-probe.mjs — does WebGPU work in this machine's headless Chromium, and with which flags?
//   node scripts/webgpu-probe.mjs [--shot out.png]
// It opens a page on localhost (navigator.gpu is only there in a secure context: not about:blank), asks for an adapter,
// runs a compute pass (squares 1,024 numbers and checks them), draws a gradient to a canvas and reads the screenshot back.
// Found in a GPU-less cloud container (2026-12-04, Chromium 153): only the full Chromium build (channel 'chromium', not the
// headless shell) with the flags below gives a working adapter (google / swiftshader) AND a canvas the screenshot sees.
// --disable-vulkan-surface made a canvas that rendered but was never presented (screenshots came out the page's grey);
// without --use-angle=vulkan the device was lost at the first canvas ("A valid external Instance reference no longer exists").
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';

export const WEBGPU_FLAGS = ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-angle=vulkan', '--use-vulkan=swiftshader', '--use-webgpu-adapter=swiftshader'];
const args = process.argv.slice(2), shotAt = args.includes('--shot') ? args[args.indexOf('--shot') + 1] : null;
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const srv = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><body style="margin:0;background:#333"></body>'); }).listen(0);
const b = await chromium.launch({ channel: 'chromium', args: WEBGPU_FLAGS });
const p = await b.newPage({ viewport: { width: 200, height: 200 } }); await p.goto(`http://localhost:${srv.address().port}/`);
const r = await p.evaluate(async () => {
  const st = {}; if (!navigator.gpu) return { gpu: false };
  const a = await navigator.gpu.requestAdapter(); if (!a) return { gpu: true, adapter: null };
  st.adapter = a.info ? `${a.info.vendor} / ${a.info.architecture}` : 'yes'; const d = await a.requestDevice();
  const n = 1024, buf = d.createBuffer({ size: n * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST }), rb = d.createBuffer({ size: n * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  d.queue.writeBuffer(buf, 0, new Float32Array(n).map((_, i) => i));
  const cp = d.createComputePipeline({ layout: 'auto', compute: { module: d.createShaderModule({ code: '@group(0) @binding(0) var<storage, read_write> v: array<f32>; @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u) { v[g.x] = v[g.x] * v[g.x]; }' }), entryPoint: 'main' } });
  const e = d.createCommandEncoder(), c = e.beginComputePass(); c.setPipeline(cp); c.setBindGroup(0, d.createBindGroup({ layout: cp.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] })); c.dispatchWorkgroups(n / 64); c.end(); e.copyBufferToBuffer(buf, 0, rb, 0, n * 4); d.queue.submit([e.finish()]);
  await rb.mapAsync(GPUMapMode.READ); const out = new Float32Array(rb.getMappedRange().slice(0)); st.compute = out[10] === 100 && out[1000] === 1e6;
  const cv = document.createElement('canvas'); cv.width = cv.height = 200; cv.style.display = 'block'; document.body.appendChild(cv);
  const ctx = cv.getContext('webgpu'), fmt = navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: d, format: fmt, alphaMode: 'opaque' });
  const m = d.createShaderModule({ code: '@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let p = array(vec2f(-1,-1), vec2f(3,-1), vec2f(-1,3)); return vec4f(p[i], 0, 1); } @fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f { return vec4f(q.x / 200.0, 0.6, 0.2, 1); }' });
  const pl = d.createRenderPipeline({ layout: 'auto', vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: fmt }] } });
  const draw = () => { const e2 = d.createCommandEncoder(), rp = e2.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] }); rp.setPipeline(pl); rp.draw(3); rp.end(); d.queue.submit([e2.finish()]); requestAnimationFrame(draw); };
  draw(); await d.queue.onSubmittedWorkDone(); return st;
}).catch((e) => ({ error: String(e).slice(0, 200) }));
await p.waitForTimeout(1500);
const png = await p.screenshot(); if (shotAt) writeFileSync(shotAt, png);
const px = await p.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return [10, 190].map((u) => Array.from(x.getImageData(u, 100, 1, 1).data.slice(0, 3))); }, png.toString('base64'));
r.canvas = px[0][1] > 120 && px[1][0] > px[0][0] + 100;          // the gradient: green 153 throughout, red rising left to right
console.log(JSON.stringify(r), 'pixels', JSON.stringify(px)); console.log(r.adapter && r.compute && r.canvas ? 'webgpu OK' : 'webgpu FAILED');
await b.close(); srv.close(); process.exit(r.adapter && r.compute && r.canvas ? 0 : 1);
