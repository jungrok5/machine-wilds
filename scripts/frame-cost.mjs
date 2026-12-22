// machine-wilds · frame-cost.mjs — what one LIVE frame costs and who costs it: draw calls and triangles by pass (each shadow
// cascade, the G-buffer, the see-through things) and by layer, averaged over the frames of a cycle (a cascade is not drawn
// every frame); and the page's JavaScript a frame, by function, from the browser's own profiler.  Everything here is counted
// or timed on the CPU, so it holds on a machine without a GPU: run it before and after a change.
//   node scripts/frame-cost.mjs <realm-dir> [--shots "cam=…;tod=…|cam=…"] [--frames 8] [--top 12] [--js 60] [--walk .06] [--json out/cost.json] [--q "gpu=webgl"]
// --walk: metres the eye moves a frame (.06: a walk at 60 frames a second), so what is kept between frames has to earn it.
// The build is made first (--no-build: use the one there).  Views default to the realm's own.
import { writeFileSync } from 'node:fs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!args.includes('--size')) process.argv.push('--size', '320x180');
if (!args.includes('--q')) process.argv.push('--q', 'tierx=shadow:256');      // (small shadow maps: the same casters are drawn, the software rasteriser is done sooner)
const { open, parseShot } = await import('./render.mjs'), { browser, page } = await open();
const N = +opt('frames', 8), JS = +opt('js', 60), top = +opt('top', 12), walk = +opt('walk', 0.06), out = [];
try {
  const shots = opt('shots', '') ? opt('shots').split('|').map((s) => ({ name: s, o: parseShot(s) })) : await page.evaluate(() => (window.realm.LR.cfg.views || []).filter((v) => v.cam).map((v) => ({ name: v.name, o: { cam: v.cam, tod: 14, weather: 'clear' } })));
  await page.evaluate(() => { const LR = window.realm.LR, r = LR.gpu.renderer; window.__fc = { on: false, rows: {} };
    const rec = (o, t0, c0, cam) => { const F = window.__fc; if (!F.on) return; const S = LR.render.shadow.cams.indexOf(cam), I = r.info.render, scene = S > -1 ? 'shadow ' + S : cam === LR.cam ? (o.material && LR.world.forward.children.includes(o) ? 'see-through' : 'g-buffer') : cam && cam.isPerspectiveCamera ? 'other light' : 'full screen';
      const n = (o.name || (o.parent && o.parent.name) || (o.material && o.material.name) || 'unnamed').replace(/[\d.,-]+$/, ''), k = scene + ' | ' + n, q = F.rows[k] || (F.rows[k] = [0, 0]); q[0] += I.calls - c0; q[1] += I.triangles - t0; };
    if (r.isWebGPU) { const e = r._emit, p = r._prepare; r._prepare = function (o, m, cam, ...a) { const d = p.call(this, o, m, cam, ...a); if (d) { d.__o = o; d.__c = cam; } return d; }; r._emit = function (ps, d) { const I = r.info.render, t0 = I.triangles, c0 = I.calls; e.call(this, ps, d); if (d.__o) rec(d.__o, t0, c0, d.__c); }; }
    else { const f = r.renderBufferDirect; r.renderBufferDirect = function (cam, sc, g, m, o, gr) { const I = r.info.render, t0 = I.triangles, c0 = I.calls; f.call(this, cam, sc, g, m, o, gr); rec(o, t0, c0, cam); }; } });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  for (const s of shots) {
    await page.evaluate(([o]) => { const LR = window.realm.LR; LR.RENDER = false; window.realm.shot(Object.assign({}, o, { frames: 10 })); }, [s.o]);
    const step = (n, rec) => page.evaluate(([n, rec, walk]) => { const LR = window.realm.LR, F = window.__fc; F.rows = {}; F.on = rec; const cam = LR.cam, a = LR.cam.rotation; let ms = 0;
      for (let i = 0; i < n; i++) { cam.position.x += walk; const t = performance.now(); window.realm.shot({ frames: 1, keep: 1, eye: 1 }); ms += performance.now() - t; } F.on = false; return { rows: F.rows, ms: ms / n }; }, [n, rec, walk]);
    const c = await step(N, true);
    await cdp.send('Profiler.start'); const j = await step(JS, false); const { profile } = await cdp.send('Profiler.stop');
    await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true }); await step(JS, false); const heap = (await cdp.send('HeapProfiler.stopSampling')).profile, alloc = {}, named = (c) => c.functionName || '(' + c.url.split('/').pop().replace(/\?.*/, '') + ':' + (c.lineNumber + 1) + ':' + c.columnNumber + ')';
    { const go = (n) => { const b = n.selfSize / 1024 / JS; if (b) alloc[named(n.callFrame)] = (alloc[named(n.callFrame)] || 0) + b; n.children.forEach(go); }; go(heap.head); }
    const self = {}, whole = {}, dt = profile.timeDeltas, at = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map(); for (const n of profile.nodes) for (const c of n.children || []) up.set(c, n); profile.samples.forEach((id, i) => { const n = at.get(id), v = dt[i] / 1000 / JS, k = named(n.callFrame), had = new Set(); self[k] = (self[k] || 0) + v; for (let q = n; q; q = up.get(q.id)) { const w = named(q.callFrame); if (!had.has(w)) { had.add(w); whole[w] = (whole[w] || 0) + v; } } });
    const pass = {}; let calls = 0, tris = 0; for (const [k, [n, t]] of Object.entries(c.rows)) { const p = k.split(' | ')[0], q = pass[p] || (pass[p] = [0, 0]); q[0] += n / N; q[1] += t / N; calls += n / N; tris += t / N; }
    const skip = /^(\((program|idle|garbage collector|root)\)|beginRenderPass|finish|submit)$/, js = Object.entries(self).filter(([k]) => !skip.test(k)).reduce((a, [, v]) => a + v, 0);
    console.log(`\n${s.name}: ${calls.toFixed(0)} calls · ${(tris / 1e6).toFixed(2)} M triangles a live frame · JavaScript ${js.toFixed(2)} ms (garbage ${(self['(garbage collector)'] || 0).toFixed(2)})`);
    for (const [k, [n, t]] of Object.entries(pass).sort()) console.log(`  ${k.padEnd(14)} ${n.toFixed(0).padStart(4)} calls ${(t / 1e3).toFixed(0).padStart(6)} k`);
    console.log('  by layer: ' + Object.entries(c.rows).sort((a, b) => b[1][1] - a[1][1]).slice(0, top).map(([k, [n, t]]) => `${k} ${(t / N / 1e3).toFixed(0)} k/${(n / N).toFixed(1)}`).join(' · '));
    console.log('  by function (ms): ' + Object.entries(self).filter(([k]) => !skip.test(k)).sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · '));
    console.log('  with what it calls (ms): ' + Object.entries(whole).filter(([k]) => !skip.test(k)).sort((a, b) => b[1] - a[1]).slice(0, top * 3).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · '));
    console.log(`  memory asked for: ${Object.values(alloc).reduce((a, v) => a + v, 0).toFixed(0)} KB a frame: ` + Object.entries(alloc).sort((a, b) => b[1] - a[1]).slice(0, top * 1.5).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' · '));
    out.push({ whole, alloc, name: s.name, calls, tris, js, gc: self['(garbage collector)'] || 0, pass, rows: c.rows, self });
  }
  const m = (k) => out.reduce((a, s) => a + s[k], 0) / out.length; console.log(`\nmean of ${out.length}: ${m('calls').toFixed(0)} calls · ${(m('tris') / 1e6).toFixed(2)} M triangles · JavaScript ${m('js').toFixed(2)} ms a frame`);
  if (opt('json', '')) writeFileSync(opt('json'), JSON.stringify(out));
} finally { await browser.close(); }
