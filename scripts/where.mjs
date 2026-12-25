// machine-wilds · where.mjs — where the machines are at moments of their clock, in seconds and without a page: to stage a shot (which of a
// file comes first, when it passes a place, which way it heads) before a camera is written.  (A shot's `T0` is this clock at its first frame.)
//   node scripts/where.mjs <realm-dir> [--unit "Woodlouse 1,Woodlouse 4"] [--from 0] [--to 60] [--step 5] [--near x,z]
// Each line: the time, then for each machine x, z, its heading in a camera's degrees (as cam=[x, z, yaw …]), its speed and "stands" at a halt.
// --near: instead, when each comes nearest that place within the times given (step 0.5 s unless --step says), nearest first.
import { resolve } from 'node:path'; import { load } from './gym.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i > -1 ? a[i + 1] : d; };
if (!a[0] || a[0].startsWith('--')) { console.error('usage: node scripts/where.mjs <realm-dir> [--unit "A,B"] [--from 0] [--to 60] [--step 5] [--near x,z]'); process.exit(2); }
const LR = load(resolve(a[0])), M = LR.mech; LR.gym({}); M.plan({ press: true });
const want = opt('unit') ? opt('unit').split(',').map((s) => s.trim()) : null, all = M.units.filter((u) => !u.avatar), units = want ? want.map((n) => { const u = all.find((q) => q.name === n); if (!u) { console.error(`no "${n}": ${all.map((q) => q.name).join(', ')}`); process.exit(1); } return u; }) : all;
const near = opt('near') ? opt('near').split(',').map(Number) : null, t0 = +opt('from', 0), t1 = +opt('to', 60), dt = +opt('step', near ? 0.5 : 5);
const at = (u, t) => { const p = M.cmd(u, t).body.p, q = M.cmd(u, t + 0.5).body.p, dx = q[0] - p[0], dz = q[2] - p[2], v = Math.hypot(dx, dz) / 0.5; return { x: p[0], y: p[1], z: p[2], v, yaw: (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360 }; };
const say = (o) => `${o.x.toFixed(1)}, ${o.z.toFixed(1)}  ${o.v < 0.05 ? 'stands' : `yaw ${o.yaw.toFixed(0)}° ${o.v.toFixed(2)} m/s`}`;
if (near) { const rows = units.map((u) => { let b = null; for (let t = t0; t <= t1 + 1e-6; t += dt) { const o = at(u, t), d = Math.hypot(o.x - near[0], o.z - near[1]); if (!b || d < b.d) b = { d, t, o }; } return { u, ...b }; }).sort((p, q) => p.d - q.d); for (const r of rows) console.log(`${r.u.name.padEnd(13)} ${r.d.toFixed(1)} m at ${r.t.toFixed(1)} s · ${say(r.o)}`); }
else for (let t = t0; t <= t1 + 1e-6; t += dt) console.log(`${t.toFixed(1).padStart(7)} s  ${units.map((u) => `${u.name} ${say(at(u, t))}`).join('  |  ')}`);
