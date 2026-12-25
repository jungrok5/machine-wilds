// machine-wilds · 80_player — walking.  Keyboard (W A S D / arrows, Q E or ← → to turn, Shift to run, Space to hop),
// mouse (click to look freely, or drag), touch (left thumb moves, right thumb looks), a gamepad (left stick walks,
// right stick looks, a trigger or a pressed stick runs, A hops; on a phone a tap of the looking thumb hops).  The walker stands
// on the land, on bridges and piers, on the frozen pond; cannot pass walls, trunks, fences or deep water — but a parapet or a
// barrier with a top ({ y0, y1 } on its solid) is hopped onto and stepped off, and whoever steps off a deck falls and lands.  Until the first input
// the eye strolls a tour on its own.  R (a pad's X) is "use": a realm's hooks (P.hooks) read P.use.  Whoever stands on something that moves
// (P.ride: a machine's lift, its deck) is carried by it: { unit, frame() → the platform's frame { x, y, z, p } this frame, local: [x, y, z]
// where on it, clamp(x, z) → [x, z] (where on it one may walk), update(P, F) (the realm's: getting off, moving on) }.
{
  const T = THREE;
  const P = (LR.player = { input: 'keys', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, air: false, eye: 1.68, radius: 0.34, walk: 2.5, run: 5.8, hop: 5.0, mantle: 0.4, view: 'first', zoom: { first: 1, third: 4.4, top: 13 }, torch: !LR.RENDER || LR.q('torch') === '1', scout: LR.q('scout') === '1', prep: 0, bob: 0, speed: 0, moving: false, running: false, surface: 'grass', touring: false, tourS: 0, idle: 0, keys: {}, look: { dx: 0, dy: 0 }, stick: { x: 0, y: 0, active: false }, pad: { x: 0, y: 0, run: false, hop: false }, locked: false, enabled: true });
  const W = LR.world; P.hooks = []; P.ride = null;
  // ── the MMO camera (behind and above, live play): the eye circles the body on its own — P.orb.yaw, relative to the body's
  // heading — so the walker can be seen from any side, from below and from above.  Moving goes where the eye looks plus the
  // stick's (or W A S D's) angle, and the body turns to it in steps (its own feet: 48_mech_avatar).  Flying steers toward where
  // the eye looks; looking up while pushing on climbs (beats), looking down dives, ▲ / Space beats, ▼ / X dives.  Inside the head
  // and in a film the eye and the body stay one (orb 0), as they were.
  P.orb = { yaw: 0 }; P.btn = { jump: false, down: false }; P.lookT = 9;
  const mmo = () => P.view !== 'first' && !LR.RENDER && !P.cineHand && !(LR.cine && LR.cine.on);
  // the body does something by itself for a moment (86_journey: it walks up to a relay's terminal and touches it).  o = { at() →
  // { p: the point, n: [x, z] the way out from it }, done(): what the touch does }.  Whatever hinders it — a wall, a step of the
  // player's own, flight, the first view (no body to show) — done() comes at once: the key always does its work
  P.touch = (o) => { const R = P.view !== 'first' && P.body && !P.air && LR.mech.touchReach ? LR.mech.touchReach(P.body) : null; if (!R) { o.done(); return false; } P.act = Object.assign({ t: 0, k: -1, reach: R }, o); return true; };
  const actDone = () => { const A = P.act; if (A && !A.said) { A.said = true; A.done(); } }, actEnd = () => { actDone(); P.act = null; };
  // its steps: [vx, vz] while it walks up or stands there, null when the legs are the player's again
  const acting = (dt, mag) => { const A = P.act; if (!A) return null; const T = LR.mech.TOUCH; A.t += dt; if (P.air || P.view === 'first' || (mag > 0.15 && (A.k > T.on + 0.12 || (A.k < 0 && A.t > 0.45)))) { actEnd(); return null; }      /* (a key still down from the walk there does not call it off) */
    if (A.k >= 0) { A.k += dt; if (A.k >= T.on + 0.05) actDone(); if (A.k >= T.end) P.act = null; return [0, 0]; }
    const q = A.at(), sx = q.p[0] + q.n[0] * A.reach[0], sz = q.p[2] + q.n[1] * A.reach[0], dx = sx - P.x, dz = sz - P.z, d = LR.hyp(dx, dz), face = d > 0.7 ? Math.atan2(dx, -dz) : Math.atan2(-q.n[0], q.n[1]), by = LR.wrapPi(face - P.yaw), turn = (A.w = (A.w || 0) + LR.clamp(LR.clamp(by * 7, -3.6, 3.6) - (A.w || 0), -30 * dt, 30 * dt)) * dt;      /* (the turn gathers speed and gives it up: from one frame to the next it spun) */ P.yaw += turn; if (mmo()) P.orb.yaw -= turn;
    if (d > 5) { P.act = null; return null; }      /* (put down somewhere else meanwhile) */
    if (d < 0.12 && Math.abs(by) < 0.07 && P.speed < 0.35) { A.k = 0; return [0, 0]; } if (A.t > 3) { actEnd(); return null; }
    const v = Math.min(P.walk, d * 5) * (d > 0.7 ? Math.max(0.15, Math.cos(by)) : 1); return d > 0.03 ? [(dx / d) * v, (dz / d) * v] : [0, 0]; };
  P.mmo = mmo; P.camYaw = () => P.yaw + (mmo() ? P.orb.yaw : 0);
  // turn the body toward the eye's heading plus the input's angle, keeping the eye where it is; → the heading to move along
  const steer = (fwd, side, dt, rate) => { const mag = Math.min(1, LR.hyp(fwd, side)); if (mag < 0.01) return null; const h = P.camYaw() + Math.atan2(side, fwd), d = LR.clamp(LR.wrapPi(h - P.yaw) * (1 - Math.exp(-dt * rate)), -4.2 * dt, 4.2 * dt); P.yaw += d;      /* (at most a half turn in three quarters of a second: the feet step it round, they do not skate) */ P.orb.yaw -= d; return { h, mag }; };
  // ── wings (48_mech_wings): a double tap of Space (a pad's A twice, two taps of the looking thumb) opens them and the walker
  // flies; again closes them and it falls.  Flying: it glides, losing height slowly; Space held beats the wings and climbs, on
  // what charge they have (it comes back gliding, and fast in a storm near the sky machine: LR.wingCharge); W dives, S flares,
  // Shift tucks into a stoop; A D (or the look) bank it round.  It lands where the ground or a deck meets it (LR.pads: a
  // platform that can be landed on — { frame(), rect: [x0, x1, z0, z1], y, board(local) }) ──
  P.flying = false; P.wings = { open: false, tw: 99, amp: 0, ph: 0, bank: 0, brake: 0, tuck: 0, speed: 0, gust: 0, t: 0, fly: false }; P.energy = 1; P.fs = 0; LR.pads = LR.pads || [];
  // (the flight itself — the launch, the beat, the bank, the flare, the touchdown — is LR.mech.flight's: the gym flies the same)
  const FL = () => LR.mech && LR.mech.flight;
  P.openWings = (o = {}) => { if (P.flying || !FL()) return; if (P.load) { LR.emit('heavy'); return; } P.runOut = 0; FL().open(P, o);
    if (P.view === 'first' && o.keepView !== true) { P.viewBeforeFly = 'first'; P.setView('third'); } LR.emit('wings', { open: true, x: P.x, y: P.y, z: P.z }); };
  P.closeWings = () => { if (!P.flying || !FL()) return; FL().close(P); LR.emit('wings', { open: false, x: P.x, y: P.y, z: P.z }); };
  // off whatever carries it, wings folded, on its feet: the tour starts so, and a film hands the walker back so
  const grounded = (P.grounded = () => { P.ride = null; P.rideDelta = null; P.flying = false; P.air = false; P.vx = P.vy = P.vz = 0; P.hopT = undefined; P.prep = 0; P.tapHop = false; P.launch = undefined; P.runOut = 0; Object.assign(P.wings, { open: false, tw: 99, fly: false, amp: 0, brake: 0, tuck: 0, bank: 0, prep: 0, reach: 0, hold: 0, landT: 9 }); if (P.viewBeforeFly) { P.setView(P.viewBeforeFly); P.viewBeforeFly = null; } });
  const land = () => { const L = P.landing || {}; if (L.pad) L.pad.board(L.local); P.dipV = Math.min(2.4, 0.4 + (L.fs || 0) * 0.08);      /* (the eye's own give; the body's is the avatar's) */
    if (P.viewBeforeFly) { P.setView(P.viewBeforeFly); P.viewBeforeFly = null; } LR.emit('landed', { speed: L.hard ? 7 : 3.5 + Math.max(0, -(L.vy || 0)), surface: L.pad ? 'stone' : P.surfaceAt ? P.surfaceAt(P.x, P.z) : 'grass', wings: true }); };
  // falling, wings folded, through a deck that can be stood on (LR.pads) between two frames: on to it
  const dropOn = (yWas) => { for (const pd of LR.pads) { const F = pd.frame && pd.frame(); if (!F) continue; const at = (y) => { const q = [P.x - F.p[0], y - F.p[1], P.z - F.p[2]]; return [F.x, F.y, F.z].map((a) => q[0] * a[0] + q[1] * a[1] + q[2] * a[2]); }, a = at(yWas), l = at(P.y), [x0, x1, z0, z1] = pd.rect;
      if (a[1] < pd.y - 0.3 || l[1] > pd.y || l[0] < x0 || l[0] > x1 || l[2] < z0 || l[2] > z1) continue;
      const v = -P.vy; P.air = false; P.vy = 0; pd.board([l[0], pd.y, l[2]]); P.dipV = Math.min(3.2, Math.max(0, v - 3) * 0.28); LR.emit('landed', { speed: v, surface: 'stone' }); return true; }
    return false; };
  let spaceWas = false, lastTap = -9, tapN = 0;
  // the floor under a point: land, or a deck within a step of where we stand
  const groundOf = (x, z, yNow, walk) => {
    let y = LR.land.h(x, z), surf = null;
    for (const f of W.floors) { if (f.walk && !walk) continue; const dx = x - f.x, dz = z - f.z, lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c; if (Math.abs(lx) <= f.hx && Math.abs(lz) <= f.hz) { const fy = f.h(lx, lz); if (fy > y && (yNow === undefined || fy - yNow < 0.75)) { y = fy; surf = f.surface || 'stone'; } } }
    // a solid that has a top (a parapet, a barrier: { y0, y1 }) can be stood on by whoever has got that high — a hop is enough for
    // anything up to about a metre: over it, its top is the floor
    if (yNow !== undefined) for (const s of W.solids) { if (s.y1 === undefined || s.y1 <= y || s.y1 - yNow > P.mantle) continue; const dx = x - s.x, dz = z - s.z; if (s.r !== undefined ? LR.hyp(dx, dz) < s.r : Math.abs(dx * s.c - dz * s.s) < s.hx && Math.abs(dx * s.s + dz * s.c) < s.hz) { y = s.y1; surf = s.surface || 'stone'; } }
    const wl = LR.water ? LR.water.levelAt(x, z) : -1e9, depth = wl - y;
    const ice = LR.wx.season > 0.86 && depth > 0.02;
    if (ice) { y = wl; surf = 'snow'; }
    return { y, surf, depth: ice ? 0 : depth };
  };
  P.groundAt = (x, z, yNow) => groundOf(x, z, yNow, false);
  // the walker's own floor, live: the slabs and tops marked `walk` too (a film's cameras and the lamps measure by groundAt, as they
  // always did) — and water no deeper than it wades: whoever comes down out over the tarn stands in it to the waist, not on its bed
  const filmed = () => LR.RENDER || P.cineHand;      // (a shot was made with the old rules underfoot: it keeps them, frame for frame)
  P.floorAt = (x, z, yNow) => { if (filmed()) return groundOf(x, z, yNow, false); const g = groundOf(x, z, yNow, true); if (g.depth > WADE) { g.y += g.depth - WADE; g.depth = WADE; g.deep = true; } return g; };
  const WADE = 1.0;
  // how high a solid stands where the walker is: { y0, y1 } or { top } say it; one that says nothing has no top — except under a
  // floor (a pier under its deck, a shelf under the storey above): it ends there, and is no wall to whoever walks over it.
  // { base }: what stands on a deck is no wall to whoever walks under it
  const lidOf = (s) => { if (s.lid !== undefined && s.lidN === W.floors.length) return s.lid; const base = s.base === undefined ? LR.land.h(s.x, s.z) : s.base; let lid = 1e9;
    for (const f of W.floors) { const dx = s.x - f.x, dz = s.z - f.z, lx = dx * f.c - dz * f.s, lz = dx * f.s + dz * f.c, h = f.h(LR.clamp(lx, -f.hx, f.hx), LR.clamp(lz, -f.hz, f.hz)); if (h > base + 2 && Math.abs(lx) < f.hx + 0.5 && Math.abs(lz) < f.hz + 0.5) lid = Math.min(lid, h - 0.2); }
    s.lidN = W.floors.length; return (s.lid = lid); };
  P.lidOf = lidOf;
  const clears = (s) => { if (s.y0 !== undefined) return P.y + 1.2 < s.y0 || P.y + P.mantle > s.y1;      // a solid with a height (a parapet on a deck) stops only who is at that height — and not who has hopped level with its top
    if (filmed()) return false; if (s.mech) return !(s.r > 0) || P.y - LR.land.h(s.x, s.z) > 4;      // (a giant's foot in the air, or down under the bridge one stands on)
    if (s.base !== undefined && P.y + 2 < s.base) return true; return s.top !== undefined ? P.y + P.mantle > s.top : P.y + 0.3 > lidOf(s); };
  const collide = (x, z, r) => {
    for (let it = 0; it < 3; it++) { let hit = false;
      for (const s of W.solids) {
        if (s.r !== undefined) { const dx = x - s.x, dz = z - s.z, d = LR.hyp(dx, dz), m = s.r + r; if (d < m) { if (clears(s)) continue; if (d < 1e-5) { x += m; } else { x = s.x + (dx / d) * m; z = s.z + (dz / d) * m; } hit = true; } }
        else { const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c, ex = s.hx + r, ez = s.hz + r; if (Math.abs(lx) < ex && Math.abs(lz) < ez) { if (clears(s)) continue; const px = ex - Math.abs(lx), pz = ez - Math.abs(lz); let nlx = lx, nlz = lz; if (px < pz) nlx = Math.sign(lx || 1) * ex; else nlz = Math.sign(lz || 1) * ez; x = s.x + nlx * s.c + nlz * s.s; z = s.z - nlx * s.s + nlz * s.c; hit = true; } }
      }
      if (!hit) break; }
    return [x, z];
  };
  P.roomAt = (x, z) => { const q = collide(x, z, P.radius); return LR.hyp(q[0] - x, q[1] - z) < 0.06; };      // can the walker stand just there
  P.collide = collide;
  // how far along the boom (from a, `want` metres along −f) a wall with a known height stands: the eye stays on the body's side of it
  const wallOn = (ax, ay, az, f, want) => { let best = want; for (const s of W.solids) { const y1 = s.y1 === undefined ? s.top : s.y1; if (y1 === undefined || s.hx === undefined || LR.hyp(s.x - ax, s.z - az) > want + LR.hyp(s.hx, s.hz)) continue;
      const E = 0.15, dx = ax - s.x, dz = az - s.z, o = [dx * s.c - dz * s.s, ay, dx * s.s + dz * s.c], d = [-f[0] * s.c + f[2] * s.s, -f[1], -f[0] * s.s - f[2] * s.c], lo = [-s.hx - E, s.y0 === undefined ? -1e9 : s.y0, -s.hz - E], hi = [s.hx + E, y1 + E, s.hz + E]; let t0 = 0, t1 = best;
      if (o[0] > lo[0] && o[0] < hi[0] && o[1] < hi[1] && o[1] > lo[1] && o[2] > lo[2] && o[2] < hi[2]) continue;      /* (leaning on it: not in the way) */
      for (let i = 0; i < 3 && t0 <= t1; i++) { if (Math.abs(d[i]) < 1e-6) { if (o[i] < lo[i] || o[i] > hi[i]) t0 = 1e9; continue; } const p = (lo[i] - o[i]) / d[i], q = (hi[i] - o[i]) / d[i]; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (t0 <= t1) best = Math.min(best, t0); } return best; };
  // a trunk that stands close before the eye fills the view though it hides nothing of the body: the eye comes in past it, unless that is
  // nearer than a body length.  (f: the way the eye looks, want: the boom)
  P.pastTrunks = (ax, az, f, want) => { let best = want; const l = LR.hyp(f[0], f[2]); if (l < 0.3) return best; const bx = -f[0] / l, bz = -f[2] / l, B = want * l;
    for (let n = 0; n < 3; n++) { const E = best * l; let hit = 0; for (const s of W.solids) { if (s.r === undefined || s.r > 0.75 || s.mech) continue; const dx = s.x - ax, dz = s.z - az; if (Math.abs(dx) > B + 1 || Math.abs(dz) > B + 1) continue;
      const t = dx * bx + dz * bz, near = E - t; if (t < 1.4 || near < -s.r - 0.15 || near > 3.0) continue; const e = Math.abs(dx * bz - dz * bx); if (e < s.r + 0.2 + 0.3 * Math.max(near, 0)) { const q = (t - s.r - 0.3) / l; if (q > 1.9 && q < best) { best = q; hit = 1; } } } if (!hit) break; }
    return best; };
  P.place = (x, z, yawDeg = 0) => { P.x = x; P.z = z; P.yaw = (yawDeg * Math.PI) / 180; P.pitch = 0; P.y = P.groundAt(x, z).y; P.vx = P.vz = P.vy = 0; if (!LR.RENDER && LR.render) LR.render.histValid = false;      /* (what the eye saw before the jump is nothing to what it sees now) */ };
  // ── the tour: a smooth closed walk through way-points [{ x, z, look:[x,z] }] ────────────────────────────────────
  P.setTour = (pts) => { if (!pts || pts.length < 3) { P.tour = null; return; } const n = pts.length, seg = [], len = [0]; const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    const at = (u) => { const i = Math.floor(u), t = u - i, p = (k) => pts[((i + k) % n + n) % n]; return [cr(p(-1).x, p(0).x, p(1).x, p(2).x, t), cr(p(-1).z, p(0).z, p(1).z, p(2).z, t)]; };
    const N = n * 24; let prev = at(0), total = 0; const tab = [[0, 0]]; for (let i = 1; i <= N; i++) { const q = at((i / N) * n); total += LR.hyp(q[0] - prev[0], q[1] - prev[1]); tab.push([total, (i / N) * n]); prev = q; }
    P.tour = { at, tab, total, pts }; };
  const tourU = (s) => { const t = P.tour.tab; s = ((s % P.tour.total) + P.tour.total) % P.tour.total; let lo = 0, hi = t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m][0] <= s) lo = m; else hi = m; } const f = (s - t[lo][0]) / (t[hi][0] - t[lo][0] || 1); return t[lo][1] + (t[hi][1] - t[lo][1]) * f; };
  // where the tour stands and looks at s metres along it (undamped): for stills along the walk (render.mjs --tour)
  P.tourPose = (s) => { const u = tourU(s), q = P.tour.at(u), a = P.tour.at(tourU(s + 7)), n = P.tour.pts.length, i = Math.floor(u) % n, wp = P.tour.pts[i], wn = P.tour.pts[(i + 1) % n], f = u - Math.floor(u);
    let tx = a[0], tz = a[1]; const la = wp.look, lb = wn.look || la; if (la) { const k = wp.pull === undefined ? 0.55 : wp.pull; tx = LR.lerp(tx, la[0] + (lb[0] - la[0]) * f, k); tz = LR.lerp(tz, la[1] + (lb[1] - la[1]) * f, k); }
    return { s, cam: [q[0], q[1], (Math.atan2(tx - q[0], -(tz - q[1])) * 180) / Math.PI, (((wp.pitch || 0) + 0.03) * 180) / Math.PI] }; };
  P.startTour = () => { if (!P.tour) return; grounded(); P.touring = true; // join the tour at its nearest point
    let best = 0, bd = 1e9; for (let s = 0; s < P.tour.total; s += 2) { const q = P.tour.at(tourU(s)); const d = LR.hyp(q[0] - P.x, q[1] - P.z); if (d < bd) { bd = d; best = s; } } P.tourS = best; { const q = P.tour.at(tourU(best)); P.y = P.groundAt(q[0], q[1]).y; } LR.emit('tour', true); };
  P.stopTour = () => { if (P.touring) { P.touring = false; LR.emit('tour', false); } };

  // ── input ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // ── the eye: inside the head (first), behind and above (third), or high over it looking down (top) — and how near ──
  // V (the HUD's camera button, a pad's Y) goes round them; the wheel, + and −, a pinch or a pad's ↑ ↓ zoom: in first person the
  // lens, otherwise the distance.  B puts the body's lamp on and off.
  const VIEWS = ['first', 'third', 'top'], ZR = { first: [1, 4], third: [1.8, 14], top: [7, 70] };
  const hasBody = () => !!(LR.mech && LR.mech.units && LR.mech.units.some((u) => u.avatar));      // (a realm without a body for the walker has only the first)
  P.setView = (v) => { const was = P.view; if (!v) P.viewBeforeFly = null;      /* (chosen by hand in the air: a landing does not take it back) */ P.view = !hasBody() ? 'first' : VIEWS.includes(v) ? v : VIEWS[(VIEWS.indexOf(P.view) + 1) % 3]; if (P.view === 'first' && was !== 'first' && P.orb) { P.yaw += P.orb.yaw; P.orb.yaw = 0; } P.boom = undefined; LR.emit('view', P.view); return P.view; };
  P.zoomBy = (k) => { const r = ZR[P.view], z = P.zoom; z[P.view] = LR.clamp(z[P.view] * (P.view === 'first' ? 1 / k : k), r[0], r[1]); LR.emit('zoom', P.view, z[P.view]); };
  P.bind = (canvas) => {
    const move = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyQ', 'KeyE', 'Space']);
    // (a film's hand has a keys object of its own, 89_cine: P.keys is read when a key comes, never kept)
    const busy = () => !!(LR.cine && LR.cine.on);      // a film is playing: nothing of the walk's answers, only the sound, the full screen and Esc (89_cine)
    window.addEventListener('keydown', (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const K = P.keys, c = LR.set ? LR.set.code(e.code) : e.code;      /* (the player's own keys, 87_settings: from here on a key is what it does) */
      if (e.metaKey) return;      /* (⌘ and a letter is the browser's; a Mac never says that letter came up again) */
      if (e.code === 'Tab' || e.code === 'F1' || e.code === 'Slash') e.preventDefault();
      if (busy()) { if (!e.repeat && !e.ctrlKey && (c === 'KeyM' || c === 'KeyF')) LR.emit('key', c, e); return; }
      P.input = 'keys'; const fresh = !K[c] && !e.repeat && !e.ctrlKey; if (LR.hud && LR.hud.menu) { if (fresh) LR.emit('key', c, e); return; }      /* the menu is open: its keys, not the walk */ K[c] = true; if (move.has(c)) { e.preventDefault(); P.stopTour(); }
      if (!fresh) return;      /* (a key held down is one press; Ctrl with a letter is the browser's) */
      if (c === 'Space') P.tapHop = true;      /* (a tap shorter than a frame is still a hop) */ else if (c === 'KeyR') P.useKey = true; else if (c === 'KeyV') P.setView(); else if (c === 'KeyB') { P.torch = !P.torch; LR.emit('torch', P.torch); } else if (c === 'KeyN') { P.scout = !P.scout; LR.emit('scout', P.scout); } else if (c === 'Equal' || c === 'NumpadAdd') P.zoomBy(0.8); else if (c === 'Minus' || c === 'NumpadSubtract') P.zoomBy(1.25); LR.emit('key', c, e); });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (busy()) return; P.zoomBy(Math.exp(LR.clamp(e.deltaY, -240, 240) * 0.0016)); }, { passive: false });
    window.addEventListener('keyup', (e) => { if (e.key === 'Meta') P.release(); P.keys[LR.set ? LR.set.code(e.code) : e.code] = false; });
    // mouse: click captures the pointer where the browser allows it; otherwise drag
    let drag = false, lx = 0, ly = 0;
    // everything held is let go: the page lost the focus (its keyup, mouseup or touchend goes elsewhere) or the menu opened
    P.release = () => { if (busy()) return; for (const k in P.keys) P.keys[k] = false; drag = false; P.btn.jump = P.btn.down = false; touches.clear(); if (P.stick.active) { P.stick.active = false; P.stick.x = P.stick.y = 0; LR.emit('stick', P.stick); } };
    window.addEventListener('blur', P.release); document.addEventListener('visibilitychange', () => { if (document.hidden) P.release(); });
    canvas.addEventListener('mousedown', (e) => { if (e.button !== 0 || busy()) return; canvas.focus(); drag = true; lx = e.clientX; ly = e.clientY; if (canvas.requestPointerLock && !P.locked && !LR.q('nolock')) { try { const pr = canvas.requestPointerLock(); if (pr && pr.catch) pr.catch(() => {}); } catch (err) { /* stays in drag mode */ } } });
    window.addEventListener('mouseup', () => { drag = false; });
    document.addEventListener('pointerlockchange', () => { P.locked = document.pointerLockElement === canvas; LR.emit('lock', P.locked); });
    window.addEventListener('mousemove', (e) => { if (busy()) return; if (drag && !(e.buttons & 1)) drag = false; if (P.locked) { P.look.dx += e.movementX; P.look.dy += e.movementY; P.stopTourLook(); } else if (drag) { P.look.dx += (e.clientX - lx) * 1.6; P.look.dy += (e.clientY - ly) * 1.6; lx = e.clientX; ly = e.clientY; P.stopTourLook(); } });
    // touch: the left half is a stick, the right half turns the head
    const touches = new Map();
    const tdown = (e) => { if (busy()) { e.preventDefault(); return; } for (const t of e.changedTouches) { const left = t.clientX < window.innerWidth * 0.45 && ![...touches.values()].some((q) => q.left);      /* (one thumb holds the stick: a second finger beside it looks) */ touches.set(t.identifier, { left, x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t0: performance.now() }); if (left) { P.stick.active = true; P.stick.ox = t.clientX; P.stick.oy = t.clientY; P.stick.x = P.stick.y = 0; P.stopTour(); LR.emit('stick', P.stick); } } e.preventDefault(); };
    const tmove = (e) => { for (const t of e.changedTouches) { const s = touches.get(t.identifier); if (!s) continue; if (s.left) { const R = 56, dx = (t.clientX - s.x0) / R, dy = (t.clientY - s.y0) / R, l = LR.hyp(dx, dy); P.stick.x = l > 1 ? dx / l : dx; P.stick.y = l > 1 ? dy / l : dy; LR.emit('stick', P.stick); } else { const o = [...touches.values()].find((q) => q !== s && !q.left);      /* two fingers on the looking side: a pinch zooms */
        if (o) { const d0 = LR.hyp(s.x - o.x, s.y - o.y), d1 = LR.hyp(t.clientX - o.x, t.clientY - o.y); if (d0 > 8 && d1 > 8) P.zoomBy(d0 / d1); s.t0 = -1e9; o.t0 = -1e9; } else { P.look.dx += (t.clientX - s.x) * 2.4; P.look.dy += (t.clientY - s.y) * 2.4; P.stopTourLook(); } } s.x = t.clientX; s.y = t.clientY; } e.preventDefault(); };
    const tup = (e) => { for (const t of e.changedTouches) { const s = touches.get(t.identifier); if (s && s.left) { P.stick.active = false; P.stick.x = P.stick.y = 0; LR.emit('stick', P.stick); }
        else if (s && e.type === 'touchend' && LR.hud && !LR.hud.show && performance.now() - s.t0 < 260) LR.hud.act('hide');      /* (a glass with nothing on it has no button to bring it back: a tap does) */
        else if (s && e.type === 'touchend' && !P.touchUI && performance.now() - s.t0 < 260 && LR.hyp(t.clientX - s.x0, t.clientY - s.y0) < 14) { P.tapHop = true; P.stopTour(); }      /* a tap of the looking thumb is a hop */ touches.delete(t.identifier); } e.preventDefault(); };
    canvas.addEventListener('touchstart', (e) => { P.input = 'touch'; tdown(e); }, { passive: false }); canvas.addEventListener('touchmove', tmove, { passive: false }); canvas.addEventListener('touchend', tup, { passive: false }); canvas.addEventListener('touchcancel', tup, { passive: false });
  };
  // looking about during the tour only pauses its own head movement; walking input ends it
  P.stopTourLook = () => { P.lookHold = 4; };

  const tmp = new T.Vector3();
  P.update = (dt, cam) => {
    const K = P.keys;
    // head
    const st = LR.set ? LR.set.v : { look: 1, invert: 0 }, sens = 0.0022 * st.look, orbit = mmo(); P.lookT = P.look.dx || P.look.dy ? 0 : P.lookT + dt; if (orbit) P.orb.yaw += P.look.dx * sens; else P.yaw += P.look.dx * sens; P.pitch = LR.clamp(P.pitch - P.look.dy * sens * (st.invert ? -1 : 1), -1.35, 1.35); P.look.dx = P.look.dy = 0;
    const turn = (K.ArrowRight || K.KeyE ? 1 : 0) - (K.ArrowLeft || K.KeyQ ? 1 : 0); if (orbit) P.orb.yaw += turn * 1.9 * dt; else P.yaw += turn * 1.9 * dt; if (turn) P.lookT = 0;
    if (K.PageUp) P.pitch = Math.min(1.3, P.pitch + dt); if (K.PageDown) P.pitch = Math.max(-1.3, P.pitch - dt);
    // a gamepad, if one is plugged in: read each frame (the browser has no events for sticks).  Left stick walks, right
    // stick looks, either trigger or a pressed left stick runs, the bottom face button hops.
    // (several pads — the browser may list one twice — are read as one: a press is a press when none of them had it down)
    const pad = P.pad, menu = !!(LR.hud && LR.hud.menu); pad.x = pad.y = 0; pad.run = pad.hop = false; pad.use = false; let s9 = false, y3 = false, r5 = false, busy = false; const mp = {};
    if (navigator.getGamepads && !P.cineHand) { const dz = (v) => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84); let list = []; try { list = navigator.getGamepads(); } catch (e) { /* a frame that may not read pads */ }
      for (const gp of list) { if (!gp || !gp.connected || gp.axes.length < 2) continue;
        const ax = dz(gp.axes[0]), ay = dz(gp.axes[1]), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0), b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
        if (ax || ay || rx || ry || gp.buttons.some((q) => q.pressed)) P.input = 'pad';      /* (the HUD shows a pad's buttons from then on) */
        s9 = s9 || b(9); y3 = y3 || b(3); r5 = r5 || b(5); busy = busy || b(0) || b(1) || b(2);
        if (menu) { const on = (k, v) => { if (v) mp[k] = mp.any = true; }; on('l', b(4)); on('r', b(5)); on('a', b(0)); on('b', b(1)); on('up', b(12) || ay < -0.5); on('down', b(13) || ay > 0.5); on('left', b(14) || ax < -0.5); on('right', b(15) || ax > 0.5); if (ry) { mp.scroll = ry; mp.any = true; } continue; }      /* (the menu is open: the pad is the menu's, lib/88_menu.js) */
        if (pad.shut) { if (b(0) || b(1) || b(2)) continue; }      /* (the press that closed the menu is not also a hop) */
        if (ax || ay) { pad.x += ax; pad.y += ay; P.stopTour(); }
        if (rx || ry) { P.lookT = 0; const st = LR.set ? LR.set.v : { look: 1, invert: 0 }, kx = 2.6 * st.look, ky = 1.9 * st.look * (st.invert ? -1 : 1); if (orbit) P.orb.yaw += rx * Math.abs(rx) * kx * dt; else P.yaw += rx * Math.abs(rx) * kx * dt; P.pitch = LR.clamp(P.pitch - ry * Math.abs(ry) * ky * dt, -1.35, 1.35); P.stopTourLook(); }
        if (b(6) || b(7) || b(10)) pad.run = true; if (b(0)) { pad.hop = true; P.stopTour(); } if (b(2)) pad.use = true;
        if (b(12)) P.zoomBy(Math.exp(-1.2 * dt)); if (b(13)) P.zoomBy(Math.exp(1.2 * dt)); }
      if (menu) { pad.shut = true; LR.emit('padmenu', mp, dt); } else if (!busy) pad.shut = false;
      if (s9 && !pad.s9) LR.emit('key', 'PadStart'); pad.s9 = s9; if (y3 && !pad.y3 && !menu) P.setView(); pad.y3 = y3; if (r5 && !pad.r5 && !menu) LR.emit('key', 'KeyY'); pad.r5 = r5; }
    if (P.lookHold > 0) P.lookHold -= dt;
    // use: R pressed (or a pad's X, or a film's hand on KeyR) this frame
    const useNow = !!(K.KeyR || pad.use); P.use = !!P.useKey || (useNow && !P.useWas); P.useWas = useNow; P.useKey = false; if (P.use && P.useFirst && P.useFirst()) P.use = false;      /* (86_journey: beside a relay on a deck the key is the relay's, not the way down) */
    P.rideDelta = null;
    // the double tap: two presses of Space (or the pad's A, or two taps of the looking thumb) within a third of a second
    { const now = performance.now() / 1000, down = !!(K.Space || P.pad.hop || P.btn.jump), tap = (down && !spaceWas) || P.tapHop; spaceWas = down;
      // (a jump pressed again while already in the air — off a hop, off a ledge — opens the wings too: the mobile games' way)
      if (tap && !P.cineHand && mmo() && P.air && !P.flying && !P.ride && P.hopT === undefined && P.vy < 3.5 && (P.body || !LR.mech)) { if (P.y - P.groundAt(P.x, P.z, P.y).y < 3) { P.air = false; P.vy = 0; } P.openWings(); P.tapHop = false; lastTap = -9; }      /* (a hop's height is still a take-off: the launch's own spring, not a glide into the ground) */
      else if (tap && !P.cineHand) { if (now - lastTap < 0.34) { tapN = 0; lastTap = -9; if (P.flying) P.closeWings(); else if (P.body || !LR.mech) P.openWings(); P.tapHop = false; } else lastTap = now; } if (P.flying) P.tapHop = false; }
    P.wings.tw += dt; P.wings.t += dt;
    if (P.act && (P.flying || P.touring)) actEnd();
    if (P.flying && FL()) {
      const Kd = (k) => !!K[k]; let fwd = (Kd('KeyW') || Kd('ArrowUp') ? 1 : 0) - (Kd('KeyS') || Kd('ArrowDown') ? 1 : 0), side = (Kd('KeyD') ? 1 : 0) - (Kd('KeyA') ? 1 : 0);
      if (P.stick.active) { fwd += -P.stick.y; side += P.stick.x; } fwd += -pad.y; side += pad.x; side += P.flySide || 0; P.flySide = 0;      /* (a film's hand on the stick: set each frame, used once) */ fwd = LR.clamp(fwd, -1, 1); side = LR.clamp(side, -1, 1);
      // the MMO way: the input says where to go, seen from the eye; the wings bank toward it, the eye's pitch climbs or dives
      let flapX = false; const y0 = P.yaw, steering = mmo();
      if (steering) { const mag = Math.min(1, LR.hyp(fwd, side)), want = mag > 0.15 ? P.camYaw() + Math.atan2(side, fwd) : null, pc = P.pitch;
        side = want === null ? 0 : LR.clamp(LR.wrapPi(want - P.yaw) * 1.4, -1, 1);
        fwd = Math.min(1, (P.btn.down || K.KeyX ? 1 : 0) + (mag > 0.15 && pc < -0.3 ? (-pc - 0.3) * 2.2 * mag : 0)); flapX = mag > 0.15 && pc > 0.28;
        P.steerWant = want; }
      const env = { ground: (x, z, y) => P.floorAt(x, z, y).y, pads: LR.pads, collide, radius: P.radius, wind: LR.wx && LR.wx.wind ? LR.wx.wind : [0, 0], charge: (q) => (LR.wingCharge ? LR.wingCharge(q) : 0) + (LR.journey && LR.journey.draft && LR.journey.def ? LR.journey.draft(q) : 0), beat: (P.body && P.body.K.spec.wings && P.body.K.spec.wings.beat) || 1.4, edge: Math.max(W.radius, (LR.land.half || 0) - 14) };
      const r = FL().step(P, { fwd, side, flap: !!(K.Space || P.pad.hop || P.flapHold || P.btn.jump || flapX), tuck: !!(K.ShiftLeft || K.ShiftRight || pad.run) }, dt, env);
      if (steering) { P.orb.yaw -= LR.wrapPi(P.yaw - y0); if (P.steerWant === null && P.lookT > 1.2) P.orb.yaw *= Math.exp(-dt * 1.4); }      /* (the eye holds its own heading while the body banks round; gliding on, it swings back behind) */
      P.speed = P.fs; P.moving = true; P.running = false; P.idle = 0; P.surface = P.air ? 'air' : P.surfaceAt(P.x, P.z);
      if (r === 'landed') land();
    }
    else if (P.ride) {
      // carried: the platform moves us (its turn turns us too); our own steps are on it, inside what it lets us walk
      const R = P.ride, F = R.frame();
      if (!F) P.ride = null;
      else { const hd = Math.atan2(F.x[2], F.x[0]); if (R.hd !== undefined) P.yaw += LR.wrapPi(hd - R.hd); R.hd = hd;
        let fwd = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), side = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0); if (P.stick.active) { fwd += -P.stick.y; side += P.stick.x; } fwd += -pad.y; side += pad.x;
        const mag = Math.min(1, LR.hyp(fwd, side)), top = P.walk * (R.slow || 0.75), sy = Math.sin(P.yaw), cy = Math.cos(P.yaw); P.running = false;
        let wx = 0, wz = 0; if (mmo()) { const st = steer(fwd, side, dt, 9); if (st) { wx = Math.sin(st.h) * top * st.mag; wz = -Math.cos(st.h) * top * st.mag; } } else if (mag > 0.01) { const fx = (fwd / Math.max(mag, 1e-6)) * mag, sx = (side / Math.max(mag, 1e-6)) * mag; wx = (sy * fx + cy * sx) * top; wz = (-cy * fx + sy * sx) * top; }
        { const go = acting(dt, mag); if (go) { wx = go[0]; wz = go[1]; } }
        P.runOut = Math.max(0, (P.runOut || 0) - dt); const accR = P.runOut > 0 ? 3 : 10; P.vx = LR.damp(P.vx, wx, accR, dt); P.vz = LR.damp(P.vz, wz, accR, dt);
        const ap = (v) => [F.p[0] + F.x[0] * v[0] + F.y[0] * v[1] + F.z[0] * v[2], F.p[1] + F.x[1] * v[0] + F.y[1] * v[1] + F.z[1] * v[2], F.p[2] + F.x[2] * v[0] + F.y[2] * v[1] + F.z[2] * v[2]];
        const was = ap(R.local); let lx = R.local[0] + (P.vx * F.x[0] + P.vz * F.x[2]) * dt, lz = R.local[2] + (P.vx * F.z[0] + P.vz * F.z[2]) * dt; if (R.clamp) [lx, lz] = R.clamp(lx, lz); R.local = [lx, R.local[1], lz];
        const at = ap(R.local); P.rideDelta = [was[0] - P.x, was[1] - P.y, was[2] - P.z]; P.x = at[0]; P.y = at[1]; P.z = at[2]; P.air = false; P.vy = 0; P.hopT = undefined; P.prep = 0; P.tapHop = false;
        P.speed = LR.hyp(P.vx, P.vz); P.moving = P.speed > 0.25; P.surface = 'stone'; P.idle = P.moving || turn ? 0 : P.idle + dt; if (R.update) R.update(P, F); }
    }
    if (!P.flying && P.wings && FL()) FL().after(P, dt);      // (just down: the wings hold open, then fold)
    if (P.flying || P.ride || P.rideDelta) { /* flying or carried (above) */ }
    else if (P.touring && P.tour) {
      P.tourS += 1.55 * dt; const u = tourU(P.tourS), q = P.tour.at(u), a = P.tour.at(tourU(P.tourS + 7)), i = Math.floor(u) % P.tour.pts.length, wp = P.tour.pts[i], wn = P.tour.pts[(i + 1) % P.tour.pts.length], f = u - Math.floor(u);
      P.x = q[0]; P.z = q[1]; const g = P.groundAt(P.x, P.z, P.y); P.y = LR.damp(P.y, g.y, 8, dt);
      // look where we are going, drawn toward whatever this stretch of the walk is about
      let tx = a[0], tz = a[1]; const la = wp.look, lb = wn.look || la; if (la) { const lx = la[0] + ((lb ? lb[0] : la[0]) - la[0]) * f, lz = la[1] + ((lb ? lb[1] : la[1]) - la[1]) * f, k = wp.pull === undefined ? 0.55 : wp.pull; tx = LR.lerp(tx, lx, k); tz = LR.lerp(tz, lz, k); }
      if (!(P.lookHold > 0)) { const want = Math.atan2(tx - P.x, -(tz - P.z)); P.yaw += LR.wrapPi(want - P.yaw) * (1 - Math.exp(-dt * 1.1)); P.pitch = LR.damp(P.pitch, (wp.pitch || 0) + 0.03, 1.2, dt); }
      P.speed = 1.55; P.moving = true; P.running = false; P.surface = g.surf || P.surfaceAt(P.x, P.z, g);
    } else {
      // legs
      let fwd = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), side = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
      if (P.stick.active) { fwd += -P.stick.y; side += P.stick.x; }
      fwd += -P.pad.y; side += P.pad.x;
      const mag = Math.min(1, LR.hyp(fwd, side)); P.running = !!(K.ShiftLeft || K.ShiftRight) || P.pad.run || (P.stick.active && LR.hyp(P.stick.x, P.stick.y) > 0.96);
      const g0 = P.floorAt(P.x, P.z, P.y), slow = (g0.depth > 0.2 ? 0.55 : 1) * (P.dazed > 0 ? 0.35 : 1) * (P.load ? 0.86 : 1);
      const top = (P.running ? P.run : P.walk) * slow * (fwd < 0 ? 0.7 : 1), sy = Math.sin(P.yaw), cy = Math.cos(P.yaw);
      let wx = 0, wz = 0; if (mmo()) { const st = steer(fwd, side, dt, 10), t2 = (P.running ? P.run : P.walk) * slow; if (st) { wx = Math.sin(st.h) * t2 * st.mag; wz = -Math.cos(st.h) * t2 * st.mag; } } else if (mag > 0.01) { const fx = fwd / Math.max(mag, 1e-6) * mag, sx = side / Math.max(mag, 1e-6) * mag; wx = (sy * fx + cy * sx) * top; wz = (-cy * fx + sy * sx) * top; }
      { const go = acting(dt, K.Space || P.pad.hop ? 1 : mag); if (go) { wx = go[0]; wz = go[1]; } }
      P.runOut = Math.max(0, (P.runOut || 0) - dt); const acc = P.runOut > 0 ? (mag > 0.01 ? 5 : 3) : mag > 0.01 ? 10 : 12; P.vx = LR.damp(P.vx, wx, acc, dt); P.vz = LR.damp(P.vz, wz, acc, dt);      /* (down from a flight or a fall, the speed runs out over a few steps) */
      let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
      [nx, nz] = collide(nx, nz, P.radius);
      // what a wall takes from the step it takes from the speed: the legs follow the speed, and kept at a run they ran on the spot
      { const dx = nx - P.x, dz = nz - P.z, v = LR.hyp(P.vx, P.vz) * dt; if (v > 1e-5 && LR.hyp(dx, dz) < v * 0.92) { P.vx = dx / dt; P.vz = dz / dt; } }
      // stay out of deep water and inside the world
      const sinks = (g) => (g.deep || g.depth > WADE) && !g0.deep && g.depth > g0.depth;      // (who is out in deep water already — come down there out of the air — wades on, any way)
      let g1 = P.floorAt(nx, nz, P.y); if (sinks(g1)) { const gx = P.floorAt(nx, P.z, P.y), gz = P.floorAt(P.x, nz, P.y), ox = Math.abs(nx - P.x) > Math.abs(nz - P.z);      /* along its edge, whichever way is open */
        if (!sinks(gx) && (ox || sinks(gz))) { nz = P.z; g1 = gx; } else if (!sinks(gz)) { nx = P.x; g1 = gz; } else { nx = P.x; nz = P.z; g1 = g0; P.vx *= 0.3; P.vz *= 0.3; } }
      // the land is not level: a climb slows the walker (a third slower at 20°, half at 30°), and a face steeper than about
      // 43° cannot be walked up — the step slides along it instead.  Going down is free.  Decks and stairs are not slopes.
      { const st = LR.hyp(nx - P.x, nz - P.z); if (st > 1e-5 && !g1.surf && !g0.surf && !P.air) { const grade = (g1.y - g0.y) / st;
          if (grade > 0.94) { const n = LR.land.normal(P.x, P.z, 0.7), hl = LR.hyp(n[0], n[2]) || 1, ux = -n[0] / hl, uz = -n[2] / hl, up = (nx - P.x) * ux + (nz - P.z) * uz; nx -= ux * up; nz -= uz * up; P.vx *= 0.6; P.vz *= 0.6; [nx, nz] = collide(nx, nz, P.radius); g1 = P.floorAt(nx, nz, P.y); if ((g1.y - g0.y) / Math.max(1e-5, LR.hyp(nx - P.x, nz - P.z)) > 0.94) { nx = P.x; nz = P.z; } P.steep = 1; }
          else { if (grade > 0.18) { const k = 1 / (1 + 1.9 * (grade - 0.18)); nx = P.x + (nx - P.x) * k; nz = P.z + (nz - P.z) * k; } P.steep = 0; } P.grade = grade; } }
      const rr = LR.hyp(nx, nz), R = Math.max(W.radius, LR.hyp(P.x, P.z)); if (rr > R)      /* (come down from the air beyond the edge of the walk: no further out, any way back) */ { nx *= R / rr; nz *= R / rr; }
      P.x = nx; P.z = nz; const g = P.floorAt(P.x, P.z, P.y);
      // a hop: with a body (LR.mech's avatar) it gathers for a fifth of a second and then leaves; without one it is at once
      if ((K.Space || P.pad.hop || P.tapHop) && !P.air && P.hopT === undefined) { if (P.body) P.hopT = 0.2; else { P.vy = P.hop; P.air = true; } } P.tapHop = false;
      if (P.hopT !== undefined) { P.hopT -= dt; P.prep = 1 - Math.max(0, P.hopT) / 0.2; if (P.hopT < 0 || P.air) { if (!P.air) { P.vy = P.hop; P.air = true; } P.prep = 0; P.hopT = undefined; } }
      // a step down is a step; more than that is a fall — off a deck, off a parapet, off a bank — with the weight of one: the
      // knees give on landing by how fast the ground came (nobody is hurt here: there is nothing to lose but the view)
      if (!P.air && g.y < P.y - 0.6) { P.air = true; P.vy = Math.min(P.vy, 0); }
      if (P.air) { const yWas = P.y; P.vy = Math.max(-42, P.vy - 13 * dt); P.y += P.vy * dt; if (P.vy < 0 && !P.cineHand && dropOn(yWas)) { /* wings folded over a deck in the air: down on it */ } else if (P.y <= g.y) { const v = -P.vy; P.y = g.y; P.air = false; P.vy = 0; if (v > 4.6) { P.dipV = Math.min(3.2, (v - 3) * 0.28); P.runOut = 0.6; LR.emit('landed', { speed: v, surface: g.depth > 0.12 ? 'water' : g.surf || P.surfaceAt(P.x, P.z, g) }); } } }
      else P.y = g.y > P.y ? LR.damp(P.y, g.y, 18, dt) : LR.damp(P.y, g.y, 12, dt);
      if (!P.air && P.viewBeforeFly) { P.setView(P.viewBeforeFly); P.viewBeforeFly = null; }      // (wings folded in the air: the view it flew from comes back when its feet are down)
      P.speed = LR.hyp(P.vx, P.vz); P.moving = P.speed > 0.25 && !P.air; P.surface = g.depth > 0.12 ? 'water' : g.surf || P.surfaceAt(P.x, P.z, g);
      P.idle = P.moving || turn ? 0 : P.idle + dt;
    }
    for (const h of P.hooks) h(dt, K);
    // the eye, with a little of the step in it
    P.bob += P.speed * dt * (P.running ? 0.95 : 1.25); const amp = (P.moving ? (P.running ? 0.055 : 0.032) : 0) * (LR.set ? LR.set.v.motion : 1);
    P.bobAmp = LR.damp(P.bobAmp || 0, amp, 8, dt);
    P.dip = Math.max(0, Math.min(0.75, (P.dip || 0) + (P.dipV || 0) * dt)); P.dipV = (P.dipV || 0) - (P.dip * 60 + (P.dipV || 0) * 9) * dt; if (P.dip <= 0 && P.dipV < 0) P.dipV = 0;      // the knees giving after a drop: down fast, up slower
    P.body = LR.mech && LR.mech.units ? LR.mech.units.find((u) => u.avatar && u.live) || null : null; if (P.view !== 'first' && !hasBody()) P.view = 'first';
    { if (!P.fovSet) P.fovBase = cam.fov; const zf = (P.view === 'first' ? P.zoom.first : 1) / (P.scout ? 1.32 : 1) / (LR.set && !filmed() ? LR.set.v.fov || 1 : 1);      // the lens: only the first view zooms it; the others move the eye (the scout's camera is wide)
      if (zf !== 1) { const w = (2 * Math.atan(Math.tan((P.fovBase * Math.PI) / 360) / zf) * 180) / Math.PI; if (Math.abs(cam.fov - w) > 0.01) { cam.fov = w; cam.updateProjectionMatrix(); } P.fovSet = true; } else if (P.fovSet) { cam.fov = P.fovBase; cam.updateProjectionMatrix(); P.fovSet = false; } }
    if (P.view === 'first') { cam.position.set(P.x, P.y + P.eye - (P.dip || 0) + Math.sin(P.bob * LR.TAU) * P.bobAmp, P.z); cam.rotation.set(P.pitch, -P.yaw, Math.cos(P.bob * Math.PI) * P.bobAmp * 0.12); }
    else { // behind it, or over it: the eye rides a boom from a point above the body; the boom shortens where the ground or a wall is in its way
      P.flyK = LR.damp(P.flyK || 0, P.flying ? 1 : 0, 2.5, dt); const top = P.view === 'top', cyw = P.camYaw(), pitch = top ? -1.36 : LR.clamp(P.pitch - 0.14 - 0.06 * P.flyK, -1.25, mmo() ? 1.1 : 0.6), cp = Math.cos(pitch), sp2 = Math.sin(pitch), f = [Math.sin(cyw) * cp, sp2, -Math.cos(cyw) * cp], ty = P.y + (top ? 1.2 : 1.62), want = P.zoom[P.view] * (1 + 0.9 * (P.flyK || 0) + (top ? 0 : 0.4 * (P.back || 0)));
      let d = want; if (!top) for (let k = 1; k <= 10; k++) { const q = (want * k) / 10, x = P.x - f[0] * q, z = P.z - f[2] * q, y = ty - f[1] * q, g = P.floorAt(x, z, y + 0.5); if (y < g.y + (filmed() ? 0.3 : Math.max(0.3, g.depth + 0.12))) { d = Math.max(0.6, (want * (k - 1)) / 10); break; } }      /* (nor under the water) */
      // over its shoulder, not down its spine: from straight behind two legs are one stick that grows and shrinks, from a step aside they are a stride.  Less
      // on the wing and on an upright phone; a wall at that side takes it back in (a film's camera, and its sums, stay as they were)
      const rx = Math.cos(cyw), rz = Math.sin(cyw); let aside = top ? 0 : 0.34;
      if (!top && !filmed()) { const w = LR.lerp(0.34 + 0.44 * LR.sat((cam.aspect - 0.9) / 0.6), 0.2, P.flyK), room = wallOn(P.x, ty, P.z, [-rx, 0, -rz], w + 0.25) - 0.25; P.aside = P.aside === undefined ? w : LR.damp(P.aside, Math.max(0, Math.min(w, room)), room < P.aside ? 14 : 3, dt); aside = P.aside;
        d = Math.max(0.6, Math.min(d, wallOn(P.x, ty, P.z, f, d) - 0.1, wallOn(P.x + rx * aside, ty, P.z + rz * aside, f, d) - 0.1)); }
      if (!top && !filmed()) { const q = P.pastTrunks(P.x + rx * aside, P.z + rz * aside, f, d); P.duck = P.duck === undefined ? d - q : LR.damp(P.duck, d - q, d - q > P.duck ? 7 : 2.2, dt); d = Math.max(0.6, d - P.duck); }      /* (eased both ways: a run through a wood is not a string of jumps) */
      P.boom = P.boom === undefined ? d : d < P.boom ? d : LR.damp(P.boom, d, 4, dt); const b = P.boom, side = aside * LR.sm(1.2, 4, b);
      cam.position.set(P.x - f[0] * b + rx * side, ty - f[1] * b - (P.dip || 0) * 0.5, P.z - f[2] * b + rz * side);
      // with something close behind there is no room for the boom: the eye goes up and looks over the head, not into the back
      const tight = top || filmed() ? 0 : LR.sm(2.3, 0.9, b); P.over = P.over === undefined ? tight : LR.damp(P.over, tight, 6, dt); const up = P.over > 0.01 ? Math.min(1.05 * P.over, Math.max(0, wallOn(cam.position.x, cam.position.y, cam.position.z, [0, 1, 0], 1.4) - 0.3)) : 0; cam.position.y += up; cam.rotation.set(pitch - 0.16 * up, -cyw, 0);
      if (LR.U.uSee) LR.U.uSee.value.set(P.x, P.y + 1.15, P.z, filmed() || top || LR.off.has('seethru') ? 0 : 1); }      // (05_glsl seethru: the leaves in the way thin out)
    if (P.view === 'first' && LR.U.uSee) LR.U.uSee.value.w = 0;
    // the body's lamp follows the eye up and down as well as round (live play; a film's lamp is its head's): inside the head
    // where the eye looks; behind, where the eye looks while it is more or less behind, the body's heading when it has come round
    // to the front; from above, ahead and a little down
    if (!LR.RENDER) { let ly = P.yaw, lp = -0.25; if (P.view === 'first') lp = P.pitch; else if (P.view === 'third') { const o = LR.wrapPi(P.orb.yaw); ly = P.yaw + o * LR.sm(1.9, 1.1, Math.abs(o)); lp = P.pitch - 0.02; }
      lp = LR.clamp(lp, -0.95, 0.75); P.lampDir = [Math.sin(ly) * Math.cos(lp), Math.sin(lp), -Math.cos(ly) * Math.cos(lp)]; } else P.lampDir = null;
    // the scout's camera (N · ?scout=1): a wide lens on the walker's machine, carried, not on a rig — it sways when standing,
    // shakes with the steps, and jolts when the fault crackles (lib/63_glow's arcs); the picture is bowed, grainy and torn
    // for a frame by the fault in the last pass (75_post: uScout), and the HUD frames it (88_hud)
    { const S = LR.render.U && LR.render.U.uScout; P.scoutK = LR.damp(P.scoutK || 0, P.scout ? 1 : 0, 6, dt); const k = P.scoutK, t = LR.wx.time || 0;
      const arc = LR.vfx && LR.vfx.arcAt ? LR.vfx.arcAt(t) : null, live = arc && t - arc.t0 < arc.dur ? 1 : 0, fault = live * (0.5 + 0.5 * Math.sin(t * 61) * Math.sin(t * 23));
      if (k > 0.001) { const a = (0.0028 + (P.moving ? (P.running ? 0.011 : 0.0055) : 0)) * k * (LR.set ? LR.set.v.motion : 1), n = (f, ph) => Math.sin(t * f + ph) + 0.5 * Math.sin(t * f * 2.31 + ph * 1.7) + 0.25 * Math.sin(t * f * 5.13 + ph * 2.9);
        cam.rotation.x += n(1.7, 0.3) * a + (P.moving ? Math.sin(P.bob * LR.TAU) * a * 0.8 : 0); cam.rotation.y += n(1.25, 2.1) * a; cam.rotation.z += n(0.9, 4.2) * a * 0.9;
        if (fault > 0) { const j = (q) => (Math.sin(Math.floor(t * 30) * 12.9898 + q) * 43758.5453) % 1; cam.rotation.x += j(1.3) * 0.012 * fault * k; cam.rotation.y += j(7.1) * 0.012 * fault * k; }      /* (a jolt from the clock: a film's frame is the same every time) */ }
      if (S) S.value.set(k, fault * k, 0, 0); }
  };
  P.surfaceAt = (x, z, g) => { const L = LR.land; if (LR.wx.snow > 0.55) return 'snow'; if (L.coverAt('paved', x, z) > 0.5) return 'stone'; if (L.coverAt('shore', x, z) > 0.5) return 'gravel'; if (L.coverAt('dirt', x, z) > 0.45) return 'dirt'; return 'grass'; };
  LR.on('input', (dt, cam) => { if (P.enabled) P.update(dt, cam); }, 10);
}
