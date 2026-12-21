// machine-wilds · 90_app — boot, the loop, the render API.  A realm's last source calls LR.start({ … }).
{
  const T = THREE;
  // LR.start({ materials(LR), build(LR) → may be async, tour:[{x,z,look:[x,z]}…], strings:{…}, weather:{ tod, weather, auto } })
  LR.start = async (cfg = {}) => {
    try {
      LR.cfg = cfg;
      let canvas = document.getElementById('view'); LR.watchContext(canvas, cfg); const G = await LR.initGPU(canvas), r = G.renderer;
      if (G.canvas && G.canvas !== canvas) { canvas = G.canvas; LR.watchContext(canvas, cfg); }      // (WebGPU asked for and refused: WebGL on a fresh canvas)
      if (LR.RENDER) document.body.classList.add('render');
      // the canvas: on a desktop the tier's pixels a CSS pixel.  A phone or tablet gets two whatever the tier (its screen
      // has three; at one and a half, stretched, the page looked out of focus) and 2.4 M pixels at most (a tablet at two is
      // over 5 M); one that holds full scale with frames to spare is given two and a half (G.dprUp, set by the governor).
      // ?dpr= pins it.
      const size = () => { if (LR.RENDER) return [LR.qn('w', 1280), LR.qn('h', 720)]; let d = Math.min(window.devicePixelRatio || 1, LR.qn('dpr', 0) || (G.mobile ? Math.max(2, G.tier.dprCap) * (G.dprUp || 1) : G.tier.dprCap)); const px = window.innerWidth * window.innerHeight * d * d, lim = LR.qn('px', 0) ? LR.qn('px', 0) * 1e6 : G.safe2 ? 1e6 : G.mobile ? 2.4e6 : 8.3e6;      /* (?px=1: at most a megapixel — the diagnostic ladder and safe=2) */      /* (a desktop at most a 4K picture: a 5K display at 2× is 14.7 million pixels a pass) */ if (lim && px > lim) d *= Math.sqrt(lim / px); return [Math.round(window.innerWidth * d), Math.round(window.innerHeight * d)]; };
      // a page shown inside another page (a samples site's frame), on a phone, or with data saving on does not pull tens
      // of megabytes of scans unasked: it waits for a press, and says how much.  Elsewhere it starts at once.  ?go=1 skips the wait.
      if (!LR.RENDER && LR.ASSETS && LR.q('scan') !== '0' && !LR.q('go') && (window.self !== window.top || G.mobile || (navigator.connection && navigator.connection.saveData))) await new Promise((go) => {
        const t = Object.assign({ gate: 'Start — the scans arrive as you walk', gateOff: 'open without scans', gateFrom: 'from Poly Haven · CC0' }, cfg.strings || {}), bytes = (LR.ASSETS.bytes || 0) - (LR.models && !LR.models.heavy() ? LR.ASSETS.heavyBytes || 0 : 0), mb = bytes ? '≈ ' + Math.round(bytes / 1e6) + ' MB · ' : '';      /* a phone is not sent the trees */
        const box = document.createElement('div'), u = new URL(location.href); u.searchParams.set('scan', '0'); box.id = 'gate';
        // a realm may show a link of its own (strings.gateLink: { text, href }) in place of the size and the scans' source
        const own = t.gateLink && t.gateLink.href ? `<a class="own" target="_blank" rel="noopener" href="${String(t.gateLink.href).replace(/"/g, '&quot;')}"></a>` : `${mb}${t.gateFrom}`;
        box.innerHTML = `<button type="button"></button><span>${own} · <a class="off" href="${u.href.replace(/"/g, '&quot;')}"></a></span>`; box.querySelector('button').textContent = t.gate; box.querySelector('a.off').textContent = t.gateOff;
        if (box.querySelector('a.own')) box.querySelector('a.own').textContent = t.gateLink.text || t.gateLink.href;
        const bar = document.getElementById('bar'); (bar ? bar.parentNode : document.body).appendChild(box); if (bar) bar.style.visibility = 'hidden';
        box.querySelector('button').addEventListener('click', () => { box.remove(); if (bar) bar.style.visibility = ''; go(); }); });
      LR.progress(0.02, 'materials'); await LR.breath();
      LR.makeNoise(256);
      if (cfg.materials) await cfg.materials(LR);                       // may be async: scanned models are read here, before the bake
      await LR.mat.bake((i, n, name) => LR.progress(0.02 + 0.3 * (i + 1) / n, name));
      if (LR.q('view') === 'mats') { const [w, h] = size(); r.setSize(w, h, false); const sh = LR.mat.sheet(6); r.setRenderTarget(null); r.setViewport(0, 0, w, h); LR.blit(sh.material, null); window.realm = { canvas, info: () => ({ names: sh.names }) }; document.getElementById('veil').classList.add('gone'); window.READY = true; return; }
      LR.sky.init(); LR.render.initShadow(); LR.render.initPost();
      const cam = (LR.cam = new T.PerspectiveCamera(58, 16 / 9, 0.15, 12000)); /* (the land runs to ±8192: its corners are 11.6 km off) */ cam.rotation.order = 'YXZ';
      const [w0, h0] = size(); LR.render.scale = LR.RENDER ? LR.qn('scale', 1) : LR.qn('scale', G.mobile || G.auto || G.safe ? (G.tier.scaleMin + G.tier.scaleMax) / 2 : G.tier.scaleMax);      /* a guessed tier starts in the middle of its range: the governor raises it if the frames allow */ LR.render.resize(w0, h0);
      LR.progress(0.34, 'land'); await LR.breath();
      // ?cast=<kind>: not the realm but a studio — that kind alone on a grey floor (the cast sheet)
      const cast = LR.q('cast'); if (cast) { if (!LR.gym) throw new Error('the realm sets no LR.gym'); LR.gym({ studio: true }); LR.mech.studio(cast); cfg.tour = null; cfg.weather = { tod: 12.6, weather: 'clear' }; } else if (cfg.build) await cfg.build(LR);
      LR.progress(0.8, 'plants'); await LR.breath();
      if (LR.land.H && !LR.land.built) LR.land.build();
      LR.emit('built');
      if (LR.flora && LR.flora.build && !LR.flora.built) { await LR.flora.build(); LR.flora.built = true; }
      LR.progress(0.92, 'light'); await LR.breath();
      LR.render.bakeTopo(LR.world.topoHalf || 192);
      LR.wx.baseY = LR.world.baseY !== undefined ? LR.world.baseY : LR.land.h(0, 0);
      LR.emit('init');
      if (!LR.RENDER && LR.q('warm') !== '0') { LR.progress(0.95, 'shaders'); await LR.breath(); await LR.warm([LR.world.scene, LR.world.shadowScene, LR.world.forward], cam, (i, n) => LR.progress(0.95 + 0.05 * (i / n), 'shaders')); }
      const fit = () => { const [w, h] = size(); if (w !== LR.render.W || h !== LR.render.H) LR.render.resize(w, h); cam.aspect = LR.render.W / LR.render.H; cam.fov = cam.aspect >= 1.25 ? 58 : LR.clamp((2 * Math.atan(Math.tan((58 * Math.PI) / 360) * (1.25 / cam.aspect)) * 180) / Math.PI, 58, 86); cam.updateProjectionMatrix(); LR.player.fovSet = false;      /* (the scout's or the zoomed lens is taken from this one again) */ };
      fit(); LR.fit = fit; if (!LR.RENDER) window.addEventListener('resize', fit);
      const P = LR.player, sp = LR.world.spawn;
      // put the eye somewhere by hand (stills): x, z, compass yaw°, pitch°, y
      const place = (x, z, yawDeg, pitchDeg = 0, y) => { const gy = P.groundAt(x, z).y; /* the deck of a bridge or a pier, ice in winter, else the land */ cam.position.set(x, y === undefined || isNaN(y) ? gy + P.eye : y, z); cam.rotation.set((pitchDeg * Math.PI) / 180, (-yawDeg * Math.PI) / 180, 0); };
      let time = LR.RENDER ? 0 : LR.qn('t', 0);      // ?t=150: the live page's clock starts there (the machines are where they are at that second)
      const info = () => Object.assign({ gpu: G.name, tier: G.tierName, size: [LR.render.W, LR.render.H], inner: [LR.render.w, LR.render.h], tod: +LR.wx.tod.toFixed(2), wx: LR.wx.label(), worldTris: LR.world.stats.tris, solids: LR.world.solids.length, lightsAll: LR.world.lights.length }, LR.render.info);
      // still mode: realm.shot({ cam:[x,z,yaw,pitch,y], up, tod, weather, snow, wet, season, frames, t, dof, focus })
      // up: the eye this many metres above the ground instead of at head height (a look from above)
      const shot = (o = {}) => {
        if (o.cam) place(o.cam[0], o.cam[1], o.cam[2] || 0, o.cam[3] || 0, o.up !== undefined && !isNaN(o.up) ? P.groundAt(o.cam[0], o.cam[1]).y + o.up : o.cam[4]);
        LR.wx.snap(o); if (o.t !== undefined) time = o.t;
        LR.render.lens.shot = o.dof > 0 ? o.dof : 0; LR.render.lens.focus = o.focus > 0 ? o.focus : 0;      // dof: how much lens (1 = the tour's), focus: metres (none: the middle of the picture)
        const n = o.frames || 10; if (!o.keep) { LR.render.histValid = false; LR.render.frame = 0; }      /* (keep: go on from the frames before, as live — scripts/live-frames.mjs) */
        for (let i = 0; i < n; i++) { time += 1 / 60; LR.wx.time = time; LR.wx.frame++; LR.wx.apply(); if (LR.qn('dbg', 0)) LR.render.U.uExposure.value = 0.33; LR.emit('frame', time, 1 / 60, cam); LR.render.draw(cam, time, 1 / 60); }
        return info();
      };
      window.realm = { canvas, shot, info, place, LR };
      LR.cine.init(cfg.cine, cam); window.realm.cine = LR.cine;      // a film of shots played in the page (?film=1) or stepped by a script (89_cine)
      // film: the tour with the automatic round, one frame per call (render.mjs --film)
      let fdt = 1 / 30;
      window.realm.filmStart = (fps = 30) => { fdt = 1 / fps; time = 0; P.place(sp.x, sp.z, sp.yaw || 0); P.startTour(); if (cfg.round) LR.wx.round = cfg.round; LR.wx.snap({ weather: (cfg.weather && cfg.weather.weather) || 'clear', tod: (cfg.weather && cfg.weather.tod) || 16.6 }); LR.wx.set({ auto: true }); LR.render.histValid = false; LR.render.film = true; };
      window.realm.filmFrame = () => { time += fdt; P.update(fdt, cam); LR.wx.update(fdt, time); LR.emit('frame', time, fdt, cam); LR.render.draw(cam, time, fdt); };
      // a reel: shots whose camera and clock are functions of time (LR.start({ film: [{ name, dur, tod, weather, t, cam(u, LR, seconds) }] })),
      // so any frame can be drawn in any order and a render can stop and go on (scripts/film.mjs).  cam returns { at: [x, z], up (metres
      // over the ground; 1.68) | y, look: [x, y, z] | yaw°, pitch°, fov, dof, focus }
      { const shots = cfg.film || [], pose = (i, k, fps) => { const sh = shots[i], sec = k / fps, c = sh.cam(Math.min(1, sec / sh.dur), LR, sec), x = c.at[0], z = c.at[1], y = c.y !== undefined ? c.y : P.groundAt(x, z).y + (c.up === undefined ? P.eye : c.up);
            let yaw = c.yaw || 0, pitch = c.pitch || 0; if (c.look) { yaw = (Math.atan2(c.look[0] - x, -(c.look[2] - z)) * 180) / Math.PI; pitch = (Math.atan2(c.look[1] - y, Math.hypot(c.look[0] - x, c.look[2] - z)) * 180) / Math.PI; }
            return { cam: [x, z, yaw, pitch, y], t: (sh.t || 0) + sec * (sh.rate === undefined ? 1 : sh.rate), fov: c.fov, dof: c.dof || 0, focus: c.focus || 0, state: { tod: sh.tod, weather: sh.weather } }; };
        const aim = (q) => { place(q.cam[0], q.cam[1], q.cam[2], q.cam[3], q.cam[4]); cam.fov = q.fov || (LR.fit ? cam.fov : 58); if (q.fov) cam.updateProjectionMatrix(); };
        window.realm.reel = { shots: shots.map((sh) => ({ name: sh.name, dur: sh.dur })),
          // the first frame of a stretch: the hour, the weather and the meter settled, the picture's history started
          warm(i, k, fps) { const q = pose(i, k, fps); LR.render.film = false; if (LR.fit) LR.fit(); shot({ cam: q.cam, t: q.t - 1 / 60 * 8, tod: q.state.tod, weather: q.state.weather, frames: 8, dof: q.dof, focus: q.focus }); if (q.fov) { cam.fov = q.fov; cam.updateProjectionMatrix(); } LR.render.film = true; },
          frame(i, k, fps) { const q = pose(i, k, fps); aim(q); time = q.t; LR.wx.time = time; LR.wx.frame++; LR.wx.apply(); LR.render.lens.shot = q.dof; LR.render.lens.focus = q.focus; LR.emit('frame', time, 1 / fps, cam); LR.render.draw(cam, time, 1 / fps); return q; },
          pose }; }
      P.setTour(cfg.tour);
      if (LR.RENDER) {
        place(sp.x, sp.z, sp.yaw || 0); if (cfg.weather) LR.wx.snap({ weather: cfg.weather.weather, tod: cfg.weather.tod });      // a still starts in the realm's own hour and weather
        const c = (LR.q('cam', '') || '').split(',').map(Number);
        shot({ cam: c.length >= 2 && !isNaN(c[0]) ? c : null, tod: LR.qn('tod', undefined), weather: LR.q('wx', undefined), snow: LR.qn('snow', undefined), wet: LR.qn('wet', undefined), season: LR.qn('season', undefined), flash: LR.qn('flash', undefined), frames: LR.qn('frames', 10), t: LR.qn('t', 20) });
        document.getElementById('veil').classList.add('gone'); window.READY = true; return;
      }
      // live: start where the realm says (or ?at=x,z,yaw), on the tour and the automatic round unless asked otherwise
      const at = (LR.q('at', '') || '').split(',').map(Number);
      if (at.length >= 2 && !isNaN(at[0])) P.place(at[0], at[1], at[2] || 0); else P.place(sp.x, sp.z, sp.yaw || 0);
      const wx0 = cfg.weather || {};
      LR.wx.snap({ weather: LR.q('wx', wx0.weather || 'clear'), tod: LR.qn('tod', wx0.tod !== undefined ? wx0.tod : LR.wx.tod), wet: LR.qn('wet', undefined), puddle: LR.qn('puddle', undefined), season: LR.qn('season', undefined) });   /* ?wet=1&puddle=1: just after rain (it dries as you watch) */
      if (cfg.round) LR.wx.round = cfg.round;
      if (LR.q('auto', wx0.auto === false ? '0' : '1') !== '0' && (LR.q('auto') === '1' || (LR.q('wx') === undefined && LR.q('tod') === undefined)))      /* (?auto=1 with an hour: the round goes on from it) */ { LR.wx.set({ auto: true }); LR.wx.autoT = LR.qn('roundat', 0); }
      P.bind(canvas); if (P.tour && LR.q('tour', '1') !== '0') P.startTour(); if (LR.q('eye', '')) P.setView(LR.q('eye'));      // ?eye=third | top: start in that view
      let last = performance.now();
      const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(0.1, Math.max(0.0005, (now - last) / 1000)); last = now; if (document.hidden) return; time += dt; LR.emit('input', dt, cam); if (LR.cine.on) time = LR.cine.live(dt, time); LR.wx.update(dt, time); LR.emit('frame', time, dt, cam); LR.render.draw(cam, time, dt); LR.emit('after', time, dt); };
      LR.progress(1, ''); document.getElementById('veil').classList.add('gone'); window.READY = true; LR.readyAt = performance.now(); if (LR.q('diag')) setTimeout(() => LR.diagStep('ok'), 12000); if (LR.cine.has && LR.q('film', '0') === '1') LR.cine.play(); requestAnimationFrame(loop);
    } catch (e) { if (LR.gpu && LR.gpu.webgpu && LR.toWebGL(e && (e.message || e))) return; if (e && e.trouble) LR.trouble(e.trouble, cfg); else LR.fail(e.stack || e.message || e); }
  };
  // ── when the graphics will not start, or stop ────────────────────────────────────────────────────────────────────
  // 'nogl': no WebGL 2 context could be made.  'lost': the context was lost (the graphics process crashed or was reset).
  // A lost context reopens the page once in safe mode (?safe=1: lowest tier, optional passes
  // off — the smallest shaders); otherwise a panel says what happened and offers the ways on.
  LR.trouble = (kind, cfg = {}) => {
    if (LR.q('diag')) { LR.diagStep(kind); return; }
    if (LR.RENDER) { LR.fail(kind === 'nogl' ? 'no WebGL 2 context' : 'the WebGL context was lost'); return; }
    const t = Object.assign({ noglTitle: 'The 3D view could not start', nogl: 'This browser did not give the page WebGL 2. Turn on hardware acceleration in its settings, or — if a 3D page crashed a moment ago — close and reopen the browser, then load this page again.',
      lostTitle: 'The graphics stopped', lost: 'The browser lost its graphics context (the graphics driver was reset or ran out of memory).', again: 'Try again', safe: 'Open in safe mode (lowest quality)', gpu: 'graphics' }, cfg.strings || {});
    const u = (q) => { const x = new URL(location.href); for (const k in q) x.searchParams.set(k, q[k]); return x.href; };
    let box = document.getElementById('trouble'); if (!box) { box = document.createElement('div'); box.id = 'trouble'; document.body.appendChild(box); }
    const veil = document.getElementById('veil'); if (veil) veil.classList.add('gone');
    box.innerHTML = '<div><b></b><p></p><span class="btns"><a class="b1"></a><a class="b2"></a></span><small></small></div>';
    box.querySelector('b').textContent = kind === 'nogl' ? t.noglTitle : t.lostTitle; box.querySelector('p').textContent = kind === 'nogl' ? t.nogl : t.lost;
    const b1 = box.querySelector('.b1'), b2 = box.querySelector('.b2'); b1.textContent = t.again; b1.href = u({}); b2.textContent = t.safe; b2.href = u({ safe: '1', go: '1' }); if (LR.q('safe')) { b2.textContent = t.diag || 'Run a graphics check'; const x = new URL(location.origin + location.pathname); x.searchParams.set('diag', '1'); x.searchParams.set('go', '1'); x.searchParams.set('tour', '0'); for (const [a, b] of Object.entries(DIAG[0][1])) x.searchParams.set(a, b); b2.href = x.href; }      /* (safe mode too: the ladder finds what this card cannot take) */
    box.querySelector('small').textContent = LR.gpu ? `${t.gpu}: ${LR.gpu.name} · ${LR.gpu.tierName}${LR.gpu.safe ? ' · safe' : ''}` : LR.glWhy || '';
    window.FAILED = kind; };
  LR.watchContext = (canvas, cfg) => {
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (LR.RENDER) { LR.fail('the WebGL context was lost'); return; }
      if (LR.q('diag')) { LR.diagStep('lost'); return; }      /* (the ladder writes a loss down at once: a detour through safe mode turned it into NOGL) */
      let tried = false; try { tried = sessionStorage.getItem('lr-safe-tried') === location.pathname; } catch (err) { /* storage may be shut */ }
      // not yet in safe mode and not tried before in this tab: reopen once, small (the gear button leaves safe mode again)
      if (LR.q('safe') !== '1' && !tried) { try { sessionStorage.setItem('lr-safe-tried', location.pathname); } catch (err) { /* then it is offered by hand */ }
        const x = new URL(location.href); x.searchParams.set('safe', '1'); x.searchParams.set('go', '1'); location.replace(x.href); return; }
      if (LR.q('diag')) { LR.diagStep('lost'); return; }
      // in safe mode and lost again: once more at the smallest the engine can draw (?safe=2: no shadows, no lamps' light, no post
      // effects, one picture pixel a screen pixel and at most a megapixel)
      let tried2 = false; try { tried2 = sessionStorage.getItem('lr-safe2-tried') === location.pathname; } catch (err) { /* storage may be shut */ }
      if (LR.q('safe') === '1' && !tried2) { try { sessionStorage.setItem('lr-safe2-tried', location.pathname); } catch (err) { /* then by hand */ }
        const x = new URL(location.href); x.searchParams.set('safe', '2'); x.searchParams.set('go', '1'); location.replace(x.href); return; }
      LR.trouble('lost', cfg); }, false); };
  // ── ?diag=1: which part of the drawing a graphics card cannot take ─────────────────────────────────────────────────
  // A machine that loses its context even in safe mode cannot be looked at from here.  The page then walks a ladder on it:
  // the world with everything optional off, then one thing on at a time, up to the full page — each step a page of its own,
  // drawn for twelve seconds; a step that loses the context (or gets none) is written down and the next one opened.  At the
  // end a table says which steps lived; a photo of it is all that is needed to know what to fix (references/LESSONS.md).
  const DIAG_ALL = 'shadow,lamps,bloom,taa,mblur,vfx,fx,grass,water,dof,gi,ao,cloud,mirror,ssr,pcss,shafts,contact,skyshare,beamshadow,search';
  const DIAG = [
    ['the world, nothing optional, 1 MP', { q: 'low', dpr: '1', px: '1', off: DIAG_ALL }],
    ['+ sun shadows', { q: 'low', dpr: '1', px: '1', off: DIAG_ALL.replace('shadow,', '') }],
    ['+ machines\' lamps', { q: 'low', dpr: '1', px: '1', off: DIAG_ALL.replace('shadow,lamps,', '') }],
    ['+ bloom and anti-aliasing', { q: 'low', dpr: '1', px: '1', off: DIAG_ALL.replace('shadow,lamps,bloom,taa,', '') }],
    ['+ grass and water', { q: 'low', dpr: '1', px: '1', off: 'mblur,vfx,fx,dof,gi,ao,cloud,mirror,ssr,pcss,shafts,contact,skyshare,beamshadow,search' }],
    ['+ dust, sparks, rain', { q: 'low', dpr: '1', px: '1', off: 'mblur,dof,gi,ao,cloud,mirror,ssr,pcss,shafts,contact,skyshare,beamshadow,search' }],
    ['low tier, everything, 2 MP', { q: 'low', px: '2' }],
    ['low tier, everything, 3.7 MP', { q: 'low', px: '3.7' }],
    ['safe mode, the screen\'s own size', { safe: '1' }],
    ['low tier, everything', { q: 'low' }],
    ['medium tier', { q: 'medium' }],
    ['high tier (the sky machine\'s cloud)', { q: 'high' }],
  ];
  // (?diag=N typed by hand — no go=1, which every step the ladder opens carries: open step N with its own settings, so a
  // ladder cut short by a blocked browser goes on from the next step after a restart)
  if (!LR.RENDER && LR.q('diag') && !LR.q('go')) { const n = Math.min(DIAG.length, Math.max(1, Math.round(+LR.q('diag')) || 1)); const x = new URL(location.origin + location.pathname); x.searchParams.set('diag', String(n)); x.searchParams.set('go', '1'); x.searchParams.set('tour', '0'); for (const [a, b] of Object.entries(DIAG[n - 1][1])) x.searchParams.set(a, b); location.replace(x.href); }
  LR.diagStep = (result) => {
    const k = +LR.q('diag') - 1; let log = []; try { log = JSON.parse(localStorage.getItem('mw-diag') || '[]'); } catch (e) { /* none */ }
    if (k === 0) log = []; log[k] = { step: DIAG[k] ? DIAG[k][0] : '?', result, gpu: LR.gpu ? LR.gpu.name : '', px: LR.render ? `${LR.render.w}×${LR.render.h}` : `screen ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}`, why: LR.glWhy || '' };
    try { localStorage.setItem('mw-diag', JSON.stringify(log)); } catch (e) { /* the table below still shows */ }
    if (k + 1 < DIAG.length && result !== 'nogl') { const x = new URL(location.origin + location.pathname); x.searchParams.set('diag', String(k + 2)); x.searchParams.set('go', '1'); x.searchParams.set('tour', '0'); for (const [a, b] of Object.entries(DIAG[k + 1][1])) x.searchParams.set(a, b); setTimeout(() => location.replace(x.href), 800); return; }
    let box = document.getElementById('trouble'); if (!box) { box = document.createElement('div'); box.id = 'trouble'; document.body.appendChild(box); }
    const veil = document.getElementById('veil'); if (veil) veil.classList.add('gone');
    box.innerHTML = '<div style="max-width:640px;text-align:left"><b>Graphics check</b><p>Each step drew the world for twelve seconds. A photo of this table tells what to fix.' + (result === 'nogl' ? ' (The browser stopped giving WebGL to the page: close it fully, reopen, and run the rest from the next step.)' : '') + '</p><table style="font:12px/1.6 monospace;width:100%"></table><small></small></div>';
    const tb = box.querySelector('table'); DIAG.forEach((d, i) => { const r = log[i]; const tr = document.createElement('tr'); tr.innerHTML = `<td>${i + 1}</td><td>${d[0]}</td><td>${r ? (r.result === 'ok' ? 'ok' : r.result.toUpperCase()) : '—'}</td><td>${r && r.px ? r.px : ''}</td>`; tb.appendChild(tr); if (r && r.why) { const w = document.createElement('tr'); w.innerHTML = '<td></td><td colspan="3" style="opacity:.7"></td>'; w.lastChild.textContent = r.why; tb.appendChild(w); } });
    box.querySelector('small').textContent = (log.find((r) => r && r.gpu) || {}).gpu || ''; window.FAILED = 'diag'; };
}
