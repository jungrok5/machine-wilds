// machine-wilds · phone-test/probe.js — runs inside the game's page (put before its module by scripts/phone-test.mjs, never in docs/): how each frame went, told
// to the page around it every five seconds.  Nothing is sent anywhere else; no name, nothing typed.
(() => {
  // the settings come in the frame's name, so the page's address need not carry them; a page the engine itself reopens keeps its own
  if (!location.search && window.name) try { history.replaceState(null, '', location.pathname + '?' + window.name); } catch (e) { /* as it is */ }
  let t0 = performance.now(); const tell = (m) => { try { parent.postMessage(Object.assign({ wilds: 1 }, m), '*'); } catch (e) { /* nobody there */ } }, r1 = (x, k = 10) => Math.round(x * k) / k;
  let dts = [], work = [], own = 0, last = 0, ready = 0, from = 0, hidden = 0, stopped = false; const errs = [];
  const err = (s) => { if (errs.length < 12 && !errs.some((x) => x[1] === String(s).slice(0, 300))) { errs.push([r1((performance.now() - t0) / 1000), String(s).slice(0, 300)]); tell({ kind: 'error', errs }); } };
  addEventListener('error', (e) => err((e.message || 'a file failed: ' + ((e.target && (e.target.src || e.target.href)) || '?')) + ' ' + (e.lineno || '')), true); addEventListener('unhandledrejection', (e) => err('promise: ' + ((e.reason && e.reason.message) || e.reason)));
  for (const k of ['error', 'warn']) { const was = console[k]; console[k] = (...a) => { if (k === 'error' || /webgpu|lost/i.test(a.join(' '))) err(k + ': ' + a.map(String).join(' ')); was.apply(console, a); }; }
  addEventListener('securitypolicyviolation', (e) => err(`the page's rules stopped ${e.violatedDirective}: ${String(e.blockedURI).slice(0, 80)}`));
  document.addEventListener('webglcontextlost', () => err('the WebGL context was lost'), true);
  // the page's own work in a frame: every callback the engine hangs on requestAnimationFrame
  const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); try { f(t); } finally { own += performance.now() - a; } });
  const at = (a, q) => (a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0), mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const long = [];
  const where = () => { const L = window.realm && window.realm.LR, P = L && L.player, R = L && L.render, W = L && L.wx; return { L, P, R, W }; };
  const beat = (t) => { raf(beat); const o = own; own = 0;
    if (document.hidden) { last = 0; hidden++; return; }
    if (!ready && window.READY) { const { L } = where(), E = performance.getEntriesByType('resource'), G = (L && L.gpu) || {}; ready = performance.now(); from = ready; last = 0;
      tell({ kind: 'ready', load: { s: r1((ready - t0) / 1000), files: E.length }, dev: { ua: navigator.userAgent, gpu: String(G.name || ''), webgpu: !!G.webgpu, tier: G.tierName, mobile: !!G.mobile, cores: navigator.hardwareConcurrency || 0, mem: navigator.deviceMemory || 0, screen: [screen.width, screen.height, devicePixelRatio], view: [innerWidth, innerHeight] }, q: location.search }); return; }
    // (after the graphics stopped the page shows a card over an empty picture, sixty times a second: those are not frames)
    if (stopped || document.getElementById('trouble')) { if (!stopped) { stopped = true; err('stopped: ' + document.getElementById('trouble').innerText.replace(/\s+/g, ' ')); tell({ kind: 'stopped', at: r1((t - ready) / 1000) }); } return; }
    if (!ready) return; if (!last) { last = t; return; } const dt = t - last; last = t; dts.push(dt); work.push(o);
    if (dt > 50) { const { P } = where(); long.push([r1((t - ready) / 1000), r1(dt), r1(o), P ? Math.round(P.x) : 0, P ? Math.round(P.z) : 0]); if (long.length > 60) { long.sort((a, b) => b[1] - a[1]); long.length = 40; } }
    if (performance.now() - from > 5000) { from = performance.now(); const { L, P, R, W } = where(), I = (R && R.info) || {}, d = dts.slice().sort((a, b) => a - b), w = work.slice().sort((a, b) => a - b); dts = []; work = [];
      // [s since the start, frames, mean ms, half under, 95 % under, the longest, own work: mean, 95 %, pixels wide, high, scale, calls, M triangles, x, z, y over the land, hour, weather, on the tour, tier]
      tell({ kind: 'row', row: [r1((from - ready) / 1000), d.length, r1(mean(d)), r1(at(d, 0.5)), r1(at(d, 0.95)), r1(d[d.length - 1] || 0), r1(mean(w)), r1(at(w, 0.95)), R ? R.w : 0, R ? R.h : 0, R ? r1(R.scale, 100) : 0, I.allCalls || 0, r1((I.tris || 0) / 1e6, 100), P ? Math.round(P.x) : 0, P ? Math.round(P.z) : 0, P && L ? Math.round(P.y - L.land.h(P.x, P.z)) : 0, W ? r1(W.tod) : 0, W ? String((W.want && W.want.weather) || '') : '', P && P.touring ? 1 : 0, (L && L.gpu && L.gpu.tierName) || ''], long: long.slice().sort((a, b) => b[1] - a[1]).slice(0, 30), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0, hidden }); } };
  // the scans come from the menu, packed (scripts/phone-test.mjs): every request for one of them is answered from its pack; then the game starts
  const begin = ({ blobs, index }) => { const made = new Map(), type = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', ogg: 'audio/ogg' };
    const of = (u) => { if (typeof u !== 'string') return u; const k = decodeURIComponent(u.replace(/^\.\//, '').split('?')[0]), e = index[k]; if (!e) return u; if (!made.has(k)) made.set(k, URL.createObjectURL(blobs[e[0]].slice(e[1], e[1] + e[2], type[k.split('.').pop()] || 'application/octet-stream'))); return made.get(k); };
    const open = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u, ...a) { return open.call(this, m, of(u), ...a); };
    const get = window.fetch.bind(window); window.fetch = (u, o) => get(of(u), o);
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get: src.get, set(u) { src.set.call(this, of(u)); } });
    t0 = performance.now(); const s = document.createElement('script'); s.type = 'module'; s.textContent = document.getElementById('game-code').textContent; document.body.append(s); };
  addEventListener('message', (e) => { if (e.data && e.data.wildsPacks && e.source === parent) begin(e.data.wildsPacks); });
  // what each pass costs here and now (WebGL 2): every pass is drawn and waited for, a pixel read back, for a few frames of the
  // play itself.  Waiting makes the whole slower than it is: the shares are what it tells.  (scripts/pass-cost.mjs does the same in a script.)
  const cost = (N) => { const { L: LR, R } = where(); if (!LR || (LR.gpu && LR.gpu.webgpu)) return tell({ kind: 'cost', none: 'WebGL 2 only' });
    const r = LR.gpu.renderer, gl = r.getContext(), W = LR.world, px = new Uint8Array(4), names = new Map(), sum = {}, blit = LR.blit, draw = r.render; let depth = 0, n = 0;
    const fb = gl.createFramebuffer(), tx = gl.createTexture(), t0 = gl.getParameter(gl.TEXTURE_BINDING_2D), f0 = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindTexture(gl.TEXTURE_2D, tx); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1); gl.bindTexture(gl.TEXTURE_2D, t0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f0);
    const wait = () => { const f = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, f); };
    for (const k in R) if (R[k] && R[k].isMaterial) names.set(R[k], k); if (R.probes) for (const k in R.probes) if (R.probes[k] && R.probes[k].isMaterial) names.set(R.probes[k], k);
    const rec = (k, f) => { if (depth) return f(); depth++; try { wait(); const t = performance.now(), v = f(); wait(); sum[k] = (sum[k] || 0) + performance.now() - t; return v; } finally { depth--; } };
    LR.blit = (m, t, l) => rec('pass ' + (names.get(m) || m.name || 'other'), () => blit(m, t, l));
    r.render = (s, c) => rec(s === W.scene ? 'scene: g-buffer' : s === W.shadowScene ? 'scene: shadow ' + R.shadow.cams.indexOf(c) : 'scene: ' + (s.name || 'other'), () => draw.call(r, s, c));
    const step = () => { if (n++ < N) return raf(step); LR.blit = blit; r.render = draw; gl.deleteFramebuffer(fb); gl.deleteTexture(tx); const { P, W: X } = where();
      tell({ kind: 'cost', cost: { at: r1((performance.now() - ready) / 1000), x: Math.round(P.x), z: Math.round(P.z), tod: r1(X.tod), size: [R.w, R.h, r1(R.scale, 100)], ms: Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, r1(v / N, 100)]).sort((a, b) => b[1] - a[1]).slice(0, 40)) } }); };
    raf(step); };
  addEventListener('message', (e) => { if (e.data && e.data.wildsCost && ready) cost(12); });
  raf(beat); tell({ kind: 'open', gpu: !!navigator.gpu });
})();
