// machine-wilds · gym.mjs — the machines of a realm walked across its land in Node, without a browser: the footfalls are
// planned on the real height function, every unit is sampled over a whole lap, and the numbers a body must keep are printed
// (and fail the run).  Seconds, not minutes — run it after every change to a machine, a way or the land under one.
//   node <skill>/scripts/gym.mjs <realm-dir>                    numbers for every unit; exit 1 if a rule is broken
//   node <skill>/scripts/gym.mjs <realm-dir> --sheet            + out/gym.png: each unit from the side along its way (the
//                                                                 land's real profile under its feet), stills at 8 moments
//   node <skill>/scripts/gym.mjs <realm-dir> --course           the test course instead of the realm's land: a ramp, a step,
//                                                                 a side slope, a ditch and a mound, each kind walked over them
//   node <skill>/scripts/gym.mjs <realm-dir> --search [n]      machines sent off their rounds to n places each (48_mech_search): every
//                                                                 detour they accept is measured in full, and at both changes the
//                                                                 pose must be the same to a millimetre
//   node <skill>/scripts/gym.mjs <realm-dir> --json             the numbers as JSON (check.mjs reads this)
// The realm's sources are loaded with the engine's numbers-only parts (00_core, 35_terrain, 48_mech*); a realm sets
// LR.gym = () => { …build the land, define the machines, the ways and the units… } (see references/MACHINES.md).
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), skill = resolve(here, '..');
const args = process.argv.slice(2), has = (k) => args.includes('--' + k);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] !== undefined && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');

// the limits a machine must keep (references/MACHINES.md says why each number is what it is)
export const LIMITS = { clamp: 0.002, slip: 0.004, gap: 0.03, sole: 0.5, tiltOver: 4, bendFlip: 0, foldMax: 165, bodyAcc: 1.6, bodyAccLight: 2.8, kneeLow: 0.05, swingLow: -0.02, overlapMin: 0.15, belly: 0.5, loop: 0.02, determinism: 1e-9, avatarAcc: 16, avatarRunAcc: 26, runKick: 0.2, runBack: 0.4, flyClear: 26, bankMax: 58, flyPitch: 24, flyLoad: 1.9, wing: 62, fixShare: 0.02, idleBreath: 0.02, idleSlip: 0.004, anticipation: 0.04, recovery: 0.03, footTurn: 15, wingTurn: 18, wingSnap: 40, foldHigh: 0.15, foldTilt: 15, footJump: 0.22, bodyTurn: 8, landGive: 0.04, launchGather: 0.1,
  driftClear: 120, driftBank: 6, driftPitch: 5, driftYawRate: 2.5, driftCrab: 12, driftHeave: 0.4, driftTilt: 0.8, driftSpeed: [2, 4], driftSpin: 30, followJump: 0.3, followDrop: 6, followLow: 0.15 };

export function load(realmDir, { course = false } = {}) {
  const noop = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : noop()), apply: () => noop(), construct: () => noop() });
  // the sources run as one function with everything they name passed in (a vm context would look every `Math` up the slow way)
  const env = { location: { search: '' }, document: { querySelector: () => null, getElementById: () => null }, window: {}, THREE: noop(), REALM_ASSETS: null, REALM_META: {} };
  // (in the order the page reads them, by name: in another, a file that wraps what a later one sets works here and not there)
  const lib = ['00_core.js', '35_terrain.js', '48_mech.js', '48_mech_avatar.js', '48_mech_fly.js', '48_mech_fly_drift.js', '48_mech_follow.js', '48_mech_gait.js', '48_mech_search.js', '48_mech_wings.js'].map((f) => readFileSync(join(skill, 'lib', f), 'utf8'));
  const srcDir = join(realmDir, 'src'), src = existsSync(srcDir) ? readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort().map((f) => `\n// ── src/${f} ──\n` + readFileSync(join(srcDir, f), 'utf8')) : [];
  // everything the numbers do not need is a stand-in that swallows any call (water, plants, buildings, the renderer)
  const stubs = `
    const __noop = ${noop.toString()};
    for (const k of ['U','gpu','render','mat','water','arch','props','flora','grass','models','atlas','sky','wx','fx','audio','player','hud','chunk']) if (!LR[k]) LR[k] = __noop();
    LR.world = { solids: [], floors: [], lights: [], sounds: [], places: [], smokers: [], fires: [], add: () => null, solidBox(x, z, hx, hz, yaw = 0, o = {}) { this.solids.push(Object.assign({ x, z, hx, hz, yaw, c: Math.cos(yaw), s: Math.sin(yaw) }, o)); }, solidCircle(x, z, r, o = {}) { this.solids.push(Object.assign({ x, z, r }, o)); }, light() {}, stats: {} };
    LR.water = { levelAt: () => -1e9, stream() {}, pond() {} };
    LR.start = (cfg) => { LR.cfg = cfg; }; LR.GYM = true;`, after = `LR.land.paint = () => {}; LR.land.patch = () => {}; { const road = LR.land.road; LR.land.road = (p, w, o = {}) => { if (o.ease !== false) road(p, w, Object.assign({}, o, { gymEase: true })); }; } LR.land.apron = () => {}; LR.land.border = () => {};`;
  const COURSE = `
    // the test course: an oval whose long straight carries a ramp up (14°), a level top, a drop of 1.2 m, a side slope (12°),
    // a ditch, a mound and a ramp down; the way back is level.  One kind at a time, with a halt for each of its first two moves.
    LR.gymCourse = (kind) => { const M = LR.mech, sm = LR.sm; M.units.length = 0; for (const k in M.routes) delete M.routes[k]; LR.world.solids.length = 0;
      // (a kind that rides lower than 3 m meets the drop, the ditch, the mound and the roughness in its own measure — ride / 3.6 of them (a drop a third of its ride): a
      // woodlouse is not asked down a step taller than its legs.  The ramps and the side slope are angles: they stay.)
      const kS = Math.min(1, (M.kinds[kind].spec.ride || 3.6) / 3.6), wS = Math.max(kS, 0.4);
      const prof = (x) => 8 * sm(-110, -78, x) - 1.2 * kS * sm(-39, -38, x) - 2.6 * kS * Math.exp(-(((x - 46) / (5 * wS)) ** 2)) + 2.2 * kS * Math.exp(-(((x - 76) / (6 * wS)) ** 2)) - (8 - 1.2 * kS) * sm(96, 126, x);
      const side = (x) => sm(-22, -8, x) * sm(32, 18, x) * 0.21;
      LR.land.create({ height: (x, z) => (prof(x) + side(x) * z) * sm(60, 30, Math.abs(z)) + (LR.fbm((x * 0.2) / wS, (z * 0.2) / wS, 3) - 0.5) * 0.25 * kS, half: 256, res: 0.5 });
      const way = []; for (let x = -140; x <= 140; x += 28) way.push([x, 0]); way.push([165, 35], [150, 80]); for (let x = 120; x >= -120; x -= 40) way.push([x, 110]); way.push([-150, 80], [-165, 35]);
      M.route('course', way, { width: 0 }); const mv = Object.keys(M.kinds[kind].spec.moves || {});
      return M.spawn(kind, { route: 'course', name: kind, halts: [{ at: 0.86, hold: 10, move: mv[0] }, ...(mv[1] ? [{ at: 0.66, hold: 10, move: mv[1] }] : [])] }); };`;
  const code = [lib[0], stubs, lib[1], after, ...lib.slice(2), ...src, COURSE, '\nreturn LR;'].join('\n');
  return new Function(...Object.keys(env), code)(...Object.values(env));

}

