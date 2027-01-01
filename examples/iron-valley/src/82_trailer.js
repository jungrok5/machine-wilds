// Machine Wilds · the film (lib/89_cine): a day in the valley, dawn to night, played in the page (?film=1) and stepped by
// trailer.mjs to draw its frames.  The camera is free; the walker's body is driven by keys; every shot sets its own hour,
// weather and machines' clock.  Every machine in the cut is walking, flying or doing its big move.
{
  V.cine = (h) => { const { P, M, ease, lerp, damp, at, low, floor, goTo, U, pose, rel, yawOf, wake } = h;
    const relic = U('Ridge'), jara = U('Turtle 1'), gajae = U('Crayfish'), crane1 = U('Crane 1'), porter = U('Porter 1'), kite = U('Kite 3'), kp = (t) => M.cmd(kite, t).body.p;
    const q1 = pose(relic, 142.0), q2 = pose(relic, 145.4), q3 = pose(relic, 149.6), far = rel(q1, 220, 0), c3 = rel(q3, 78, 7), qh = pose(relic, 150);
    const qn = pose(relic, 1006), qw = pose(jara, 66), qc = pose(crane1, 108), qt = pose(jara, 106), sg = qt.rt[1] > 0 ? 1 : -1, tGoal = rel(qt, 30, sg * 9.5), camp = V.camp || { x: 30, z: 123 };
    // the relic's lift (27_lift): where the cage comes down, where the walker comes from (out of its open side), where the cameras stand
    const lift = (t) => V.liftAt(t).lift, cageNow = () => relic.pose.W.lift_cage, lf = (() => { const L = V.liftAt(831), c = L.cage, ox = -c.x[0], oz = -c.x[2], hl = Math.hypot(ox, oz) || 1, o = [ox / hl, oz / hl], sd = [-o[1], o[0]], g = floor(c.p[0], c.p[2], c.p[1]);
      const out = [c.p[0] + o[0] * 10, c.p[2] + o[1] * 10], cam = [c.p[0] + o[0] * 16 + sd[0] * 2.5, c.p[2] + o[1] * 16 + sd[1] * 2.5], cam2 = [c.p[0] + o[0] * 7 + sd[0] * -5, c.p[2] + o[1] * 7 + sd[1] * -5];
      return { c: [c.p[0], g, c.p[2]], out, cam, cam2, camY: floor(cam[0], cam[1], g + 3) + 1.5, camY2: floor(cam2[0], cam2[1], g + 3) + 1.1, yawIn: (Math.atan2(-o[0], o[1]) * 180) / Math.PI, yawOut: (Math.atan2(o[0], -o[1]) * 180) / Math.PI }; })();
    // run, jump onto the barrier at the broken end, off it, and on across the floor below
    const leap = (s, K, st) => { if (P.air) st.flew = true; if (st.flew && !P.air && st.landed === undefined) st.landed = s;
      if (st.landed === undefined) { if (s > 0.3) { K.KeyW = true; K.ShiftLeft = true; } if (P.z < 39.75 && P.z > 38.9 && !P.air) K.Space = true; P.pitch = damp(P.pitch, -0.1, 1.6); }
      else { const a = s - st.landed; if (a > 0.9) K.KeyW = true; P.pitch = damp(P.pitch, a > 1.0 ? 0.32 : -0.1, 1.6); } };
    const headOf = (u) => (u.pose && u.pose.W && u.pose.W.head ? u.pose.W.head.p : pose(u, 0).p), look = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)], me = (up) => [P.x, P.y + up, P.z];
    const shots = {
      // ── dawn ──
      // the valley before the sun: mist over the forest, and far off on the southern rim the relic walking its line as the light comes
      DAWN: { ev: 0.8, fog: 0.7, dur: 10, tod: 4.95, tod1: 6.1, weather: 'clear', T0: 118, rate: 3, start: [-22, 60, 0],      /* (the sun comes up ENE behind it: the camera stands WSW of it on the far rim, long lens, low) */
        act() {},
        cam(s) { const r0 = pose(relic, 118), d = [0.91, -0.4], rt = [0.4, 0.91], D = 250 - 3.2 * s, q = pose(relic, 118 + s * 3), e = [r0.p[0] - d[0] * D, 0, r0.p[2] - d[1] * D]; e[1] = floor(e[0], e[2], 80) + 36;      /* (over the canopy) */
          return [e, [q.p[0] - rt[0] * 0.13 * D, q.p[1] - 4, q.p[2] - rt[1] * 0.13 * D], lerp(28, 24, ease(s / 10))]; } },      /* (Ridge on the right third, a slow push in) */
      // ── a morning of haze ──
      // the one who walks here, on the old road: behind it (the page's own third view) …
      V1: { dur: 3.4, tod: 7.7, weather: 'haze', T0: 30, start: [-147, 119, 77], view: 'third', zoom: 4.6,
        act(s, K) { if (s > 0.2) goTo(-112, 127.5, K); } },
      // … through its eyes …
      V2: { dur: 3.0, tod: 7.8, weather: 'haze', T0: 34, start: [-136, 121.6, 77], view: 'first',
        act(s, K) { goTo(-112, 127.5, K); P.pitch = damp(P.pitch, 0.1, 1.2); } },
      // behind a kite as it glides in over the old road and the viaduct, a crane walking the floor below
      K: { fog: 0.5, dur: 7.5, tod: 8.5, weather: 'haze', T0: 116.5, start: [-22, 54, 0],
        act() {},
        cam(s) { const t = 116.5 + s, p = kp(t), a = kp(t - 0.35), b = kp(t + 0.35); let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(d[0], d[1], d[2]) || 1; d = d.map((v) => v / l); const hl = Math.hypot(d[0], d[2]) || 1, r = [-d[2] / hl, 0, d[0] / hl], back = 12.5 - 1.5 * ease(s / 6);
          return [[p[0] - d[0] * back + r[0] * 2.6, p[1] - d[1] * back + 3.4, p[2] - d[2] * back + r[2] * 2.6], [p[0] + d[0] * 30, p[1] - 15, p[2] + d[2] * 30], 62]; } },
      // … and down on the deck it has just crossed, the walker at a run: ahead of it and to its side, falling back
      RUN: { dur: 4, tod: 9.0, weather: 'haze', T0: 124, start: [-22.6, 112, 0], aware: false, calm: true,
        act(s, K) { K.KeyW = true; K.ShiftLeft = true; },
        cam(s) { return [at(5.0 - 0.5 * s, 2.3, 0.85), at(-0.4, 0, 1.15), 42]; } },
      // … and from above, out on the viaduct
      V3: { dur: 3.2, tod: 8.8, weather: 'haze', T0: 124, start: [-22, 70, 0], view: 'top', zoom: 15,
        act(s, K) { if (s > 0.2) K.KeyW = true; } },
      // ── noon ──
      // the whole of it from the lookout: the viaduct, the floor, the kites
      PAN: { dur: 7, tod: 11.6, weather: 'clear', T0: 112, start: [-99, 112, 20],
        act() {},
        cam(s) { const u = ease(s / 7), a = (-18 + 60 * u) * Math.PI / 180, x = -97, z = 112, y = floor(x, z, 60) + 13 + 6 * u; return [[x, y, z], [x + Math.sin(a) * 100, y - 22, z - Math.cos(a) * 100], 54]; } },      /* rising over the rocks of the lookout as it turns */
      // down the path to the one that fell long ago
      WRECK: { dur: 4.6, tod: 12.3, weather: 'clear', T0: 60, start: [-63.5, 23, -30], view: 'third', zoom: 6.2,      /* (close behind it as it comes down to the fallen crane: the mossy shell fills the way ahead) */
        act(s, K) { if (s > 0.2) goTo(-69.5, 10.5, K); P.pitch = damp(P.pitch, 0.06, 1.2); } },
      // the camera comes down to the walker in the reeds by the tarn
      B0: { dur: 3, tod: 13.0, weather: 'clear', T0: 18.5, start: [98.0, 106.4, 14],
        act(s, K) { if (s > 0.2) goTo(101.6, 92.2, K); },
        cam(s) { const u = ease(s / 2.8), e = at(6.5 + 14 * (1 - u), -2.2 - 6 * (1 - u), 0), g = floor(e[0], e[2], P.y + 3); return [[e[0], g + 1.3 + 13 * (1 - u) * (1 - u), e[2]], at(0, 0, 1.3), 52]; } },
      // it walks beside the turtle
      T: { dur: 5.5, tod: 13.3, weather: 'clear', T0: 106, start: [rel(qt, -12, sg * 10.5)[0], rel(qt, -12, sg * 10.5)[1], yawOf(qt)],
        act(s, K) { if (s > 0.2) goTo(tGoal[0], tGoal[1], K); P.pitch = damp(P.pitch, 0.22, 1.2); },
        cam(s) { const q = pose(jara, 106 + s), f = rel(q, 3.5, 0); return [low(at(-5.6, sg * 2.2, 0), 1.9), [lerp(P.x, f[0], 0.62), lerp(P.y + 1.6, q.p[1] - 1.2, 0.62), lerp(P.z, f[1], 0.62)], 56]; } },
      // … which wades the brook
      TW: { dur: 6, tod: 12.6, weather: 'clear', T0: 64, start: [rel(qw, 9, 15)[0], rel(qw, 9, 15)[1], yawOf(qw) - 120],
        act(s, K) { LR.wx.cloud = 0; if (s > 1.7 && s < 2.5) P.yaw += 0.6 / 24; P.pitch = damp(P.pitch, 0.18, 1.0); },      /* (no cloud's shadow over the ford: under one the turtle was a dark shape at noon) */
        cam(s) { const q = pose(jara, 64 + s), c = rel(qw, 9.5 + 0.2 * s, 20.5); return [low([c[0], 0, c[1]], 1.5), look(me(1.5), [q.p[0], q.p[1] - 2.2, q.p[2]], 0.7), 50]; } },
      // the woodlice come down their track in file; it stands aside
      G: { dur: 3.2, tod: 13.6, weather: 'clear', T0: 57, start: [-91.5, 51.6, 270],
        act() {},
        cam(s) { return [low([-86.2 - 0.25 * s, 0, 49.9], 0.6), [-100, floor(-100, 47, 30) + 0.9, 47.2], 50]; } },
      // at the yard a carrier kneels to be loaded by no one
      Y: { dur: 7, tod: 14.0, weather: 'clear', T0: 161.2, start: [113.5, -112, 150],
        act(s, K) { P.pitch = damp(P.pitch, 0.22, 1.2); },
        cam(s) { const q = pose(porter, 161.2 + s); return [low(at(-4.8 + 0.12 * s, 2.0, 0), 1.8), look(me(1.6), [q.p[0], q.p[1] - 2.5, q.p[2]], 0.6), 52]; } },
      // … and the string of them goes on along the bank
      PW: { dur: 4.2, tod: 14.2, weather: 'clear', T0: 206, start: [93.5, -122.5, 0],
        act() {},
        cam(s) { const q = pose(porter, 206 + s); return [low([96.4, 0, -118.6], 1.2), [q.p[0] - 3, q.p[1] - 1.5, q.p[2]], 56]; } },
      // ── rain ──
      // out on the broken viaduct in the rain: a crane comes through the gap, its back level with the deck …
      E1: { dur: 6.5, tod: 15.0, weather: 'rain', T0: 140.5, start: [-22, 41.6, 0],
        act(s, K) { P.pitch = damp(P.pitch, 0.1, 1.0); },
        cam(s) { const q = pose(crane1, 140.5 + s); return [at(-3.6 + 0.1 * s, 1.5, 1.55), look(me(1.5), [q.p[0] + 6, q.p[1] + 1, q.p[2]], 0.75), 54]; } },
      // … stops, and lifts its head to look
      E2: { dur: 6.2, tod: 15.05, weather: 'rain', T0: 156.4, start: [-22, 41.6, 0], pitch: 0.2,
        act(s, K) { P.pitch = damp(P.pitch, 0.5, 1.0); },
        cam(s) { const hd = headOf(crane1); return [at(-2.6, -1.7, 0.55), look(me(1.7), [hd[0], hd[1], hd[2]], 0.82), 50]; } },
      // it runs and leaps the barrier: the camera runs behind it and rises over the barrier as it goes over the broken end …
      JUMP: { dur: 6, tod: 15.1, weather: 'rain', T0: 162.6, start: [-22, 61, 0], aware: true, act: leap,
        cam(s) { const u = ease((s - 3.9) / 1.9); return [look(at(-5.6, 1.3, 2.3), [-16.4, 25.8, 34.2], u), me(1.1), 54]; } },
      // … cut on the leap to the floor, behind it (the page's own third view) as it lands in front of the crane and walks on;
      // the crane turns its head to it.  The cut starts once the follow camera is clear of the deck it comes down past
      DROP: { dur: 9.4, tod: 15.1, weather: 'rain', T0: 164.9, start: [-22, 44, 0], view: 'third', zoom: 5.4, aware: true, act: leap },
      // … and on along the old road in the rain, through its eyes
      RW: { dur: 4.2, tod: 15.3, weather: 'rain', T0: 200, start: [-112, 127.5, 90], view: 'first',
        act(s, K) { goTo(-72, 127.6, K); P.pitch = damp(P.pitch, -0.06, 1.2); } },
      // ── snow ──
      // snow at the old hall; someone has kept a fire
      // it comes in out of the snow through the hall's open side (the west side is walled) and stops at the fire, head down to it
      SNOW: { fog: 0.45, lamp: false, dur: 6.4, tod: 15.8, weather: 'snow', T0: 150, start: [camp.x + 2.2, camp.z + 10.5, -4],
        act(s, K, st) { if (s > 0.3 && !st.there) st.there = goTo(camp.x + 0.9, camp.z + 2.0, K) ? s : 0; if (st.there) P.pitch = damp(P.pitch, -0.42, 1.4); },
        cam(s) { const fy = floor(camp.x, camp.z, 60); return [[camp.x + 1.3 - 0.06 * s, fy + 1.45, camp.z - 4.2 + 0.1 * s], look(me(1.25), [camp.x, fy + 0.4, camp.z], 0.3), 50]; } },
      // ── effects, for looking at them (not in the cut): a dry landing off the barrier (its dust, its fault), the walker close
      // with its fault crackling over its skin
      FXL: { dur: 9.4, tod: 11, weather: 'clear', T0: 164.9, start: [-22, 44, 0], view: 'third', zoom: 5.4, act: leap },
      FXA: { dur: 8, tod: 17.6, weather: 'clear', T0: 60, start: [-118, 119, 80], fault: 3,
        act(s, K) { if (s > 1.2 && s < 5.5) goTo(-112, 120.5, K); P.pitch = damp(P.pitch, -0.1, 1.2); },
        cam(s) { const t = s / 8; return [[P.x - 3.3 + t * 0.7, P.y + 1.45, P.z + 3.1 - t * 0.9], me(0.95), 36]; } },
      // ── night, rain, the old depot (30_details: the workshop, its tubes and lamps, the van, the forklift, the hoist) ──
      // out in the rain by the van, the depot's lights inside; the walker comes past the van and goes in
      DV: { dur: 7, tod: 20.1, weather: 'rain', T0: 260, start: [40.5, 141, 175],
        act(s, K, st) { if (s < 0.4) return; if (!st.a) st.a = goTo(39.2, 134.9, K); else if (!st.b) st.b = goTo(39.0, 129.4, K); else goTo(33.5, 127.5, K); },
        cam(s) { const x = 44.2 - s * 0.18, z = 131.6 + s * 0.1, y = floor(x, z, 60); return [[x, y + 1.25, z], look([31.5, V.hall.y + 1.7, 128.5], me(1.1), 0.3), 52]; } },
      // inside: the bench under its lamp, the engine on the hoist; it comes to the bench and looks down at what was left on it
      DW: { dur: 7, tod: 20.15, weather: 'rain', T0: 268, start: [31.5, 121.5, -60],
        act(s, K, st) { if (!st.there) st.there = goTo(27.4, 117.6, K) ? s : 0; else P.pitch = damp(P.pitch, -0.5, 1.3); },
        cam(s) { const y = V.hall.y + 0.24; return [[23.4 + s * 0.28, y + 1.05 + s * 0.04, 121.6 - s * 0.12], look([27.2, y + 0.9, 116.2], me(1.0), 0.45), 46]; } },
      // the forklift where the roof came down, a tube dying over the bay, the rain coming in through the gap
      DF: { dur: 5, tod: 20.2, weather: 'rain', T0: 276, start: [33.5, 125, 90], act() {},
        cam(s) { const y = V.hall.y + 0.24; return [[35.2 + s * 0.3, y + 1.3, 129.4 - s * 0.35], [40.6, y + 1.0, 125.2], 48]; } },
      // and out again, seen through its own camera: past the van into the dark, the fault crackling in the picture
      DS: { dur: 8, tod: 22.75, weather: 'rain', T0: 282, start: [39.6, 129.2, 174], view: 'first', scout: true,
        act(s, K) { goTo(41.6, 150, K); P.pitch = damp(P.pitch, -0.04, 1.2); } },
      // ── evening ──
      // golden hour at the tarn: it walks up to the turtle that stands there, and looks up
      B: { dur: 8.2, tod: 18.3, weather: 'clear', T0: 20, start: [99, 102.5, 14],
        act(s, K, st) { if (s > 0.4 && !st.there) st.there = goTo(101.6, 92.2, K) ? s : 0; if (st.there) P.pitch = damp(P.pitch, 0.5, 1.5); },
        cam(s) { const u = ease((s - 4.6) / 2.6), b = at(-4.8 + 0.4 * u, 1.7 + 0.4 * u, 0); return [low(b, 2.0), [lerp(P.x, 100.5, 0.45), P.y + 2.5 + u * 0.9, lerp(P.z, 88.5, 0.45)], 54]; } },
      // haze, the sun behind it: the relic comes on along the rim
      H1: { dur: 8, tod: 18.15, weather: 'haze', T0: 146, start: [rel(qh, 76, 9)[0], rel(qh, 76, 9)[1], yawOf(qh) + 180],
        act(s, K) { P.pitch = damp(P.pitch, 0.3, 0.8); },
        cam(s) { const q = pose(relic, 146 + s), c = rel(qh, 88 - 0.6 * s, 12); return [low([c[0], 0, c[1]], 1.25), [q.p[0], q.p[1] - 15, q.p[2]], 50]; } },
      // it runs in under it from behind …
      R1: { dur: 3.45, tod: 18.3, weather: 'haze', T0: 142.0, start: [rel(q1, -26, 0)[0], rel(q1, -26, 0)[1], yawOf(q1)],
        act(s, K) { if (s > 0.1) goTo(far[0], far[1], K, true); },
        cam(s) { return [low(at(-5.5, 1.8, 0), 1.0), at(16, 0, 9), 62]; } },
      // … runs between its legs as they come down …
      R2: { dur: 6.0, tod: 18.35, weather: 'haze', T0: 145.4, start: [rel(q2, -11, 0)[0], rel(q2, -11, 0)[1], yawOf(q2)],
        act(s, K) { goTo(far[0], far[1], K, true); },
        cam(s) { return [low(at(3.5 - 0.3 * s, -5.5, 0), 0.6), at(0.5, 2, 3.4), 75]; } },
      // … and out ahead of it: the whole of it coming on
      R3: { dur: 4.25, tod: 18.4, weather: 'haze', T0: 149.6, start: [rel(q3, 7, 0)[0], rel(q3, 7, 0)[1], yawOf(q3)],
        act(s, K) { goTo(far[0], far[1], K, true); },
        cam(s) { const q = pose(relic, 149.6 + s); return [low([c3[0], 0, c3[1]], 1.5), [q.p[0], q.p[1] - 14, q.p[2]], 52]; } },
      // ── the relic's lift ──
      // it stops on the rim and lets its lift down; the walker crosses to it as the cage comes down its ropes, and steps in
      LIFT1: { dur: 10.5, tod: 18.45, weather: 'haze', T0: 821.5, start: [lf.out[0], lf.out[1], lf.yawIn],
        act(s, K, st) { if (s > 3.9 && !st.in) st.in = goTo(lf.c[0], lf.c[2], K) ? s : 0; if (st.in && !st.used && lift(821.5 + s) > 0.97) { K.KeyR = true; st.used = s; } if (st.used) { P.yaw += LR.wrapPi(lf.yawOut * Math.PI / 180 - P.yaw) * Math.min(1, 2.2 / 24); } P.pitch = damp(P.pitch, st.used ? 0.42 : 0.12, 1.2); },
        cam(s) { const k = ease((s - 1) / 8), c = cageNow(); return [[lf.cam[0], lf.camY, lf.cam[1]], look([c.p[0], c.p[1] - 1.5, c.p[2]], [P.x, LR.land.h(P.x, P.z) + 1.2, P.z], 0.25 + 0.45 * k), 58 - 26 * ease((s - 5.2) / 2.6)]; } },      // (aimed at the ground under the walker, not its body: stepping onto the cage floor lifts the body a hand's breadth in one frame, and the aim jumped 6 px with it)
      // … and goes up with it, under the belly of five thousand tonnes
      LIFT2: { dur: 14.6, tod: 18.5, weather: 'haze', T0: 850.4, start: [lf.c[0], lf.c[2], lf.yawOut],
        act(s, K, st) { if (!st.on) { V.liftBoard([0.4, 0, 0]); st.on = true; } P.pitch = damp(P.pitch, -0.3, 0.8); },
        cam(s) { const c = cageNow(), u = ease(s / 11); return [[lf.cam2[0], lf.camY2, lf.cam2[1]], [c.p[0], c.p[1] - 2.2 + 3 * u, c.p[2]], 60 - 6 * u]; } },
      // on its back as it walks on: out along the bow to the rail, the valley fifty metres down
      TOP: { dur: 9, tod: 18.6, weather: 'haze', T0: 884, start: [lf.c[0], lf.c[2], lf.yawOut], aware: false,
        act(s, K, st) { if (!st.on) { V.liftDeck(-5.9, 0); const B = relic.pose.W.body; P.yaw = Math.atan2(B.x[0], -B.x[2]); st.on = true; } if (s > 0.6 && s < 6.4) K.KeyW = true; P.pitch = damp(P.pitch, s > 6 ? -0.32 : 0.02, 1.0); },
        cam(s) { const B = relic.pose.W.body, l = P.ride ? P.ride.local : [14, 0, -7.8], ap = (v) => [B.p[0] + B.x[0] * v[0] + B.y[0] * v[1] + B.z[0] * v[2], B.p[1] + B.x[1] * v[0] + B.y[1] * v[1] + B.z[1] * v[2], B.p[2] + B.x[2] * v[0] + B.y[2] * v[1] + B.z[2] * v[2]], u = ease((s - 5.4) / 3.6);
          return [ap([l[0] - 4.6 + 1.4 * u, 1.9 + 2.2 * u, l[2] - 0.4 - 2.6 * u]), ap([l[0] + 12 + 10 * u, 0.9 - 14 * u, l[2] + 0.2 - 4 * u]), 56]; } },
      // ── dusk mist ──
      // a crane on the floor, its light ahead of it in the mist
      CR: { dur: 6.2, tod: 19.6, weather: 'mist', T0: 105, start: [rel(qc, 7, 13)[0], rel(qc, 7, 13)[1], yawOf(qc) - 110],
        act(s, K) { P.pitch = damp(P.pitch, 0.5, 0.9); },
        cam(s) { const q = pose(crane1, 105 + s), c = rel(qc, 10, 17.5); return [low([c[0], 0, c[1]], 1.3), look(me(1.7), [q.p[0] + 2, q.p[1] - 4, q.p[2]], 0.72), 58]; } },
      // across the brook the crayfish goes by on its eight legs …
      C2: { dur: 5.5, tod: 19.75, weather: 'mist', T0: 103, start: [-61.6, -24.4, 0],
        act(s, K) { P.pitch = damp(P.pitch, 0.2, 1.4); if (s > 3.4 && s < 4.2) K.KeyS = true; },
        cam(s) { const q = pose(gajae, 103 + s); return [low([-60.4 + 0.15 * s, 0, -19.4], 1.7), [q.p[0] + 2, q.p[1] - 1.8, q.p[2]], 46]; } },
      // … and further down it rears
      C: { dur: 6.0, tod: 19.85, weather: 'mist', T0: 57.4, start: [-91.3, -29.4, -13],
        act(s, K) { if (s > 0.3 && s < 0.75) K.KeyW = true; if (s > 2.2) P.pitch = damp(P.pitch, 0.28, 1.6); if (s > 3.7 && s < 4.3) K.KeyS = true; },
        cam(s) { const k = 0.3 * s; return [low([-89.2 - 0.233 * k, 0, -25.6 - 0.973 * k], 2.1), [-94.6, 5.4 + ease((s - 3) / 2) * 0.9, -50], 38]; } },
      // ── night ──
      // on the rim way the relic comes on in the dark: lit windows, two eyes, legs coming down
      N1: { dur: 6, tod: 20.0, weather: 'haze', T0: 1006, start: [rel(qn, 27, 13.5)[0], rel(qn, 27, 13.5)[1], yawOf(qn) + 165],
        act(s, K) { P.pitch = damp(P.pitch, 0.6, 0.9); },
        cam(s) { const q = pose(relic, 1006 + s), c = rel(qn, 60 - s * 0.15, 25 - s * 0.05), h = headOf(relic); return [low([c[0], 0, c[1]], 1.0), [h[0], h[1] - 2, h[2]], 40]; } },      /* (low, behind the walker: its shape against the giant's lit head. A short push: at 0.6 m/s it ran into the mossy boulder ahead at s 3.2 and the rock filled the lens — the dry run's LENS line) */
      // on the viaduct it stops and looks up; the kites come over
      A: { dur: 9.2, tod: 20.3, weather: 'rain', T0: 46.0, start: [-22, 64, 0],
        act(s, K) { if (s > 0.3 && s < 4.5) K.KeyW = true; if (s > 4.9) P.pitch = damp(P.pitch, 0.62, 1.6); },
        cam(s) { const u = ease((s - 5.0) / 2.6), v = ease(s / 4.6); return [at(-5.2 + 0.6 * v, -1.4, 1.0 - 0.55 * v), at(7, 0, 1.5 + 0.4 * v + u * 6.6), 60]; } },
    };
    // the machines near the walker turn their heads to it in every shot it is in (not in the ones it is not: dawn, the kite, the lookout)
    for (const n in shots) if (shots[n].aware === undefined) shots[n].aware = !['DAWN', 'K', 'PAN'].includes(n);
    // the giants' faults, to look at them (not in the cut): the turtle at the brook and the relic over the walker, crackling often
    shots.FXG = Object.assign({}, shots.TW, { fault: 4 }); shots.FXR = Object.assign({}, shots.H1, { fault: 4 });
    // ── wings (lib/48_mech_wings, the flight in lib/80_player) ──
    // on the rim road with the relic walking behind it, the walker runs, gathers, its wings snap open in a cascade from the
    // shoulder to the last primary, it pushes off and beats out over the valley
    const onBody = (v) => M.apply(relic.pose.W.body, v), wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a)), steer = (x, z, k = 2.5) => { P.yaw += wrapA(Math.atan2(x - P.x, -(z - P.z)) - P.yaw) * Math.min(1, k / 24); };
    // the flight shots fly it by the stick, as a hand would (80_player · P.flySide): it banks toward a point and the turn follows the bank
    const flyTo = (x, z, k = 1.4) => { const e = wrapA(Math.atan2(x - P.x, -(z - P.z)) - P.yaw); P.flySide = Math.max(-1, Math.min(1, e * k)); return e; };
    // a flight shot starts in the air before its first frame (cam() runs on the warm-up frames, before act())
    const inAir = (st, up, speed, energy = 0.8) => { if (st.air) return; st.air = true; P.y = floor(P.x, P.z, P.y + 2) + up; P.air = true; P.vy = -0.9; P.openWings({ speed, lift: 0, keepView: true }); P.wings.tw = 9; P.energy = energy; };
    // a camera on a spring (critically damped, about half a second): it follows, it does not stick
    const springCam = (st, want, w = 8) => { const dt = h.dt(); if (!st.cp) { st.cp = want.slice(); st.cv = [0, 0, 0]; } for (let i = 0; i < 3; i++) { const a = w * w * (want[i] - st.cp[i]) - 2 * w * st.cv[i]; st.cv[i] += a * dt; st.cp[i] += st.cv[i] * dt; } return st.cp.slice(); };
    // landing on a moving deck: glide down a path to it, bank toward it (not inside 4 m), flare 0.8 s out (never a beat in the flare)
    const approach = (K, st, d, slope = 0.11) => { const dist = Math.hypot(d[0] - P.x, d[2] - P.z), tt = dist / Math.max(3, P.fs), path = d[1] + 0.3 + Math.max(0, dist - 5) * slope;
      if (dist > 4) flyTo(d[0], d[2], 1.2); if (tt < 0.8 || st.flare) { st.flare = st.flare || P.fs; K.KeyS = true; return dist; } if (P.y < path - 0.4) K.Space = true; else if (P.y > path + 1.4) K.KeyW = true; return dist; };
    shots.WU = { dur: 6.5, tod: 18.45, weather: 'clear', T0: 170, start: [34, -236.5, 90], aware: true, dust: 0.35,      /* (the rim road, the relic forty metres behind on it; it runs east, the low sun behind it) */
      act(s, K, st) { if (s > 0.3 && s < 2.05) { K.KeyW = true; K.ShiftLeft = true; } if (s >= 2.05 && st.o === undefined) { st.o = s; st.p0 = [P.x, P.y, P.z]; st.yaw = P.yaw; P.openWings({ speed: 6, keepView: true }); } if (st.o !== undefined && s > st.o + 1.6) K.Space = true; },
      cam(s) { const st = this.st, hd = headOf(relic);
        // WU-a: ahead of it and to its left, at its own height, looking back at it running at us, the giant's legs behind it; the camera
        // backs off at 0.8 of its speed
        if (st.o === undefined) { if (!st.c0) { st.c0 = at(7, -5, 1.4); st.q0 = [P.x, P.z]; } const e = [st.c0[0] + 0.8 * (P.x - st.q0[0]), 0, st.c0[2] + 0.8 * (P.z - st.q0[1])]; e[1] = floor(e[0], e[2], P.y + 3) + 1.4;
          return [e, look(me(1.1), [P.x - 30, P.y + 12, P.z], 0.18), 40]; }      /* (the walker large, the giant's front legs down the road behind it: its head stands 30 m up and does not fit with it) */
        // WU-b (cut on the frame the wings open: the other side of it, higher): fixed 14 m ahead and 9 m off its right, craning 5 → 22 m
        // as it comes on and climbs past, the low sun behind it rimming the vanes
        const u = ease((s - st.o) / 4.5), f = [Math.sin(st.yaw), -Math.cos(st.yaw)], r = [Math.cos(st.yaw), Math.sin(st.yaw)], p0 = st.p0, c = [p0[0] + f[0] * 14 + r[0] * 9, 0, p0[2] + f[1] * 14 + r[1] * 9]; c[1] = floor(c[0], c[2], p0[1] + 3) + 5 + 17 * u;
        return [c, [P.x, P.y + 1.3, P.z], 32]; } };
    // gliding toward the relic far off on the rim, the light low and behind it, banking one way and the other — in profile, the
    // camera on a spring, the horizon level so the bank is in the body
    shots.WG = { dur: 5, tod: 18.7, weather: 'haze', T0: 900,
      get start() { const B = V.liftAt(900).body, p = [B.p[0] + B.z[0] * 46 + B.x[0] * 34, B.p[2] + B.z[2] * 46 + B.x[2] * 34]; return [p[0], p[1], (Math.atan2(B.z[0], -B.z[2]) * 180) / Math.PI]; },      /* (out on its valley side: off the other the land ends and it turns along the edge, flying on away from it over the valley: the walker has just left its bow) */
      act(s, K, st) { inAir(st, 44, 12); if (!st.to) { const B = V.liftAt(900).body; st.to = [P.x + B.z[0] * 400, P.z + B.z[2] * 400]; } flyTo(st.to[0], st.to[1], 0.8); P.flySide += s > 0.6 && s < 1.6 ? 0.6 : s > 2.8 && s < 4 ? -0.6 : 0; if (s > 1.75 && s < 2.6) K.Space = true; },      /* (a bank, two beats, a bank the other way: held in one glide for three seconds it was a model on a stick) */
      cam(s) { const st = this.st; inAir(st, 44, 12); const r = [Math.cos(P.yaw), Math.sin(P.yaw)], f = [Math.sin(P.yaw), -Math.cos(P.yaw)], want = [P.x + f[0] * 9 + r[0] * 0.8, P.y + 2.6, P.z + f[1] * 9 + r[1] * 0.8], e = springCam(st, want);      /* (ahead of it and a little to its right, looking back: the walker coming at us, banking, the relic walking on behind it) */
        return [e, [P.x - f[0] * 2, P.y + 0.9, P.z - f[1] * 2], 50]; } };
    // off the relic's bow: from its deck it walks out to the port rail, gathers, the wings snap open and it drops off the side and
    // glides out over the valley — the camera stays on the relic's deck (it walks on), behind it and above, and lets it go
    shots.OFF = { calm: true, dur: 6.5, tod: 18.65, weather: 'haze', T0: 893, start: [lf.c[0], lf.c[2], lf.yawOut], aware: false,
      act(s, K, st) { const B = relic.pose.W.body; if (!st.on) { V.liftDeck(0, 0, [22.4, -7.6]); P.yaw = Math.atan2(B.x[0], -B.x[2]); st.on = true; st.l0 = P.ride.local.slice(); }
        const out = [B.x[0] * 0.55 - B.z[0], B.x[2] * 0.55 - B.z[2]];      /* (forward and out over the port rail) */
        if (st.o === undefined) { if (s > 0.3) K.KeyW = true; if (s > 0.9) P.yaw += wrapA(Math.atan2(out[0], -out[1]) - P.yaw) * Math.min(1, 3 / 24); if (s > 1.55) P.wings.prep = ease((s - 1.55) / 0.32); if (s > 1.9) { st.o = s; P.ride = null; P.air = true; P.vy = 2.6; P.openWings({ speed: 6.5, lift: 0, keepView: true }); } return; }      /* (off a deck the wings open in the air: a launch reads the land fifty metres down as its floor) */
        if (s > st.o + 1.3 && s < st.o + 2.2) K.Space = true; if (!st.to) st.to = [P.x + out[0] * 300, P.z + out[1] * 300]; flyTo(st.to[0], st.to[1], 0.6); },
      cam(s) { const st = this.st;      /* (out in the air off its port side, still in the world: the relic walks on across the picture behind, the walker comes off its rail toward us and goes by) */
        if (!st.E) { const B = V.liftAt(893 + 1.9).body, d = M.apply(B, [22.4, -0.1, -7.6]), o = [B.x[0] * 0.55 - B.z[0], B.x[2] * 0.55 - B.z[2]], n = Math.hypot(o[0], o[1]); st.D = d; st.E = [d[0] + (o[0] / n) * 20 - B.x[0] * 9, d[1] - 2.0, d[2] + (o[1] / n) * 20 - B.x[2] * 9]; }
        const u = st.o === undefined ? 0 : ease((s - st.o) / 1.4); return [st.E, look(st.D, me(0.6), 0.85 + 0.12 * u), 30]; } };      /* (once it is off, the aim goes with it) */
    // the walker close, in the noon light: its body, its plates and joints, a fault crackling over its skin as it walks on
    // — and up the rise ahead of it the lookout's mast, dead (RL wakes it at dusk)
    shots.CLOSE = Object.assign({}, shots.FXA, { tod: 14.6, act(s, K) { if (s > 0.4) goTo(-103, 116.4, K); P.pitch = damp(P.pitch, 0.1, 1.2); }, cam(s) { return [[P.x - 2.7, P.y + 0.85, P.z + 1.9], [P.x + 1.2, P.y + 1.55, P.z - 0.7], 34]; } });
    // the relic from the air: in over its bow along the port rail, flare and set down on its walkway while it walks
    const deckAt = (t) => { const r = V.liftAt(t), B = r.body, v = [14.2, -0.1, -7.8];      /* (the port walkway by the hatch: open from the bow) */ return [B.p[0] + B.x[0] * v[0] + B.y[0] * v[1] + B.z[0] * v[2], B.p[1] + B.x[1] * v[0] + B.y[1] * v[1] + B.z[1] * v[2], B.p[2] + B.x[2] * v[0] + B.y[2] * v[1] + B.z[2] * v[2]]; };
    shots.WR = { dur: 6.5, tod: 18.6, weather: 'clear', T0: 226,
      get start() { const d = deckAt(226), q = pose(relic, 226), b = [d[0] + q.fw[0] * 52 - q.rt[0] * 8, d[2] + q.fw[1] * 52 - q.rt[1] * 8];      /* (ahead of its bow and off to port: it comes in over the bow along the port rail) */ return [b[0], b[1], (Math.atan2(d[0] - b[0], -(d[2] - b[1])) * 180) / Math.PI]; },
      act(s, K, st) { const d = deckAt(226 + s); if (!st.air) { st.air = true; P.y = d[1] + 6.5; P.air = true; P.vy = -0.9; P.openWings({ speed: 10, lift: 0, keepView: true }); P.wings.tw = 9; P.energy = 0.9; }
        if (!P.flying) { if (st.down === undefined) st.down = s; return; } approach(K, st, d, 0.11); },
      cam(s) { const st = this.st, d = deckAt(226 + s); if (!st.air) this.act(0, {}, st);
        // first: behind it and a little under it, Ridge coming on head-on beyond it; once it is in close, a camera on the relic itself,
        // high over its port rail, three-quarter down (from the deck or from beside it the walkway is hidden by the relic's own works):
        // it crosses in, flares and sets down
        const dist = Math.hypot(d[0] - P.x, d[2] - P.z); if (dist < 25 || st.down !== undefined) st.near = true;
        if (st.near) { if (st.wy === undefined || s < st.ws) st.wy = P.y; else st.wy += (P.y - st.wy) * (1 - Math.exp(-(s - st.ws) * 6)); st.ws = s;      /* (the walker's height eased for the aim: it drops onto the walkway in a frame as it lands, and on a 30 mm lens the aim jumped 8 px with it) */
          return [onBody([24, 13, -44]), look([d[0], d[1] + 0.8, d[2]], [P.x, st.wy + 0.8, P.z], 0.4), 30]; }      /* (well out beyond its port rail at deck height, long lens: the walkway edge, the walker coming in over it, the valley sliding under) */
        const e = at(-6.5, -2.2, -0.6); return [e, look(d, [P.x, P.y + 0.9, P.z], 0.62), 56]; } };
    // ── the sky machine (src/28_sky.js, lib/64_cloud.js) ──
    const ship = U('Nimbus'), shipB = (t) => V.skyAt(t), onShip = (t, v) => M.apply(shipB(t), v), SD = V.skyDeck, deckC = (t) => onShip(t, [(SD.rect[0] + SD.rect[1]) / 2, SD.y, 0]);
    // rain, from the ground: a cloud low over the valley, nothing in it — then lightning inside it, and for a moment the shape of
    // something enormous; a bolt finds its rods, and again the shape
    shots.WS = { dur: 11, tod: 20.4, weather: 'rain', T0: 192, get start() { LR.cloud.strikes = [192 + 1.25, { t: 192 + 2.65, kind: 'rod', rod: 2 }]; return [156, 62, -110]; },      /* (the bog by the tarn, the ship some 350 m off to the west-south-west in its cloud) */
      act() {},
      // (side-on from the air across the valley: ~450 m off its flank on the valley's side, under 15° of elevation, a long lens drifting
      // slowly along it — from below a hull never reads; from here a flash behind it cuts its whole outline out of the cloud)
      cam(s) { const B = shipB(192 + s), sd = B.z[0] * -B.p[0] + B.z[2] * -B.p[2] > 0 ? 1 : -1, d = 450, drift = s * 3.2 - 18;
        const e = [B.p[0] + B.z[0] * sd * d + B.x[0] * drift, 0, B.p[2] + B.z[2] * sd * d + B.x[2] * drift]; e[0] = LR.clamp(e[0], -295, 295); e[2] = LR.clamp(e[2], -295, 295);
        e[1] = Math.max(floor(e[0], e[2], 40) + 60, B.p[1] - Math.tan((13 * Math.PI) / 180) * Math.hypot(e[0] - B.p[0], e[2] - B.p[2])); return [e, [B.p[0], B.p[1] - 6, B.p[2]], 28]; } };
    // up into its cloud on a clear evening: the hull coming out of the white as the walker beats toward it
    shots.WA = { dur: 10, tod: 19.35, weather: 'clear', T0: 520, get start() { const B = shipB(520), p = [B.p[0] - B.x[0] * 230 + B.z[0] * 40, B.p[2] - B.x[2] * 230 + B.z[2] * 40]; return [p[0], p[1], 0]; },
      act(s, K, st) { const d = deckC(520 + s); if (!st.air) { st.air = true; P.y = d[1] - 45; P.air = true; P.openWings({ speed: 12, lift: 0, keepView: true }); P.wings.tw = 9; P.energy = 1; } if (!P.flying) return; steer(d[0], d[2], 1.4); if (P.y < d[1] - 6) K.Space = true; },
      // behind it and below, a long lens: the walker beats away from us toward the ship and grows small against it — the ship
      // fills the sky the walker is crossing
      cam(s) { const B0 = shipB(520), d0 = deckC(520), sx = B0.p[0] - B0.x[0] * 230 + B0.z[0] * 40, sz = B0.p[2] - B0.x[2] * 230 + B0.z[2] * 40; let dx = d0[0] - sx, dz = d0[2] - sz; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
        const k = 22 - 7.5 * s, e = [sx - dx * k, d0[1] - 42, sz - dz * k], B = shipB(520 + s); return [e, look([P.x, P.y + 0.5, P.z], [B.p[0], B.p[1] - 12, B.p[2]], 0.55 + 0.2 * ease(s / 10)), 34]; } };
    // and down onto its deck: in over the stern, flare, set down on the plate under the envelope while the ship drifts on — chased
    // wide (the envelope above it), then a cut low on the deck at the bow end of the plate, looking aft: it flies at the lens and lands
    shots.WL = { calm: true, dur: 9.2, tod: 19.45, weather: 'clear', T0: 540, get start() { const B = shipB(540), d = deckC(540), p = [d[0] - B.x[0] * 46 + B.z[0] * 5, d[2] - B.x[2] * 46 + B.z[2] * 5]; return [p[0], p[1], (Math.atan2(d[0] - p[0], -(d[2] - p[1])) * 180) / Math.PI]; },
      act(s, K, st) { const d = deckC(540 + s); if (!st.air) { st.air = true; P.y = d[1] + 5.5; P.air = true; P.vy = -0.9; P.openWings({ speed: 10, lift: 0, keepView: true }); P.wings.tw = 9; P.energy = 0.9; }
        if (!P.flying) { if (st.down === undefined) st.down = s; return; } approach(K, st, d, 0.1); },
      cam(s) { const st = this.st, d = deckC(540 + s); if (!st.air) this.act(0, {}, st); if ((P.wings.reach || 0) > 0.05 || st.down !== undefined) st.cut = true;
        if (st.cut) { const R = SD.rect, c = onShip(540 + s, [R[1] - 1.2, SD.y + 0.55, 3.2]); return [c, [d[0], d[1] + 1.9, d[2]], 26]; }
        return [at(-6.5, 0.8, 3.4), look(d, [P.x, P.y + 0.6, P.z], 0.5), 54]; } };
    // and the ship whole: from the walker on its deck the camera draws back, up and out until all of it hangs in the evening, the
    // walker a dot on the plate under the envelope
    shots.WP = { dur: 6, tod: 19.5, weather: 'clear', T0: 552, get start() { const d = deckC(552); return [d[0], d[2], 0]; },
      act(s, K, st) { if (!st.on) { st.on = true; if (V.skyBoard) V.skyBoard([SD.rect[0] + 6, SD.y, 0]); } },
      cam(s) { const t = 552 + s, u = ease(s / 5.6), e = onShip(t, [lerp(-60, -84, u), SD.y + lerp(5, 27, u), lerp(16, 78, u)]), B = shipB(t); return [e, look([P.x, P.y + 1, P.z], B.p, 0.15 + 0.7 * u), lerp(44, 40, u)]; } };
    // ── the relays (34_relays): what the walk is for ──
    // on the rock above the valley, in the mist: the walker comes up to the dead mast, puts its two contacts to the terminal, and the lamp
    // catches; a thin blue line stands up out of it
    const RL = V.relaySpots().find((q) => q.id === 'lookout'), rly = () => V.journey.relays.find((q) => q.id === 'lookout'), rlY = LR.land.h(RL.x, RL.z);
    shots.RL = { ev: 1.3, lamp: false, dur: 8, tod: 19.6, weather: 'haze', T0: 300, start: [RL.x + 5.2, RL.z - 0.6, -125], aware: false, calm: true,
      act(s, K, st) { st.s = s; if (s > 0.2 && !st.go) st.go = goTo(RL.x + 1.9, RL.z + 1.7, K) ? 1 : 0; if (st.go && !st.did) { st.did = 1; const p = rly().touch(P); P.touch({ at: p, done: () => { const q = p(); if (LR.vfx && LR.vfx.burst) LR.vfx.burst('sparks', q.p, { size: 0.3, n: 0.5, dir: [q.n[0], 0.5, q.n[1]], id: 'film-touch' }); st.lit = st.s; wake('lookout'); } }); } },
      // (on the touch first, close; then up the mast to the lamp it lit)
      cam(s) { const st = this.st, u = st.lit === undefined ? 0 : ease((s - st.lit - 0.15) / 2.2), c = [RL.x - 3.4, 0, RL.z + 5.0]; c[1] = floor(c[0], c[2], rlY + 3) + 1.35 - 0.5 * u; return [c, [RL.x + 1.0 - 0.7 * u, rlY + 1.5 + 2.3 * u, RL.z + 0.8 - 0.5 * u], 40 + 14 * u]; } };
    // … and one after another they all stand: from the walker by the first lamp up over the trees, and the whole valley at night,
    // a blue line over every place the walk has been
    shots.END = { ev: 1.7, fog: 0.6, dur: 9.5, tod: 22.8, weather: 'haze', T0: 520, start: [RL.x + 2.2, RL.z + 1.4, 45], aware: false, calm: true, relays: ['lookout'],
      act(s) { ['viaduct', 'yard', 'depot', 'tarn', 'ridge'].forEach((id, i) => { if (s > 3.4 + i * 0.7) wake(id); }); },
      cam(s) { const u = ease(s / 6.5), a = Math.pow(u, 1.35), t = ease(s / 4.5); return [[RL.x - 3.4 - 54 * a, rlY + 2.0 + 58 * u, RL.z + 5.0 + 27 * a], look([RL.x + 3, rlY + 2.6, RL.z - 2], [0, 26, 42], t), 46 + 6 * t]; } };
    // beating up toward the clouds: from under it, its wings working against the sky
    shots.WC = { dur: 6, tod: 18.8, weather: 'clear', T0: 240, start: [-30, -60, 150],
      act(s, K, st) { inAir(st, 40, 10, 1); if (s > 0.4) K.Space = true; },
      cam(s) { inAir(this.st, 40, 10, 1); const e = at(-2.6, 1.1, -2.9), t = at(1.6, -0.3, 2.2); return [e, t, 66]; } };
    // ── the fifth (86_lead): a short film of its own (fifth-cut.json), drawn frame by frame; none of these shots is in the page's film ──
    // the lost one is put where the shot wants it and led by the shot, not by the task: nothing the player has done is touched
    const lost = (st, o) => { if (st.f) return st.f; const u = U('Woodlouse 5'), f = u.fo || new M.Follower(u, { x: 0, z: 0 }); u.fo = f; f.on = true; f.clear = f.onhome = f.onfall = null; f.reset(Object.assign({ t: LR.cine.time() }, o)); return (st.f = f); }, led = (f, want) => { if (f.on) f.step(h.dt(), LR.cine.time() + h.dt(), want || null); }, by = (stop) => ({ x: P.x, z: P.z, stop: stop || 2.7 });
    const FV = V.fifth, body5 = (f, up) => [f.x, f.y + up, f.z], fixed = (x, z, up) => [x, floor(x, z, 40) + up, z];
    // four walk off (the first is Woodlouse 4, the last Woodlouse 1), and behind the last, where another should be, there is only the track
    shots.FA = { shake: 0, dur: 6, tod: 15.4, weather: 'clear', T0: 64.4, start: [-60, 90, 0], act() {}, cam(s) { return [fixed(-97.4 + 0.1 * s, 47.9, 0.85), fixed(-86, 47.0, 0.8), 46]; } };
    // it lies in the wood, legs in the air; somebody with a lamp comes between the trees
    shots.FB = { walk: 1.7, dur: 5, tod: 16.4, weather: 'clear', T0: 300, start: [62.4, 64.6, -100], act(s, K, st) { led(lost(st, { x: FV.x, z: FV.z, h: FV.h, over: true })); if (!st.go && goTo(51.9, 62.9, K)) st.go = 1; }, cam(s) { return [fixed(46.5 + 0.12 * s, 56.7, 1.25), [51.6, LR.land.h(50, 60) + 0.9, 61.0], 50]; } };
    // a push at the edge of the shell, and over it goes; it finds its feet and looks up
    shots.FC = { shake: 0, dur: 7, tod: 16.5, weather: 'clear', T0: 306, start: [51.6, 62.5, -32], calm: true,
      act(s, K, st) { const f = lost(st, { x: FV.x, z: FV.z, h: FV.h, over: true }); if (s > 0.25 && !st.did) { st.did = 1; const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz), n = [dx / d, dz / d], c = Math.cos(f.h), q = Math.sin(f.h), k = 1 / Math.sqrt(((n[0] * c + n[1] * q) / 1.55) ** 2 + ((-n[0] * q + n[1] * c) / 0.92) ** 2), g = { p: [f.x + n[0] * k, f.y + 0.75, f.z + n[1] * k], n }; P.touch({ at: () => g, done: () => f.right() }); } if (f.mt < 0 && !f.over) K.KeyS = s > 4.4 && s < 5.0; led(f, f.over || s < 4.6 ? null : by()); },
      cam(s) { const u = ease(s / 7); return [fixed(45.6 + 0.6 * u, 64.8 - 0.3 * u, 1.35), [50.6, LR.land.h(50, 60) + 0.95, 61.0], 46]; } };
    // through the wood, the lamp ahead and it behind
    shots.FD = { walk: 1.12, dur: 6, tod: 17.4, weather: 'clear', T0: 330, start: [34.4, 57.4, -99], act(s, K, st) { const f = lost(st, { x: 38.2, z: 58, h: Math.PI + 0.15 }); goTo(20, 56.6, K); led(f, by(2.2)); }, cam(s) { const f = U('Woodlouse 5').fo, x = (P.x + (f ? f.x : P.x + 3.6)) / 2, z = (P.z + (f ? f.z : P.z)) / 2; return [low([x - 1.2, 0, z + 5.6], 1.05), [x, floor(x, z, 40) + 0.95, z], 50]; } };
    // a Crane goes by beyond the trees: at its step the small one is under its shell, until it is quiet and the lamp has stood by it
    shots.FE = { shake: 0, walk: 1.12, dur: 9, tod: 18.3, weather: 'clear', T0: 99.4, start: [-55.6, 52.4, -40], act(s, K, st) { const f = lost(st, { x: -52.4, z: 55.6, h: Math.PI + 0.7 }); if (s > 2.1 && !st.a) { st.a = 1; f.tuck(true); } if (s > 6.3 && !st.b) { st.b = 1; f.tuck(false); } if (s < 1.7) goTo(-60, 47.6, K); else if (s > 2.6) { const d = Math.atan2(f.x - P.x, -(f.z - P.z)) - P.yaw; P.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, 2.2 * h.dt()); } led(f, by(2.4)); }, cam(s) { return [fixed(-48.0, 58.8 - 0.08 * s, 1.05), [-57.2, LR.land.h(-55, 53) + 4.2, 45], 58]; } };
    // the file comes round, and it falls in behind the last
    shots.FF = { shake: 0, dur: 12, tod: 19.0, weather: 'clear', T0: 70, start: [-90.6, 54.4, 60], act(s, K, st) { const f = lost(st, { x: -86, z: 50.6, h: -0.25 }); if (!st.j) { st.j = 1; f.join(); } led(f); }, cam(s) { const u = ease((s - 1) / 10); return [fixed(-75.6 - 0.9 * u, 52.7, 1.15), fixed(-86 + 1.5 * u, 49.6, 0.85), 42]; } };
    // five, and somebody who sees them off
    shots.FG = { shake: 0, ev: 1.4, walk: 1.05, dur: 7, tod: 19.15, weather: 'clear', T0: 66, start: [-100.4, 50.4, 88], act(s, K, st) { if (!st.h) { st.h = 1; const u = U('Woodlouse 5'); if (u.fo) u.fo.on = false; } if (s > 0.2 && s < 4.2) goTo(-84, 50.8, K); }, cam(s) { const u = ease(s / 6.6); return [fixed(-101.6 - 0.6 * u, 48.9, 1.2 + 0.35 * u), fixed(-84, 48.2, 1.1), 44]; } };
    // ── the long day (day-cut.json): a film of three minutes, one day and one night from light to light; none of these shots is in the page's film ──
    const crane2 = U('Crane 2'), jara2 = U('Turtle 2'), k1 = (t) => M.cmd(U('Kite 1'), t).body.p, unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return v.map((q) => q / l); };
    // a foot of the relic the camera can wait for: where the named leg stands at t, on the ground
    const footAt = (u, t, n) => M.cmd(u, t).limbs[n].p;
    // first light: on the ground in front of five thousand tonnes, and a foot comes down beside the lens
    shots.L01 = { ev: 1.15, dur: 8, tod: 5.9, tod1: 6.15, weather: 'haze', T0: 196, start: [20, -200, 0], aware: false, act() {},
      cam(s) { const q = pose(relic, 207), c = rel(q, 24, -11), h = pose(relic, 196 + s), u = ease((s - 2.5) / 5); return [fixed(c[0], c[1], 1.1), [h.p[0] + 6, h.p[1] - 30 + 24 * u, h.p[2] + 2], 62]; } };
    // the whole valley from over its southern shelf: the night mist goes, the light comes down the far side, a giant on the rim
    shots.L02 = { fog: 0.8, dur: 8.5, tod: 5.7, tod1: 7.9, weather: 'haze', T0: 112, rate: 2.5, start: [-93, 100, 60], aware: false, act() {},
      cam(s) { const u = s / 8.5; return [[34 - 9 * u, 64 + 3 * u, 176 - 10 * u], [-38 + 16 * u, 34, -110], 46]; } };
    // the page as it is played: down the old road at a run, the camera the player's own
    shots.L03 = { calm: true, dur: 6, tod: 8.2, weather: 'haze', T0: 60, start: [-58, 127, 80], view: 'third', zoom: 5.2, act(s, K) { goTo(-20, 124, K, s > 1.2); P.pitch = damp(P.pitch, -0.04, 1); } };
    // a kite comes at the lens over the viaduct and is gone
    shots.L04 = { ev: 1.2, dur: 6, tod: 9.0, weather: 'haze', fog: 0.6, T0: 47, start: [-22, 70, 0], aware: false, act() {},
      cam(s) { const t = 47 + s, a = k1(t), b = k1(t + 0.4), c = k1(t - 0.4), d = unit([b[0] - c[0], 0, b[2] - c[2]]), r = [-d[2], 0, d[0]], u = ease(s / 6), f = 6.5 - 10 * u; return [[a[0] + d[0] * f - r[0] * 5.5, a[1] + 1.4, a[2] + d[2] * f - r[2] * 5.5], [a[0], a[1] - 0.3, a[2]], 52]; } };
    // on a crane's back, behind its neck, as it walks up to the viaduct and the gap in it
    shots.L05 = { dur: 8, tod: 9.8, weather: 'clear', T0: 128, start: [-22, 46, 0], act() {},
      cam() { const B = crane1.pose.W.body; return [M.apply(B, [-6.5, 4.6, 2.4]), M.apply(B, [16, 2.4, -0.8]), 60]; } };
    // through the walker's own eyes, in the yard: a carrier comes to its place among the containers and kneels
    shots.L06 = { dur: 7, tod: 13.1, weather: 'clear', T0: 156, start: [112.5, -111, 133], pitch: 0.15, view: 'first',
      act(s, K) { const q = pose(porter, 156 + s), d = Math.hypot(q.p[0] - P.x, q.p[2] - P.z); steer(q.p[0], q.p[2], 1.6); P.pitch = damp(P.pitch, Math.min(0.5, Math.atan2(q.p[1] - P.y - 1.7, d)), 2); } };
    // the hill by the tarn that is no hill: round it from the air, low over the water
    shots.L07 = { dur: 7, tod: 10.8, weather: 'clear', T0: 30, start: [104, 101, 0], act(s, K) { P.pitch = damp(P.pitch, 0.1, 1); },
      cam(s) { const q = pose(jara2, 30).p, a = 1.96 - 0.9 * ease(s / 7.4), R = 16.5 + 1.5 * s / 7; return [[q[0] + Math.cos(a) * R, q[1] + 4.5 + 2.5 * ease(s / 7), q[2] + Math.sin(a) * R], [q[0], q[1] - 1, q[2]], 60 - 6 * ease(s / 7)]; } };      /* (inside the birches: at 22 m a stem went by the lens) */
    // eight legs in noon light: beside the crayfish at the height of its knees
    shots.L08 = { ev: 1.25, shake: 0.3, dur: 7, tod: 12.2, weather: 'clear', T0: 28, start: [-60, 20, 0], aware: false, act() {},
      cam(s) { const q = pose(gajae, 28 + s), c = rel(q, 10 - 1.4 * s, 13); return [low([c[0], 0, c[1]], 1.6), [q.p[0] + q.fw[0] * 1.5, q.p[1] - 0.8, q.p[2] + q.fw[1] * 1.5], 52]; } };
    // the porters under way, the lens going along ahead of the first at the height of its eyes
    shots.L09 = { shake: 0.3, dur: 6, tod: 13.6, weather: 'clear', T0: 46, start: [60, -60, 0], aware: false, act() {},
      cam(s) { const q = pose(porter, 46 + s), c = rel(q, 15 - 0.5 * s, -6 + 1.6 * s); return [[c[0], q.p[1] + 2.4, c[1]], [q.p[0], q.p[1] - 0.6, q.p[2]], 50]; } };
    // the small ones: the walker goes along beside the file, as slow as they are
    shots.L10 = { ev: 1.25, shake: 0, walk: 0.95, calm: true, dur: 6.5, tod: 14.1, weather: 'clear', T0: 40, get start() { const q = pose(U('Woodlouse 3'), 40), c = rel(q, 3.4, -2.5); return [c[0], c[1], yawOf(q)]; },
      act(s, K) { const q = pose(U('Woodlouse 3'), 43 + s), c = rel(q, 3.9, -2.5); goTo(c[0], c[1], K); P.pitch = damp(P.pitch, -0.1, 1); }, cam(s) { const q = pose(U('Woodlouse 3'), 40 + s), c = rel(q, 7, -5.6); return [low([c[0], 0, c[1]], 1.15), look([q.p[0], q.p[1], q.p[2]], me(1.0), 0.5), 50]; } };
    // the weather turns while one looks: sun, then cloud, then rain over the whole floor
    shots.L11 = { dur: 11, tod: 14.5, tod1: 15.3, weather: 'clear', T0: 120, start: [-22, 52, 0], aware: false, act(s) { if (s > 0.4) { LR.wx.set({ weather: 'rain' }); LR.wx.update(0.085, LR.cine.time()); } },
      cam(s) { const u = ease(s / 11); return [[-31 + 3 * u, 35 - 5 * u, 74 - 7 * u], [-20, 15 + 3 * u, 10], 56]; } };
    // the walker at full run down the viaduct in the rain, over a lens that lies on the road
    shots.L12 = { calm: true, dur: 4.5, tod: 15.35, weather: 'rain', T0: 200, start: [-22, 106, 0], aware: false, act(s, K) { K.KeyW = true; K.ShiftLeft = true; }, cam() { return [[-22.9, 22.5, 82], [-22.1, 23.1, 96], 48]; } };
    // its face in the rain: the lens close, and it lifts its head
    shots.L13 = { lamp: false, calm: true, dur: 5.5, tod: 15.45, weather: 'rain', T0: 268, start: [-22, 47, 25], aware: false, act(s, K) { P.pitch = damp(P.pitch, s > 1.6 ? 0.42 : -0.15, 1.3); },
      cam(s) { const a = at(3.4, 1.9 - 0.35 * s, 1.35); return [a, me(1.45), 30]; } };
    // snow on the rim: the relic out of the white
    shots.L14 = { fog: 0.55, dur: 8, tod: 16.0, weather: 'snow', T0: 290, get start() { const q = pose(relic, 294), c = rel(q, 58, 20); return [c[0], c[1], yawOf(q) + 190]; }, act(s, K) { P.pitch = damp(P.pitch, 0.4, 1); },
      cam(s) { const q = pose(relic, 290 + s), c = at(-7 + 0.15 * s, 2.6, 0); return [low(c, 1.5), look(me(1.4), [q.p[0], q.p[1] - 12, q.p[2]], 0.8), 54]; } };
    // the fallen one under snow, and somebody who stops by it
    shots.L15 = { dur: 6.5, tod: 15.6, weather: 'snow', fog: 0.45, T0: 60, start: [-79.4, 20.4, 50], walk: 0.9, calm: true, act(s, K, st) { if (!st.th && goTo(-75.6, 16.2, K)) st.th = 1; P.pitch = damp(P.pitch, st.th ? 0.1 : 0, 1); },
      cam(s) { const u = s / 6.5; return [[-84 + 3 * u, LR.land.h(-84, 21) + 2.6 + 0.8 * u, 22 - 1.0 * u], [-71, LR.land.h(-70, 9) + 2.2, 9], 50]; } };
    // the broken span, and no more road: the wings
    shots.L16 = { calm: true, dur: 7.5, tod: 18.1, weather: 'clear', T0: 600, start: [-22, 62, 0], aware: false, act(s, K, st) { if (s > 0.2 && st.o === undefined) { K.KeyW = true; K.ShiftLeft = true; if (P.z < 43.5) { st.o = s; P.openWings({ speed: 8, keepView: true }); } } if (st.o !== undefined) { if (s > st.o + 1.1) K.Space = s < st.o + 3; flyTo(-10, -200, 0.6); } },
      cam(s) { const st = this.st; if (st.o === undefined || s < st.o + 0.7) return [[-19.2, 24.9, 32.5], [P.x, P.y + 1.3, P.z], 44]; return [springCam(st, at(-4.6, 2.0, 1.5), 13), at(12, 0, 0.2), 58]; } };
    // flown by the player's own camera: down the valley with the low sun in the vanes
    shots.L17 = { calm: true, dur: 8.5, tod: 18.4, weather: 'clear', T0: 620, start: [-120, 20, 90], view: 'third', zoom: 4.6, aware: false, act(s, K, st) { inAir(st, 36, 13, 1); flyTo(160, -20, 1.1); P.flySide = Math.max(-1, Math.min(1, P.flySide + 0.9 * Math.sin(s * 1.25))); if ((s > 0.8 && s < 2.2) || (s > 4.6 && s < 6.2)) K.Space = true; P.pitch = damp(P.pitch, -0.12, 1); } };
    // through the relic's legs on the wing, under its belly and out
    shots.L18 = { calm: true, dur: 8, tod: 18.6, weather: 'haze', T0: 690, get start() { const q = pose(relic, 693.5), c = rel(q, 74, 0); return [c[0], c[1], yawOf(q) + 180]; }, aware: false,
      act(s, K, st) { const q = pose(relic, 690 + s), c = rel(q, -140, 0); inAir(st, 15, 15, 1); flyTo(c[0], c[1], 1.6); const g = LR.land.h(P.x, P.z); if (P.y < g + 11) K.Space = true; else if (P.y > g + 18) K.KeyW = true; },
      cam(s) { const st = this.st; if (!st.air) this.act(0, {}, st); return [springCam(st, at(-9, 1.4, 1.6), 9), at(14, 0, 2.5), 62]; } };
    // along the flank of the sky machine as the sun goes, the walker small beside it
    shots.L19 = { calm: true, dur: 8, tod: 19.1, weather: 'clear', T0: 700, get start() { const c = onShip(700, [-52, 0, 34]), B = shipB(700); return [c[0], c[2], (Math.atan2(B.x[0], -B.x[2]) * 180) / Math.PI]; }, aware: false,
      act(s, K, st) { const c = onShip(700, [-52, -4, 34]), to = onShip(700 + s, [160, 0, 36]); if (!st.air) { st.air = true; P.y = c[1]; P.air = true; P.openWings({ speed: 14, lift: 0, keepView: true }); P.wings.tw = 9; P.energy = 1; } flyTo(to[0], to[2], 1.2); if (P.y < onShip(700 + s, [0, -6, 0])[1]) K.Space = true; },
      cam(s) { const st = this.st; if (!st.air) this.act(0, {}, st); const B = shipB(700 + s), e = [P.x + B.z[0] * 8.5 - B.x[0] * (7 - 1.1 * s), P.y - 1.6, P.z + B.z[2] * 8.5 - B.x[2] * (7 - 1.1 * s)]; return [e, look([P.x, P.y + 1, P.z], [B.p[0], B.p[1], B.p[2]], 0.3), 60]; } };
    // mist in the last light: a crane comes, its lamp first
    shots.L20 = { ev: 1.3, shake: 0.4, dur: 7, tod: 19.35, weather: 'mist', fog: 0.7, T0: 834, get start() { const q = pose(crane2, 838), c = rel(q, 26, 5); return [c[0], c[1], yawOf(q) + 185]; }, act(s, K) { P.pitch = damp(P.pitch, 0.35, 1); },
      cam(s) { const q = pose(crane2, 834 + s), c = rel(pose(crane2, 838), 38 + 0.3 * s, 3); return [low([c[0], 0, c[1]], 1.3), [q.p[0], q.p[1] + 1.4, q.p[2]], 54]; } };
    // by the water in the dark the walker wakes a relay
    const T2 = V.relaySpots().find((q) => q.id === 'tarn'), T2y = LR.land.h(T2.x, T2.z);
    shots.L21 = { ev: 1.4, lamp: true, dur: 8, tod: 20.3, weather: 'haze', fog: 0.7, T0: 300, start: [T2.x - 5, T2.z + 3.4, 60], aware: false, calm: true,
      act(s, K, st) { st.s = s; if (s > 0.2 && !st.go) st.go = goTo(T2.x - 1.5, T2.z + 1.6, K) ? 1 : 0; if (st.go && !st.did) { st.did = 1; st.at = s; } if (st.did && !st.lit && s > st.at + 0.5) { st.lit = s; wake('tarn'); } },
      cam(s) { const st = this.st, u = st.lit === undefined ? 0 : ease((s - st.lit) / 4); return [[T2.x - 6.5 - 1.2 * u, T2y + 1.6 - 0.5 * u, T2.z + 6.5 + 1.4 * u], [T2.x + 1.5 * u, T2y + 1.6 + 3.2 * u, T2.z - 2 * u], 50 + 10 * u]; } };
    // the porters at night: a string of lamps coming through the wood
    shots.L22 = { ev: 1.25, dur: 6.5, tod: 21.0, weather: 'haze', fog: 0.7, T0: 20, start: [20, -110, 0], aware: false, act() {},
      cam(s) { const q = pose(porter, 27), c = rel(q, 15, 6.5), a = pose(porter, 20 + s).p; return [fixed(c[0], c[1], 1.3), [a[0], a[1] - 1.6, a[2]], 48]; } };
    // a storm over the rim: each flash cuts the relic out of the dark
    shots.L23 = { dur: 8, tod: 21.7, weather: 'rain', fog: 0.5, T0: 197, get start() { if (LR.vfx) LR.vfx.bolts = [198.0, 200.9, 203.9]; return [20, -200, 0]; }, aware: false, act() {},
      cam(s) { const q = pose(relic, 197 + s), c = rel(pose(relic, 203), 70 - 0.5 * s, 13); return [low([c[0], 0, c[1]], 4), [q.p[0], q.p[1] - 5.5, q.p[2]], 50]; } };
    // the fire somebody has kept in, and rain on what is left of the roof: seen across the flames
    shots.L24 = { lamp: false, calm: true, dur: 6.5, tod: 22.4, weather: 'rain', T0: 150, start: [camp.x - 3.2, camp.z + 2.6, 120], act(s, K, st) { if (s > 0.3 && s < 2.0 && !st.th) st.th = goTo(camp.x - 1.5, camp.z + 1.0, K) ? 1 : 0; if (s >= 2.0) st.th = 1; if (st.th) steer(camp.x, camp.z, 2.4); if (st.th) P.pitch = damp(P.pitch, -0.35, 1.3); },
      cam(s) { const fy = floor(camp.x, camp.z, 60); return [[camp.x + 2.3 - 0.05 * s, fy + 1.5, camp.z + 2.0 - 0.06 * s], look([camp.x, fy + 0.8, camp.z], me(1.2), 0.5), 50]; } };
    // two lit eyes in the dark, close: the night goes, the lens falls back, and all of the giant comes on in the new light, the walker on its bow, the relays standing lit behind
    shots.L25 = { ev: 1.1, dur: 13, tod: 3.7, tod1: 5.7, weather: 'clear', fog: 0.7, T0: 206, start: [lf.c[0], lf.c[2], 90], aware: false, calm: true, lamp: false, relays: ['lookout', 'viaduct', 'yard', 'depot', 'tarn', 'ridge'],
      act(s, K, st) { if (!st.on) { V.liftDeck(0, 0, [22.4, -7.6]); st.on = true; } const B = relic.pose.W.body; P.yaw = Math.atan2(B.x[0], -B.x[2]); P.pitch = damp(P.pitch, 0.06, 1); },
      cam(s) { const u = ease((s - 1.5) / 11), B = relic.pose.W.body; return [onBody([lerp(50, 104, u), lerp(-5, 9, u), lerp(-13, -58, u)]), look(headOf(relic), [B.p[0], B.p[1] - 11, B.p[2]], u), lerp(42, 46, u)]; } };
    // ══ upright films (1080×1920, three of them; VERTICAL-SCENARIO.md).  An upright frame is tall and narrow: the lens stands close and looks up,
    // what matters keeps out of the lowest fifth and the right 15 % (a phone app's buttons are there).  fov is the upright angle, as everywhere
    // ── V1 · the giant ──  a foot comes down beside the lens (the relic's front right foot, down at clock 202.5)
    shots.VA1 = { dur: 4.5, tod: 18.2, weather: 'haze', fog: 0.7, T0: 200.4, start: [20, -200, 0], aware: false, dust: 0.6, act() {},
      cam(s) { const h = pose(relic, 200.4 + s).p, u = ease((s - 2.2) / 2.2); return [fixed(82.5, -224.4, 1.2), [lerp(69, h[0] + 8, u), lerp(51.5, h[1] - 8, u), lerp(-222, h[2] + 6, u)], 74]; } };
    // on the wing in under it, the legs on both sides, its belly overhead
    shots.VA2 = { calm: true, dur: 7, tod: 18.5, weather: 'haze', T0: 690, get start() { const q = pose(relic, 693.5), c = rel(q, 66, 0); return [c[0], c[1], yawOf(q) + 180]; }, aware: false,
      act(s, K, st) { const q = pose(relic, 690 + s), c = rel(q, -140, 0); inAir(st, 12, 15, 1); flyTo(c[0], c[1], 1.6); const g = LR.land.h(P.x, P.z); if (P.y < g + 9) K.Space = true; else if (P.y > g + 15) K.KeyW = true; },
      cam() { return [springCam(this.st, at(-5.2, 0.1, 0.5), 9), at(9, 0, 4.2), 76]; } };
    // all of its height against the lightning
    shots.VA3 = { dur: 6, tod: 21.7, weather: 'rain', fog: 0.5, T0: 133, get start() { if (LR.vfx) LR.vfx.bolts = [133.5, 135.9, 138.1]; return [-60, -160, 0]; }, aware: false, act() {},
      cam(s) { const q = pose(relic, 133 + s), c = rel(pose(relic, 139), 62 - 0.8 * s, -12); return [low([c[0], 0, c[1]], 2.5), [q.p[0], q.p[1] - 7, q.p[2]], 64]; } };
    // two lit eyes in the dark; the lens goes down the front of it to the ground as the day comes, and it walks on over us
    shots.VA4 = { ev: 1.1, dur: 8, tod: 3.8, tod1: 5.5, weather: 'clear', fog: 0.7, T0: 140, start: [-60, -160, 0], aware: false, act() {},
      cam(s) { const u = ease((s - 1.2) / 6), B = relic.pose.W.body, a = onBody([54, -4.5, -0.6]), g = rel(pose(relic, 148), 50, -6), gy = LR.land.h(g[0], g[1]) + 2.2, h = headOf(relic); return [[lerp(a[0], g[0], u), lerp(a[1], gy, u), lerp(a[2], g[1], u)], look(h, [B.p[0], B.p[1] - 8, B.p[2]], u), lerp(50, 72, u)]; } };
    // ── V2 · the hands on it (the player's own camera in every shot) ──  one take: a run down the viaduct, off its broken end over a crane, the wings
    shots.VB1 = { calm: true, dur: 11, tod: 9.4, weather: 'clear', T0: 126, start: [-22, 74, 0], view: 'third', zoom: 4.2, aware: false,
      act(s, K, st) { if (st.o === undefined) { K.KeyW = true; K.ShiftLeft = true; if (P.z < 43.5) { st.o = s; P.openWings({ speed: 9, keepView: true }); } } else { K.Space = s > st.o + 0.9 && s < st.o + 3.2; flyTo(-26, -200, 0.6); } P.pitch = damp(P.pitch, st.o === undefined ? 0.02 : -0.2, 1.6); } };
    // past the giant's shoulder, close enough to read its plates
    shots.VB2 = { calm: true, dur: 7.5, tod: 10.2, weather: 'clear', T0: 208, get start() { const q = pose(relic, 212), c = rel(q, 105, -27); return [c[0], c[1], yawOf(q) + 180]; }, view: 'third', zoom: 4.2, aware: false,
      act(s, K, st) { const q = pose(relic, 208 + s), c = rel(q, -90, -25); inAir(st, 30, 16, 1); flyTo(c[0], c[1], 1.2); K.Space = P.y < q.p[1] - 4; P.pitch = damp(P.pitch, 0.04, 1); } };
    // down out of the air, the wings fold, and it runs on
    shots.VB3 = { calm: true, dur: 5.5, tod: 10.6, weather: 'clear', T0: 30, start: [-66, 127, 84], view: 'third', zoom: 4.2, aware: false,
      act(s, K, st) { if (!st.up) { st.up = true; P.place(-66, 127, 84); inAir(st, 7, 12, 1); } if (P.air) { K.KeyW = true; flyTo(-20, 124, 1.5); } else { goTo(-16, 123, K, true); } P.pitch = damp(P.pitch, -0.08, 1.2); } };
    // ── V3 · what the code does ──  one take: the sun goes, the rain comes, over a crane at the brook
    shots.VC1 = { ev: 1.15, shake: 0.3, dur: 8, tod: 13.2, weather: 'clear', T0: 828, start: [90, 30, 0], aware: false, act(s) { if (s > 1.2) { LR.wx.set({ weather: 'rain' }); LR.wx.update(0.13, LR.cine.time()); } },
      cam(s) { const q = pose(crane2, 828 + s), c = rel(pose(crane2, 834), 27, -5); return [low([c[0], 0, c[1]], 1.6), [q.p[0], q.p[1] + 0.5, q.p[2]], 70]; } };
    // the same forest under snow, a crane's legs going by
    shots.VC2 = { shake: 0.3, dur: 5, tod: 15.2, weather: 'snow', fog: 0.5, T0: 104.5, start: [-90, 60, 0], aware: false, act() {},
      cam(s) { const q = pose(crane1, 104.5 + s), c = rel(pose(crane1, 108), 18, 4); return [low([c[0], 0, c[1]], 1.4), [q.p[0], q.p[1] + 1, q.p[2]], 78]; } };
    // mist at first light, a carrier out of it between the trunks
    shots.VC3 = { shake: 0.3, dur: 5, tod: 7.0, weather: 'mist', fog: 0.7, T0: 47, start: [60, -60, 0], aware: false, act() {},
      cam(s) { const q = pose(porter, 47 + s), c = rel(pose(porter, 52), 15, -3); return [low([c[0], 0, c[1]], 1.3), [q.p[0], q.p[1] + 0.4, q.p[2]], 66]; } };
    // night: a relay wakes, its line goes up out of the frame, and everything round it is lit by it
    shots.VC4 = { ev: 1.3, dur: 5.5, tod: 20.6, weather: 'haze', fog: 0.7, T0: 300, start: [T2.x + 1.6, T2.z + 2.0, -40], aware: false, calm: true,
      act(s, K, st) { P.pitch = damp(P.pitch, s > 1.4 ? 0.6 : 0.05, 1.6); if (s > 0.9 && !st.lit) { st.lit = 1; wake('tarn'); } },
      cam(s) { return [[T2.x + 5.2 - 0.12 * s, T2y + 1.3, T2.z + 6.4 - 0.15 * s], [T2.x + 0.4, T2y + 4.6, T2.z + 0.4], 72]; } };
    // a foot finds the ground it lands on, and stays (the crane's front right foot, down at clock 113.6)
    shots.VC5 = { shake: 0.2, dur: 4.5, tod: 17.3, weather: 'clear', T0: 111.6, start: [-90, 60, 0], aware: false, act() {},
      cam() { return [fixed(-41.0, 24.2, 0.9), [-46.6, 12.6, 25.9], 62]; } };
    return { fps: 24, shots, title: { big: 'MACHINE WILDS', small: '', line: 'a forest of walking machines, in the browser', repo: 'github.com/jungrok5', rights: '© 2026 jungrok5 · no reuse or re-editing of this film', skip: 'Esc · walk it yourself' },
      order: ['DAWN', 'V1', 'V2', 'K', 'V3', 'PAN', 'WRECK', 'B0', 'T', 'TW', 'G', 'Y', 'PW', 'E1', 'E2', 'JUMP', 'DROP', 'RW', 'SNOW', 'DV', 'DW', 'DF', 'DS', 'B', 'H1', 'R1', 'R2', 'R3', 'LIFT1', 'LIFT2', 'TOP', 'CR', 'C2', 'C', 'N1', 'A'],
      // which frames of a shot are in the cut [from, to) — the rest is run-up (a turn at the start, leaves in front of the lens)
      range: { T: [28, 132], B: [36, 168], A: [60, 221], C: [0, 86], PW: [0, 80], JUMP: [0, 138], DROP: [112, 226], LIFT2: [0, 216], TOP: [118, 216] } };
  };
}
