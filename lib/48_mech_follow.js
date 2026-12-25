// machine-wilds · 48_mech_follow — a small machine that goes where it is led.  The others walk ways that were planned (48_mech_gait) and leave
// them for a place that was asked for (48_mech_search); this one has no way: it goes to a point that moves, on six legs that step as they go.
//   · the walk is the kind's own (its tripods, its duty, its lift): a foot is set down on the ground's height and tilt and does not move again until
//     its three swing; it lands where its home will be half a stance later, turning included; standing, it steps its feet home and then stands still
//   · it gathers before it goes, breathes while it waits, looks at what it follows; frightened it goes down over its folded legs, its lamps low;
//     found on its back, it lies with its legs in the air; turned over it rolls past its feet and comes back
//   · led to the way of its own kind it takes its place there: it falls in behind, its cycle runs into step, and each foot goes over to the planned
//     walk in a swing — never while it is down
//   const f = new LR.mech.Follower(unit, { x, z, h, over })     f.step(dt, time, { x, z, stop, cap })    f.right() · f.tuck(on) · f.join() · f.on
// Numbers only: scripts/gym.mjs walks it over the realm's land (M.auditFollow) and holds it to the same limits.
{
  const M = LR.mech, V = M.v, D2R = M.D2R, TAU = Math.PI * 2, sat = LR.sat, lerp = LR.lerp, damp = LR.damp, s5 = (x) => { x = sat(x); return x * x * x * (x * (6 * x - 15) + 10); }, fract = (x) => x - Math.floor(x);
  const DEF = { cap: 1.25, acc: 0.9, turn: 0.52, turnAcc: 1.5, per: 0.95, rate: [0.8, 1.45], low: 0.5, half: 0.84, high: 0.68, settle: 0.13 };
  // turned over: past its back first, then over the edge of its shell, past its feet, and back
  const ROLL = [[0, 180], [0.4, 193], [1.2, 74], [1.7, -8], [2.1, 3], [2.5, 0]], RIGHT = 2.6, FEET = 1.52;
  class Follower {
    constructor(u, o) { this.u = u; this.kin = u.kin; this.S = u.K.spec; this.g = this.S.gait; this.a = Object.assign({}, DEF, this.S.follow || {}); this.on = true; this.hist = []; this.falls = []; this.count = 0; this.reset(o); }
    reset(o) { const L = this.kin.limbs; this.x = o.x; this.z = o.z; this.h = o.h || 0; this.v = 0; this.w = 0; this.acc = 0; this.ph = 0.45; this.over = !!o.over; this.mt = -1; this.tk = 0; this.tkV = 0; this.scared = false; this.gone = 0; this.prep = 0; this.gk = 0; this.gkV = 0; this.rs = 0; this.tkT = 0; this.head = 0; this.headP = 0; this.mode = 'free'; this.J = null; this.hist.length = 0; this.t = o.t || 0; this.still = 9; this.dip = 0; this.dipV = 0;
      this.feet = L.map((l) => { const p = this.home(l, this.x, this.z, this.h); return { on: true, air: this.over, P: this.set(l, p[0], p[1], this.h), from: null, to: null, u: 0, k: 0 }; });
      const G = this.ground(); this.y = G[0]; this.pitch = G[1]; this.roll = G[2]; this.yV = 0; this.pV = 0; this.rV = 0; }
    home(l, x, z, h) { const c = Math.cos(h), s = Math.sin(h); return [x + c * l.home[0] - s * l.home[1], z + s * l.home[0] + c * l.home[1]]; }
    set(l, x, z, yaw) { return M.setFoot(this.u, l, { x, z, yaw }); }
    group(l) { return (this.u.off ? this.u.off[l.name] : 0.5 * ((this.kin.limbs.indexOf(l) + (l.side < 0 ? 0 : 1)) % 2)) > 0.25 ? 1 : 0; }
    // the plane its feet stand on: height, fall along it, fall across it
    ground() { const L = this.kin.limbs, F = this.feet; let y = 0, f = 0, r = 0, nf = 0, nr = 0, lf = 0, rt = 0; L.forEach((l, i) => { const q = F[i], h = q.on || !q.to ? q.P.y : lerp(q.from.y, q.to.y, s5(q.u)); y += h / L.length; if (l.home[0] > 0.3) { f += h; nf++; } else if (l.home[0] < -0.3) { r += h; nr++; } if (l.side > 0) rt += (h * 2) / L.length; else lf += (h * 2) / L.length; });
      const fol = this.g.follow || [0.8, 0.6]; return [y, Math.atan2(f / (nf || 1) - r / (nr || 1), 2.1) * fol[0], Math.atan2(lf - rt, 2.05) * fol[1]]; }
    right() { if (this.over && this.mt < 0) { this.mt = 0; this.over = false; } }
    get busy() { return this.over || this.mt >= 0; }
    get low() { return this.tk; }
    tuck(on) { this.scared = !!on; }
    join() { if (this.mode === 'free' && this.u.R) this.mode = 'join'; }
    plan(t) { this.on = false; const c = M.cmd(this.u, t); this.on = true; return c; }
    // ── one frame ──
    step(dt, time, want) { const n = Math.max(1, Math.min(8, Math.ceil(dt / 0.018))), d = Math.min(dt, 0.14) / n; for (let i = 1; i <= n; i++) { if (this.mode === 'blend') break; this.sub(d, want, time - (n - i) * d); } this.t = time; const c = this.build(time); if (!this.on) return this; this.hist.push(c); if (this.hist.length > 90) this.hist.shift(); this.now = c; while (this.falls.length && time - this.falls[0].t > 5) this.falls.shift(); return this; }
    sub(dt, want, time) {
      const a = this.a, g = this.g, L = this.kin.limbs, F = this.feet; this.t = time;
      if (this.mt >= 0) { this.mt += dt; if (this.mt > RIGHT) { this.mt = -1; this.still = 0; } }
      // frightened: down fast, up slowly
      { this.tkT = damp(this.tkT || 0, this.scared && !this.over ? 1 : 0, this.scared ? 14 : 3, dt); const to = this.tkT, k = this.scared ? 5.2 : 3; this.tkV += (k * k * (to - this.tk) - 2 * k * this.tkV) * dt; this.tk += this.tkV * dt; }
      let vx = 0, wx = 0, sync = 0; const free = !this.busy && this.tk < 0.12 && !this.scared;
      if (this.mode === 'join' && free) want = this.fall(time, dt); const jn = this.mode === 'join' && this.J;
      if (want && free) { const dx = want.x - this.x, dz = want.z - this.z, d = LR.hyp(dx, dz), e = LR.wrapPi((want.h === undefined ? Math.atan2(dz, dx) : want.h) - this.h), stop = want.stop === undefined ? 3 : want.stop, cap = want.cap || a.cap;
        if (want.v !== undefined) { vx = want.v * (1 - 0.35 * sat(Math.abs(this.w) / a.turn)); wx = LR.clamp(e * 2.4 + (want.w || 0), -a.turn, a.turn); }
        else if (d > stop + (this.v > 0.05 ? 0 : 0.7)) { vx = cap * sat((d - stop) / 1.4 + 0.18) * sat(1.25 - Math.abs(e) / 1.1); wx = LR.clamp(e * 1.9, -a.turn, a.turn); this.face = false; }
        else { if (Math.abs(e) > 0.6) this.face = true; if (Math.abs(e) < 0.12) this.face = false; if (this.face) wx = LR.clamp(e * 1.9, -a.turn, a.turn); } }
      // slower round a bend: its outer feet have further to go
      if (!(want && want.v !== undefined)) vx *= 1 - 0.7 * sat(Math.max(Math.abs(this.w), Math.abs(wx)) / a.turn);
      // it gathers before it goes
      const go = vx > 0.05 || Math.abs(wx) > 0.08, moving = this.v > 0.04 || Math.abs(this.w) > 0.06; if (go && !moving) { this.prep += dt; if (this.prep < 0.34) { vx = 0; wx = 0; } } else if (!go) this.prep = Math.max(0, this.prep - dt * 2); else this.prep = Math.max(this.prep, 0.34);
      { const to = go && !moving && this.mt < 0 ? 1 : 0, k = 6.5; this.gkV += (k * k * (to - this.gk) - 2 * k * this.gkV) * dt; this.gk += this.gkV * dt; }
      this.rs = damp(this.rs, this.still > 0.5 && !this.busy ? 1 : 0, this.still > 0.5 ? 1.6 : 3.2, dt);
      const v0 = this.v; this.v += LR.clamp(vx - this.v, -a.acc * 1.6 * dt, a.acc * dt); this.w += LR.clamp(wx - this.w, -a.turnAcc * dt, a.turnAcc * dt); if (!go && Math.abs(this.v) < 0.012) this.v = 0; if (!go && Math.abs(this.w) < 0.02) this.w = 0; this.acc = damp(this.acc, (this.v - v0) / dt, 6, dt);
      this.h = LR.wrapPi(this.h + this.w * dt); let nx = this.x + Math.cos(this.h) * this.v * dt, nz = this.z + Math.sin(this.h) * this.v * dt; if (this.clear) { const c = this.clear(nx, nz); nx = c[0]; nz = c[1]; } const mx = nx - this.x, mz = nz - this.z; this.gone += LR.hyp(mx, mz); this.x = nx; this.z = nz;
      // the cycle: as fast as the ground goes by; it runs on until every foot is down and at home
      const D = g.duty, sw = 1 - D, sp = LR.hyp(this.v, Math.abs(this.w) * 1.45), off = (i) => { const h = this.home(L[i], this.x, this.z, this.h), p = F[i].P; return LR.hyp(h[0] - p.x, h[1] - p.z); }, up = F.some((q) => !q.on), far = !this.busy && F.some((q, i) => q.on && off(i) > a.settle);
      this.still = sp > 0.03 || up ? 0 : this.still + dt; let f = 0; if (!this.busy && (sp > 0.03 || up || far)) f = LR.clamp(sp / a.per, sp > 0.03 ? a.rate[0] : 0.95, a.rate[1]);
      if (jn && jn.near) { const e = fract(jn.ph - this.ph + 0.5) - 0.5; f = LR.clamp((sp * this.g.duty) / this.u.stride + LR.clamp(e * 1.4, -0.2, 0.26), 0.5, a.rate[1]); jn.dph = Math.abs(e); }
      const was = this.ph; this.ph = fract(this.ph + f * dt); const wrap = this.ph < was;
      if (!this.busy) L.forEach((l, i) => { const q = F[i], s0 = this.group(l) * 0.5, rel = fract(this.ph - s0), rel0 = fract(was - s0);
        if (q.on && f > 0 && rel < sw && (rel0 > rel || rel0 >= sw)) { q.on = false; q.from = q.P; q.u = 0; q.to = q.P; q.k++; }
        if (!q.on && !q.air) { const uu = rel < sw ? rel / sw : 1; q.u = Math.max(q.u, uu); if (q.u < 0.62) { const T = ((1 - q.u) * sw + D / 2) / Math.max(f, 0.3), hh = this.h + this.w * T, md = this.h + (this.w * T) / 2, p = this.home(l, this.x + Math.cos(md) * this.v * T, this.z + Math.sin(md) * this.v * T, hh); q.to = this.set(l, p[0], p[1], hh); }
          if (q.u >= 1) this.land(q, l, i, time); } });
      // feet that were in the air come down one after another as it rolls onto them
      if (this.mt >= 0) L.forEach((l, i) => { const q = F[i], t0 = FEET + (l.side > 0 ? 0 : 0.2) + (0.5 - l.home[0] * 0.4) * 0.12, T = 0.44; if (!q.air && q.on) return; if (this.mt > t0) { if (q.air) { q.air = false; q.on = false; q.k++; q.u = 0; const p = this.now ? this.now.limbs[l.name].p : q.P.c; q.from = Object.assign({}, q.P, { c: p.slice() }); const h = this.home(l, this.x, this.z, this.h); q.to = this.set(l, h[0], h[1], this.h); } q.u = (this.mt - t0) / T; if (q.u >= 1) this.land(q, l, i, time); } });
      // a mass over its feet
      const G = this.ground(), k = 8.5; this.yV += (k * k * (G[0] - this.y) - 2 * k * this.yV) * dt; this.y += this.yV * dt; this.pV += (49 * (G[1] - this.pitch) - 14 * this.pV) * dt; this.pitch += this.pV * dt; this.rV += (49 * (G[2] - this.roll) - 14 * this.rV) * dt; this.roll += this.rV * dt;
      this.dipV += (-this.dip * 190 - this.dipV * 20) * dt; this.dip += this.dipV * dt;
      { const lk = want && want.look ? want.look : want, e = lk && !this.over ? LR.wrapPi(Math.atan2(lk.z - this.z, lk.x - this.x) - this.h) / D2R : 0; this.head = damp(this.head, LR.clamp(e, -38, 38) * (1 - this.tk), 3, dt); }
    }
    land(q, l, i, time) { q.on = true; q.P = q.to; q.from = null; q.u = 1; this.count++; this.dipV -= (this.g.dip || 0.012) * 3.2; const e = { t: time, x: q.P.x, y: q.P.y, z: q.P.z, leg: l.name, k: q.k, yaw: q.P.yaw, l }; this.falls.push(e); if (this.onfall) this.onfall(e); }
    // falling in: it goes to meet the file, beside the way on its inner side, turns as they come by, and takes the place behind the last, in step
    fall(time, dt) { const c = this.plan(time), R = this.u.R, b = c.body.p, n = R.len, J = this.J || (this.J = { near: false, ph: 0, dph: 1, t: 0, in: false, side: 0 }); J.t += dt;
      if (!J.side) { let A = 0; for (let k = 0; k < 40; k++) { const p = R.at((k * n) / 40), q = R.at(((k + 1) * n) / 40); A += p[0] * q[1] - q[0] * p[1]; } J.side = A > 0 ? 1 : -1; }
      { const N = R.sx.length - 1; let bd = 1e18, bi = 0; for (let i = 0; i < N; i++) { const dx = R.sx[i] - this.x, dz = R.sz[i] - this.z, q = dx * dx + dz * dz; if (q < bd) { bd = q; bi = i; } } J.s = (bi / N) * n; J.off = Math.sqrt(bd); }
      let ds = (this.u.Sof(c.u) - J.s) % n; if (ds > n / 2) ds -= n; if (ds < -n / 2) ds += n; J.ds = ds;
      const f = [Math.cos(c.h), Math.sin(c.h)], ex = b[0] - this.x, ez = b[2] - this.z, along = ex * f[0] + ez * f[1], across = -ex * f[1] + ez * f[0], he = LR.wrapPi(c.h - this.h), d = LR.hyp(ex, ez), c1 = this.plan(time + 0.1), pv = LR.hyp(c1.body.p[0] - b[0], c1.body.p[2] - b[2]) / 0.1; J.d = d;
      const A = this.kin.limbs.find((l) => !this.group(l)); J.ph = fract(c.u - this.u.off[A.name] - this.g.duty); J.near = false;
      if (J.in ? ds > 14 || ds < -3 : false) J.in = false;
      if (!J.in && ds > -0.6 && ds < 7 && J.off < 6) J.in = true;
      if (J.in) { J.near = d < 2.2 && Math.abs(he) < 0.7; J.ready = d < 0.16 && Math.abs(he) < 0.09 && J.dph < 0.05 && c.rate > 0.999 && this.feet.every((q) => q.on); if (J.near && J.ready) { this.begin(c, time); return null; } return { x: b[0], z: b[2], h: c.h + LR.clamp(across * 0.9, -0.6, 0.6), v: LR.clamp(pv + along * 0.8, 0, this.a.cap) * sat(1.3 - Math.abs(he)), w: LR.wrapPi(this.plan(time + 0.2).h - c.h) / 0.2 }; }
      // beside the way, 2.9 m in: against the file to meet it; there, it turns to go the way they go, and waits for the last to pass
      const beside = (q) => { const p = R.at(q), e = R.at(q + 0.6), h = Math.atan2(e[1] - p[1], e[0] - p[0]); return { x: p[0] - Math.sin(h) * 2.9 * J.side, z: p[1] + Math.cos(h) * 2.9 * J.side, h }; };
      const here = beside(J.s), out = LR.hyp(here.x - this.x, here.z - this.z); if (ds < 0 && ds > -(this.u.wb + 24) && out < 1.6) return { x: this.x, z: this.z, h: here.h, v: 0, look: { x: b[0], z: b[2] } };
      const q = beside(J.s - (out > 3 ? 0.6 : 5)); return { x: q.x, z: q.z, stop: 0, cap: this.a.cap * 1.08, look: { x: b[0], z: b[2] } }; }
    begin(c, time) { this.mode = 'blend'; const b = c.body.p, yb = this.now ? this.now.body.p[1] : b[1]; this.B = { t0: time, d: [this.x - b[0], yb - b[1], this.z - b[2]], dh: LR.wrapPi(this.h - c.h), f: {} }; this.kin.limbs.forEach((l, i) => { const P = this.feet[i].P, q = c.limbs[l.name]; this.B.f[l.name] = { P, k: q.sw ? q.k : q.k, done: false }; }); }
    // ── the command ──
    build(time) { const L = this.kin.limbs, F = this.feet, S = this.S, a = this.a, g = this.g;
      if (this.mode === 'blend') { const c = this.plan(time), B = this.B, w = 1 - s5((time - B.t0) / 1.3); let left = 0; for (const l of L) { const b = B.f[l.name], q = c.limbs[l.name]; if (b.done) continue; const began = q.sw ? q.k >= b.k && (b.k1 === undefined || q.k === b.k1) : false; if (began) { if (b.k1 === undefined) { b.k1 = q.k; const A = this.u.plants[l.name][((q.k % this.u.N) + this.u.N) % this.u.N]; b.o = V.sub(b.P.c, A.c); } const e = 1 - s5(q.s); q.p = V.mad(q.p, b.o, e); left++; } else if (b.k1 !== undefined) b.done = true; else { left++; q.p = b.P.c; q.n = b.P.n; q.yaw = b.P.yaw; q.toes = b.P.toes; q.pitch = 0; q.curl = 0; q.sw = false; q.gamma = l.gamma; } }
        const p = V.mad(c.body.p, B.d, w), X = c.body.x, r = B.dh * w, cs = Math.cos(r), sn = Math.sin(r), tn = (v) => [v[0] * cs - v[2] * sn, v[1], v[0] * sn + v[2] * cs]; c.body = { x: tn(X), y: tn(c.body.y), z: tn(c.body.z), p }; c.neck.yaw += this.head * 0.4 * w; c.head.yaw += this.head * 0.6 * w; c.t = time + (this.u.offset || 0); if (!left && time - B.t0 > 1.3) { this.on = false; this.mode = 'home'; if (this.onhome) this.onhome(); } return c; }
      const I = S.idle || {}, mt = this.mt, over = this.over, roll = over ? 180 : mt >= 0 ? M.track(ROLL, mt) : 0, r = Math.abs(roll), wr = over ? 1 : mt >= 0 ? sat(1 - mt / 1.2) : 0;
      // how high its middle lies: on the round of its shell, on its edge, on its feet
      const lie = Math.sqrt((a.high * Math.cos(roll * D2R)) ** 2 + (a.half * Math.sin(roll * D2R)) ** 2), ride = r >= 90 ? lie : lerp(S.ride - (g.crouch || 0), a.half, s5(r / 90)), rest = this.rs * (1 - this.tk), w0 = TAU / (I.period || 5);
      const gather = this.gk, mv = sat(this.v / 0.6), sway = Math.sin(TAU * this.ph) * mv; let shiver = this.tk > 0.6 ? Math.sin(time * 41) * 0.0035 * (this.tk - 0.6) * 2.5 : 0;
      const y = this.y + ride - a.low * this.tk + this.dip - 0.045 * gather + (I.breath || 0) * 0.75 * Math.sin(3 * w0 * time) * rest + (over ? 0.012 * Math.sin(time * 2.6) : 0) + shiver, back = 0.05 * gather;
      const bx = this.x - Math.cos(this.h) * back - Math.sin(this.h) * ((g.sway || 0) * 0.5 * sway + (I.shift || 0) * Math.sin(2 * w0 * time) * rest), bz = this.z - Math.sin(this.h) * back + Math.cos(this.h) * ((g.sway || 0) * 0.5 * sway + (I.shift || 0) * Math.sin(2 * w0 * time) * rest);
      const lay = r > 1 ? sat(1 - r / 60) : 1, pt = this.pitch * lay + (-this.acc * 1.6 * (mt < 0 ? 1 : 0) + 0.7 * Math.sin(2 * TAU * this.ph) * mv + (over ? 1.5 * Math.sin(time * 1.7) : 0) + 1.6 * this.tk) * D2R, rl = this.roll * lay + (roll + (over ? 3.4 * Math.sin(time * 2.2) + 1.8 * Math.sin(time * 5.1) : 0) + 0.8 * sway - LR.clamp(this.w * this.v * 3, -3, 3)) * D2R, yw = this.h + (g.yaw || 0) * 0.5 * sway * D2R; let P = [bx, y, bz], B = M.bodyFrame(P, yw, pt, rl); const limbs = {};
      L.forEach((l, i) => { const q = F[i]; let c;
        if (q.air) { const ph = time * (3.1 + (i % 3) * 0.7) + i * 2.1, tw = 0.35 + 0.65 * sat(Math.sin(time * 0.9 + i) + 0.4), in1 = Math.abs(Math.sin(roll * D2R)), ot = 0.86 - 0.1 * in1 /* (drawn in while it goes over its edge) */, p = M.apply(B, [l.home[0] * 0.86 + 0.14 * Math.cos(ph) * tw * (1 - in1), -0.5 + 0.11 * Math.sin(ph) * tw * (1 - in1), l.home[1] * ot + 0.05 * Math.sin(ph * 0.7) * (1 - in1)]); c = { p, n: B.y.slice(), yaw: Math.atan2(B.x[2], B.x[0]), pitch: 18 * wr, curl: 26, gamma: l.gamma, sw: true, s: 0.5, k: q.k }; }
        else if (q.on) c = { p: q.P.c, n: q.P.n, yaw: q.P.yaw, pitch: 0, curl: 0, toes: q.P.toes, gamma: l.gamma, sw: false, s: 0, k: q.k };
        else { const A = q.from, T = q.to, s = q.u, e = s5(s), x = A.c[0] + (T.c[0] - A.c[0]) * e, z = A.c[2] + (T.c[2] - A.c[2]) * e, lk = Math.sin(Math.PI * sat(s) ** 0.75) ** 1.4 * s5(s / 0.18), up = (g.lift || 0.16) * lk, ex = Math.sin(Math.PI * sat(s)) * s5(s / 0.12) * s5((1 - s) / 0.12); let py = A.c[1] + (T.c[1] - A.c[1]) * e + up; const need = LR.land.h(x, z) + l.ball + (g.clear || 0.04) * ex; if (py < need) py = lerp(py, need, sat(ex * 3)); const cl = s5(up / (0.85 * (g.lift || 0.16)));
          c = { p: [x, py, z], n: V.norm(V.lerp(A.n, T.n, e)), yaw: A.yaw + LR.wrapPi(T.yaw - A.yaw) * e, pitch: cl * (g.footPitch || 10) * (1 - 1.6 * s5((s - 0.3) / 0.45)), curl: cl * (g.toeCurl || 16), toes: A.toes.map((t, j) => t + (T.toes[j] - t) * e), gamma: l.gamma, sw: true, s, k: q.k }; }
        limbs[l.name] = c; });
      // no leg is asked for more than it has: the body comes down to the one that is furthest
      let fix = 0; if (r < 30) for (let it = 0; it < 4; it++) { let more = 0; for (const l of L) { const c = limbs[l.name]; if (this.feet[L.indexOf(l)].air) continue; const d = l.span(B, c.p, c.gamma); if (d > 0.985) more = Math.max(more, (d - 0.985) * l.reach); } if (more < 1e-4) break; fix -= more * 1.15; P = [P[0], P[1] - more * 1.15, P[2]]; B = M.bodyFrame(P, yw, pt, rl); }
      const scan = (I.scan || 20) * 0.6 * Math.sin(w0 * time) * rest * (Math.abs(this.head) < 4 ? 1 : 0.2), blink = 0.12 + 1.5 * Math.pow(sat(Math.sin(time * 2.4)), 6);
      return { t: time + (this.u.offset || 0), rate: mv, body: B, limbs, neck: { pitch: 0, yaw: (this.head + scan) * 0.4 }, head: { pitch: 20 * this.tk + (over ? 10 * Math.sin(time * 1.3) : 2 * Math.sin(2 * w0 * time) * rest) - 6 * gather, yaw: (this.head + scan) * 0.6 + (over ? 16 * Math.sin(time * 0.8) : 0), roll: 0, level: over || mt >= 0 ? 0 : 1 }, light: over ? blink : (1 - 0.75 * this.tk) * (mt >= 0 ? lerp(blink, 1, s5(mt / RIGHT)) : 1), fix, low: 0, idle: rest, ground: this.y, h: this.h, vp: [this.x, this.y, this.z] }; }
    // what it was at a time gone by (its feelers trail behind what the head did)
    at(t) { const H = this.hist; if (LR.RENDER || !H.length) return this.build(t); for (let i = H.length - 1; i >= 0; i--) if (H[i].t - (this.u.offset || 0) <= t + 1e-9) return H[i]; return H[0]; }
  }
  M.Follower = Follower;

  // ── the numbers of its walk: lying, turned over, led along a line over the land, frightened, home into the file ──
  M.auditFollow = (u, way, o = {}) => { const kin = u.kin, L = LR.land, dt = o.dt || 1 / 60, keep = u.fo, f = (u.fo = new Follower(u, { x: way[0][0], z: way[0][1], h: o.h || 0, over: true, t: o.t || 0 })), A = { unit: u.name + ' led', follow: true, frames: 0, clamp: 0, dropAcc: 0, slip: 0, gap: 0, swingLow: 9, bendFlip: 0, foldMax: 0, kneeLow: 9, bodyAcc: 0, footJump: 0, supportMin: 9, breath: 0, idleSlip: 0, overlapMin: 9, belly: 9, low: 9, gone: 0, joined: false, joinT: 0, fix: 0 };
    const sign = {}, held = {}, ps = []; let t = o.t || 0, i = 1, wait = 3, scare = 0, prevF = null, br = [1e9, -1e9], when = {}; const mark = (k, v, m = 1) => { if (m * v > m * A[k]) { A[k] = v; when[k] = t - (o.t || 0); } };
    for (let n = 0; n < (o.max || 420) / dt; n++, t += dt) { const T = t - (o.t || 0); if (T > 2.5 && f.over) f.right(); if (T > 24 && !scare) { f.tuck(true); scare = 1; } if (T > 29 && scare === 1) { f.tuck(false); scare = 2; }
      const q = way[Math.min(i, way.length - 1)], last = i >= way.length; if (!last && LR.hyp(q[0] - f.x, q[1] - f.z) < 1) i++; const stand = T > 12 && T < 19; if (last && f.mode === 'free') f.join(); f.step(dt, t, last || stand ? null : { x: q[0], z: q[1], stop: 0 }); if (f.mode === 'home') { A.joined = true; A.joinT = T; break; }
      const c = f.now, r = kin.pose(c, null, c.t), B = c.body, air = f.busy; let sup = 0; A.frames++; mark('fix', Math.abs(c.fix || 0));
      for (const l of kin.limbs) { const s = r.sols[l.name], e = s.J[l.n], d = c.limbs[l.name], b = l.bends(s)[0]; if (!f.over) { mark('clamp', s.clamp); mark('foldMax', Math.abs(b) / D2R); } const sg = Math.sign(b) || 1; if (sign[l.name] === undefined) sign[l.name] = sg; else if (sg !== sign[l.name]) A.bendFlip++;
        if (!d.sw) { sup++; const k = l.name + d.k + f.mode, w = held[k]; if (w) mark('slip', V.len(V.sub(e, w))); else held[k] = e.slice(); mark('gap', Math.abs(e[1] - d.n[1] * l.ball - L.h(e[0] - d.n[0] * l.ball, e[2] - d.n[2] * l.ball))); mark('kneeLow', s.J[1][1] - L.h(s.J[1][0], s.J[1][2]), -1); }
        else if (!air && d.s > 0.14 && d.s < 0.9) mark('swingLow', e[1] - l.ball - L.h(e[0], e[2]), -1);
        if (!f.over) for (let j = 0; j < l.n; j++) { const an = l.anchors[l.jointNames[j]]; if (!l.acts[j] || !an) continue; const p = M.actPoints(l, s, j, an), len = V.len(V.sub(p[1], p[0])); mark('overlapMin', (an.Bl + an.Rl + 2.2 * an.r - len) / an.Bl, -1); } }
      const loc = kin.limbs.map((l) => V.sub(r.sols[l.name].J[l.n], B.p)); if (prevF) loc.forEach((p, j) => mark('footJump', V.len(V.sub(p, prevF[j])) / dt / 24)); prevF = loc; if (!air) { mark('supportMin', sup, -1); { const v = B.p[1] - 0.22 - L.h(B.p[0], B.p[2]); if (T > 23.9 && T < 33) A.low = Math.min(A.low, v); else mark('belly', v, -1); } } if (T > 15.5 && T < 18.5) { br[0] = Math.min(br[0], B.p[1]); br[1] = Math.max(br[1], B.p[1]); }
      ps.push([B.p[1]]); const m = ps.length - 1, w = Math.round(0.1 / dt); if (m > 2 * w && !air) mark(T > 23.9 && T < 33 ? 'dropAcc' : 'bodyAcc', Math.abs(ps[m][0] - 2 * ps[m - w][0] + ps[m - 2 * w][0]) / (w * dt) ** 2); }
    A.breath = br[1] - br[0]; A.gone = f.gone; A.at = when; A.left = way.length - i; A.pos = [f.x, f.z]; A.mode = f.mode; A.J = f.J; u.fo = keep; return A; };
}
