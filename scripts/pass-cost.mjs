// machine-wilds · pass-cost.mjs — which full-screen passes and scenes cost the most to draw.  Each is drawn and waited for
// (gl.finish) on this machine's renderer, which without a graphics card is the processor: the milliseconds are not a player's,
// the shares are a fair guide to where a pixel's work goes.  WebGL 2 only (it is the same shaders on WebGPU).
//   node scripts/pass-cost.mjs <realm-dir> [--shots "cam=…;tod=…|…"] [--frames 6] [--size 640x360] [--q "q=medium"]
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!args.includes('--size')) process.argv.push('--size', '640x360');
const { open, parseShot } = await import('./render.mjs'), { browser, page } = await open(), N = +opt('frames', 6);
try {
  await page.evaluate(() => { const LR = window.realm.LR, r = LR.gpu.renderer, gl = r.getContext(), PC = (window.__pc = { on: false, t: {} }), R = LR.render, px = new Uint8Array(4), names = new Map(); let depth = 0;
    const wait = () => gl.finish();
    for (const k in R) { const m = R[k]; if (m && m.isMaterial) names.set(m, k); } if (R.probes) for (const k in R.probes) if (R.probes[k] && R.probes[k].isMaterial) names.set(R.probes[k], k);
    const rec = (n, f) => { if (!PC.on || depth) return f(); depth++; wait(); const t = performance.now(); const v = f(); wait(); PC.t[n] = (PC.t[n] || 0) + performance.now() - t; depth--; return v; };
    const blit = LR.blit; LR.blit = (m, t, l) => rec('pass ' + (names.get(m) || m.name || 'other'), () => blit(m, t, l));
    const W = LR.world, rd = r.render.bind(r); r.render = (s, c) => rec(s === W.scene ? 'scene: g-buffer' : s === W.shadowScene ? 'scene: shadow ' + R.shadow.cams.indexOf(c) : s === W.forward ? 'scene: see-through' : 'scene: other', () => rd(s, c)); });
  for (const s of opt('shots', 'cam=-57,38,-38,8;tod=14;wx=clear').split('|')) { const o = parseShot(s);
    const t = await page.evaluate(([o, N]) => { const LR = window.realm.LR, PC = window.__pc; LR.RENDER = false; PC.on = false; window.realm.shot(Object.assign({}, o, { frames: 4 })); PC.t = {}; PC.on = true; for (let i = 0; i < N; i++) window.realm.shot({ frames: 1, keep: 1 }); PC.on = false; return PC.t; }, [o, N]);
    const l = Object.entries(t).map(([k, v]) => [k, v / N]).sort((a, b) => b[1] - a[1]), sum = l.reduce((a, q) => a + q[1], 0); console.log(`\n${s}: ${sum.toFixed(0)} ms a frame here`); for (const [k, v] of l) if (v / sum > 0.004) console.log(`  ${k.padEnd(24)} ${v.toFixed(1).padStart(7)} ms  ${((100 * v) / sum).toFixed(1).padStart(5)} %`); }
} finally { await browser.close(); }
