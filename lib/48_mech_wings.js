// machine-wilds · 48_mech_wings — mechanical wings for a machine that walks: a three-bone arm a side (shoulder, forearm,
// hand) and a fan of steel feathers on it — tertials on the upper arm, secondaries on the forearm, primaries on the hand —
// every one a bone of its own (an extra of type 'joint': sweep, lift, twist, bend, from the command), so each vane turns,
// twists and flutters by itself and is drawn rigid on its bone like any other part.  And the flight they carry (M.flight).
//
// How they move (a function of a small state, so a film frame is the same whenever it is drawn):
//   · folded, the arm lies in a Z along the back (upper arm back, forearm forward, hand back) and every feather lies flat
//     along the back, the primaries crossing over the tail; the folded wing bounces with the body and rattles at each step;
//   · opening (촤락) is a cascade: the arm bones swing out on an ease-out into a hard stop with a steel shiver as they lock,
//     elbow and wrist a little later than the shoulder, then the feathers from the inner tertials out to the last primary,
//     each on a spring's overshoot and settle — the snap of a fan.  Closing runs the other way: elbow, wrist, shoulder; no
//     feather folds before the bone it is on, and the arm knocks home with a small bump;
//   · gliding, the wing holds a small dihedral and works: the gusts lift each side its own way (the body rolls with the
//     difference), a wave runs out along the primaries, the tips flutter, and every few seconds it trims — a half-beat or a
//     ruffle of the primaries;
//   · beating, a wave runs out along the wing (shoulder, elbow, wrist, each later), the downstroke quicker than the upstroke
//     (under half the beat) and the upstroke leaving the bottom briskly and easing into the top; down, the arm is straight and
//     the primaries closed into one surface; up, the primaries twist and spread into slots;
//   · banking, the inner wing drops and sweeps back, the outer lifts into the turn a little ahead of the body; flaring, the
//     wings come forward and up, cupped, the primaries spread; reaching for the ground before a touchdown they spread and
//     brake; just down, they stay open a moment, raised, balancing, then fold; diving, they sweep back into an arrow.
//
//   spec.wings = { at: [x, y, z] (right shoulder on the body; the left is its mirror), arm: [upper, fore, hand] (m),
//                  feathers: { tert: n, sec: n, prim: n }, len: { tert, sec, prim: [inner, peak] } (m), chord (m), dihedral°,
//                  beat (Hz: a four-metre steel wing beats about 1.4 times a second — faster and a frame cannot follow it) }
//   LR.mech.wingExtras(spec.wings)   → extras for M.define (bones: wing{R,L}_{sh,el,wr}, wing{R,L}_{t,s,p}<i>)
//   LR.mech.wingPose(spec.wings, st) → cmd.extras for them.  st = { open, tw (s since it opened or closed), amp (0…1 beating),
//        ph (beat phase, radians: 0 the top), bank (rad, + right), bankIn (the bank asked for: the outer wing leads with it),
//        brake (0…1 flaring), tuck (0…1 diving), reach (0…1 reaching for the ground), hold (0…1 just landed), landT (s since),
//        speed (m/s), gust (−1…1), t, dip (m, the body's sink, on the ground), rattle (s since the last footfall), foot (±1) }
//   LR.mech.wingPhase(ph)            → the warped phase the stroke follows (cos: 1 at the top, −1 at the bottom)
//   LR.mech.wingGlide(w, st)         → { roll (rad), pitch (rad) }: what the gusts on the two wings do to the body
//   LR.mech.flight                   → the flight itself (open, close, step): 80_player flies the walker with it, the gym too
//   LR.mech.wingExercise(u)          → the numbers the gym judges (open, glide, beat, bank, flare, reach, hold, close, folded)
{
  const M = LR.mech, D2R = M.D2R, TAU = Math.PI * 2, sat = LR.sat, sm = (x) => { x = sat(x); return x * x * (3 - 2 * x); };
  const SIDES = [['R', 1], ['L', -1]];
  const DEF = { beat: 1.4, at: [0.0, 0.2, 0.17], arm: [0.42, 0.5, 0.36], feathers: { tert: 3, sec: 7, prim: 9 }, len: { tert: 0.42, sec: 0.6, prim: [0.62, 0.86] }, chord: 0.24, dihedral: 7 };
  const W = (w) => Object.assign({}, DEF, w || {}, { feathers: Object.assign({}, DEF.feathers, (w && w.feathers) || {}), len: Object.assign({}, DEF.len, (w && w.len) || {}) });
  // a primary's length along the hand: rising to its longest at the sixth and seventh, falling to the last (a bird's rounded tip)
  const primShape = (k) => (k < 0.72 ? Math.sin((k / 0.72) * Math.PI * 0.5) : 1 - 0.5 * ((k - 0.72) / 0.28) ** 2 * 0.26);
  // folded, each feather in its bone's terms: [sweep°, twist°, bend°] — chosen so every vane lies within a few degrees of the
  // back, the secondaries and tertials stacked along it, the primaries crossing over the tail (gym: foldHigh, foldTilt)
  const FOLD = { sh: [60.9, 2.7, -13.8], el: [-153.5, 22.7, 0], wr: [172, 9.7, -2.1],      /* (searched: tips 3–8 cm over the back, vanes within 14° of it, the last primary over the tail at the middle) */
    t: (k) => [67 - 35.4 * k, 1.4 + 14.7 * k, -0.2 + 21 * k], s: (k) => [-105.8 - 2.2 * k, 3.2 - 1.4 * k, -7.7 + 0.6 * k], p: (k) => [69 - 13.3 * k, 7.8 - 5.8 * k, 3.8 + 6.7 * k] };
  M.wingFold = FOLD;      // (the gym and a probe read it)
  // every feather's place: its group, its bone, how far along that bone, how long, its fan angle open, its order in the cascade
  const featherList = (w) => { const out = [], F = w.feathers, A = w.arm, q = (i, n) => i / Math.max(1, n - 1);
    for (let i = 0; i < F.tert; i++) out.push({ g: 't', i, k: q(i, F.tert), bone: 'sh', at: A[0] * (0.25 + 0.7 * q(i, F.tert)), len: w.len.tert * (0.85 + 0.15 * q(i, F.tert)), open: -8 + 6 * q(i, F.tert), layer: 2, order: i });
    for (let i = 0; i < F.sec; i++) out.push({ g: 's', i, k: q(i, F.sec), bone: 'el', at: A[1] * (0.05 + 0.92 * q(i, F.sec)), len: w.len.sec * (1 - 0.06 * q(i, F.sec)), open: -2 + 8 * q(i, F.sec), layer: 1, order: F.tert + i });
    for (let i = 0; i < F.prim; i++) { const k = q(i, F.prim); out.push({ g: 'p', i, k, bone: 'wr', at: A[2] * (0.04 + 0.94 * k), len: w.len.prim[0] + (w.len.prim[1] - w.len.prim[0]) * primShape(k), open: 6 + 34 * Math.pow(k, 1.3), layer: 0, order: F.tert + F.sec + i }); }
    return out; };
  M.wingFeathers = (w) => featherList(W(w));

  M.wingExtras = (w0) => { const w = W(w0), A = w.arm, out = [];
    for (const [S, s] of SIDES) { const n = (b) => `wing${S}_${b}`;
      out.push({ name: n('sh'), type: 'joint', parent: 'body', at: [w.at[0], w.at[1], w.at[2] * s], axis: [0, 0, s] });
      out.push({ name: n('el'), type: 'joint', parent: n('sh'), at: [0, 0, A[0] * s], axis: [0, 0, s] });
      out.push({ name: n('wr'), type: 'joint', parent: n('el'), at: [0, 0, A[1] * s], axis: [0, 0, s] });
      for (const f of featherList(w)) out.push({ name: n(f.g + f.i), type: 'joint', parent: n(f.bone), at: [0.02, 0.012 * f.layer + 0.004 * (f.i % 2), f.at * s], axis: [-1, 0, 0] }); }
    return out; };

  // a feather's spring: 0 before x = 0, rising to 1 with an overshoot of about a sixth and a settle (the snap of a fan)
  const snap = (x) => (x <= 0 ? 0 : 1 - Math.exp(-7.5 * x) * (Math.cos(14 * x) + (7.5 / 14) * Math.sin(14 * x)));
  // an arm bone opening: fast out, into a hard stop at a quarter of a second, and the shiver of steel locking
  const armOpen = (x) => (x <= 0 ? 0 : x < 0.25 ? 1 - Math.pow(1 - x / 0.25, 1.4) : 1 + 0.04 * Math.exp(-25 * (x - 0.25)) * Math.sin(60 * (x - 0.25)));
  // an arm bone closing (1 → 0) over a window, knocking home: a bump of a few degrees past the fold, settled in a tenth of a second
  const armClose = (x, win) => (x <= 0 ? 1 : x < win ? 1 - sm(x / win) : -0.035 * Math.exp(-22 * (x - win)) * Math.sin(38 * (x - win)));
  // the noise the wind is made of: a few sines, incommensurate (smooth, never repeating within a film)
  const wob = (t, a, b) => Math.sin(t * a + b) * 0.6 + Math.sin(t * a * 2.37 + b * 1.7) * 0.3 + Math.sin(t * a * 5.1 + b * 0.3) * 0.1;
  const hash = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // the stroke's phase: the downstroke in 42 % of the beat at an even pace; the upstroke leaving the bottom briskly and easing
  // into the top (its pace falls from 1.5 to 0.5 of its mean)
  const DOWN = 0.42;
  const phaseW = (ph) => { const u = (((ph / TAU) % 1) + 1) % 1, base = ph - u * TAU; if (u < DOWN) return base + (Math.PI * u) / DOWN; const s = (u - DOWN) / (1 - DOWN); return base + Math.PI + Math.PI * (1.5 * s - 0.5 * s * s); };
  M.wingPhase = phaseW;
  // the trims of a glide: every 2.5–4 s a half-beat (a small stroke) or a ruffle of the primaries, from the clock
  const trimAt = (t) => { const k = Math.floor(t / 3.2), x = t - k * 3.2 - 1.6 * hash(k + 3), kind = hash(k + 11) < 0.5 ? 0 : 1, half = x > 0 && x < 0.72 ? Math.sin((Math.PI * x) / 0.72) : 0;
    return kind === 0 ? { stroke: half * Math.sin((TAU * x) / 0.72), ruffle: 0 } : { stroke: 0, ruffle: x > 0 && x < 0.42 ? Math.sin((Math.PI * x) / 0.42) : 0 }; };
  // the gusts on each wing: a share of the glide's raise each side, and what the difference does to the body
  const gustRaise = (st, s) => { const t = st.t || 0, amp = sat(st.amp || 0), g = (st.gust || 0) * 7 + wob(t, 0.9, s * 1.1) * 4; return g * (1 - amp); };
  M.wingGlide = (w0, st = {}) => { const t = st.t || 0, amp = sat(st.amp || 0), d = (gustRaise(st, 1) - gustRaise(st, -1)) * 0.5, open = st.open ? 1 : 0;
    return { roll: open * -d * 0.6 * D2R, pitch: open * (1 - amp) * 1.5 * Math.sin(t * TAU * 0.4) * D2R }; };

  M.wingPose = (w0, st = {}) => { const w = W(w0), out = {}, open = !!st.open, tw = st.tw === undefined ? 99 : st.tw, amp = sat(st.amp || 0), t = st.t || 0, sp = st.speed || 0;
    const brake = sat(st.brake || 0), tuck = sat(st.tuck || 0), reach = sm(st.reach || 0), hold = sat(st.hold || 0), lt = st.landT || 0, bank = st.bank || 0, bankIn = st.bankIn === undefined ? bank : st.bankIn, F = featherList(w), nF = F.length, spK = sat(sp / 16);
    const ph = st.ph || 0, phw = phaseW(ph), up = Math.max(0, -Math.sin(phw)), down = Math.max(0, Math.sin(phw)), trim = trimAt(t), glideK = (1 - amp) * (open ? 1 : 0);
    const flare = Math.max(brake, reach * 0.55, hold);      // (reaching for the ground and just landed both look like a flare: wings forward, up, cupped)
    // on the ground, folded: the body's sink lifts and drops the folded wing (it lags the body), and each footfall rattles it
    const dip = st.dip || 0, rt = st.rattle === undefined ? 9 : st.rattle, rattle = 1.5 * Math.exp(-12 * rt) * Math.sin(25 * rt) * (st.foot || 1);
    for (const [S, s] of SIDES) { const n = (b) => `wing${S}_${b}`, inner = bank * s > 0 ? Math.min(1, Math.abs(bank) / 0.6) : 0, outer = bankIn * s < 0 ? Math.min(1, Math.abs(bankIn) / 0.6) : 0;
      // each arm bone's openness: opening root to tip (shoulder, elbow, wrist), closing elbow, wrist, shoulder
      const kArm = (d, dc) => (open ? armOpen(tw - d) : armClose(tw - dc, 0.42)), kSh = kArm(0, 0.1), kEl = kArm(0.04, 0), kWr = kArm(0.08, 0.04);
      // the arm, open: [sweep back°, raise°, pitch°] — folded: a Z along the back
      const g1 = gustRaise(st, s) + glideK * 8 * trim.stroke, wobble = hold * 4 * Math.exp(-6 * lt) * Math.sin(11 * lt) * s;
      const shO = [-4 + 14 * tuck - 14 * flare + 10 * inner + 6 * up * amp, w.dihedral + g1 + amp * 34 * Math.cos(phw) - 12 * inner + 8 * outer + 18 * brake + 10 * reach + 15 * hold + wobble, -8 * amp * down + 10 * amp * up + 22 * flare - 4 * inner + 3 * outer];
      const elO = [-6 - 30 * tuck - 22 * amp * up - 10 * flare, amp * 16 * Math.cos(phw - 0.35) + 1.5 * g1, 4 * amp * up];
      const wrO = [10 + 34 * tuck + 26 * amp * up - 6 * flare, amp * 16 * Math.cos(phw - 0.7) + 2 * g1 - 4 * flare + 8 * flare, 6 * flare];
      const bounce = [-60 * dip + rattle, 0];
      const FO = { sh: [FOLD.sh[0], FOLD.sh[1] + bounce[0], FOLD.sh[2]], el: [FOLD.el[0], FOLD.el[1] - bounce[0] * 0.3, FOLD.el[2]], wr: FOLD.wr }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
      const arm = { sh: mix(FO.sh, shO, kSh), el: mix(FO.el, elO, kEl), wr: mix(FO.wr, wrO, kWr) }, kBone = { sh: kSh, el: kEl, wr: kWr };
      // into the joint's own terms (the mirror for the left): [sweep about up, lift about forward, twist about the bone]
      for (const b of ['sh', 'el', 'wr']) { const q = arm[b]; out[n(b)] = [-s * q[0], -s * q[1], s * q[2], 0]; }
      // the feathers: each on its own spring, never folded before the bone it rides
      for (let j = 0; j < nF; j++) { const f = F[j], d = 0.1 + f.order * 0.018, dc = 0.02 + (nF - f.order) * 0.006, own = open ? snap((tw - d) * 0.9) : 1 - sm((tw - dc) / 0.3), kb = kBone[f.bone], k = open ? own : Math.max(own, sat(kb));
        const tipK = f.g === 'p' ? f.k : f.g === 's' ? 0.25 : 0.1, prim = f.g === 'p';
        // open: its fan angle — overlapped on the downstroke, spread (slotted) on the upstroke and in a flare, gathered in a dive
        const spread = 1 + (prim ? 0.25 * amp * up + 0.08 * glideK * trim.ruffle : 0.06 * amp * up) - 0.15 * amp * down + 0.22 * flare - 0.35 * tuck, fan = f.open * spread;
        // its twist on the spar: slotted open on the upstroke (the primaries), and the flutter of a vane in moving air (twice as
        // much on the last three primaries)
        const tipFl = prim && f.i >= w.feathers.prim - 3 ? 2 : 1, fl = (0.6 + 3.4 * tipK) * tipFl * (0.25 + spK) * (1 - 0.6 * amp) * wob(t, 7 + 9 * tipK + (j % 3), j * 1.93 + s), slot = prim ? 30 * amp * up * (0.4 + 0.6 * tipK) : f.g === 's' ? 8 * amp * up : 0;
        const twist = slot + fl + (prim ? 4 * inner * s : 0) + 10 * flare * tipK + (prim ? 6 * glideK * trim.ruffle * tipK : 0);
        // its bend: the outer primaries curl up under the load of a glide or a downstroke, a wave running out along them in a glide;
        // cupped (tips down) in a flare
        const wave = prim ? 5 * spK * tipK * glideK * Math.sin(9 * t - 0.45 * f.i + (s > 0 ? 0 : 1.3)) : 0;
        const bend = -(prim ? (3 + 9 * spK + 10 * amp * down) * tipK * tipK : 0) + 6 * flare * tipK + wave + 0.8 * wob(t, 3.1 + tipK, j) * spK;
        const fo = FOLD[f.g](f.k), r = f.g === 'p' ? rattle * 0.6 : 0;
        const o = [fan, twist, bend], c = [fo[0] + r, fo[1], fo[2] - 20 * dip], q = mix(c, o, k);
        out[n(f.g + f.i)] = [s * q[0], 0, s * q[1], q[2]]; } }
    return out; };

  // ── the flight: the walker's (80_player) and the gym's.  P is the flier: { x, y, z, yaw (0 north, + east), vx, vz, vy, air,
  // flying, fs (forward speed), energy, wings (the st above) }; inp = { fwd, side, flap, tuck } (−1…1, booleans).
  //   open(P, { speed, lift }) on the ground is a launch: 0.2 s gathering while the wings open (the body sinks, the arm is most of
  //     the way out at lift-off), then the legs push it up into the first downstroke, and the first two strokes beat by themselves;
  //     in the air the wings simply open.
  //   step(P, inp, dt, env) flies it: env = { ground(x, z, y) → y, pads: [{ frame(), rect, y, board(local) }], collide(x, z, r) →
  //     [x, z], radius, wind: [x, z], charge(P) → energy a second, beat (Hz), edge (m: the land's edge) }.  It returns 'landed'
  //     (with P.landing = { fs, vy, pad, hard }) on the frame it touches down, else null.
  //   Landing: time to contact under 0.8 s → the wings reach (spread, brake) and the legs reach for the ground; down, the speed
  //   runs out over two or three steps (P.runOut), the wings stay open 0.3 s, raised and balancing (wings.hold), then fold.
  const LAUNCH = 0.2;
  // the height, where it stands, of the platform it takes off from (P.launchOn: the ride it was on), or null
  const deckY = (P) => { const R = P.launchOn, F = R && R.frame && R.frame(); if (!F || !(Math.abs(F.y[1]) > 0.1)) return null; return F.p[1] + (R.local[1] - (P.x - F.p[0]) * F.y[0] - (P.z - F.p[2]) * F.y[2]) / F.y[1]; };
  M.flight = {
    open(P, o = {}) { const w = P.wings; w.open = true; w.tw = 0; w.fly = true; P.flying = true; P.launchOn = P.air ? null : P.ride || null;      /* (off a deck that moves: it gathers on the deck, not on the land under it) */ P.ride = null; P.hopT = undefined; P.prep = 0; w.reach = 0; w.hold = 0; w.landT = 0; w.amp = 0; w.brake = 0; w.tuck = 0; w.liftT = undefined; P.runOut = 0; w.bankOwn = 0; w.bankExt = 0; w.bankIn = 0; w.bank = 0; P.flyYaw = undefined; P.landing = null;
      const sp = LR.hyp(P.vx || 0, P.vz || 0); P.fs = Math.max(o.speed === undefined ? 4.5 : o.speed, sp);
      if (!P.air) { P.launch = 0; P.launchVy = o.lift === undefined ? 2.4 : o.lift; w.prep = 0; w.ph = 0; } else { P.launch = undefined; w.prep = 0; } },
    close(P) { const w = P.wings; w.open = false; w.tw = 0; w.fly = false; P.flying = false; P.launch = undefined; P.launchOn = null; w.prep = 0; const f = [Math.sin(P.yaw), -Math.cos(P.yaw)]; P.vx = f[0] * P.fs; P.vz = f[1] * P.fs; },
    // just down (80_player calls it every frame after a landing): the wings hold open, then fold
    after(P, dt) { const w = P.wings; if (w.fly || !(w.hold > 0) && !(w.landT < 0.31)) return; w.landT = (w.landT || 0) + dt; if (w.open && w.landT >= 0.3) { w.open = false; w.tw = 0; } w.hold = w.landT < 0.3 ? 1 : Math.max(0, 1 - (w.landT - 0.3) / 0.25); w.reach = Math.max(0, (w.reach || 0) - dt / 0.3); w.brake = Math.max(0, (w.brake || 0) - dt / 0.4); },
    step(P, inp, dt, env) { const w = P.wings, beat = env.beat || 1.4, f = () => [Math.sin(P.yaw), -Math.cos(P.yaw)];
      // the cine may turn the flier itself (P.yaw set from outside): that turn banks it as if asked for
      const ext = P.flyYaw === undefined ? 0 : LR.wrapPi(P.yaw - P.flyYaw) / Math.max(dt, 1e-4);
      if (P.launch !== undefined) {      // on the ground, gathering: the wings open and rise to the top of the first stroke, the body sinks
        P.launch += dt; const k = sat(P.launch / LAUNCH); w.prep = sm(k / 0.75); w.amp = sm(k); w.ph = 0;
        P.fs = Math.max(2.5, P.fs - 1.5 * dt); const d = f(); let nx = P.x + d[0] * P.fs * dt, nz = P.z + d[1] * P.fs * dt; if (env.collide) [nx, nz] = env.collide(nx, nz, env.radius || 0.34); P.x = nx; P.z = nz; P.y = deckY(P) ?? env.ground(P.x, P.z, P.y); P.vx = d[0] * P.fs; P.vz = d[1] * P.fs; P.air = false;
        if (P.launch >= LAUNCH) { P.launch = undefined; P.launchOn = null; P.air = true; P.vy = P.launchVy; w.liftT = 0; w.prep = 0; }
        P.flyYaw = P.yaw; return null; }
      const lift = w.liftT !== undefined; if (lift) w.liftT += dt;
      // the beat: Space held; the first two strokes after a launch beat by themselves; never inside a flare; it starts by lifting
      const auto = lift && w.liftT < 2 / beat - 0.05, flapIn = (inp.flap || auto) && P.energy > 0.02 && w.tw > 0.2 && w.reach < 0.3 && inp.fwd > -0.5;
      if (flapIn && w.amp < 0.05 && !auto) w.ph = Math.PI; w.amp = LR.damp(w.amp, flapIn ? 1 : 0, flapIn ? 6 : 2.5, dt); if (w.amp > 0.002) w.ph += TAU * beat * dt;
      const phw = phaseW(w.ph), down = Math.max(0, Math.sin(phw));
      // time to contact: what is under it (the ground, or a pad it is over), how soon at this sink → reach for it
      let gy = env.ground(P.x, P.z, P.y); for (const pd of env.pads || []) { const F = pd.frame && pd.frame(); if (!F) continue; const d = [P.x - F.p[0], P.y - F.p[1], P.z - F.p[2]], lx = d[0] * F.x[0] + d[1] * F.x[1] + d[2] * F.x[2], lz = d[0] * F.z[0] + d[1] * F.z[1] + d[2] * F.z[2], ly = d[0] * F.y[0] + d[1] * F.y[1] + d[2] * F.y[2], m = 1 + P.fs * 0.3, [x0, x1, z0, z1] = pd.rect;
        if (lx > x0 - m && lx < x1 + m && lz > z0 - m && lz < z1 + m && ly > pd.y - 1.5) gy = Math.max(gy, P.y - (ly - pd.y)); }
      const hgt = P.y - gy, ttc = P.vy < -0.05 ? hgt / -P.vy : 99, near = ((ttc < 0.9 && hgt < 3.5) || hgt < 1.2 || (w.reach > 0 && hgt < 2.5)) && P.vy < 0.4 && !auto;      /* (once reaching it keeps reaching: a flare that slows the sink must not take the legs back up) */
      w.reach = LR.clamp((w.reach || 0) + (near ? dt : -dt) / 0.55, 0, 1);
      const brakeIn = Math.max(inp.fwd < 0 ? -inp.fwd : 0, 0.6 * w.reach), dive = inp.fwd > 0 ? inp.fwd : 0, tuck = inp.tuck && !flapIn;
      w.brake = LR.damp(w.brake, brakeIn, 4, dt); w.tuck = LR.damp(w.tuck, Math.max(tuck ? 1 : 0, dive * 0.45), 4, dt);
      // banking leads the turn: the bank follows the stick, the turn follows the bank (a level turn: tan(bank) = v·ω / g)
      const own = LR.clamp((inp.side || 0) * 0.7, -0.85, 0.85); w.bankIn = LR.damp(w.bankIn || 0, own, 10, dt); w.bankOwn = LR.damp(w.bankOwn || 0, own, 5, dt);
      const s2 = LR.clamp(P.fs + (w.amp * (1.4 + 6 * down) + dive * 4.5 + w.tuck * 6 - w.brake * 7 - 0.012 * P.fs * P.fs * (1 - 0.6 * w.tuck)) * dt + 0.35 * dt, 2.5, 28); P.fs = s2;
      const yawRate = ((9.81 * Math.tan(w.bankOwn)) / Math.max(4, s2)) * 0.85 * (1 - 0.5 * w.brake); P.yaw += yawRate * dt;
      const bankExt = LR.clamp(Math.atan((ext * s2) / 9.81 / 0.85), -0.85, 0.85); w.bankExt = LR.damp(w.bankExt || 0, bankExt, 5, dt); w.bank = LR.clamp(w.bankOwn + w.bankExt, -0.85, 0.85); w.bankIn = LR.clamp(w.bankIn + w.bankExt, -0.85, 0.85);
      // the air: a sink that grows away from the best glide; each downstroke lifts (the body is pumped, not floated); a dive
      // trades height for speed; a flare bleeds the speed and softens the sink; below stalling speed it drops
      const sink = 0.85 + 0.011 * (s2 - 10) * (s2 - 10) + (s2 < 5 ? (5 - s2) * 1.1 : 0), vyT = (-sink - dive * 6 - w.tuck * 9) * (1 - 0.35 * w.brake) + w.amp * (4.4 + 4.0 * Math.sin(phw));      /* (a flare halves the sink while it bleeds the speed: a short event that ends on the ground, not a hover) */
      P.vy = LR.damp(P.vy, vyT, 4 - 2.6 * w.brake, dt);      /* (in a flare the sink is softened over half a second, not cut) */ if (lift && w.liftT < 1 / beat) P.vy += 20 * down * dt;      // (the first stroke off the ground)
      P.energy = LR.clamp(P.energy + (flapIn ? -0.1 * (P.thrift || 1) : 0.028 + (env.charge ? env.charge(P) : 0)) * dt, 0, 1);
      w.speed = s2; w.gust = Math.sin(w.t * 0.63) * 0.5 + Math.sin(w.t * 1.71 + 1.3) * 0.3;
      const d = f(), wind = env.wind || [0, 0]; let nx = P.x + (d[0] * s2 + (wind[0] || 0) * 0.6) * dt, nz = P.z + (d[1] * s2 + (wind[1] || 0) * 0.6) * dt, ny = P.y + P.vy * dt;
      if (env.collide && ny - env.ground(nx, nz, ny) < 3) [nx, nz] = env.collide(nx, nz, (env.radius || 0.34) * 1.6);
      const rr = LR.hyp(nx, nz), Rw = env.edge || 1e9; if (rr > Rw) { nx *= Rw / rr; nz *= Rw / rr; P.yaw += 2.2 * dt; }      /* (flying, out to the land's edge) */
      const yWas = P.y; P.x = nx; P.z = nz; P.y = Math.min(ny, 900); P.vx = d[0] * s2; P.vz = d[1] * s2; P.air = true; P.flyYaw = P.yaw;
      // down: on a platform that can be landed on, or on the ground
      let hit = null; for (const pd of env.pads || []) { const F = pd.frame && pd.frame(); if (!F) continue; const q = [P.x - F.p[0], P.y - F.p[1], P.z - F.p[2]], lx = q[0] * F.x[0] + q[1] * F.x[1] + q[2] * F.x[2], ly = q[0] * F.y[0] + q[1] * F.y[1] + q[2] * F.y[2], lz = q[0] * F.z[0] + q[1] * F.z[1] + q[2] * F.z[2];
        const [x0, x1, z0, z1] = pd.rect; if (lx > x0 && lx < x1 && lz > z0 && lz < z1 && ly - pd.y < 0.1 + Math.max(0, yWas - P.y) && ly - pd.y > -1.2 - Math.max(0, yWas - P.y) && P.vy < 0.5) { hit = { pd, local: [lx, pd.y, lz] }; break; } }
      const g = env.ground(P.x, P.z, Math.max(yWas, P.y));      /* (measured from where it was: a fast dive does not step through a deck between two frames) */ if (!hit && P.y <= g) { P.y = g; hit = { pd: null }; }
      if (!hit) return null;
      // touchdown: the run-out is two or three steps, the wings hold open, the knees take it
      P.landing = { fs: s2, vy: P.vy, pad: hit.pd, local: hit.local, hard: P.vy < -6.5 || s2 > 15, n: (P.landing ? P.landing.n : 0) + 1 };
      w.fly = false; P.flying = false; P.air = false; w.landT = 0; w.hold = 1; w.liftT = undefined; const k = Math.min(6.5, s2 * 0.7); P.vx = d[0] * k; P.vz = d[1] * k; P.vy = 0; P.runOut = 1.0; P.flyYaw = undefined;
      return 'landed'; } };

  // ── the exercise the gym judges: open on the ground, glide, beat, bank both ways, flare, dive, reach for the ground, land
  // (hold, close), folded on a walking body — at 24 frames a second, the wind blowing.  Numbers: the joints' ranges, feathers
  // crossing in the fan, the most any vane turns in a frame outside the opening snap, whether it breathes gliding, the
  // downstroke's share of a beat, the lift before the first beat, how far the folded wing's tips are from the body, how high a
  // folded vane stands off the back and how far its plane tilts from the body's (a fold lies flat; it is not a crest) ──
  // (the top of the back, body frame, x → y: the shell, the roll on it, the boom; a folded vane's tip may stand ≤ 0.15 m over it)
  const BACK = [[0.5, 0.18], [0.2, 0.31], [-0.2, 0.31], [-0.34, 0.33], [-0.5, 0.24], [-0.92, 0.17], [-1.4, 0.1]];
  const backY = (x) => { for (let i = 0; i < BACK.length - 1; i++) { const a = BACK[i], b = BACK[i + 1]; if (x <= a[0] && x >= b[0]) return a[1] + ((b[1] - a[1]) * (a[0] - x)) / (a[0] - b[0]); } return x > BACK[0][0] ? BACK[0][1] : BACK[BACK.length - 1][1]; };
  M.wingBack = backY;
  M.wingFoldShape = (u, extras) => { const w = W(u.K.spec.wings), F = featherList(w), c = Object.assign({}, u.kin.restCmd(), { extras }), Wd = u.kin.pose(c, null, 0).W, B = Wd.body; let high = -1e9, tilt = 0, tip = 0, highAt = '';
    for (const [S] of SIDES) for (const f of F) { const fr = Wd[`wing${S}_${f.g}${f.i}`], e = M.apply(fr, [-0.025 - f.len, 0, 0]), l = M.local(B, e), ny = M.local(B, [B.p[0] + fr.y[0], B.p[1] + fr.y[1], B.p[2] + fr.y[2]]), over = l[1] - backY(l[0]);
      if (over > high) { high = over; highAt = `${S}_${f.g}${f.i}`; } tilt = Math.max(tilt, Math.acos(Math.min(1, Math.abs(ny[1]))) / D2R); tip = Math.max(tip, LR.hyp(l[0], l[1], l[2])); }
    return { high, highAt, tilt, tip }; };
  M.wingExercise = (u) => { const w = W(u.K.spec.wings), dt = 1 / 24, A = { wings: true, unit: u.name, frames: 0, turn: 0, turnOpen: 0, cross: 0, breath: 0, downShare: 0, anticipation: 0, foldTip: 0, foldHigh: -1, foldTilt: 0, span: 0, range: { shRaise: [1e9, -1e9], elSweep: [1e9, -1e9], wrSweep: [1e9, -1e9] } };
    const seg = [[0, 1.6, 'open'], [1.6, 3.4, 'glide'], [3.4, 6.6, 'beat'], [6.6, 8, 'bankL'], [8, 9.4, 'bankR'], [9.4, 10.4, 'flare'], [10.4, 11.4, 'dive'], [11.4, 12.4, 'reach'], [12.4, 12.7, 'hold'], [12.7, 13.5, 'close'], [13.5, 15, 'folded']];
    const state = (t) => { const s = seg.find((q) => t >= q[0] && t < q[1]) || seg[seg.length - 1], open = t < 12.7, tw = open ? t : t - 12.7;
      const ampK = t >= 3.4 && t < 7.4 ? sm((t - 3.4) / 0.6) * (1 - sm((t - 6.3) / 1.0)) : 0, ph = Math.PI + TAU * (w.beat || 1.4) * Math.max(0, t - 3.4);      /* (a beat dies away over a second; it is not cut) */      // (a beat starts at the bottom of its arc going up: the wings lift first)
      const bank = -0.5 * sm((t - 6.6) / 0.5) + 1.0 * sm((t - 7.8) / 0.6) - 0.5 * sm((t - 9.1) / 0.4), bankIn = -0.5 * sm((t - 6.5) / 0.35) + 1.0 * sm((t - 7.7) / 0.45) - 0.5 * sm((t - 9.0) / 0.3);
      const reach = sm((t - 11.6) / 0.35) * (1 - sm((t - 12.4) / 0.3)), hold = t >= 12.4 ? (t < 12.7 ? 1 : Math.max(0, 1 - (t - 12.7) / 0.25)) : 0, rattle = t >= 13.5 ? (t - 13.5) % 0.49 : 9;
      return { open, tw, amp: ampK, ph, bank, bankIn, brake: sm((t - 9.4) / 0.3) * (1 - sm((t - 10.2) / 0.4)) + 0.6 * reach, tuck: sm((t - 10.4) / 0.4) * (1 - sm((t - 11.4) / 0.5)), reach, hold, landT: Math.max(0, t - 12.4),      /* (every change eased: what is judged is the wing, not the cut) */
        speed: s[2] === 'open' ? 0 : s[2] === 'dive' ? 20 : 11, gust: Math.sin(t * 0.7) * 0.6, t, seg: s[2], dip: t >= 13.5 ? 0.04 * Math.max(0, Math.sin((t - 13.5) * TAU * 2.04)) : 0, rattle, foot: Math.floor((t - 13.5) / 0.49) % 2 ? -1 : 1 }; };
    let prev = null, glideT = [], beatRaise = [], firstBeat = null; const cmd0 = u.kin.restCmd();
    for (let t = 0; t < 15; t += dt) { const st = state(t), q = M.wingPose(w, st); A.frames++;
      if (prev) for (const k in q) { const a = q[k], b = prev[k]; let m = 0; for (let i = 0; i < 4; i++) m = Math.max(m, Math.abs((a[i] || 0) - (b[i] || 0))); if (st.seg === 'open' || st.seg === 'close') A.turnOpen = Math.max(A.turnOpen, m); else if (m > A.turn) { A.turn = m; A.turnAt = `${k} at ${t.toFixed(2)} s (${st.seg})`; } }
      prev = q; const R = (b) => q[`wingR_${b}`];
      A.range.shRaise[0] = Math.min(A.range.shRaise[0], -R('sh')[1]); A.range.shRaise[1] = Math.max(A.range.shRaise[1], -R('sh')[1]);
      A.range.elSweep[0] = Math.min(A.range.elSweep[0], -R('el')[0]); A.range.elSweep[1] = Math.max(A.range.elSweep[1], -R('el')[0]); A.range.wrSweep[0] = Math.min(A.range.wrSweep[0], -R('wr')[0]); A.range.wrSweep[1] = Math.max(A.range.wrSweep[1], -R('wr')[0]);
      // the fan, open: each primary at least as far out as the one inside it (no vane crosses its neighbour)
      if (st.open && st.tw > 0.9) for (let i = 1; i < w.feathers.prim; i++) A.cross = Math.max(A.cross, R('p' + (i - 1))[0] - R('p' + i)[0]);
      if (st.seg === 'glide' && t > 1.8) glideT.push(R('p' + (w.feathers.prim - 1))[2]);
      if (st.seg === 'beat' && t > 4.1 && t < 6.2) beatRaise.push(-R('sh')[1]);
      if (st.seg === 'beat' && firstBeat === null) firstBeat = []; if (st.seg === 'beat' && t < 3.75) firstBeat.push(-R('sh')[1]);
      if (st.seg === 'folded') { const sh = M.wingFoldShape(u, q); A.foldHigh = Math.max(A.foldHigh, sh.high); if (sh.high >= A.foldHigh) A.foldHighAt = sh.highAt; A.foldTip = Math.max(A.foldTip, sh.tip); }
      if (st.seg === 'glide' && t > 2) { const c = Object.assign({}, cmd0, { extras: q }), W2 = u.kin.pose(c, null, 0).W, B = W2.body;
        for (const [S] of SIDES) for (const f of [`wing${S}_p${w.feathers.prim - 1}`, `wing${S}_wr`]) { const p = W2[f].p; A.span = Math.max(A.span, Math.abs(p[2] - B.p[2]) + (f.includes('_p') ? w.len.prim[1] * 0.7 : 0)); } } }
    { const sh = M.wingFoldShape(u, M.wingPose(w, { open: false, tw: 99 })); A.foldTilt = sh.tilt; }      // (the fold at rest: how far its vanes tilt from the back)
    const mean = glideT.reduce((a, b) => a + b, 0) / Math.max(1, glideT.length); A.breath = Math.sqrt(glideT.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, glideT.length));
    let dn = 0; for (let i = 1; i < beatRaise.length; i++) if (beatRaise[i] < beatRaise[i - 1]) dn++; A.downShare = dn / Math.max(1, beatRaise.length - 1);
    A.anticipation = firstBeat && firstBeat.length > 2 ? Math.max(...firstBeat) - firstBeat[0] : 0;
    return A; };

  // ── what the vanes are made of: old painted steel, chipped and rusting (the vertex tint carries the paint's colour) ──
  if (!LR.GYM && LR.mat && LR.mat.define) LR.mat.define('vanesteel', { metal: 0.4, tile: 0.7, bump: 0.004, por: 0.3, stick: 0.5, moss: 0.04, glsl: `
void surf(vec2 uv, out vec3 col, out float h, out float rough, out float metal){
  // (an old machine's vanes: matte, chalky paint, pressed with slanting ribs a finger apart like a feather's barbs; chipped small
  // and seldom, rust in the chips and in thin runs.  Chips a hand wide over half of a vane made the folded wing camouflage: from
  // behind no feather's edge could be told from the edge of a stain)
  float grain = pn2(uv, vec2(3., 160.)) * 0.6 + pn2(uv + 0.31, vec2(6., 420.)) * 0.4, big = fbm(uv, 2., 3), n = fbm(uv + 0.4, 6., 4), fine = fbmv(uv, 60., 3);
  float chip = smoothstep(0.62, 0.68, n * 0.25 + fbm(uv + 0.7, 26., 4) * 0.75 + (big - 0.5) * 0.35);
  float rb = fract(uv.x * 22.0 + uv.y * 30.0), rib = smoothstep(0.0, 0.3, rb) * (1.0 - smoothstep(0.72, 1.0, rb));
  float rust = smoothstep(0.55, 0.85, fbm(uv + 1.3, 9., 4)) * (0.1 + 0.9 * chip);
  float run = smoothstep(0.5, 0.9, fbm(vec2(uv.x * 14.0, uv.y * 1.4) + 0.2, 4., 4)) * smoothstep(0.35, 0.7, big);
  float scr = smoothstep(0.88, 0.97, pn2(uv + 0.71, vec2(2., 90.))) * smoothstep(0.35, 0.7, fbm(uv + 0.2, 3., 3));
  h = 0.5 + rib * 0.16 - chip * 0.1 + (grain - 0.5) * 0.04 - scr * 0.06;
  vec3 paint = vec3(0.86 + 0.14 * big) * (1.0 - 0.16 * run) * (0.94 + 0.06 * grain) * (0.8 + 0.2 * rib), steel = S(0.36, 0.36, 0.37) * (0.85 + 0.3 * grain), rc = mix(S(0.58, 0.32, 0.17), S(0.34, 0.18, 0.1), fine) * 1.25;
  col = mix(paint, steel, max(chip, scr * 0.8)); col = mix(col, rc, rust * 0.85); col = mix(col, col * S(0.62, 0.42, 0.28) * 1.5, run * (1.0 - chip) * 0.28);
  rough = mix(0.74 + 0.1 * n, 0.6, chip); rough = mix(rough, 0.92, rust); metal = max(chip, scr) * (1.0 - rust) * 0.75;
}` });

  // ── the parts: a casing on each arm bone, a knuckle at every joint, and every feather a steel vane — a tapered blade (its
  // leading web a third of its width, the trailing two thirds) with a polished spar standing a little proud down it, a darker
  // hardened leading edge, a hinge at its root, rivets along the spar, temper colours from root to tip and, on the primaries, an
  // amber tip; the outer four primaries notched (emarginated) so the tip opens into slots when it spreads.  Built in each bone's
  // rest frame (the arm straight out, every feather pointing back) ──
  if (M.Kit) M.Kit.prototype.wings = function (w0) { const k = this, w = W(w0), A = w.arm, F = featherList(w), sides = k.n(10), np = w.feathers.prim;
    const def = { vane: ['vanesteel', '#d4d8dc'], vaneDark: ['vanesteel', '#80868c'], vaneEdge: ['vanesteel', '#4a4f55'], covert: ['vanesteel', '#a4a9ae'], spar: ['chrome', '#b8bcc2'] };
    for (const r in def) if (!k.pal[r]) k.pal[r] = def[r];
    // the temper colours along a vane (a multiplier on its tint): blued steel at the root, bright in the middle, straw toward the tip
    const temper = (u2) => { const a = [0.97, 0.97, 0.98], b = [1, 1, 1], c = [1.02, 0.99, 0.95], e = u2 < 0.5 ? sm(u2 / 0.5) : sm((u2 - 0.5) / 0.5); return u2 < 0.5 ? a.map((v, i) => v + (b[i] - v) * e) : b.map((v, i) => v + (c[i] - v) * e); };
    let uv0 = [0, 0]; const tinted = (role, m) => { k.mat(role, { uo: uv0[0], vo: uv0[1] }); const t0 = k.g.tint; k.g.tint = t0.map((v, i) => Math.round(Math.min(255, v * m[i]))); };
    for (const [S, s] of SIDES) { const n = (b) => `wing${S}_${b}`;
      const arm = (b, L, r0, r1) => k.bone(n(b), (g) => { k.mat('dark'); g.cyl(0, -0.045, 0, r0 * 1.3, r0 * 1.3, 0.09, { sides }); g.tube([[0, 0, 0], [0, 0, L * s]], [r0 * 0.55, r0 * 0.5], { sides: k.n(8), caps: true });
        k.mat('shell'); g.beam([0.03, 0.004, s * 0.04], [0.02, 0.004, s * (L - 0.03)], r0 * 1.7, r0 * 1.1, { caps: true }); k.mat('frame'); g.beam([-0.035, -0.01, s * 0.06], [-0.03, -0.01, s * (L - 0.05)], r0 * 0.7, r0 * 0.6, {});
        if (k.mid) { k.mat('accent'); g.beam([0.032, 0.025, s * (L * 0.3)], [0.03, 0.025, s * (L * 0.55)], r0 * 1.72, 0.012, {}); k.mat('steel'); g.tube([[-0.01, 0.03, s * 0.05], [-0.01, 0.034, s * (L * 0.85)]], 0.009, { sides: 5 }); } });
      arm('sh', A[0], 0.034, 0.03); arm('el', A[1], 0.028, 0.024); arm('wr', A[2], 0.022, 0.018);
      for (const f of F) k.bone(n(f.g + f.i), (g) => { uv0 = [hash(f.order * 3.1 + s), hash(f.order * 7.7 + s * 2)]; const kp = f.g === 'p' ? f.k : 0, L = f.len, c = w.chord * (f.g === 'p' ? 1.0 - 0.22 * kp : f.g === 't' ? 1.08 : 1.04), t = 0.0055, outer = f.g === 'p' && f.i >= np - 4, edge = 0.008;
          // the vane: back along −x from its root, the trailing web (+z s, toward the wing's tip) wider than the leading, a rounded
          // end; the outer four primaries' webs step in past the middle (a bird's notched primaries: the slots at a wingtip)
          const seg2 = 10, pts = []; for (let i = 0; i <= seg2; i++) { const u2 = i / seg2, x = -0.025 - u2 * L, end = u2 < 0.1 ? 0.5 + 5 * u2 : u2 < 0.8 ? 1 : Math.sqrt(Math.max(0, 1 - Math.pow((u2 - 0.8) / 0.2, 2)) * 0.92 + 0.08 * (1 - u2));
            const na = outer ? 1 - 0.55 * sm((u2 - 0.48) / 0.1) : 1, nb = outer ? 1 - 0.28 * sm((u2 - 0.55) / 0.12) : 1, wd = c * end; pts.push([x, wd * 0.3 * na, wd * 0.7 * nb, u2]); }
          const tone = f.g === 'p' && f.i % 3 === 1 ? 'vaneDark' : f.g === 's' && f.i % 2 ? 'vaneDark' : 'vane';
          for (let i = 0; i < seg2; i++) { const [x0, a0, b0, u0] = pts[i], [x1, a1, b1, u1] = pts[i + 1], dy0 = -0.01 * u0 * u0, dy1 = -0.01 * u1 * u1, e0 = Math.min(edge, a0 * 0.9), e1 = Math.min(edge, a1 * 0.9);      /* (a slight camber: the vane curves down toward its end) */
            const tipAcc = f.g === 'p' && k.mid && u0 >= 0.8 - 1e-6;      // the amber tip: the outer fifth of every primary, both faces
            if (tipAcc) k.mat('accent'); else tinted(tone, temper((u0 + u1) / 2));
            for (const y of [t, -t]) g.poly([[x0, y + dy0, (-a0 + e0) * s], [x1, y + dy1, (-a1 + e1) * s], [x1, y + dy1, b1 * s], [x0, y + dy0, b0 * s]], { hint: [0, y > 0 ? 1 : -1, 0], u: [1, 0, 0] });
            g.poly([[x0, t + dy0, b0 * s], [x1, t + dy1, b1 * s], [x1, -t + dy1, b1 * s], [x0, -t + dy0, b0 * s]], { hint: [0, 0, s] });
            // the trailing edge, rubbed bright by the feather that lies on it: what draws each vane apart from the next when they are folded
            if (k.mid && !tipAcc) { const w0 = Math.min(0.007, b0 * 0.3), w1 = Math.min(0.007, b1 * 0.3), up = t + 0.0008; k.mat('steel'); g.poly([[x0, up + dy0, (b0 - w0) * s], [x1, up + dy1, (b1 - w1) * s], [x1, up + dy1, b1 * s], [x0, up + dy0, b0 * s]], { hint: [0, 1, 0], u: [1, 0, 0] }); }
            // the hardened leading edge: a darker strip, rounded over the front
            k.mat('vaneEdge', { uo: uv0[0], vo: uv0[1] }); for (const y of [t, -t]) g.poly([[x0, y + dy0, -a0 * s], [x1, y + dy1, -a1 * s], [x1, y + dy1, (-a1 + e1) * s], [x0, y + dy0, (-a0 + e0) * s]], { hint: [0, y > 0 ? 1 : -1, 0], u: [1, 0, 0] });
            g.poly([[x0, t + dy0, -a0 * s], [x1, t + dy1, -a1 * s], [x1, -t + dy1, -a1 * s], [x0, -t + dy0, -a0 * s]], { hint: [0, 0, -s] }); }
          // the spar standing proud down the middle, polished; its hinge at the root; a row of rivets
          k.mat('spar'); g.tube([[0, t + 0.003, 0], [-0.025 - L * 0.6, t + 0.0025 - 0.01 * 0.36, 0], [-0.025 - L * 0.93, t + 0.0015 - 0.01 * 0.86, 0]], [0.006, 0.0045, 0.0028], { sides: 5, caps: true });
          k.mat('dark'); g.cyl(0, -0.013, 0, 0.017, 0.017, 0.026, { sides: k.n(8) });
          if (k.fine) k.rivets([-0.05, t + 0.002, 0.016 * s], [-0.025 - L * 0.7, t - 0.004, 0.016 * s], 6, 0.0045, [0, 1, 0]); });
      // the coverts: short steel plates in two rows over the feathers' roots, along the arm, a step darker than the vanes
      const covert = (b, L, n2, len, row) => k.bone(n(b), (g) => { uv0 = [hash(row * 5 + L * 9), hash(row + L * 3)]; tinted('covert', row ? [0.86, 0.88, 0.92] : [1, 1, 1]); for (let i = 0; i < n2; i++) { const z = s * (0.03 + (L - 0.05) * (i + 0.5) / n2), wz = (L / n2) * 0.62, y = 0.03 + 0.012 * row, x0 = -0.02 - 0.03 * row, x1 = x0 - len * (0.85 + 0.15 * Math.sin(i * 1.7));
          g.poly([[x0, y, z - wz * s], [x1, y - 0.01, z - wz * 0.7 * s], [x1 - 0.03, y - 0.012, z + wz * 0.2 * s], [x0, y, z + wz * s]], { hint: [0, 1, 0], u: [1, 0, 0] }); g.poly([[x0, y - 0.006, z + wz * s], [x1 - 0.03, y - 0.018, z + wz * 0.2 * s], [x1, y - 0.016, z - wz * 0.7 * s], [x0, y - 0.006, z - wz * s]], { hint: [0, -1, 0], u: [1, 0, 0] }); } });
      covert('sh', A[0], 4, 0.2, 0); covert('sh', A[0], 4, 0.11, 1); covert('el', A[1], 6, 0.2, 0); covert('el', A[1], 6, 0.11, 1); covert('wr', A[2], 5, 0.17, 0); covert('wr', A[2], 4, 0.09, 1); }
    return k; };
}
