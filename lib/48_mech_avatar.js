// machine-wilds · 48_mech_avatar — the walker's own body: a machine on two legs that goes where the walker goes.
// The machines of a realm walk ways that were planned (48_mech_gait: every pose a function of time).  This one cannot be
// planned — it follows a hand on the keys — so its walk is made as it goes, from the same rules: a foot is set down on the
// ground's real height and tilt and then does not move in the world; the other swings to where the body will be when it
// lands; the body's height comes from its feet, it leans into its speed, sways over the foot that carries, sinks into each
// landing and into a drop, gathers before a hop and breathes while it stands.  The legs are the kit's own (planar, solved in
// closed form, a cylinder across every powered hinge), so it is drawn, lit and checked like any other kind.
//
//   LR.mech.define('plover', { …, limbs: [left, mirror(left)], avatar: { stepWalk, stepRun, swing: [s, s], lift: [m, m], lean: [°, °], … } })
//   LR.mech.spawn('plover', { avatar: true, at: [x, z], yaw° })      one a realm; LR.player drives it (80_player), 48_mech_run draws it
//
// Flying (48_mech_wings' M.flight carries it): it gathers and pushes off with its legs into the first downstroke, folds its
// knees, then trails them straight back, toes pointed, swinging with the beats and out of a bank; the body lies along its
// course and rides each beat; reaching for the ground the legs come forward and down; down, the knees give, the body pitches
// with its momentum and runs the speed out in a few steps.  The antenna blows back with the speed and quivers; the folded wing
// bounces with the body and rattles at each step.
//
// For the gym, the cylinder fit and the cast sheet it also walks an exercise — stand, walk, turn, run, stop, turn on the
// spot, back up, hop — made by the very same step() from a script of key presses, deterministic, kept as frames:
// LR.mech.cmd(unit, t) reads them until the page takes the unit over (unit.live) — and flies one (M.flightExercise: run,
// launch, climb, glide, bank both ways, dive, flare, land, fold), kept after it.  Numbers only: it runs in Node.
{
  const M = LR.mech, V = M.v, D2R = M.D2R, sat = LR.sat, damp = LR.damp, lerp = LR.lerp, TAU = Math.PI * 2, sm = (x) => { x = sat(x); return x * x * (3 - 2 * x); }, mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  // a foot's pose blended round the hip (its angle and its reach), not along a straight line that would fold the leg up half way
  const swingMix = (a, b, k, hy = -0.12) => { const pa = [Math.atan2(a[0], hy - a[1]), LR.hyp(a[0], a[1] - hy)], pb = [Math.atan2(b[0], hy - b[1]), LR.hyp(b[0], b[1] - hy)], an = pa[0] + (pb[0] - pa[0]) * k, r = pa[1] + (pb[1] - pa[1]) * k; return [Math.sin(an) * r, hy - Math.cos(an) * r, a[2] + (b[2] - a[2]) * k]; };
  // the sole through a swing: toes down as it leaves, up before it lands.  Kicked up behind at a run (a.kick) the foot hangs from the ankle, toes
  // down, most of the way — what an eye behind it sees of a stride is that sole — as far as it can turn there and back without a snap
  const toeAt = (u, A, kick, T) => { const w = A * Math.sin(TAU * u) * (u < 0.5 ? 1 : 0.55); if (kick <= 0) return w; const B = Math.min(46, 78 * T), c = u < 0.78 ? B * Math.sin((Math.PI * u) / 0.78) : -B * 0.16 * Math.sin((Math.PI * (u - 0.78)) / 0.22); return lerp(w, c, kick); };
  const DEF = { walk: 2.5, run: 5.8, stepWalk: 0.8, stepRun: 1.45, reach: 0.34, swing: [0.42, 0.2], lift: [0.13, 0.24], toe: 26, swingGamma: 16, lean: [3.5, 11], accLean: 0.9, sway: 0.17, bob: 0.022, crouch: [0.03, 0.05], dip: 0.5, gather: 0.13, hopGather: 0.22, launchGather: 0.16, breath: 0.012, narrow: 0.35, settle: 0.1, roll: 5, look: 0.6, tuck: 0.09, kick: 0, kickGamma: 40, hip: [0, 0], twist: [0, 0] };
  // the floor: in the page the walker's own (decks, the tops of parapets), in Node the land
  const floorY = (x, z, yNow) => (M.avatarFloor ? M.avatarFloor(x, z, yNow) : LR.land.h(x, z));      // (48_mech_run sets M.avatarFloor when the page takes the body over)
  const floorN = (x, z, y, r) => (Math.abs(LR.land.h(x, z) - y) < 0.05 ? LR.land.normal(x, z, r, [0, 1, 0]) : [0, 1, 0]);

  const FOLDED = { open: false, tw: 99 };
  // the touch (spec.avatar.probe: a point of the head, its two contacts run out): it draws back, reaches, holds the contacts on a
  // terminal while the current goes over, lets go a little past its stance, settles.  Keys [s, value], eased between; the neck
  // comes a moment after the body.  st.act = { k: seconds into it, at: the terminal }; M.TOUCH: when it touches, lets go, is over
  M.TOUCH = { on: 0.62, off: 1.08, end: 1.75 };
  const TK = { pitch: [[0, 0], [0.24, 5], [0.6, -10], [1.06, -10], [1.36, 2.5], [1.75, 0]], neck: [[0.03, 0], [0.28, -20], [0.62, 44], [1.08, 44], [1.42, -9], [1.75, 0]], head: [[0.05, 0], [0.3, -9], [0.62, 9], [1.08, 9], [1.45, -5], [1.75, 0]], low: [[0, 0], [0.24, 0.025], [0.6, 0.06], [1.06, 0.06], [1.36, 0.005], [1.75, 0]], out: [[0.1, 0], [0.42, 1], [1.12, 1], [1.4, 0]], on: [[0.24, 0], [0.62, 1], [1.08, 1], [1.45, 0]] };
  const key = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) return lerp(K[i - 1][1], K[i][1], sm((t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]))); return K[K.length - 1][1]; };
  class Avatar {
    constructor(u) { this.u = u; this.kin = u.kin; this.S = u.K.spec; this.a = Object.assign({}, DEF, this.S.avatar || {}); this.hist = []; this.events = []; this.count = 0; this.reset({ x: (u.at || [0, 0])[0], z: (u.at || [0, 0])[1], h: ((u.yaw || 0) - 90) * D2R }); }
    home(l, x, z, h, k = 0) { const f = [Math.cos(h), Math.sin(h)], r = [-Math.sin(h), Math.cos(h)], w = l.home[1] * (1 - this.a.narrow * k); return [x + f[0] * l.home[0] + r[0] * w, z + f[1] * l.home[0] + r[1] * w]; }
    reset(st) { const y = st.y === undefined ? floorY(st.x, st.z) : st.y; this.x = st.x; this.z = st.z; this.h = st.h || 0; this.y = y; this.t = this.t || 0; this.sp = 0; this.acc = 0; this.yawRate = 0; this.sw = 0; this.pitch = 0; this.roll = 0; this.dip = 0; this.dipV = 0; this.airB = 0; this.wasAir = false; this.vy = 0; this.still = 1; this.last = -1; this.prep = 0; this.look = 0; this.k = 0;
      this.feet = this.kin.limbs.map((l) => { const p = this.home(l, st.x, st.z, this.h), gy = floorY(p[0], p[1], y); return { on: true, p: [p[0], gy, p[1]], n: floorN(p[0], p[1], gy, l.ball * 1.5), yaw: this.h, pitch: 0, u: 1, since: 1, from: null, T: 0.3, k: 0 }; });
      this.py = y + this.S.ride; this.pc = this.py; this.hist.length = 0;
      this.flyK = st.fly ? 1 : 0; this.flyW = st.fly ? 1 : 0; this.reachK = 0; this.landT = 9; this.hipR = 0; this.hipY = 0; this.whipA = 0; this.whipV = 0; this.bvy = 0; this.bacc = 0; this.pyWas = this.py; this.dipLag = 0; this.stepT = -9; this.stepS = 1; this.liftFeet = null; this.actW = 0; this.act = null;
      if (st.fly) { this.wasAir = true; this.airB = 1; for (const q of this.feet) { q.on = false; q.u = 1; q.since = 0; } } }      /* (put down in the air, flying: a film's shot that starts in flight) */
    // one frame: st = { x, y, z, h (heading, radians: forward is [cos h, sin h]), vx, vz, air, vy, prep (0…1: gathering for a hop), look (°, up +),
    //                   wing (48_mech_wings' state: fly, prep, liftT, reach, hold, amp, ph, bank…), landing ({ fs, vy }: how it came down) }
    step(dt, st) {
      if (!(dt > 0)) return this; const a = this.a, S = this.S, L = this.kin.limbs, F = this.feet; this.t += dt;
      this.wing = st.wing || null; const wg = this.wing || {}, flying = !!wg.fly, lt = wg.liftT, push = lt !== undefined && lt < 0.06 && !!st.air && this.py - this.y < this.S.ride + 0.02;      // (flying: 48_mech_wings and 80_player; push: just off, the feet still on the ground while the legs straighten)
      if (flying && Math.abs((st.y === undefined ? this.y : st.y) - this.y) > 6) this.reset(Object.assign({}, st, { fly: true }));
      else if (LR.hyp(st.x - this.x, st.z - this.z) > 2.5 || Math.abs((st.y === undefined ? this.y : st.y) - this.y) > 6 && !st.air && !this.wasAir) this.reset(st);
      this.flyK = damp(this.flyK || 0, flying ? 1 : 0, flying ? 3 : 4, dt); if (lt !== undefined && lt < 0.5) this.flyK = Math.max(this.flyK, sat(lt / 0.35));      // (a launch takes the flying posture as it pushes off)
      this.flyW = flying ? (lt !== undefined ? 1 : damp(this.flyW || 0, 1, 3, dt)) : this.flyW || 0; this.reachK = flying ? sm(wg.reach || 0) : 0;
      const vx = st.vx || 0, vz = st.vz || 0, sp = LR.hyp(vx, vz), dir = sp > 0.15 ? [vx / sp, vz / sp] : [0, 0], k = sat((sp - a.walk * 1.15) / (a.run - a.walk * 1.15)), h = st.h, f = [Math.cos(h), Math.sin(h)], r = [-Math.sin(h), Math.cos(h)];
      this.yawRate = damp(this.yawRate, LR.wrapPi(h - this.h) / dt, 10, dt); this.acc = damp(this.acc, (sp - this.sp) / dt, 8, dt); this.sp = sp; this.k = k; this.x = st.x; this.z = st.z; this.h = h; this.y = st.y === undefined ? floorY(st.x, st.z) : st.y;
      this.still = sp < 0.2 ? this.still + dt : 0; this.prep = st.prep || 0; this.look = damp(this.look, st.look || 0, 10, dt);
      // (on a grade the steps are shorter, as anything's are: the leading foot lands lower or higher than the hip expects)
      const down = sp > 0.2 ? (this.y - floorY(st.x + dir[0] * 0.6, st.z + dir[1] * 0.6, this.y + 0.3)) / 0.6 : 0, grade = Math.abs(down), short = 1 - 0.3 * sat((grade - 0.08) / 0.4);
      const stepLen = (sp < a.walk ? Math.max(0.26, a.stepWalk * (0.4 + 0.6 * (sp / a.walk))) : lerp(a.stepWalk, a.stepRun, k)) * short, half = Math.min(stepLen * 0.5, lerp(a.reach, a.reachRun || a.reach, k) * short), tw = (0.92 * 2 * half) / Math.max(sp, 0.3), running = (0.92 * 2 * half) / short / Math.max(sp, 0.3) < a.swing[1] * 1.12;
      const Tsw = running ? Math.max(a.swing[1], (2 * stepLen - 2 * half) / sp) : LR.clamp(tw, 0.17, a.swing[0]); this.running = running;
      const air = !!st.air && !push; this.airB = damp(this.airB, air ? 1 : 0, 20, dt);
      if (air) { if (!this.wasAir && lt !== undefined) { this.liftFeet = F.map((q) => q.p.slice()); const B0 = M.bodyFrame([this.x, this.py, this.z], h, this.pitch, this.roll); this.liftLocal = F.map((q) => M.local(B0, q.p)); } for (const q of F) { q.on = false; q.u = 1; q.since = 0; } }
      else if (this.wasAir) {   // down: both feet take the ground — from a hop under the hips; from a flight where they reached for it — and the knees take the speed
        const fromFlight = this.flyW > 0.3 || (wg.hold || 0) > 0, Ld = st.landing || {}, fs0 = Ld.fs !== undefined ? Ld.fs : sp, vy0 = Ld.vy !== undefined ? Ld.vy : this.vy;
        F.forEach((q, i) => { let p = this.home(L[i], st.x + vx * 0.05, st.z + vz * 0.05, h, k); if (fromFlight) { const hm = p, d = LR.hyp(q.p[0] - hm[0], q.p[2] - hm[1]), lim = a.reach * 1.9; p = d > lim ? [hm[0] + ((q.p[0] - hm[0]) * lim) / d, hm[1] + ((q.p[2] - hm[1]) * lim) / d] : [q.p[0], q.p[2]]; }
          const gy = floorY(p[0], p[1], this.y + 0.3); q.pitch0 = this.now && this.now.limbs[L[i].name] ? this.now.limbs[L[i].name].pitch || 0 : 0; q.on = true; q.p = [p[0], gy, p[1]]; q.n = floorN(p[0], p[1], gy, L[i].ball * 1.5); q.yaw = h; q.pitch = q.pitch0; q.since = 0; q.u = 1; q.k = ++this.count; this.events.push({ foot: i, p: q.p.slice(), speed: fromFlight ? fs0 : -this.vy, yaw: h }); });
        if (fromFlight) { this.dipV += LR.clamp(1.5 + 0.12 * fs0 + 0.35 * Math.max(0, -vy0), 0, 3.6); this.landT = 0; this.flyK = 0; this.flyW = 0; this.reachK = 0; }      // (the give: about a fifth of a metre, down in a tenth of a second, up in four)
        else this.dipV += Math.min(3.8 + LR.clamp((-this.vy - 7) * 0.7, 0, 2.6), Math.max(0, -this.vy - 0.8) * a.dip * 1.5);      // (a long fall gives more than a hop does)
        this.last = -1; this.airB = 0; this.pc = Math.min(this.pc, this.y + S.ride); }
      else {
        // which foot goes, and when.  Under the hip a foot can stand from `half` ahead to `half` behind (half a step, and no more
        // than the leg reaches).  Walking, a foot leaves when the other can carry the body for as long as the swing takes — from
        // a stand that is at once (a first, short, quick step), at a steady walk the instant the other lands, slower than that
        // both feet stand a while.  Above the speed where a swing would have to be quicker than a leg is, it runs: a foot
        // leaves when it has reached the back of its stance, whatever the other is doing, and both are in the air between.
        // A foot the hip has outrun is lifted whatever else is true.
        const legLen = (L[0].segs[0] + L[0].segs[1]) * 0.97 + (L[0].segs[2] || 0) * 0.9, hipY = this.py + L[0].at[1] - (L[0].hipDrop || 0);
        const B = F.map((q, i) => { const p = this.home(L[i], st.x, st.z, h, k), dx = p[0] - q.p[0], dz = p[1] - q.p[2], d = LR.hyp(dx, dz); return { d, b: sp > 0.2 ? dx * dir[0] + dz * dir[1] : d, far: d > 0.28 && LR.hyp(d, hipY - q.p[1] - L[i].ball) > legLen }; });
        const want = F.map((q, i) => { if (!q.on) return -1; const o = F[1 - i], ob = B[1 - i], me = B[i], moving = sp > 0.2, turn = Math.abs(LR.wrapPi(h - q.yaw));
          const free = running ? q.since > 0.02 : o.on && o.since > 0.03, carry = o.on ? ob.b + sp * Tsw : 1e9;
          const go = running ? me.b >= half - 0.01 : moving ? (me.b >= half - 0.005 || carry >= half - 0.02) && me.b >= ob.b - 1e-6 && me.b > 0.015 : this.still > 0.3 && (me.d > a.settle || (turn > 0.5 && me.d > 0.04));
          return me.far || (free && (go || me.d > half * 1.9)) ? me.b + (me.far ? 5 : 0) + (this.last === i ? 0 : 0.2) + 0.01 : -1; });
        const go = want[0] > want[1] ? 0 : 1; if (want[go] > 0) { const q = F[go], ob = B[1 - go]; q.on = false; q.u = 0; q.kk = k; q.from = q.p.slice(); q.fromYaw = q.yaw; this.last = go; q.liftPitch = q.pitch0 ? q.pitch : 0; q.pitch0 = 0;
          q.T = running ? Tsw : Tsw * (sp > 0.2 && F[1 - go].on ? LR.clamp((half - ob.b) / Math.max(0.05, sp * Tsw), 0.5, 1) : 1); }      /* (the other is already part of the way back: a shorter, quicker step) */
        F.forEach((q, i) => { q.since += dt; if (q.on) return; const l = L[i]; q.u = Math.min(1, q.u + dt / q.T); const rem = (1 - q.u) * q.T, p = this.home(l, st.x + vx * rem, st.z + vz * rem, h, k), tx = p[0] + dir[0] * half, tz = p[1] + dir[1] * half;
          if (!q.from) q.from = q.p.slice(); const gy = floorY(tx, tz, this.y + 0.3), kk = q.kk === undefined ? k : q.kk, ue = Math.pow(q.u, 1 + 0.35 * a.kick * kk), e = ue * ue * (3 - 2 * ue); q.tgt = [tx, gy, tz]; q.e = e; const x = lerp(q.from[0], tx, e), z = lerp(q.from[2], tz, e), s = Math.sin(Math.PI * Math.pow(q.u, 1 - 0.45 * a.kick * kk)), lift = lerp(a.lift[0], a.lift[1], kk) * (0.55 + 0.45 * sat(sp / a.walk));
          q.p = [x, Math.max(lerp(q.from[1], gy, e) + lift * s, floorY(x, z, this.y + 0.3) + 0.04 * s), z]; q.pitch = toeAt(q.u, Math.min(a.toe, 48 * q.T), a.kick * kk, q.T) * (0.5 + 0.5 * sat(sp / a.walk)) + (q.liftPitch || 0) * (1 - sm(q.u / 0.35)); q.yaw = (q.fromYaw === undefined ? h : q.fromYaw) + LR.wrapPi(h - (q.fromYaw === undefined ? h : q.fromYaw)) * e; q.n = [0, 1, 0];
          if (q.u >= 1) { q.on = true; q.p = [tx, gy, tz]; q.n = floorN(tx, tz, gy, l.ball * 1.5); q.yaw = h; q.pitch = 0; q.since = 0; q.from = null; q.k = ++this.count; this.dipV += a.dip * (0.25 + 0.75 * k) * sat(sp / a.walk); this.events.push({ foot: i, p: q.p.slice(), speed: sp, yaw: h }); this.stepT = this.t; this.stepS = i ? -1 : 1; } });
      }
      for (const q of F) if (q.on && q.pitch0) { q.pitch = q.pitch0 * (1 - sm(q.since / 0.14)); if (q.since >= 0.14) q.pitch0 = 0; }      // (down from the air, a sole comes flat over three frames: it does not snap)
      this.wasAir = air; this.vy = st.vy || 0;
      // the body: over its feet, as high as they allow; down into a landing and back; a breath while it stands
      this.dipV += (-90 * this.dip - 13 * this.dipV) * dt; this.dip = Math.max(-0.02, this.dip + this.dipV * dt);
      const on = F.filter((q) => q.on), sw = F.find((q) => !q.on), gy = on.length ? on.reduce((s2, q) => s2 + q.p[1], 0) / on.length : this.y;
      const bob = air ? 0 : a.bob * ((sw ? Math.sin(Math.PI * sw.u) : 0) - 1) * sat(sp / a.walk), breath = this.still > 0.4 ? a.breath * (Math.sin(this.t * TAU * 0.26) - 1) * sat((this.still - 0.4) / 0.8) : 0;
      // (going down, the leading foot will land lower than the walker's point: the hip is already that much lower, all the way down)
      this.sink = damp(this.sink || 0, air ? 0 : LR.clamp(down, 0, 0.9) * half * 0.95, 6, dt);
      const base = air ? this.y : Math.min(this.y, 0.5 * (this.y + gy) + 0.05) - this.sink, want0 = base + S.ride - lerp(a.crouch[0], a.crouch[1], k) * sat(sp / a.walk) - this.prep * (a.hopGather || a.gather) - (wg.prep || 0) * a.launchGather;
      // flying: the body rides each beat (up on the downstroke); reaching for the ground it comes down so that the feet meet it as it lands
      const phw = M.wingPhase ? M.wingPhase(wg.ph || 0) : 0, hang = 1.18 * Math.cos(this.pitch) - 0.3 * Math.sin(this.pitch) + (L[0].ball || 0.07), want = want0 + (air ? this.flyK * (0.06 * (wg.amp || 0) * Math.sin(phw - 0.9)) - (S.ride - hang) * this.reachK : 0);
      // never higher than its legs reach: over each foot that is down — and over the place the swinging one is going to, more
      // strictly the nearer it is to landing — the hip can be only so high.  (Downhill the leading foot lands low: the body is
      // already on its way down when it does.)
      let cap = 1e9; if (!air) { const legLen = (L[0].segs[0] + L[0].segs[1]) * 0.93 + (L[0].segs[2] || 0) * 0.9, off = (L[0].hipDrop || 0) - L[0].at[1];
        F.forEach((q, i) => { const c = q.on ? q.p : q.tgt; if (!c) return; const rem = q.on ? 0 : (1 - q.u) * q.T, hx = st.x + vx * rem + r[0] * L[i].at[2], hz = st.z + vz * rem + r[1] * L[i].at[2], d = LR.hyp(c[0] - hx, c[2] - hz);      /* (a swinging foot is measured from where the hip will be when it lands) */ const o = F[1 - i], ramp = q.on ? 0 : (1 - q.u) * Math.max(0.02, (o.on ? o.p[1] : c[1]) - c[1]);      /* through the swing the limit comes down from the foot that stands to the place the other will: a descent is walked down, not dropped down */
          cap = Math.min(cap, c[1] + L[i].ball + Math.sqrt(Math.max(0.09, legLen * legLen - d * d)) + off - 0.03 + ramp); }); }
      const wantC = Math.min(want, cap);
      this.pc = air ? want + ((this.pc === undefined ? want : this.pc) - want) * Math.exp(-40 * dt) : damp(this.pc === undefined ? wantC : this.pc, wantC, wantC > this.pc ? (this.landT < 0.25 ? 0.6 : this.landT < 0.8 ? 3 : 6) : 22, dt); this.py = this.pc - Math.max(0, this.dip) + bob + breath;      // (everything added here only lowers it: the cap is never passed from below)      // down at once (a leg has run out), up at the pace of a body being lifted
      // it sways over the foot that carries, leans into its speed and its speeding up, rolls into a turn
      const st2 = sw && on.length === 1 ? on[0] : null, lat = st2 ? (st2.p[0] - st.x) * r[0] + (st2.p[2] - st.z) * r[1] : 0; this.sw = damp(this.sw, lat * a.sway, 7, dt);
      // the hips: the side without a foot under it drops, and the hip of the leg that is ahead goes ahead with it (a.hip, a.twist: degrees walking,
      // running).  The neck gives it all back: the head of a thing on two legs stays level and looks where it goes
      { const g = air ? 0 : sat(sp / a.walk), fa = F.map((q) => (q.p[0] - st.x) * f[0] + (q.p[2] - st.z) * f[1]), side = L.map((l) => Math.sign(l.home[1])), load = F.reduce((s2, q, i) => s2 + (q.on ? side[i] : 0), 0);
        this.hipR = damp(this.hipR || 0, -load * lerp(a.hip[0], a.hip[1], k) * g * D2R, 14, dt); this.hipY = damp(this.hipY || 0, LR.clamp((fa[0] - fa[1]) * -side[0] / Math.max(0.3, 2 * half), -1, 1) * lerp(a.twist[0], a.twist[1], k) * g * D2R, 18, dt); }
      const fwd = sp > 0.15 ? dir[0] * f[0] + dir[1] * f[1] : 0, lean = -(lerp(a.lean[0], a.lean[1], k) * sat(sp / a.walk) * fwd + LR.clamp(this.acc * a.accLean, -5, 5) * (fwd >= 0 ? 1 : -1)) * D2R + this.prep * 0.07 - this.dip * 0.35 + this.airB * 0.06;
      // flying it lies along its course, a little nose down; it rides each beat, rears up to flare (25° at a full brake) and noses
      // down into a dive; gliding it rocks with the gusts.  Gathering to launch it rears a little.  Down, its momentum pitches it: up
      // in the flare as the feet hit, forward as they stop, then back to its stance
      const gl = M.wingGlide ? M.wingGlide(null, wg) : { roll: 0, pitch: 0 }, flean = -(0.18 - 0.62 * (wg.brake || 0) + 0.45 * (wg.tuck || 0)) + 0.12 * (wg.amp || 0) * Math.sin((wg.ph || 0) + 1.2) + gl.pitch + 0.08 * this.reachK;
      this.landT = (this.landT === undefined ? 9 : this.landT) + dt; const tl = this.landT, lc = tl < 0.3 ? lerp(0.35, -0.2, sm(tl / 0.3)) : tl < 1.0 ? lerp(-0.2, 0, sm((tl - 0.3) / 0.7)) : 0;
      this.pitch = damp(this.pitch, lerp(lean, flean, this.flyK) + (wg.prep || 0) * 0.1 + lc * (1 - this.flyK), tl < 0.9 ? 14 : tl < 2 ? 5 : this.flyK > 0.5 ? 6 : 9, dt);
      this.roll = damp(this.roll, this.flyK * ((wg.bank || 0) + gl.roll) + (1 - this.flyK) * (LR.clamp(this.yawRate * sp * 0.012, -1, 1) * a.roll * D2R + (st2 ? Math.sign(lat) * 0.02 : 0)), 8, dt);
      // the secondary motion: the antenna blown back with the speed, flicked by the body's heave and quivering in flight; the
      // folded wing's sink follows the body's a moment late
      { const bvy = (this.py - (this.pyWas === undefined ? this.py : this.pyWas)) / dt; this.pyWas = this.py; this.bacc = damp(this.bacc || 0, (bvy - (this.bvy || 0)) / dt, 20, dt); this.bvy = bvy;
        this.whipV = (this.whipV || 0) + (-140 * (this.whipA || 0) - 9 * (this.whipV || 0) + this.bacc * 9 + this.acc * 5) * dt; this.whipA = LR.clamp((this.whipA || 0) + this.whipV * dt, -25, 25);
        this.dipLag = damp(this.dipLag || 0, Math.max(0, this.dip), 14, dt); }
      if (st.act && a.probe) { this.act = { k: st.act.k, at: st.act.at }; this.actW = damp(this.actW || 0, 1, 30, dt); } else { this.actW = damp(this.actW || 0, 0, 9, dt); if (this.act) this.act.k += dt; if (this.actW < 0.002) { this.act = null; this.actW = 0; } }      /* (walked away from: it lets go) */
      const c = this.build(air); this.hist.push(c); if (this.hist.length > 120) this.hist.shift(); this.now = c; return this;
    }
    build(air) { const S = this.S, a = this.a, L = this.kin.limbs, h = this.h, r = [-Math.sin(h), Math.cos(h)], f = [Math.cos(h), Math.sin(h)], T = this.act, tw = T ? this.actW : 0, tk = (n) => (T ? key(TK[n], T.k) * tw : 0), off = [0, 0, 0], live = T && T.k > M.TOUCH.on && T.k < M.TOUCH.off ? tw : 0, py0 = this.py - tk('low'); let py = py0; const hr = (this.hipR || 0) * (1 - tw), hy = (this.hipY || 0) * (1 - tw);
      const frame = () => M.bodyFrame([this.x + r[0] * this.sw + off[0], py + off[1], this.z + r[1] * this.sw + off[2]], h + hy, this.pitch + tk('pitch') * D2R, this.roll + hr), limbs = {};
      // (the neck, asked for here because the touch puts its contacts on the terminal by moving the whole body the last few centimetres)
      const fk = this.flyK || 0, free = 1 - tw, w = tk('on'); let up = 0;
      // the terminal is higher or lower than it would reach (the land is not level): the neck and the head go up or down to it, and
      // the body makes up the last centimetres.  From the pose it will touch in, so that this comes in with the reach, not at its end
      if (w > 0) { const kt = M.TOUCH.on + 0.1, Bt = M.bodyFrame([this.x + r[0] * this.sw, this.py - key(TK.low, kt), this.z + r[1] * this.sw], h, this.pitch + key(TK.pitch, kt) * D2R, this.roll), tip = (q) => M.apply(this.kin.boneAt('head', { body: Bt, neck: { pitch: key(TK.neck, kt) - 34 * q, yaw: 0 }, head: { pitch: key(TK.head, kt) - 34 * q, yaw: 0, roll: 0 }, limbs: {} }), a.probe);
        let lo = -0.7, hi = 1; for (let i = 0; i < 9; i++) { up = (lo + hi) / 2; if (tip(up)[1] < T.at[1]) lo = up; else hi = up; } const e = V.sub(T.at, tip(up)), g = w * Math.min(1, 0.34 / (V.len(e) || 1)); for (let i = 0; i < 3; i++) off[i] = e[i] * g; }
      const neck = { pitch: -this.look * a.look * 0.4 * (1 - w) + fk * 37 + tk('neck') - 34 * up * w, yaw: 0 }, head = { pitch: this.look * a.look * (1 - fk) * (1 - w) + (this.still > 1 ? 3 * Math.sin(this.t * 0.7) * free : 0) + fk * (8 + 10 * ((this.wing || {}).brake || 0)) + tk('head') - 34 * up * w + live * 0.7 * Math.sin(this.t * TAU * 13), yaw: (this.still > 1.5 ? 14 * Math.sin(this.t * 0.45) * sat((this.still - 1.5) / 2) : 0) * free - hy / D2R, roll: 0 };
      let B = frame();
      this.feet.forEach((q, i) => { const l = L[i]; let p = q.p, n = q.n, pitch = q.pitch, gamma = l.gamma + (q.on ? 0 : lerp(a.swingGamma * Math.sin(Math.PI * q.u), a.kickGamma * Math.sin(Math.PI * Math.pow(q.u, 0.7)), a.kick * (q.kk || 0)));
        if (air && this.airB > 0.001) { const hv = LR.clamp(this.vy / 4.5, -1, 1) * (1 - fk), ho = l.home[0] + (i ? 0.1 : -0.06) - 0.2 * Math.max(0, hv) + 0.12 * Math.max(0, -hv), hu = 0.12 * (1 - hv * hv) * (1 - fk);      // (in a hop the legs trail as it goes up, gather at the top, and reach ahead for the ground coming down: held in one pose, it hung)
          const t = [this.x + f[0] * ho + r[0] * l.home[1] * 0.85, py - S.ride * (1 - a.tuck) + (i ? 0.05 : 0) + hu, this.z + f[1] * ho + r[1] * l.home[1] * 0.85]; p = V.lerp(p, t, this.airB); n = [0, 1, 0]; pitch = lerp(pitch, 24, this.airB); gamma += 10 * this.airB;
          if (this.flyW > 0.002) { const ff = this.flightFoot(i, l, B), lt = (this.wing || {}).liftT; let fp = ff.p, fpi = ff.pitch, fn = B.y, fg = l.gamma + ff.gamma;
            if (lt !== undefined && lt < 0.31 && this.liftFeet) { const e = sm((lt - 0.06) / 0.25); fp = V.lerp(M.apply(B, this.liftLocal[i]), fp, e);      /* (the foot leaves the ground where it pushed from, carried with the body: the leg does not stretch after it) */ fpi = lerp(0, fpi, e); fn = V.norm(V.lerp([0, 1, 0], B.y, e)); fg = lerp(l.gamma, fg, e); }      /* (just off the ground: from where they pushed, up into the tuck) */
            p = V.lerp(p, fp, this.flyW); n = V.norm(V.lerp(n, fn, this.flyW)); pitch = lerp(pitch, fpi, this.flyW); gamma = lerp(gamma, fg, this.flyW); }
          q.p = p; }
        limbs[l.name] = { p: [p[0] + n[0] * l.ball, p[1] + n[1] * l.ball, p[2] + n[2] * l.ball], n, yaw: q.yaw, pitch, gamma, sw: !q.on, s: q.u, k: q.k }; });
      // never ask a leg for more than it has: the body comes down to the foot that is furthest (planted feet do not move)
      if (!air) { const floor = this.py - 0.32; for (let it = 0; it < 4; it++) { let over = 0; for (const l of L) { const sol = l.solve(B, limbs[l.name].p, limbs[l.name].gamma); if (isFinite(sol.clamp)) over = Math.max(over, sol.clamp); } if (over < 1e-4 || py <= floor) break; py = Math.max(floor, py - over * 1.08 - 0.002); B = frame(); } if (py < py0) { this.pc -= py0 - py; this.py -= py0 - py; } }
      // never so near the hip that a knee folds past what its cylinder follows (a.fold: metres from the hip to a swinging foot): where the body has
      // come down on the other leg, this foot is carried lower
      if (!air && a.fold) for (const l of L) { const q = limbs[l.name]; if (!q.sw) continue; const o = M.apply(B, [l.at[0], l.at[1] - (l.hipDrop || 0), l.at[2]]), d2 = (q.p[0] - o[0]) ** 2 + (q.p[2] - o[2]) ** 2, top = o[1] - Math.sqrt(Math.max(0, a.fold * a.fold - d2)); if (q.p[1] > top) q.p[1] = Math.max(top, Math.min(q.p[1], floorY(q.p[0], q.p[2], this.y + 0.3) + l.ball + 0.05)); }
      // flying, the neck reaches forward along the course and the head looks a little down ahead (more in a flare, at the ground)
      const wg = this.wing || {}, extras = S.wings && M.wingPose ? M.wingPose(S.wings, Object.assign({}, wg.open || wg.tw < 1 ? wg : FOLDED, { dip: this.dipLag || 0, rattle: this.t - (this.stepT === undefined ? -9 : this.stepT), foot: this.stepS || 1 })) : {};
      // the antenna (a hinge: bent back 17° at rest): blown back with the speed, flicked by the heave, quivering in the wind of a flight
      extras.whip = [0, 0, 0, 17 + Math.min(60, 4 * this.sp) + (this.whipA || 0) + fk * 4 * Math.sin(this.t * TAU * 6 + 0.7 * Math.sin(this.t * 2.3))];
      if (a.probe) extras.probe = tk('out');
      return { avatar: true, t: this.t, touch: T ? T.k : undefined, body: B, h, limbs, rate: 1, light: 1, u: 0, fix: 0, low: 0, idle: this.still > 0.4 ? 1 : 0, lat: 0, ground: this.y, speed: this.sp, air, running: !!this.running, neck, head, extras }; }
    // flying, where a foot is: in the body's frame, trailing straight back (knees nearly straight, toes pointed) and swinging with
    // the beats and out of a bank; tucked (knees folded) just after a launch; reaching forward and down for the ground
    flightFoot(i, l, B) { const wg = this.wing || {}, sz = l.home[1], amp = wg.amp || 0, ph = wg.ph || 0, bank = wg.bank || 0, lt = wg.liftT;
      const trail = [-0.85 + 0.035 * amp * Math.sin(ph - 1.5) - (i ? 0.03 : 0), -0.46 + 0.03 * amp * Math.sin(ph - 0.6), sz * 0.45 - bank * 0.12], tuck = [-0.12, -0.99, sz * 0.8], reach = [0.3, -1.18, sz * 0.85];      /* (searched so the knee and ankle stay where their cylinders can follow: the ankle folds up to 94°, the knee opens to 34°) */
      let L = trail, pitch = 58, gamma = 14; if (lt !== undefined && lt < 0.7) { const e = sm((lt - 0.31) / 0.36); L = swingMix(tuck, trail, e); pitch = lerp(30, 58, e); gamma = lerp(8, 14, e); }
      const r = this.reachK || 0; if (r > 0) { L = swingMix(L, reach, r); pitch = lerp(pitch, -10, r); gamma = lerp(gamma, 2, r); }
      return { p: M.apply(B, L), pitch, gamma }; }
    at(t) { const H = this.hist; if (!H.length) return this.now || this.build(false); for (let i = H.length - 1; i >= 0; i--) if (H[i].t <= t + 1e-9) return H[i]; return H[0]; }
  }
  M.Avatar = Avatar;
  // where the contacts are when it reaches without being told where: metres ahead of the walker's point, and above it
  M.touchReach = (u) => { if (u.reachAt || !(u.K.spec.avatar || {}).probe) return u.reachAt || null; const k = M.TOUCH.on + 0.1, S = u.K.spec, B = M.bodyFrame([0, S.ride - key(TK.low, k) - 0.03, 0], 0, key(TK.pitch, k) * D2R, 0), p = M.apply(u.kin.boneAt('head', { body: B, neck: { pitch: key(TK.neck, k), yaw: 0 }, head: { pitch: key(TK.head, k), yaw: 0, roll: 0 }, limbs: {} }), S.avatar.probe); return (u.reachAt = [p[0], p[1]]); };

  // ── the exercise: the same step(), driven by a script instead of a hand ───────────────────────────────────────────
  // [seconds, forward (−1…1), side, turn (°/s), run, hop]
  const SCRIPT = [[2.6, 0, 0, 0, 0, 0, 'stand'], [5.2, 1, 0, 0, 0, 0, 'walk'], [2.4, 1, 0, 50, 0, 0, 'turn'], [1.2, 1, 0, 0, 0, 0, ''], [4.6, 1, 0, 0, 1, 0, 'run'], [2.2, 0, 0, 0, 0, 0, 'stop'], [2.4, 0, 0, -75, 0, 0, 'spin'], [1.2, 0, 0, 0, 0, 0, ''], [2.2, -1, 0, 0, 0, 0, 'back'], [1.6, 0, 1, 0, 0, 0, 'side'], [1.4, 0, 0, 0, 0, 0, ''], [1.8, 0, 0, 0, 0, 1, 'hop'], [1.6, 1, 0, 0, 0, 0, ''], [1.6, 1, 0, 0, 0, 1, 'leap'], [2.0, 0, 0, 0, 0, 0, 'rest'], [2.6, 0, 0, 0, 0, 0, 'touch']];
  M.avatarExercise = (u) => {
    const floor = M.avatarFloor; M.avatarFloor = null;      // (the exercise is walked on the land itself, whoever is driving the body by now)
    const av = new Avatar(u), a = av.a, dt = 1 / 60, frames = [], marks = {}, lifts = [[], []], L = LR.land; let x = (u.at || [0, 0])[0], z = (u.at || [0, 0])[1], h = ((u.yaw || 0) - 90) * D2R, y = L.h(x, z), vx = 0, vz = 0, vy = 0, air = false, prep = 0, hopT = -1, T0 = 0, soft = 0;
    av.reset({ x, z, h, y }); av.t = 0;
    for (const [dur, fw, sd, turn, run, hop, name] of SCRIPT) { if (name) marks[name] = T0; const n = Math.round(dur / dt), R = name === 'touch' ? M.touchReach(u) : null, term = R ? [x + Math.cos(h) * (R[0] + 0.06) - Math.sin(h) * 0.03, y + R[1] - 0.04, z + Math.sin(h) * (R[0] + 0.06) + Math.cos(h) * 0.03] : null;      /* (a terminal a few centimetres off where it would reach) */ if (term) marks.term = term;
      for (let i = 0; i < n; i++) { const tt = i * dt, top = (run ? a.run : a.walk) * (fw < 0 ? 0.7 : 1), f = [Math.cos(h), Math.sin(h)], r = [-Math.sin(h), Math.cos(h)], wx = (f[0] * fw + r[0] * sd) * top, wz = (f[1] * fw + r[1] * sd) * top;
        h += turn * D2R * dt; soft -= dt; vx = damp(vx, wx, soft > 0 ? 4 : 10, dt); vz = damp(vz, wz, soft > 0 ? 4 : 10, dt);      /* (after a landing the speed runs out: it is not stopped dead) */ x += vx * dt; z += vz * dt; const g = L.h(x, z);
        if (hop && Math.abs(tt - 0.3) < dt * 0.5 && !air && hopT < 0) hopT = 0.2;                                   // the key goes down: it gathers for a fifth of a second, then leaves
        if (hopT >= 0) { hopT -= dt; prep = 1 - Math.max(0, hopT) / 0.2; if (hopT < 0) { vy = 5; air = true; prep = 0; marks[name + ':off'] = T0 + tt; } }
        if (!air && g < y - 0.6) { air = true; vy = Math.min(vy, 0); }
        if (air) { vy = Math.max(-42, vy - 13 * dt); y += vy * dt; if (y <= g) { y = g; air = false; marks[name + ':down'] = T0 + tt; vy = 0; soft = 0.6; } else if (vy <= 0 && marks[name + ':apex'] === undefined) marks[name + ':apex'] = T0 + tt; } else y = damp(y, g, g > y ? 18 : 12, dt);
        const was = av.feet.map((q) => q.on); av.step(dt, { x, y, z, h, vx, vz, air, vy, prep, look: 0, act: term && tt < M.TOUCH.end ? { k: tt, at: term } : null }); av.feet.forEach((q, k2) => { if (was[k2] && !q.on && !air) lifts[k2].push(T0 + tt); });
        const c = av.now; c.vp = [x, y, z]; frames.push(c); }
      T0 += n * dt; }
    // the period of the walk and of the run: the time between two lifts of the same foot
    const per = (t0, t1) => { const q = lifts[0].filter((t) => t > t0 + 1.2 && t < t1); return q.length > 2 ? (q[q.length - 1] - q[0]) / (q.length - 1) : 0.8; };
    marks.walkT = per(marks.walk, marks.turn); marks.runT = per(marks.run, marks.stop); marks.walk0 = (lifts[0].find((t) => t > marks.walk + 2) || marks.walk + 2); marks.run0 = (lifts[0].find((t) => t > marks.run + 2) || marks.run + 2);
    u.ex = { dt, frames, marks, events: av.events.length }; u.lap = frames.length * dt; u.T = marks.walkT; u.N = 1; u.plants = {}; u.haltList = []; u.wb = 1; u.track = Math.abs(u.kin.limbs[0].home[1]) * 2; u.stride = a.stepWalk * 2; M.avatarFloor = floor; return u;
  };
  M.planAvatar = (u) => { M.avatarExercise(u); u.walkLap = u.lap; if (u.K.spec.wings && M.flight) { M.flightExercise(u); u.lap += u.fx.lap; } return u; };      // (the lap holds the flight too: the cylinders are fitted to everything the legs do)

  // ── the flight exercise: the same step() and the same flight as the page (M.flight), from a script — stand, run, launch (the
  // double tap), climb beating, glide, bank right and left, dive, level out low, flare when the ground is under a second away,
  // land, run out, the wings hold and fold, stand.  Kept as frames after the walk's (M.cmd(unit, lap + t)) for the cast sheet ──
  M.flightExercise = (u) => {
    const floor = M.avatarFloor; M.avatarFloor = null; const L = LR.land, dt = 1 / 48, av = new Avatar(u), frames = [], marks = {}, wingsSpec = u.K.spec.wings, env = { ground: (x, z) => L.h(x, z), beat: (wingsSpec && wingsSpec.beat) || 1.4 };
    const P = { x: (u.at || [0, 0])[0], z: (u.at || [0, 0])[1], yaw: (u.yaw || 0) * D2R, vx: 0, vz: 0, vy: 0, air: false, flying: false, fs: 0, energy: 1, runOut: 0, wings: { open: false, tw: 99, amp: 0, ph: 0, bank: 0, brake: 0, tuck: 0, speed: 0, gust: 0, t: 0, fly: false } };
    P.y = L.h(P.x, P.z); av.reset({ x: P.x, z: P.z, h: P.yaw - Math.PI / 2, y: P.y }); av.t = 0;
    let t = 0, phase = 'stand', downAt = -1; const mark = (n) => { if (marks[n] === undefined) marks[n] = t; };
    for (let i = 0; i < Math.round(40 / dt) && phase !== 'end'; i++, t += dt) { const w = P.wings; w.t += dt; w.tw += dt; const inp = { fwd: 0, side: 0, flap: false, tuck: false };
      if (P.flying) { const h = P.y - L.h(P.x, P.z), ttc = P.vy < -0.05 ? h / -P.vy : 99;
        if (t < marks.launch + 3.0) { inp.flap = true; mark('climb'); } else if (t < marks.launch + 5.2) mark('glide'); else if (t < marks.launch + 6.6) { inp.side = 1; mark('bankR'); } else if (t < marks.launch + 8.0) { inp.side = -1; mark('bankL'); }
        else if (h > 7 && phase !== 'low') { inp.fwd = 1; mark('dive'); } else { phase = 'low'; mark('low'); inp.fwd = P.vy > -2.8 ? 0.55 : 0; if (ttc < 0.42 || marks.flare !== undefined) { inp.fwd = -0.8; mark('flare'); } }      /* (the flare from the time to contact, never a beat inside it) */
        if (M.flight.step(P, inp, dt, env) === 'landed') { mark('down'); downAt = t; } }
      else { if (phase === 'stand' && t > 1.0) { phase = 'run'; mark('run'); } if (phase === 'run' && t > 2.6) { phase = 'air'; mark('launch'); M.flight.open(P, { speed: 6 }); }
        if (P.launch !== undefined) M.flight.step(P, inp, dt, env);
        else { const run = phase === 'run', f = [Math.sin(P.yaw), -Math.cos(P.yaw)], top = run ? av.a.run : 0; P.runOut = Math.max(0, (P.runOut || 0) - dt); const acc = P.runOut > 0 ? 3 : 10; P.vx = damp(P.vx, f[0] * top, acc, dt); P.vz = damp(P.vz, f[1] * top, acc, dt); P.x += P.vx * dt; P.z += P.vz * dt; P.y = damp(P.y, L.h(P.x, P.z), 18, dt); }
        if (downAt >= 0) { M.flight.after(P, dt); if (t > downAt + 2.6) phase = 'end'; } }
      av.step(dt, { x: P.x, y: P.y, z: P.z, h: P.yaw - Math.PI / 2, vx: P.vx, vz: P.vz, air: !!P.air, vy: P.vy, prep: 0, look: 0, wing: P.wings, landing: P.landing });
      const c = av.now; c.vp = [P.x, P.y, P.z]; c.fl = { vy: P.vy, fly: !!P.flying, launch: P.launch !== undefined, liftT: P.wings.liftT, reach: P.wings.reach || 0, hold: P.wings.hold || 0, open: !!P.wings.open, tw: P.wings.tw, landT: P.wings.landT, runOut: P.runOut || 0, dip: av.dip, ext: Object.assign({}, P.wings) }; frames.push(c); }
    M.avatarFloor = floor; u.fx = { dt, frames, marks, lap: frames.length * dt }; return u.fx; };
  // what the flight must keep: legs that never flip or teleport, feet that do not slide (the run-out too), a gather before the
  // launch, a give at the touchdown, legs that reached for the ground, a body that does not snap round, wings within their turns
  M.auditFlight = (u) => { const E = u.fx || M.flightExercise(u), F = E.frames, n = F.length, kin = u.kin, mk = E.marks, A = { flightEx: true, unit: u.name, frames: n, dt: E.dt, slip: 0, clamp: 0, bendFlip: 0, footJump: 0, footTurn: 0, pitchTurn: 0, wingTurn: 0, wingSnap: 0, gather: 0, give: 0, reachAtDown: 0, runSteps: 0, climb: 0, landSpeed: 0, overlapMin: 9, marks: mk };
    const plant = {}, bsign = {}, every = Math.max(1, Math.round(1 / 24 / E.dt)); let prev = null, lowGather = 1e9, lowGive = 1e9, stand = 0, touch = null, hbWas = 0;
    for (let i = 0; i < n; i++) { const c = F[i], t = i * E.dt, r = kin.pose(c, null, c.t), B = c.body;
      for (const l of kin.limbs) { const sol = r.sols[l.name], q = c.limbs[l.name], end = sol.J[l.n]; if (!c.air) A.clamp = Math.max(A.clamp, sol.clamp);
        l.bends(sol).forEach((b, j) => { const key = l.name + j, want = bsign[key] === undefined ? (bsign[key] = Math.sign(b) || 1) : bsign[key]; if (Math.sign(b) !== want) A.bendFlip++; });
        if (!q.sw) { const key = l.name + ':' + q.k, was = plant[key]; if (was) A.slip = Math.max(A.slip, LR.hyp(end[0] - was[0], end[1] - was[1], end[2] - was[2])); else { plant[key] = end.slice(); if (mk.down !== undefined && t > mk.down && t < mk.down + 1.6) A.runSteps++; } }
        for (let j = 0; j < l.n; j++) { const an = l.anchors[l.jointNames[j]]; if (!l.acts[j] || !an) continue; const pts = M.actPoints(l, sol, j, an), len = V.len(V.sub(pts[1], pts[0])), eyes = 2.2 * an.r; const ov = len < an.Bl + eyes + 1.4 * an.r ? -(an.Bl + eyes + 1.4 * an.r - len) : (an.Bl + an.Rl + eyes - len) / an.Bl; if (ov < A.overlapMin) { A.overlapMin = ov; A.overlapAt = `${l.name}${j} at ${t.toFixed(2)} s`; } } }      // (the cylinders in flight: the rods stay in their barrels)
      const hb = B.p[1] - c.vp[1]; if (mk.run !== undefined && t > mk.run - 0.5 && t < mk.run) stand = hb; if (mk.launch !== undefined && t >= mk.launch && t < mk.launch + 0.2) lowGather = Math.min(lowGather, hb); if (mk.down !== undefined && t >= mk.down && t < mk.down + 0.5) { if (touch === null) touch = hbWas; lowGive = Math.min(lowGive, hb); } hbWas = hb;
      if (mk.down !== undefined && Math.abs(t - mk.down) < E.dt * 0.5) { A.reachAtDown = F[Math.max(0, i - 1)].fl.reach; A.landSpeed = c.fl.ext.speed || 0; }
      if (i % every) continue;
      // per frame at 24 fps: the feet in the body's frame (a jump is a teleport), the soles' pitch, the body's pitch, every wing joint
      const now = { air: !!c.air, feet: kin.limbs.map((l) => M.local(B, r.sols[l.name].J[l.n])), pitch: Math.asin(LR.clamp(B.x[1], -1, 1)) / D2R, soles: kin.limbs.map((l) => c.limbs[l.name].pitch || 0), ex: c.extras, tw: c.fl.tw };
      if (prev) { now.feet.forEach((p, j) => { const jm = now.air && prev.air && !(c.fl.liftT < 0.35) ? V.len(V.sub(p, prev.feet[j])) : 0, tm = Math.abs(now.soles[j] - prev.soles[j]); if (jm > A.footJump) { A.footJump = jm; A.footJumpAt = t.toFixed(2); } if (tm > A.footTurn) { A.footTurn = tm; A.footTurnAt = t.toFixed(2); } }); const pm = Math.abs(now.pitch - prev.pitch); if (pm > A.pitchTurn) { A.pitchTurn = pm; A.pitchTurnAt = t.toFixed(2); }
        const snapNow = now.tw < 0.7; for (const k in now.ex) { if (!/^wing/.test(k)) continue; const a = now.ex[k], b = prev.ex[k] || a; let m = 0; for (let j = 0; j < 4; j++) m = Math.max(m, Math.abs((a[j] || 0) - (b[j] || 0))); if (snapNow) A.wingSnap = Math.max(A.wingSnap, m); else if (m > A.wingTurn) { A.wingTurn = m; A.wingTurnAt = `${k} at ${t.toFixed(2)} s`; } } }
      prev = now; if (mk.glide !== undefined && t < mk.glide) A.climb = Math.max(A.climb, c.vp[1] - LR.land.h(c.vp[0], c.vp[2])); }
    A.gather = stand - lowGather; A.give = (touch === null ? stand : touch) - lowGive; A.low = stand - lowGive; return A; };
  M.avatarCmd = (u, t) => { if (u.live && u.av) return u.av.at(t); const E = u.ex || M.avatarExercise(u).ex, n = E.frames.length, i = ((Math.round(t / E.dt) % n) + n) % n;
    // (past the walk's lap: the flight exercise, frame for frame — the cast sheet's flight rows)
    const wl = u.walkLap || u.lap; if (t >= wl && u.K.spec.wings && M.flight) { const X = u.fx || M.flightExercise(u), j = Math.round((t - wl) / X.dt); if (j < X.frames.length) return X.frames[j]; }
    // (?wings=open | beat | fold: the cast sheet and the stills show the wings in that state — to judge them from every side)
    const wq = LR.q && LR.q('wings'); if (wq && u.K.spec.wings && M.wingPose) { const c = Object.assign({}, E.frames[i]); c.extras = M.wingPose(u.K.spec.wings, { open: wq !== 'fold', tw: wq === 'fold' ? 99 : 5 + t, amp: wq === 'beat' ? 1 : 0, ph: Math.PI + t * Math.PI * 2 * 1.4, speed: 9, gust: Math.sin(t * 0.63) * 0.5, t }); return c; }
    return E.frames[i]; };

  // ── what the body must keep through the whole exercise ────────────────────────────────────────────────────────────
  M.auditAvatar = (u) => {
    const E = u.ex || M.avatarExercise(u).ex, kin = u.kin, L = LR.land, F = E.frames, n = F.length, mk = E.marks, A = { avatar: true, unit: u.name, kind: u.kind, tonnes: u.K.spec.tonnes || 0.3, lap: u.lap, samples: n, clamp: 0, slip: 0, gap: 0, bendFlip: 0, foldMax: 0, straight: 180, kneeLow: 1e9, swingLow: 1e9, overlapMin: 9, belly: 1e9, bodyAcc: 0, runAcc: 0, kick: !!(u.K.spec.avatar || {}).kick, walkT: mk.walkT, runT: mk.runT, steps: E.events, hinge: {} };
    const bsign = {}, plant = {}, hist = [], hgt = []; let breathLo = 1e9, breathHi = -1e9, idleSlip = 0, walkSup = 1e9, flight = 0, runN = 0, gatherLow = 0, landLow = 0, standY = 0, sup0 = 0;
    for (let i = 0; i < n; i++) { const c = F[i], t = i * E.dt, r = kin.pose(c, (q) => F[Math.max(0, Math.min(n - 1, Math.round(q / E.dt)))], c.t); let sup = 0;
      for (const l of kin.limbs) { const sol = r.sols[l.name], q = c.limbs[l.name], end = sol.J[l.n]; A.clamp = Math.max(A.clamp, sol.clamp);
        l.bends(sol).forEach((b, j) => { const key = l.name + j, want = bsign[key] === undefined ? (bsign[key] = Math.sign(b) || 1) : bsign[key]; if (Math.sign(b) !== want) A.bendFlip++; A.foldMax = Math.max(A.foldMax, Math.abs(b) / D2R); A.straight = Math.min(A.straight, Math.abs(b) / D2R); });
        if (!c.air) for (let j = 1; j < l.n; j++) A.kneeLow = Math.min(A.kneeLow, sol.J[j][1] - L.h(sol.J[j][0], sol.J[j][2]));
        if (!q.sw) { sup++; const key = l.name + ':' + q.k, was = plant[key]; if (was) { const d = LR.hyp(end[0] - was[0], end[1] - was[1], end[2] - was[2]); A.slip = Math.max(A.slip, d); if (c.idle) idleSlip = Math.max(idleSlip, d); } else plant[key] = end.slice();
          A.gap = Math.max(A.gap, Math.abs(end[1] - q.n[1] * l.ball - L.h(end[0] - q.n[0] * l.ball, end[2] - q.n[2] * l.ball))); }
        else if (!c.air && q.s > 0.2 && q.s < 0.85) A.swingLow = Math.min(A.swingLow, end[1] - l.ball - L.h(end[0], end[2]));
        for (let j = 0; j < l.n; j++) { const an = l.anchors[l.jointNames[j]]; if (!l.acts[j] || !an) continue; const pts = M.actPoints(l, sol, j, an), len = V.len(V.sub(pts[1], pts[0])), eyes = 2.2 * an.r; A.overlapMin = Math.min(A.overlapMin, (an.Bl + an.Rl + eyes - len) / an.Bl); if (len < an.Bl + eyes + 1.4 * an.r) A.overlapMin = Math.min(A.overlapMin, -(an.Bl + eyes + 1.4 * an.r - len)); } }
      const B = c.body, S = u.K.spec, bb = S.belly || [0.4, S.ride * 0.15, 0.2]; if (!c.air) for (const sx of [-1, 1]) { const p = M.apply(B, [sx * bb[0], -bb[1], 0]); A.belly = Math.min(A.belly, p[1] - L.h(p[0], p[2])); }
      if (t > mk.walk + 1.5 && t < mk.turn) walkSup = Math.min(walkSup, sup); if (t > mk.run + 1.5 && t < mk.stop) { runN++; if (sup === 0) flight++; for (const l of kin.limbs) { const q = c.limbs[l.name], e = r.sols[l.name].J[l.n], f = [Math.cos(c.h), Math.sin(c.h)], back = -((e[0] - c.vp[0]) * f[0] + (e[2] - c.vp[2]) * f[1]); A.runBack = Math.max(A.runBack || 0, back); if (q.sw && back > 0.1) A.runKick = Math.max(A.runKick || 0, e[1] - l.ball - L.h(e[0], e[2])); } }
      if (t > mk.stand + 0.8 && t < mk.walk) { breathLo = Math.min(breathLo, B.p[1]); breathHi = Math.max(breathHi, B.p[1]); standY = B.p[1] - c.ground; }
      hgt.push(B.p[1] - c.ground);
      // the body's own motion: against the walker's point, so that a hop's free fall is not counted as a jolt
      const rel = [B.p[0] - c.vp[0], B.p[1] - c.vp[1], B.p[2] - c.vp[2]]; hist.push(rel); const q3 = 6; if (hist.length > 2 * q3 && !c.air && !F[i - 2 * q3].air) { const a0 = hist[hist.length - 1 - 2 * q3], b0 = hist[hist.length - 1 - q3], hh = q3 * E.dt; const acc = V.len([rel[0] - 2 * b0[0] + a0[0], rel[1] - 2 * b0[1] + a0[1], rel[2] - 2 * b0[2] + a0[2]]) / (hh * hh); if (c.running || F[i - q3].running) A.runAcc = Math.max(A.runAcc, acc); else if (acc > A.bodyAcc) { A.bodyAcc = acc; A.accAt = t; } } }
    { const at = (t) => hgt[Math.max(0, Math.min(n - 1, Math.round(t / E.dt)))], lowest = (t0, t1) => { let m = 1e9; for (let t = t0; t <= t1; t += E.dt) m = Math.min(m, at(t)); return m; };      // the hop: how far it sinks before it leaves, how far it gives after it lands
      if (mk['hop:off'] !== undefined) gatherLow = at(mk.hop + 0.2) - lowest(mk.hop + 0.25, mk['hop:off']); if (mk['hop:down'] !== undefined) landLow = at(mk['hop:down'] + 0.6) - lowest(mk['hop:down'], mk['hop:down'] + 0.45); }
    { let prevS = null; A.footTurn = 0; for (let k = 0; k * (1 / 24) < n * E.dt; k++) { const c = F[Math.min(n - 1, Math.round(k / 24 / E.dt))], so = kin.limbs.map((l) => c.limbs[l.name].pitch || 0); if (prevS) so.forEach((v, j) => { const d = Math.abs(v - prevS[j]); if (d > A.footTurn) { A.footTurn = d; A.footTurnAt = (k / 24).toFixed(2); } }); prevS = so; } }      // (a sole's turn in one frame at 24 fps)
    A.breath = breathHi - breathLo; A.idleSlip = idleSlip; A.walkSupport = walkSup; A.flight = runN ? flight / runN : 0; A.gather = gatherLow; A.recover = landLow;
    // the touch: how far the contacts are from the terminal while they are on it, and how far it drew back before
    if (mk.term && u.K.spec.avatar.probe) { const tip = (t) => { const c = F[Math.min(n - 1, Math.round((mk.touch + t) / E.dt))]; return M.apply(kin.boneAt('head', c), u.K.spec.avatar.probe); }, far = (p) => V.len(V.sub(p, mk.term)), d0 = far(tip(0)); A.touchOff = 0; A.touchBack = 0; for (let t = 0; t < M.TOUCH.off - 0.04; t += E.dt) { const d = far(tip(t)); if (t > M.TOUCH.on) A.touchOff = Math.max(A.touchOff, d); else A.touchBack = Math.max(A.touchBack, d - d0); } }
    // the same script twice is the same walk
    const again = M.avatarExercise(Object.assign({}, u, { ex: null })).ex.frames; let det = 0; for (let i = 0; i < n; i += 37) det = Math.max(det, V.len(V.sub(again[i].body.p, F[i].body.p))); A.determinism = det; return A;
  };
}
