// machine-wilds · pass-cost.mjs — which full-screen passes and scenes cost the most to draw.  Each is drawn and waited for
// (a pixel read back) on this machine's renderer, which without a graphics card is the processor: the milliseconds are not a player's,
// the shares are a fair guide to where a pixel's work goes.  WebGL 2 only (it is the same shaders on WebGPU).
//   node scripts/pass-cost.mjs <realm-dir> [--shots "cam=…;tod=…|…"] [--frames 6] [--size 640x360] [--q "q=medium"] [--by]
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!args.includes('--size')) process.argv.push('--size', '640x360');
const { open, parseShot } = await import('./render.mjs'), { browser, page } = await open(), N = +opt('frames', 6);
try {
  await page.evaluate((BY) => { const LR = window.realm.LR, r = LR.gpu.renderer, gl = r.getContext(), PC = (window.__pc = { on: false, t: {}, p: {}, by: BY }), R = LR.render, px = new Uint8Array(4), names = new Map(); let depth = 0;
    const fb = gl.createFramebuffer(), tx = gl.createTexture(), t0 = gl.getParameter(gl.TEXTURE_BINDING_2D), f0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, t0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f0);
    // (a pixel read back: gl.finish returns at once in a browser)
    const wait = () => { const f = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); };
    for (const k in R) { const m = R[k]; if (m && m.isMaterial) names.set(m, k); } if (R.probes) for (const k in R.probes) if (R.probes[k] && R.probes[k].isMaterial) names.set(R.probes[k], k);
    const rec = (n, f) => { if (!PC.on || depth) return f(); depth++; wait(); const t = performance.now(); const v = f(); wait(); PC.t[n] = (PC.t[n] || 0) + performance.now() - t; depth--; return v; };
    const blit = LR.blit; LR.blit = (m, t, l) => rec('pass ' + (names.get(m) || m.name || 'other'), () => blit(m, t, l));
    // (--by: every layer of a scene drawn on its own as well, over what the pass has already drawn)
    const split = (s, c) => { const on = [], sh = R.shadow.cams.indexOf(c), key = (o) => (o.name || 'unnamed').replace(/^(tree|scan):.*/, '$1'); s.traverseVisible((o) => { if (o.isMesh) on.push(o); }); const ks = [...new Set(on.map(key))]; depth++; for (const k of ks) { for (const o of on) o.visible = key(o) === k; wait(); const t = performance.now(); rd(s, c); wait(); const n = (s === W.scene ? 'g-buffer | ' : 'shadow ' + sh + ' | ') + k; PC.p[n] = (PC.p[n] || 0) + performance.now() - t; } for (const o of on) o.visible = true; r.clear(true, true, false); depth--; };
    const W = LR.world, rd = r.render.bind(r); r.render = (s, c) => (PC.on && !depth && PC.by && (s === W.scene || s === W.shadowScene) ? split(s, c) : 0, rec)(s === W.scene ? 'scene: g-buffer' : s === W.shadowScene ? 'scene: shadow ' + R.shadow.cams.indexOf(c) : s === W.forward ? 'scene: see-through' : 'scene: other', () => rd(s, c)); }, args.includes('--by'));
  for (const s of opt('shots', 'cam=-57,38,-38,8;tod=14;wx=clear').split('|')) { const o = parseShot(s);
    const [t, by] = await page.evaluate(([o, N]) => { const LR = window.realm.LR, PC = window.__pc; LR.RENDER = false; PC.on = false; window.realm.shot(Object.assign({}, o, { frames: 4 })); PC.t = {}; PC.p = {}; PC.on = true; for (let i = 0; i < N; i++) window.realm.shot({ frames: 1, keep: 1 }); PC.on = false; return [PC.t, PC.p]; }, [o, N]);
    const l = Object.entries(t).map(([k, v]) => [k, v / N]).sort((a, b) => b[1] - a[1]), sum = l.reduce((a, q) => a + q[1], 0); console.log(`\n${s}: ${sum.toFixed(0)} ms a frame here`); for (const [k, v] of l) if (v / sum > 0.004) console.log(`  ${k.padEnd(24)} ${v.toFixed(1).padStart(7)} ms  ${((100 * v) / sum).toFixed(1).padStart(5)} %`);
    for (const [k, v] of Object.entries(by).map(([k, v]) => [k, v / N]).sort((a, b) => b[1] - a[1]).slice(0, 24)) console.log(`    ${k.padEnd(34)} ${v.toFixed(1).padStart(7)} ms`); }
} finally { await browser.close(); }
