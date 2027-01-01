// machine-wilds · 89_cine — a film played in the page.  Shots with a free camera (not the walker's eye) and the walker's body
// driven by keys, frame by frame; each shot sets its own hour, weather and machines' clock.  The same shots play live
// (?film=1, or realm.cine.play()) and are stepped offline to draw a film's frames (a realm's trailer.mjs).
//   a shot may say fault: k — the walker's fault crackles 1 + k times as often (a shot that shows it)
//   a shot may say calm: true — the walker's own fault holds still for it (a hero shot where a crackle would read as a glitch)
//   a shot may say scout: true — it is seen through the walker's own camera (80_player · 75_post: bowed, grainy, torn by its fault)
//   a shot may say relays: ['id', …] — these relays are awake in it (86_journey's lamps and blue lines; the player's own progress is not touched),
//   and h.wake(id) in its act wakes one there and then
//   a shot may say walk: m/s (the walker's walk in it: beside something slower than it), shake: 0…1 (less of the footfalls the
//   ground carries to the camera: under a lens that hardly moves, a file of small machines is a tremble of half a pixel)
//   a shot may say fog: k (its weather's fog, k times as thick), ev: k (k times the exposure) and lamp: false (the walker's own lamp out: it looks into the lens)
//   LR.start({ cine: (h) => ({ fps: 24, order: ['A', 'B'], range: { A: [0, 144] }, title: { big, small, line, repo (shown on the cards and, small, at the foot of the film), rights (a line on the cards), skip }, shots: {
//     A: { dur, tod, weather, T0, start: [x, z, yaw°], pitch, tod1 (the hour at the shot's end: time passes), view: 'first' | 'top' (the
//          walker's own camera instead of cam), zoom, rate (how fast the machines' clock runs: 3 for time passing), aware (true: machines near the walker turn their heads to it), dust (0…1: less of the giants' footfall dust, when the camera is in it), act(s, keys, state),
//          cam(s) → [[x, y, z], [look x, y, z], fov°] } } }) })
//   h: { LR, P (the walker), M (the machines), dt(), ease, lerp, damp(a, b, rate), at(ahead, right, up) (a point by the body),
//        low(point, height over the ground), floor(x, z, y), goTo(x, z, keys, run) (steer the body there; true when there),
//        U(name) (a machine), pose(unit, t) → { p, h, fw, rt }, rel(pose, ahead, right) → [x, z], yawOf(pose) }
// A camera inside a lamp's cone sees the cone's edge as a hard line across the picture: keep cameras out of the beams.
(() => {
  const C = (LR.cine = { on: false, ready: false });
  let wakes = null; C.lit = (id) => (!wakes ? null : id in wakes ? f / C.fps - wakes[id] : -1);      // seconds a relay has been awake in this shot (−1: asleep; null: no film)
  let torch0 = null, walk0 = null, make = null, cam = null, def = null, cur = null, name = '', dt = 1 / 24, clock = 0, f = 0, live = null;
  C.init = (fn, camera) => { make = fn || null; cam = camera; C.has = !!fn; };
  const ensure = () => { if (def || !make) return !!def; const P = LR.player, M = LR.mech;
    const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const F = () => [Math.sin(P.yaw), -Math.cos(P.yaw)], Rt = () => [Math.cos(P.yaw), Math.sin(P.yaw)], floor = (x, z, y) => P.groundAt(x, z, y === undefined ? P.y + 1.2 : y).y;
    const at = (a, r, up) => { const u = F(), v = Rt(); return [P.x + u[0] * a + v[0] * r, P.y + up, P.z + u[1] * a + v[1] * r]; };
    const low = (p, h) => { p[1] = floor(p[0], p[2], P.y + 3) + h; return p; };
    const goTo = (tx, tz, K, run) => { const dx = tx - P.x, dz = tz - P.z, d = LR.hyp(dx, dz); if (d < 0.45) return true; P.yaw += wrap(Math.atan2(dx, -dz) - P.yaw) * Math.min(1, 5 * dt); K.KeyW = true; if (run) K.ShiftLeft = true; return false; };
    const U = (n) => M.units.find((u) => u.name === n), pose = (u, t) => { const c = M.cmd(u, t), h = c.h; return { p: c.body.p, h, fw: [Math.cos(h), Math.sin(h)], rt: [-Math.sin(h), Math.cos(h)] }; };
    const rel = (q, a, r) => [q.p[0] + q.fw[0] * a + q.rt[0] * r, q.p[2] + q.fw[1] * a + q.rt[1] * r], yawOf = (q) => (q.h * 180) / Math.PI + 90;
    def = make({ LR, P, M, dt: () => dt, ease, lerp, damp: (a, b, k) => LR.damp(a, b, k, dt), at, low, floor, goTo, U, pose, rel, yawOf, wake: (id) => { if (!wakes) wakes = {}; if (!(id in wakes)) wakes[id] = f / C.fps; } });
    C.fps = def.fps || 24; C.order = def.order || Object.keys(def.shots); C.range = {}; for (const n in def.shots) C.range[n] = (def.range && def.range[n]) || [0, Math.round(def.shots[n].dur * C.fps)]; C.title = def.title || null; C.ready = true; return true; };
  const aim = (c, roll) => { const p = c[0], q = c[1], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]; cam.position.set(p[0], p[1], p[2]); cam.rotation.set(Math.atan2(dy, LR.hyp(dx, dz)), -Math.atan2(dx, -dz), roll || 0); if (Math.abs(cam.fov - c[2]) > 0.01) { cam.fov = c[2]; cam.updateProjectionMatrix(); } };
  // a shot with aware: true has the machines near the walker turn their heads to it (not to the camera)
  const eyes = () => { const P = LR.player; LR.mech.awareAt = cur && cur.aware ? [P.x, P.y + 1.4, P.z] : null; };
  const hour = (s) => { if (cur.tod1 !== undefined) LR.wx.snap({ tod: cur.tod + (cur.tod1 - cur.tod) * Math.max(0, Math.min(1, s / cur.dur)) }); };
  const start = (n) => { const P = LR.player; cur = def.shots[n]; name = n; cur.st = {}; P.act = null; wakes = cur.relays ? Object.fromEntries(cur.relays.map((id) => [id, -99])) : {}; if (LR.journey && LR.journey.all) for (const r of LR.journey.all) r.k = cur.relays && cur.relays.includes(r.id) ? 1 : 0; LR.dustK = cur.dust === undefined ? 1 : cur.dust; LR.shakeK = cur.shake === undefined ? 1 : cur.shake; LR.fogK = cur.fog === undefined ? 1 : cur.fog; LR.evK = cur.ev || 1; if (torch0 === null) torch0 = P.torch; if (walk0 === null) walk0 = P.walk; P.walk = cur.walk || walk0; P.torch = cur.lamp === false ? false : torch0; LR.mech.awareAt = null; P.ride = null; P.scout = !!cur.scout; P.scoutK = P.scout ? 1 : 0; C.fault = cur.fault || 0; C.calm = !!cur.calm; for (const u of LR.mech.units) if (u.aware) Object.assign(u.aware, { w: 0, yaw: 0, pitch: 0, n: 0, t: 0, seen: false }); LR.wx.set({ auto: false }); LR.wx.snap({ tod: cur.tod, weather: cur.weather }); P.stopTour(); if (P.wings) { P.flying = false; P.air = false; Object.assign(P.wings, { open: false, tw: 99, fly: false, amp: 0, brake: 0, tuck: 0, bank: 0 }); P.energy = 1; P.cineHand = true; }      /* (every shot begins with its wings folded; a shot opens them itself, P.openWings: no double tap from its hand) */
    P.place(cur.start[0], cur.start[1], cur.start[2]); P.pitch = cur.pitch || 0; P.setView(cur.view || 'third'); if (cur.zoom) P.zoom[P.view] = cur.zoom; if (cur.view && LR.fit) { LR.fit(); P.fovSet = false; } P.keys = {}; clock = cur.T0 - 1.0; f = 0; jump.p = null; jump.at = -9; };
  // one frame of the shot at the film's own rate: the hand, the body, the camera, the world — drawn or not
  const step = (draw) => { const P = LR.player, s = f / C.fps, K = {}; cur.act(s, K, cur.st); P.keys = K; P.update(dt, cam); hour(s); eyes(); if (!cur.view) { const c = cur.cam(s), was = jump.p; aim(c, Math.sin(s * 0.9) * 0.003);
      // a cut inside a shot (WU cuts on the frame the wings open): the eye leaps; the history starts again there, as at the
      // shot's head, or the shutter blurs the leap across the whole frame (WU frame 50, 2026-12-03). A leap: more than 6 m, or
      // more than 25° of turn, in one frame — a camera chasing a flier moves a metre or two
      const d = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], l = LR.hyp(d[0], d[1], d[2]) || 1; d[0] /= l; d[1] /= l; d[2] /= l;
      if (f > 0 && was && (LR.hyp(c[0][0] - was[0], c[0][1] - was[1], c[0][2] - was[2]) > 6 || d[0] * jump.d[0] + d[1] * jump.d[1] + d[2] * jump.d[2] < Math.cos((25 * Math.PI) / 180))) { LR.render.histValid = false; warm = !!draw; jump.at = f; }
      jump.p = c[0].slice(); jump.d = d; }
    clock += dt * (cur.rate || 1); LR.wx.update(dt, clock); LR.emit('frame', clock, dt, cam); if (draw) {
      // the history is warmed on the shot's first drawn frame, with the camera it really has (a shot that boards the walker at s = 0
      // swings the camera there: warmed before, the shutter saw that swing and smeared the whole first frame)
      if (warm) { warm = false; LR.render.histValid = false; for (let i = 0; i < 6; i++) { LR.emit('frame', clock, 1e-4, cam); LR.render.draw(cam, clock, 1e-4); }
        // the clock stood still for those, so the machines' last bones are still those of before the cut: a walker put into the
        // air at s = 0 was forty metres below a frame ago, and the shutter blurred all of it away (WC, 2026-12-22)
        const M = LR.mech; if (M && M.bonePrevData) { M.bonePrevData.set(M.boneData); M.bonePrevTex.needsUpdate = true; } }
      LR.render.draw(cam, clock, dt);
      // a film drawn frame by frame (?sub=3): the same instant drawn again with other jitters — the history then has something to
      // resolve on what the camera flies past (leaves, rivets), which a moving shot otherwise gives it nothing of
      const R = LR.render, n = LR.RENDER && R.film ? Math.max(1, LR.qn('sub', 1) | 0) : 1; for (let k = 1; k < n; k++) { R.sub = true; R.draw(cam, clock, 0); } R.sub = false; }
    f++; return s; };
  const settle = () => { const P = LR.player; for (let i = 0; i < C.fps; i++) { P.update(dt, cam); eyes(); clock += dt; LR.wx.update(dt, clock); LR.emit('frame', clock, dt, cam); } };      /* a second of standing before the shot: the body settles, the machines are where the clock says */
  // ── offline: a script steps the shots and saves what is drawn ──
  C.names = () => (ensure() ? Object.keys(def.shots) : []); C.frames = (n) => (ensure(), Math.round(def.shots[n].dur * C.fps)); C.dur = (n) => (ensure(), def.shots[n].dur); C.T0 = (n) => (ensure(), def.shots[n].T0);
  C.info = () => (ensure() ? { fps: C.fps, order: C.order, range: C.range, title: C.title } : null);
  let warm = false; const jump = { p: null, d: [0, 0, 1] };
  C.begin = (n, draw) => { ensure(); dt = 1 / C.fps; start(n); settle(); LR.render.histValid = false; warm = !!draw; };
  C.tick = (draw) => { const P = LR.player, s = step(draw); return { s: +s.toFixed(2), x: +P.x.toFixed(1), y: +P.y.toFixed(1), z: +P.z.toFixed(1), pitch: +P.pitch.toFixed(2), cam: [cam.position.x, cam.position.y, cam.position.z].map((v) => +v.toFixed(1)), there: cur.st.there || 0, air: !!P.air, leap: jump.at === f - 1, lens: (() => { const say = (L) => L.id + ' ' + L.d.toFixed(2) + ' m', W = LR.flora && LR.flora.lens ? LR.flora.lens(cam) : null, O = LR.models && LR.models.lens ? LR.models.lens([cam.position.x, cam.position.y, cam.position.z]) : null; return W ? say(W) : O && O.d < 0.4 ? say(O) : undefined; })() }; };
  C.state = () => ({ on: C.on, shot: name, index: live ? live.i : -1, s: live ? +live.s.toFixed(2) : f / (C.fps || 24), title: !!(live && live.tail >= 0) });
  C.time = () => clock; C.camNow = () => [cam.position.x, cam.position.y, cam.position.z, cam.rotation.y];
  // ── live: the page plays the film itself; Esc (or a click on "walk") hands the walker back ──
  let veil = null, hint = null, card = null, mark = null;
  const dom = () => { if (veil) return; const mk = (css, html) => { const e = document.createElement('div'); e.style.cssText = css; if (html) e.innerHTML = html; document.body.appendChild(e); return e; };
    veil = mk('position:fixed;inset:0;background:#07090b;opacity:1;transition:opacity .9s;pointer-events:none;z-index:40');
    const t = C.title || {}; card = mk('position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#e9e4d6;font-family:system-ui,sans-serif;opacity:0;transition:opacity 1s;pointer-events:none;z-index:41;text-align:center',
      `<div style="font-size:min(9vw,64px);font-weight:700;letter-spacing:.14em">${t.big || ''}</div><div style="width:120px;height:2px;background:#c8532e;margin:22px 0 18px"></div><div style="font-size:min(3.4vw,20px);letter-spacing:.42em;opacity:.78">${t.small || ''}</div><div style="font-size:min(2.8vw,15px);letter-spacing:.2em;opacity:.5;margin-top:14px">${t.line || ''}</div>${t.repo ? `<div style="font:min(2.4vw,14px) ui-monospace,monospace;letter-spacing:.12em;opacity:.6;margin-top:26px">${t.repo}</div>` : ''}${t.rights ? `<div style="font-size:min(2.2vw,12px);letter-spacing:.08em;opacity:.42;margin-top:10px">${t.rights}</div>` : ''}`);
    mark = mk('position:fixed;right:14px;bottom:10px;z-index:39;font:11px system-ui,sans-serif;letter-spacing:.04em;color:#fff;opacity:.42;text-shadow:0 1px 1px rgba(0,0,0,.4);pointer-events:none', t.repo || '');      /* where the work lives, small, at the foot of the film */
    hint = mk('position:fixed;left:14px;bottom:12px;z-index:42;font:12px system-ui,sans-serif;color:#e9e4d6;opacity:.55;cursor:pointer;padding:6px 10px;border:1px solid rgba(233,228,214,.35);border-radius:6px;background:rgba(7,9,11,.35)', t.skip || 'Esc · walk');
    hint.addEventListener('click', () => C.stop()); window.addEventListener('keydown', (e) => { if (C.on && e.code === 'Escape') C.stop(); }); };
  const cut = (i) => { live.i = i; const n = C.order[i]; dt = 1 / C.fps; start(n); settle(); for (let k = 0; k < C.range[n][0]; k++) step(false); live.s = f / C.fps; live.end = C.range[n][1] / C.fps; LR.render.histValid = false; };
  C.play = () => { if (C.on) return true; if (!ensure() || !C.order.length) return false; dom(); if (LR.hud && LR.hud.menu) LR.hud.openMenu(false); if (LR.player.release) LR.player.release(); C.zoomWas = Object.assign({}, LR.player.zoom); const hud = document.getElementById('hud'); if (hud) { C.hudWas = hud.style.display; hud.style.display = 'none'; } hint.style.display = ''; mark.style.display = ''; veil.style.opacity = 1; card.style.opacity = 1; C.on = true; live = { i: 0, s: 0, end: 0, tail: -1, head: 2.8 }; C.auto = LR.wx.auto; cut(0); return true; };      /* the card first: the work's name and where it lives */
  C.stop = () => { if (!C.on) return; C.on = false; wakes = null; LR.player.act = null; C.fault = 0; C.calm = false; LR.dustK = 1; LR.shakeK = 1; LR.fogK = 1; LR.evK = 1; if (torch0 !== null) { LR.player.torch = torch0; torch0 = null; } if (walk0 !== null) { LR.player.walk = walk0; walk0 = null; } LR.player.cineHand = false; LR.mech.awareAt = null; LR.player.scout = false; const P = LR.player, sp = LR.world.spawn, hud = document.getElementById('hud'); if (hud) hud.style.display = C.hudWas || ''; if (hint) hint.style.display = 'none'; if (mark) mark.style.display = 'none'; if (card) card.style.opacity = 0; if (veil) veil.style.opacity = 0;
    P.keys = {}; P.grounded(); P.orb.yaw = 0; Object.assign(P.zoom, C.zoomWas); P.place(sp.x, sp.z, sp.yaw || 0); P.setView('third'); if (LR.fit) LR.fit();      /* (off the deck or out of the air of the shot it was skipped in) */ const w = (LR.cfg && LR.cfg.weather) || {}; LR.wx.snap({ weather: w.weather || 'clear', tod: w.tod === undefined ? 16.6 : w.tod }); if (C.auto) LR.wx.set({ auto: true }); LR.render.histValid = false; LR.emit('cine', false); };
  // called by the page's loop once a frame while the film is on: returns the machines' clock for this frame
  C.live = (rdt, time) => { if (!C.on || !cur) return time; const P = LR.player; dt = Math.min(rdt, 1 / 12);
    if (live.head > 0) { live.head -= rdt; if (live.head <= 0.6) card.style.opacity = 0; if (live.head <= 0) veil.style.opacity = 0; return clock; }
    if (live.tail >= 0) { live.tail += rdt; if (live.tail > 5.2) C.stop(); return clock; }      /* the title card, then the walker is handed the world */
    live.s += dt; f = Math.round(live.s * C.fps);
    if (live.s >= live.end) { if (live.i + 1 < C.order.length) cut(live.i + 1); else { live.tail = 0; veil.style.opacity = 1; card.style.opacity = 1; return clock; } }
    if (live.i === C.order.length - 1 && live.end - live.s < 1.2) veil.style.opacity = 1;
    const K = {}; cur.act(live.s, K, cur.st); P.keys = K; hour(live.s); eyes(); if (!cur.view) aim(cur.cam(live.s), Math.sin(live.s * 0.9) * 0.003); clock += dt * (cur.rate || 1); return clock; };
})();