export function judge(A, lim = LIMITS) {
  const bad = [], f = (ok, msg) => { if (!ok) bad.push(msg); };
  if (A.wings) {   // a machine's wings, through their exercise (open · glide · beat · bank · flare · dive · close), at 24 frames a second
    const r = A.range; f(r.shRaise[0] >= -40 && r.shRaise[1] <= 78, `wings: the shoulder raises ${r.shRaise[0].toFixed(0)}…${r.shRaise[1].toFixed(0)}° (past −40…78° it is out of its socket)`);
    f(r.elSweep[0] >= -175 && r.elSweep[1] <= 60, `wings: the elbow sweeps ${r.elSweep[0].toFixed(0)}…${r.elSweep[1].toFixed(0)}°`); f(r.wrSweep[0] >= -20 && r.wrSweep[1] <= 175, `wings: the wrist sweeps ${r.wrSweep[0].toFixed(0)}…${r.wrSweep[1].toFixed(0)}°`);
    f(A.cross <= 0.5, `wings: a primary crosses the one inside it by ${A.cross.toFixed(1)}° in the open fan`);
    f(A.turn <= lim.wingTurn, `wings: a joint or vane turns ${A.turn.toFixed(1)}° in one frame (past ${lim.wingTurn}° it snaps; only the opening may)`); f(A.turnOpen <= lim.wingSnap, `wings: the opening throws a vane ${A.turnOpen.toFixed(1)}° in a frame (past ${lim.wingSnap}° it teleports)`);
    f(A.breath >= 0.4, `wings: gliding, the tip feathers do not move (${A.breath.toFixed(2)}° of flutter): a vane in moving air is never still`);
    f(A.downShare > 0.3 && A.downShare < 0.5, `wings: the downstroke takes ${(A.downShare * 100).toFixed(0)} % of a beat (it should be the quicker half: 30–50 %)`);
    f(A.anticipation >= 4, `wings: the first beat does not lift the wings first (${A.anticipation.toFixed(1)}°)`);
    f(A.foldTip <= 1.35, `wings: folded, a tip is ${A.foldTip.toFixed(2)} m from the body (it should lie along the back)`); f(A.span >= 1.4, `wings: open, a wing reaches only ${A.span.toFixed(2)} m out`);
    f(A.foldHigh <= lim.foldHigh, `wings: folded, a vane tip (${A.foldHighAt}) stands ${A.foldHigh.toFixed(2)} m over the back (past ${lim.foldHigh} m it is a crest, not a fold)`); f(A.foldTilt <= lim.foldTilt, `wings: folded, a vane tilts ${A.foldTilt.toFixed(0)}° off the back (past ${lim.foldTilt}° the fold is a fan standing up)`);
    return bad; }
  if (A.flightEx) {   // the walker's flight, through its exercise (run · launch · climb · glide · bank · dive · flare · land · fold), at 24 frames a second
    f(A.clamp <= lim.clamp, `flight: a leg was asked for ${(A.clamp * 1000).toFixed(0)} mm more than it has on the ground`); f(A.slip <= lim.slip, `flight: a planted foot slid ${(A.slip * 1000).toFixed(1)} mm (the launch or the run-out)`);
    f(A.bendFlip <= lim.bendFlip, `flight: a leg joint went to the wrong side in ${A.bendFlip} sample(s)`); f(A.overlapMin >= lim.overlapMin, `flight: only ${(A.overlapMin * 100).toFixed(0)} % of a rod stays in its barrel (${A.overlapAt})`);
    f(A.footJump <= lim.footJump, `flight: a foot jumps ${A.footJump.toFixed(2)} m against the body in one frame at ${A.footJumpAt} s (past ${lim.footJump} m it teleports: blend the leg poses)`); f(A.footTurn <= lim.footTurn, `flight: a sole turns ${A.footTurn.toFixed(1)}° in one frame at ${A.footTurnAt} s`);
    f(A.pitchTurn <= lim.bodyTurn, `flight: the body pitches ${A.pitchTurn.toFixed(1)}° in one frame at ${A.pitchTurnAt} s (past ${lim.bodyTurn}° it snaps)`); f(A.wingTurn <= lim.wingTurn, `flight: a wing joint turns ${A.wingTurn.toFixed(1)}° in one frame (${A.wingTurnAt})`); f(A.wingSnap <= lim.wingSnap, `flight: opening or closing throws a vane ${A.wingSnap.toFixed(1)}° in a frame`);
    f(A.gather >= lim.launchGather, `flight: it takes off without gathering (${(A.gather * 100).toFixed(0)} cm)`); f(A.give >= lim.landGive, `flight: it lands like a statue (${(A.give * 100).toFixed(0)} cm of give after the feet touch)`);
    f(A.reachAtDown >= 0.8, `flight: it touches down with its legs still trailing (reach ${(A.reachAtDown * 100).toFixed(0)} %)`); f(A.runSteps >= 1, 'flight: the landing speed is not run out in steps'); f(A.climb >= 4, `flight: beating, it climbs only ${A.climb.toFixed(1)} m`);
    return bad; }
  if (A.follow) {   // a machine that is led: on its back · turned over · walking · standing · frightened · falling in behind its kind, at 60 frames a second
    f(A.clamp <= lim.clamp, `led: a leg was asked for ${(A.clamp * 1000).toFixed(0)} mm more than it has at ${A.at.clamp} s`); f(A.slip <= lim.slip, `led: a planted foot slid ${(A.slip * 1000).toFixed(1)} mm`); f(A.gap <= lim.gap, `led: a planted sole is ${(A.gap * 1000).toFixed(0)} mm off the ground`);
    f(A.bendFlip === 0, `led: a joint bent the wrong way in ${A.bendFlip} samples`); f(A.foldMax <= lim.foldMax, `led: a joint folded ${A.foldMax.toFixed(0)}°`); f(A.kneeLow >= lim.kneeLow, `led: a knee came to ${A.kneeLow.toFixed(2)} m of the ground`); f(A.swingLow >= lim.swingLow, `led: a swinging foot went ${(-A.swingLow * 1000).toFixed(0)} mm into the ground`);
    f(A.overlapMin >= lim.overlapMin, `led: a rod has ${(A.overlapMin * 100).toFixed(0)} % of its barrel left`); f(A.supportMin >= 3, `led: only ${A.supportMin} feet down at some moment`); f(A.belly >= lim.belly, `led: the belly came to ${A.belly.toFixed(2)} m of the land`); f(A.low >= lim.followLow, `led: frightened, it lies ${A.low.toFixed(2)} m over the ground (its legs are folded under it, not through it)`);
    f(A.bodyAcc <= lim.bodyAccLight, `led: the body is thrown about at ${A.bodyAcc.toFixed(1)} m/s²`); f(A.dropAcc <= lim.followDrop, `led: it drops at ${A.dropAcc.toFixed(1)} m/s² (nothing pushes it down but its weight)`); f(A.footJump <= lim.followJump, `led: a foot passes the body by ${A.footJump.toFixed(2)} m in one frame at 24 fps`);
    f(A.breath >= lim.idleBreath, `led: standing, it moves ${(A.breath * 1000).toFixed(0)} mm (dead still)`); f(A.joined, `led: it never took its place in the file (${A.left} points of the line left, at ${A.pos.map((v) => v.toFixed(0))})`);
    return bad; }
  if (A.avatar) {   // the walker's own body, through its exercise (stand · walk · turn · run · stop · turn on the spot · back · side · hop · leap)
    f(A.clamp <= lim.clamp, `reach: a leg was asked for ${(A.clamp * 1000).toFixed(0)} mm more than it has`); f(A.slip <= lim.slip, `planted feet: one slid ${(A.slip * 1000).toFixed(1)} mm`); f(A.gap <= lim.gap, `planted feet: a sole ${(A.gap * 1000).toFixed(0)} mm off the ground`);
    f(A.bendFlip <= lim.bendFlip, `bends: a joint went to the wrong side in ${A.bendFlip} sample(s)`); f(A.foldMax <= lim.foldMax, `bends: a joint folded to ${A.foldMax.toFixed(0)}°`); f(A.kneeLow >= 0.02, `knees: one came within ${(A.kneeLow * 100).toFixed(0)} cm of the ground`);
    f(A.swingLow >= lim.swingLow, `feet: a swinging foot went ${(-A.swingLow * 1000).toFixed(0)} mm into the ground`); f(A.overlapMin >= lim.overlapMin, `cylinders: only ${(A.overlapMin * 100).toFixed(0)} % of a rod stays in its barrel`);
    f(A.walkSupport >= 1, 'support: walking, both feet were off the ground at once'); f(A.breath >= 0.012, `idle: it stands dead still (the body moves ${(A.breath * 1000).toFixed(0)} mm)`); f(A.idleSlip <= lim.idleSlip, `idle: a foot moves ${(A.idleSlip * 1000).toFixed(1)} mm while it stands`);
    f(A.gather >= 0.05, `hop: it leaves without gathering (${(A.gather * 100).toFixed(0)} cm)`); f(A.recover >= 0.04, `hop: it lands like a statue (${(A.recover * 100).toFixed(0)} cm of give)`); f(A.bodyAcc <= lim.avatarAcc, `weight: walking, the body is thrown about at ${A.bodyAcc.toFixed(1)} m/s² against its own path`); f(A.runAcc <= lim.avatarRunAcc, `weight: running, the body is thrown about at ${A.runAcc.toFixed(1)} m/s²`);
    f(!A.kick || (A.runKick >= lim.runKick && A.runBack >= lim.runBack), `stride: running, a foot goes ${(100 * A.runBack).toFixed(0)} cm behind the hip and is lifted ${(100 * A.runKick).toFixed(0)} cm there: from behind it does not read as a run`); f(A.walkT >= 0.45 && A.walkT <= 1.4, `timing: a walking cycle of ${A.walkT.toFixed(2)} s`); f(!(A.footTurn > lim.footTurn), `feet: a sole turned ${(A.footTurn || 0).toFixed(1)}° in one frame at 24 fps at ${A.footTurnAt} s (past ${lim.footTurn}° it snaps)`); f(A.determinism <= lim.determinism, 'determinism: the same exercise gave two walks');
    if (A.touchOff !== undefined) { f(A.touchOff <= 0.012, `touch: its contacts are ${(A.touchOff * 1000).toFixed(0)} mm off the terminal`); f(A.touchBack >= 0.04, `touch: it reaches without drawing back (${(A.touchBack * 100).toFixed(0)} cm)`); }
    return bad; }
  if (A.drift) {   // a drifting flyer (an airship): far over everything, hardly banked, slow to turn, moving with the wind
    f(A.clear >= lim.driftClear, `drift: it comes within ${A.clear.toFixed(0)} m of the land${A.clearAt ? ` near (${A.clearAt[0].toFixed(0)}, ${A.clearAt[1].toFixed(0)})` : ''} — hull, gondola or what hangs from it (${lim.driftClear} m: raise the line there)`);
    f(A.bankMax <= lim.driftBank, `drift: banked ${A.bankMax.toFixed(1)}° (a hull this size leans a few degrees at most: less bankK, wider turns, gentler roll swell)`);
    f(A.pitchMax <= lim.driftPitch, `drift: pitched ${A.pitchMax.toFixed(1)}° (the line climbs too steeply, or the pitch swell is too big)`);
    f(A.yawRate <= lim.driftYawRate, `drift: it yaws ${A.yawRate.toFixed(2)}°/s (a turn too tight for its length: widen it)`); f(A.crabMax <= lim.driftCrab, `drift: its hull is ${A.crabMax.toFixed(0)}° off its track (yawLead or the yaw swell too big)`);
    f(A.speedMin >= lim.driftSpeed[0] - 0.3 && A.speedMax <= lim.driftSpeed[1] + 0.3, `drift: ${A.speedMin.toFixed(1)}–${A.speedMax.toFixed(1)} m/s (it drifts at ${lim.driftSpeed[0]}–${lim.driftSpeed[1]})`);
    f(A.heave >= lim.driftHeave && A.tilt >= lim.driftTilt, `drift: it hangs dead in the air (heaves ${A.heave.toFixed(2)} m, sways ${A.tilt.toFixed(1)}°): give it sway`);
    f(A.spin >= lim.driftSpin, 'drift: nothing turns (its propellers are spin extras with a rate)');
    f(A.loop <= lim.loop, `loop: one lap later it is ${(A.loop * 1000).toFixed(1)} mm off (a swell that is not a whole number of waves a lap)`); f(A.determinism <= lim.determinism, 'determinism: the same instant gave two poses');
    return bad; }
  if (A.fly) {   // a flyer's rules
    f(A.clear >= lim.flyClear, `flight: it comes within ${A.clear.toFixed(1)} m of the land (${lim.flyClear} m keeps it over the trees: raise the line there)`);
    f(A.bankMax <= lim.bankMax, `flight: banked ${A.bankMax.toFixed(0)}° (a turn too tight for its speed: widen it or slow it)`); f(A.bankShare <= 0.08, `flight: in ${(A.bankShare * 100).toFixed(0)} % of its turns it is not banked into the turn`);
    f(A.pitchMax <= lim.flyPitch, `flight: pitched ${A.pitchMax.toFixed(0)}° (the line climbs or falls too steeply)`); f(A.load <= lim.flyLoad, `flight: a turn of ${A.load.toFixed(1)} g`);
    f(A.wing[0] >= -lim.wing && A.wing[1] <= lim.wing && A.wing[2] >= -lim.wing && A.wing[3] <= lim.wing, `wings: a hinge swings ${Math.min(A.wing[0], A.wing[2]).toFixed(0)}…${Math.max(A.wing[1], A.wing[3]).toFixed(0)}° (past ±${lim.wing}°)`);
    f(A.wing[1] - A.wing[0] >= 20, `wings: they hardly move (${(A.wing[1] - A.wing[0]).toFixed(0)}° at the shoulder)`); f(A.beatShare >= 0.15 && A.glide + A.beatShare < 1.01, `wings: it beats ${(A.beatShare * 100).toFixed(0)} % of the time (it must both beat and rest)`);
    f(A.bob >= 0.03, `weight: the body does not ride the beat (${(A.bob * 1000).toFixed(0)} mm): nothing carries it`); f(A.loop <= 0.05, `loop: one lap later it is ${A.loop.toFixed(2)} m off`); f(A.determinism <= lim.determinism, 'determinism: the same instant gave two poses');
    return bad; }
  f(A.clamp <= lim.clamp, `reach: a leg was asked for ${(A.clamp * 1000).toFixed(0)} mm more than it has`);
  f(A.slip <= lim.slip, `feet: a planted foot moved ${(A.slip * 1000).toFixed(1)} mm`);
  f(A.gap <= lim.gap, `feet: a planted sole is ${(A.gap * 1000).toFixed(0)} mm off the ground`);
  f(A.sole <= lim.sole, `feet: a sole is ${A.sole.toFixed(1)}° off the tilt it was planned at`); f(A.tiltOver <= lim.tiltOver, `feet: a footfall is on ground ${A.tiltOver.toFixed(0)}° steeper than the ball joint turns (move the way or widen the footing search)`);
  f(A.bendFlip === 0, `bends: a joint bent the wrong way in ${A.bendFlip} samples`);
  f(A.foldMax <= lim.foldMax, `bends: a joint folded ${A.foldMax.toFixed(0)}° (past ${lim.foldMax}° it is shut)`);
  f(A.kneeLow >= lim.kneeLow, `bends: a knee or ankle came to ${(A.kneeLow).toFixed(2)} m of the ground`);
  f(A.swingLow >= lim.swingLow, `feet: a swinging foot went ${(-A.swingLow * 1000).toFixed(0)} mm into the ground`);
  f(!(A.footTurn > lim.footTurn), `feet: a foot turned ${(A.footTurn || 0).toFixed(1)}° in one frame at 24 fps (past ${lim.footTurn}° it snaps: ease its pitch and curl over the swing)`);
  f(A.overlapMin >= lim.overlapMin, `cylinders: a rod has ${(A.overlapMin * 100).toFixed(0)} % of its barrel left`);
  f(A.belly >= lim.belly, `body: the belly came to ${A.belly.toFixed(2)} m of the land`);
  f(A.supportMin >= A.needSupport, `support: only ${A.supportMin} feet down at some moment (needs ${A.needSupport})`);
  f(A.loop <= lim.loop, `loop: one lap later the pose is ${(A.loop * 1000).toFixed(1)} mm off`);
  f(A.determinism <= lim.determinism, `determinism: the same instant gave two poses`);
  f(A.fixShare <= lim.fixShare, `reach: the body was snapped down to its feet in ${(A.fixShare * 100).toFixed(1)} % of the lap, by up to ${A.fixMax.toFixed(2)} m (the way crosses ground too broken for these legs: move it, shorten the stride or lower the ride)`); { const cap = Math.min(lim.bodyAccLight, Math.max(lim.bodyAcc, 3.2 - 0.02 * (A.tonnes || 100))); f(A.bodyAcc <= cap, `weight: the body is thrown about at ${A.bodyAcc.toFixed(1)} m/s² (at ${A.tonnes} t it may not pass ${cap.toFixed(1)}: lengthen dipTime, settleTime, the cycle)`); }
  if (A.idle) { f(A.idle.breath >= lim.idleBreath, `idle: the body moves ${(A.idle.breath * 1000).toFixed(0)} mm while it stands (dead still)`); f(A.idle.slip <= lim.idleSlip, `idle: a foot moved ${(A.idle.slip * 1000).toFixed(1)} mm while standing`); }
  else f(false, 'idle: this unit never stands (give it a halt or make it a post) — every machine breathes somewhere');
  for (const k in A.moves) { const m = A.moves[k]; f(m.anticipation >= lim.anticipation, `move ${k}: no gather before it (${(m.anticipation * 100).toFixed(0)} % of ${m.main})`); f(m.recovery >= lim.recovery, `move ${k}: no overshoot on the way back (${(m.recovery * 100).toFixed(0)} %)`); }
  return bad;
}
const flightLine = (A) => `${A.unit.padEnd(12)} run → launch → climb → glide → bank → dive → flare → land → fold · ${A.frames} frames\n   gathers ${(A.gather * 100).toFixed(0)} cm · climbs ${A.climb.toFixed(1)} m beating · lands at ${A.landSpeed.toFixed(1)} m/s, legs reached ${(A.reachAtDown * 100).toFixed(0)} %, gives ${(A.give * 100).toFixed(0)} cm, ${A.runSteps} run-out step(s) · slip ${(A.slip * 1000).toFixed(2)} mm · rod in barrel ≥ ${(A.overlapMin * 100).toFixed(0)} %\n   most in a frame: foot ${A.footJump.toFixed(2)} m against the body, sole ${A.footTurn.toFixed(1)}°, body pitch ${A.pitchTurn.toFixed(1)}°, wing ${A.wingTurn.toFixed(1)}° (opening/closing ${A.wingSnap.toFixed(1)}°)`;
const ledLine = (A) => `${A.unit.padEnd(12)} on its back → over → led ${A.gone.toFixed(0)} m → frightened → in its place after ${A.joinT.toFixed(0)} s · ${A.frames} frames\n   slip ${(A.slip * 1000).toFixed(2)} mm · swing clears by ${A.swingLow.toFixed(2)} m · joints ≤ ${A.foldMax.toFixed(0)}° · rod in barrel ≥ ${(A.overlapMin * 100).toFixed(0)} % · body ≤ ${A.bodyAcc.toFixed(1)} m/s² · a foot ≤ ${A.footJump.toFixed(2)} m a frame · breath ${(A.breath * 1000).toFixed(0)} mm`;
const line = (A) => A.follow ? ledLine(A) : A.flightEx ? flightLine(A) : A.wings ? `${A.unit.padEnd(12)} open → glide → beat → bank → flare → dive → close · ${A.frames} frames at 24 fps\n   shoulder raises ${A.range.shRaise[0].toFixed(0)}…${A.range.shRaise[1].toFixed(0)}° · elbow ${A.range.elSweep[0].toFixed(0)}…${A.range.elSweep[1].toFixed(0)}° · wrist ${A.range.wrSweep[0].toFixed(0)}…${A.range.wrSweep[1].toFixed(0)}° · span ${A.span.toFixed(2)} m a side, folded tips ≤ ${A.foldTip.toFixed(2)} m\n   most turn in a frame ${A.turn.toFixed(1)}° (opening ${A.turnOpen.toFixed(1)}°) · fan crossing ${A.cross.toFixed(1)}° · glide flutter ${A.breath.toFixed(2)}° · downstroke ${(A.downShare * 100).toFixed(0)} % · lift before the first beat ${A.anticipation.toFixed(1)}° · folded: tips ≤ ${A.foldHigh.toFixed(2)} m over the back, vanes ≤ ${A.foldTilt.toFixed(0)}° off it` : A.avatar ? `${A.unit.padEnd(12)} the walker's body · exercise ${A.lap.toFixed(0)} s · ${A.steps} steps · walk cycle ${A.walkT.toFixed(2)} s, run ${A.runT.toFixed(2)} s (in the air ${(A.flight * 100).toFixed(0)} % of the run${A.kick ? `; a foot ${(100 * A.runBack).toFixed(0)} cm behind the hip, kicked up ${(100 * A.runKick).toFixed(0)} cm` : ''})\n   clamp ${(A.clamp * 1000).toFixed(1)} mm · planted: slip ${(A.slip * 1000).toFixed(2)} mm, sole off ground ${(A.gap * 1000).toFixed(1)} mm · swing clears by ${A.swingLow.toFixed(2)} m · knees ≥ ${A.kneeLow.toFixed(2)} m · joints bend ${A.straight.toFixed(0)}–${A.foldMax.toFixed(0)}°\n   cylinders: rod in barrel ≥ ${(A.overlapMin * 100).toFixed(0)} % · idle breath ${(A.breath * 1000).toFixed(0)} mm · hop: gathers ${(A.gather * 100).toFixed(0)} cm, gives ${(A.recover * 100).toFixed(0)} cm on landing · body ≤ ${A.bodyAcc.toFixed(1)} m/s² walking (at ${(A.accAt || 0).toFixed(1)} s), ${A.runAcc.toFixed(1)} running${A.touchOff === undefined ? '' : `\n   touch: draws back ${(A.touchBack * 100).toFixed(0)} cm, holds its contacts within ${(A.touchOff * 1000).toFixed(0)} mm of the terminal`}` : A.drift ? `${A.unit.padEnd(12)} drifts a lap of ${A.lap.toFixed(0)} s · ${A.len.toFixed(0)} m · ${A.speedMin.toFixed(1)}–${A.speedMax.toFixed(1)} m/s\n   over the land by ≥ ${A.clear.toFixed(0)} m · banks to ${A.bankMax.toFixed(1)}° · pitch ≤ ${A.pitchMax.toFixed(1)}° · yaws ≤ ${A.yawRate.toFixed(2)}°/s · off its track ≤ ${A.crabMax.toFixed(1)}° · heaves ${A.heave.toFixed(2)} m, sways ${A.tilt.toFixed(1)}° (in a gale) · props ${A.spin.toFixed(0)}°/s · loop ${(A.loop * 1000).toFixed(2)} mm` : A.fly ? `${A.unit.padEnd(12)} lap ${A.lap.toFixed(0)} s · ${A.len.toFixed(0)} m · ${A.speedMin.toFixed(1)}–${A.speedMax.toFixed(1)} m/s\n   over the land by ≥ ${A.clear.toFixed(1)} m · banks to ${A.bankMax.toFixed(0)}° (wrong in ${(A.bankShare * 100).toFixed(0)} % of its turns) · turns of ≤ ${A.load.toFixed(2)} g · pitch ≤ ${A.pitchMax.toFixed(0)}°\n   wings: shoulder ${A.wing[0].toFixed(0)}…${A.wing[1].toFixed(0)}° · elbow ${A.wing[2].toFixed(0)}…${A.wing[3].toFixed(0)}° · beating ${(A.beatShare * 100).toFixed(0)} %, gliding ${(A.glide * 100).toFixed(0)} % of the lap · the body rides the beat by ${(A.bob * 1000).toFixed(0)} mm` : `${A.unit.padEnd(12)} lap ${A.lap.toFixed(0)} s · ${A.cycles} cycles · stride ${A.stride.toFixed(2)} m · speed ≤ ${A.speedMax.toFixed(2)} m/s
   reach ${(A.spanMin * 100).toFixed(0)}–${(A.spanMax * 100).toFixed(0)} % of the leg · clamp ${(A.clamp * 1000).toFixed(1)} mm · body rides ≤ ${A.lowMax.toFixed(2)} m under its height for its legs' sake (mean ${A.lowMean.toFixed(2)}) · last-resort corrections ${(A.fixShare * 100).toFixed(1)} % of the lap, ≤ ${A.fixMax.toFixed(2)} m · body ≤ ${A.bodyAcc.toFixed(2)} m/s²
   planted: slip ${(A.slip * 1000).toFixed(2)} mm · sole off ground ${(A.gap * 1000).toFixed(1)} mm · sole vs ground tilt ${A.sole.toFixed(2)}° (ground up to ${A.tiltMax.toFixed(0)}°, footfalls moved ≤ ${A.moved.toFixed(2)} m)
   swing clears by ${A.swingLow > 1e8 ? '—' : A.swingLow.toFixed(2) + ' m'} · knees ≥ ${A.kneeLow.toFixed(2)} m up · belly ≥ ${A.belly.toFixed(2)} m · feet down ≥ ${A.supportMin} · joints bend ${A.straight.toFixed(0)}–${A.foldMax.toFixed(0)}° · wrong bends ${A.bendFlip}
   cylinders: rod in barrel ≥ ${(A.overlapMin * 100).toFixed(0)} % · lever ≥ ${A.leverMin.toFixed(2)} m · loop ${(A.loop * 1000).toFixed(2)} mm · idle ${A.idle ? `breath ${(A.idle.breath * 1000).toFixed(0)} mm, head ${A.idle.scan.toFixed(0)}°, light ${(A.idle.light * 100).toFixed(0)} %` : '—'}${Object.keys(A.moves).map((k) => ` · ${k}: gather ${(A.moves[k].anticipation * 100).toFixed(0)} %, overshoot ${(A.moves[k].recovery * 100).toFixed(0)} %`).join('')}`;

export function run(realmDir, { course = false, dt = 0.1, only = null, onEach = null } = {}) {
  const LR = load(realmDir, { course }), M = LR.mech;
  if (!LR.gym) throw new Error('the realm sets no LR.gym — see references/MACHINES.md');
  LR.gym({ course });
  const out = [], sheets = [];
  const each = () => { const fitted = M.plan({ press: !course }); for (const kind in fitted) for (const j in fitted[kind]) if (fitted[kind][j].fail) out.push({ unit: kind, bad: [`cylinders: ${j}: ${fitted[kind][j].fail}`] });
    for (const u of M.units) { const A = M.audit(u, { dt }); A.needSupport = u.kin.limbs.length >= 6 ? 3 : 2; out.push({ unit: u.name, A, bad: judge(A) }); if (u.K.spec.wings && M.wingExercise) { const WA = M.wingExercise(u); out.push({ unit: u.name + ' wings', A: WA, bad: judge(WA) }); } if (u.avatar && u.K.spec.wings && M.auditFlight) { const FA = M.auditFlight(u); out.push({ unit: u.name + ' flight', A: FA, bad: judge(FA) }); } } if (!course && M.auditFollow) for (const q of M.led || []) for (const t of [0, 80, 160]) { const u = M.units.find((v) => v.name === q.unit), A = M.auditFollow(u, q.way, { h: q.h, t }); A.unit += t ? ` (from ${t} s)` : ''; out.push({ unit: A.unit, A, bad: judge(A) }); } if (onEach) onEach(LR, sheets); };
  if (course) { for (const kind of Object.keys(M.kinds)) { if ((only && only !== kind) || M.kinds[kind].spec.flight || M.kinds[kind].spec.avatar) continue; LR.gymCourse(kind); each(); } } else each();
  return { LR, out, sheets };
}

// ── off the round and back: the detours a machine accepts, measured as its round is ──
export function searches(realmDir, { n = 10, dt = 0.1 } = {}) {
  const LR = load(realmDir), M = LR.mech; LR.gym({}); M.plan({ press: true }); const out = []; let q = 12345; const rnd = () => (q = (q * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const far = (a, b) => { let d = 0, at = ''; for (const k in a.W) { const e = Math.hypot(a.W[k].p[0] - b.W[k].p[0], a.W[k].p[1] - b.W[k].p[1], a.W[k].p[2] - b.W[k].p[2]); if (e > d) { d = e; at = k; } } return [d, at]; };
  for (const u of M.units) { if (!M.canSearch(u)) continue; const why = {}; let ok = 0;
    for (let i = 0; i < n; i++) { const time = rnd() * u.lap, b = M.poseAt(u, time).W.body.p, a = rnd() * 6.283, r = 15 + rnd() * 75, to = { x: b[0] + Math.cos(a) * r, z: b[2] + Math.sin(a) * r }, t0 = performance.now(); const it = M.planDetour(u, to, { time }); let s, worst = 0, steps = 0; do { const t1 = performance.now(); s = it.next(); worst = Math.max(worst, performance.now() - t1); steps++; } while (!s.done); const R = s.value, ms = performance.now() - t0;
      if (!R.D) { why[R.why] = (why[R.why] || 0) + 1; continue; } ok++; const A = M.audit(R.D, { dt }); A.unit = `${u.name} → ${to.x.toFixed(0)}, ${to.z.toFixed(0)}`; A.needSupport = u.kin.limbs.length >= 6 ? 3 : 2; const bad = judge(A), j0 = far(M.poseAt(u, R.T0), M.poseAt(R.D, R.T0)), j1 = far(M.poseAt(R.D, R.T1), M.poseAt(R.back, R.T1));
      if (j0[0] > 0.001) bad.push(`leaving: ${j0[1]} jumps ${(j0[0] * 1000).toFixed(1)} mm`); if (j1[0] > 0.001) bad.push(`coming back: ${j1[1]} jumps ${(j1[0] * 1000).toFixed(1)} mm`); out.push({ unit: A.unit, A, bad, say: `${A.unit.padEnd(24)} leaves in ${(R.T0 - time).toFixed(0)} s, there in ${(R.arrive - time).toFixed(0)} s, ${Math.hypot(R.at.x - to.x, R.at.z - to.z).toFixed(0)} m from it, back in ${(R.T1 - time).toFixed(0)} s · ${R.len.toFixed(0)} m · planned in ${ms.toFixed(0)} ms (${steps} parts, the longest ${worst.toFixed(1)})` }); }
    out.push({ unit: u.name, bad: ok ? [] : ['it never finds a way off its round'], say: `${u.name}: ${ok} of ${n} places reached${Object.keys(why).length ? ' · not: ' + Object.entries(why).map(([k, v]) => `${k} ×${v}`).join(', ') : ''}` }); }
  return out;
}

// ── drawing: a unit from the side, unrolled along its way ─────────────────────────────────────────────────────────────
function sheetRows(LR, course, rows = []) {
  const M = LR.mech, W = 1500, seen = new Set();
  for (const u of M.units) {
    if (u.post || u.fly || u.avatar || seen.has(u.kind + u.R.name)) continue; seen.add(u.kind + u.R.name); const span = Math.min(u.R.len, course ? 290 : 150), s0 = course ? 6 : u.R.len * 0.05, sc = W / (span + 20), ride = u.K.spec.ride, H = Math.round((ride * 2.3 + 14) * sc);
    // the land's profile under the left and the right feet, and the bodies at 8 moments
    const px = (s) => (s - s0 + 10) * sc, zl = u.track / 2; let y0 = 1e9; const prof = [[], []];
    for (let s = s0 - 10; s <= s0 + span + 10; s += 0.5) { const b = u.bodyAt(s), rt = [-Math.sin(b.h), Math.cos(b.h)]; [-1, 1].forEach((sd, i) => { const y = LR.land.h(b.x + rt[0] * zl * sd, b.z + rt[1] * zl * sd); prof[i].push([s, y]); y0 = Math.min(y0, y); }); }
    const py = (y) => H - 12 - (y - y0) * sc; let g = `<g><text x="8" y="16" font-size="13" fill="#444">${u.name} · ${u.kind} · ${u.N} cycles, stride ${u.stride.toFixed(2)} m — left feet solid, right feet dashed</text>`;
    prof.forEach((p, i) => { g += `<polyline fill="none" stroke="${i ? '#b08a5a' : '#6b5a3c'}" stroke-width="1.2" ${i ? 'stroke-dasharray="5 4"' : ''} points="${p.map((q) => px(q[0]).toFixed(1) + ',' + py(q[1]).toFixed(1)).join(' ')}"/>`; });
    // the time when the body is at a given distance along the way: search the lap
    const tAt = (s) => { let lo = 0, hi = u.lap; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2, c = M.cmd(u, m - (u.offset || 0)); if (u.Sof(c.u) < s) lo = m; else hi = m; } return lo; };
    const n = Math.max(3, Math.min(course ? 12 : 7, Math.floor(span / (u.wb * 2 + 10))));
    for (let i = 0; i < n; i++) { const s = s0 + ((i + 0.5) / n) * span, t = tAt(s) - (u.offset || 0), r = M.poseAt(u, t), c = r.cmd;
      // unroll: a world point → (distance along the way, height); the way's frame at the body
      const b = u.bodyAt(u.Sof(c.u)), fw = [Math.cos(b.h), Math.sin(b.h)], S0 = u.Sof(c.u), q = (p) => [px(S0 + (p[0] - b.x) * fw[0] + (p[2] - b.z) * fw[1]), py(p[1])];
      const seg = (a, b2, col, w, dash) => { const A = q(a), B = q(b2); return `<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" ${dash ? 'stroke-dasharray="4 3"' : ''}/>`; };
      const B = c.body, hull = [M.apply(B, [u.wb * 0.62, 0, 0]), M.apply(B, [-u.wb * 0.62, 0, 0])]; g += seg(hull[0], hull[1], '#222', 5);
      for (const l of u.kin.limbs) { const sol = r.sols[l.name], right = l.side > 0, col = c.limbs[l.name].sw ? '#d2452b' : '#1c5fa8'; for (let j = 0; j < l.n; j++) g += seg(sol.J[j], sol.J[j + 1], col, right ? 1.6 : 2.6, right);
        const F = r.W['foot_' + l.name]; g += seg(M.apply(F, [l.toeLen * 0.9, -l.ball, 0]), M.apply(F, [-l.toeLen * 0.5, -l.ball, 0]), col, right ? 1.4 : 2.4, right);
        for (let j = 0; j < l.n; j++) { const an = l.anchors[l.jointNames[j]]; if (!l.acts[j] || !an) continue; const pts = M.actPoints(l, sol, j, an); g += seg(pts[0], pts[1], '#e09a1a', right ? 0.9 : 1.5, right); } }
      let prev = null; for (const k in r.W) if (k.startsWith('neck_') || k === 'head') { if (prev) g += seg(prev, r.W[k].p, '#222', 3); prev = r.W[k].p; } if (r.W.head) g += seg(r.W.head.p, M.apply(r.W.head, [u.K.spec.head.len, 0, 0]), '#222', 4); }
    rows.push({ g: g + '</g>', H });
  }
  return rows;
}
function sheetWrite(rows, file) { const W = 1500; let y = 0; const body = rows.map((r) => { const s = `<g transform="translate(0,${y})">${r.g}</g>`; y += r.H + 8; return s; }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${y}" font-family="sans-serif"><rect width="100%" height="100%" fill="#f4f1ea"/>${body}</svg>`;
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(file.replace(/\.png$/, '.svg'), svg); return file.replace(/\.png$/, '.svg'); }

// ── a map: the land's height (tint, relief shading, a contour every 5 m), where it is too steep to stand (red), water (blue),
// the machines' ways, every footfall, and the realm's places ─────────────────────────────────────────────────────────
export async function map(LR, file, { half = 256, px = 3 } = {}) {
  const L = LR.land, n = half * 2, W = n * px, buf = Buffer.alloc(W * W * 3), H = new Float32Array((n + 1) * (n + 1)); let lo = 1e9, hi = -1e9;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const h = L.h(-half + i, -half + j); H[j * (n + 1) + i] = h; if (h < lo) lo = h; if (h > hi) hi = h; }
  const ramp = [[0, [70, 96, 72]], [0.25, [108, 132, 86]], [0.5, [160, 160, 108]], [0.75, [176, 150, 118]], [1, [224, 220, 214]]];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = i / px, z = j / px, i0 = Math.min(n - 1, Math.floor(x)), j0 = Math.min(n - 1, Math.floor(z)), u = x - i0, v = z - j0, k = j0 * (n + 1) + i0;
    const h = H[k] * (1 - u) * (1 - v) + H[k + 1] * u * (1 - v) + H[k + n + 1] * (1 - u) * v + H[k + n + 2] * u * v, dx = (H[k + 1] - H[k]) * (1 - v) + (H[k + n + 2] - H[k + n + 1]) * v, dz = (H[k + n + 1] - H[k]) * (1 - u) + (H[k + n + 2] - H[k + 1]) * u;
    const t = (h - lo) / Math.max(1e-6, hi - lo); let a = ramp[0], b = ramp[ramp.length - 1]; for (let q = 1; q < ramp.length; q++) if (t <= ramp[q][0]) { a = ramp[q - 1]; b = ramp[q]; break; }
    const f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]), sh = Math.max(0.35, Math.min(1.35, 0.9 + (-dx * 0.7 - dz * 0.7) * 0.9)), slope = Math.atan(Math.hypot(dx, dz)) * 57.3;
    let c = [0, 1, 2].map((q) => (a[1][q] + (b[1][q] - a[1][q]) * f) * sh); if (slope > 38) c = [c[0] * 0.6 + 100, c[1] * 0.45, c[2] * 0.45]; else if (slope > 30) c = [c[0] * 0.8 + 45, c[1] * 0.75, c[2] * 0.7];
    if (Math.abs(((h % 5) + 5) % 5) < Math.max(0.12, Math.hypot(dx, dz) * 0.5 / px * 1.2)) c = c.map((q) => q * 0.72);
    const wl = LR.water.levelAt(-half + x, -half + z); if (wl > h) c = [60, 110, 150];
    const o = (j * W + i) * 3; buf[o] = Math.min(255, c[0]); buf[o + 1] = Math.min(255, c[1]); buf[o + 2] = Math.min(255, c[2]); }
  const { spawnSync } = await import('node:child_process'); mkdirSync(dirname(file), { recursive: true }); const ppm = file + '.ppm'; writeFileSync(ppm, Buffer.concat([Buffer.from(`P6\n${W} ${W}\n255\n`), buf]));
  const base = file + '.base.png'; spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', ppm, base]); const X = (x) => ((x + half) * px).toFixed(1); let g = '';
  const M = LR.mech, cols = ['#ffd24a', '#ff7a3c', '#7fd4ff', '#e58cff', '#b8ff7a'];
  Object.values(M.routes).forEach((r, i) => { const pts = []; for (let s = 0; s <= r.len; s += 2) { const p = r.at(s); pts.push(X(p[0]) + ',' + X(p[1])); } g += `<polyline points="${pts.join(' ')}" fill="none" stroke="${cols[i % 5]}" stroke-width="${Math.max(2, r.width * px)}" stroke-opacity="0.16"/><polyline points="${pts.join(' ')}" fill="none" stroke="${cols[i % 5]}" stroke-width="1.6"/>`;
    for (let s = 0; s < r.len; s += 50) { const p = r.at(s); g += `<text x="${X(p[0])}" y="${X(p[1])}" font-size="11" fill="#fff" stroke="#000" stroke-width="2.4" paint-order="stroke">${r.name} ${s}</text>`; } });
  for (const u of M.units) if (u.fly) { const pts = []; for (let s = 0; s <= u.len; s += 4) { const p = u.at(s); pts.push(X(p[0] + 0) + ',' + X(p[2])); } g += `<polyline points="${pts.join(' ')}" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="7 5" stroke-opacity="0.8"/>`; }
  const seen = new Set(); for (const u of M.units) { if (u.fly || u.avatar) continue; const key = u.kind + '/' + (u.R ? u.R.name : u.name); if (seen.has(key)) continue; seen.add(key); for (const l of u.kin.limbs) for (const P of u.plants[l.name]) g += `<circle cx="${X(P.x)}" cy="${X(P.z)}" r="${Math.max(1.5, l.ball * 1.6 * px)}" fill="${P.moved > 0.01 ? '#ff3b3b' : '#111'}" fill-opacity="0.8"/>`; }
  for (const p of (LR.world.places || [])) g += `<circle cx="${X(p.x)}" cy="${X(p.z)}" r="4" fill="#fff" stroke="#000"/><text x="${+X(p.x) + 7}" y="${+X(p.z) + 4}" font-size="15" font-weight="bold" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${p.name}</text>`;
  for (let v = -half + (half % 50); v <= half; v += 50) g += `<line x1="${X(v)}" y1="0" x2="${X(v)}" y2="${W}" stroke="#000" stroke-opacity="0.18"/><line y1="${X(v)}" x1="0" y2="${X(v)}" x2="${W}" stroke="#000" stroke-opacity="0.18"/><text x="${+X(v) + 3}" y="12" font-size="11" fill="#000">${v}</text><text y="${+X(v) - 3}" x="3" font-size="11" fill="#000">${v}</text>`;
  g += `<text x="10" y="${W - 12}" font-size="14" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">x east → · z south ↓ · ${lo.toFixed(0)}…${hi.toFixed(0)} m · contours 5 m · red: steeper than 30° / 38° · dots: footfalls (red: moved to better ground)</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" font-family="sans-serif"><image href="data:image/png;base64,${readFileSync(base).toString('base64')}" width="${W}" height="${W}"/>${g}</svg>`;
  const b = await (await pw()).launch(), p = await b.newPage(); await p.setViewportSize({ width: W, height: W }); await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: file }); await b.close();
  const { rmSync } = await import('node:fs'); rmSync(ppm, { force: true }); rmSync(base, { force: true }); return file;
}
async function pw() { const { createRequire } = await import('node:module'); const require = createRequire(import.meta.url); try { return require('playwright').chromium; } catch { const { execSync } = await import('node:child_process'); return require(join(execSync('npm root -g').toString().trim(), 'playwright')).chromium; } }

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const t0 = Date.now(), course = has('course'); let res;
  if (has('search')) { let fails = 0; for (const o of searches(dir, { n: +opt('search', '10') })) { console.log((o.bad.length ? '✗ ' : 'ok ') + o.say); for (const b of o.bad) { console.log('   ✗ ' + b); fails++; } } console.log(`${fails ? fails + ' rule(s) broken' : 'gym --search OK'} · ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exit(fails ? 1 : 0); }
  try { res = run(dir, { course, dt: +opt('dt', '0.1'), only: opt('kind', null), onEach: has('sheet') ? (LR, rows) => sheetRows(LR, course, rows) : null }); } catch (e) { console.error('gym failed:', e.stack || e.message); process.exit(1); }
  if (has('json')) { console.log(JSON.stringify(res.out.map((o) => ({ unit: o.unit, bad: o.bad, A: o.A })), null, 1)); process.exit(res.out.some((o) => o.bad.length) ? 1 : 0); }
  let fails = 0; for (const o of res.out) { if (o.A) console.log(line(o.A)); for (const b of o.bad) { console.log('   ✗ ' + b); fails++; } }
  if (has('sheet')) { const f = sheetWrite(res.sheets, join(dir, 'out', course ? 'gym-course.png' : 'gym.png'));
    try { const b = await (await pw()).launch(), p = await b.newPage(), svg = readFileSync(f, 'utf8'), m = svg.match(/width="(\d+)" height="(\d+)"/); await p.setViewportSize({ width: +m[1], height: Math.min(+m[2], 8000) }); await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: f.replace(/\.svg$/, '.png') }); await b.close(); console.log(f.replace(/\.svg$/, '.png')); } catch (e) { console.log(f + '  (no browser to make a PNG: ' + e.message.split('\n')[0] + ')'); } }
  if (has('map')) console.log(await map(res.LR, join(dir, 'out', 'map.png'), { px: +opt('px', '3'), half: res.LR.land.half }));
  console.log(`${fails ? fails + ' rule(s) broken' : 'gym OK'} · ${res.out.filter((o) => o.A).length} unit(s) · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  process.exit(fails ? 1 : 0);
}
