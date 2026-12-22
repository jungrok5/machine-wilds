// machine-wilds · pose-bench.mjs — what posing the machines costs a frame, in Node, in seconds, and whether a change made for
// speed kept every number of every pose: save them before, compare after (the largest difference must stay under 1e-7 m).
//   node scripts/pose-bench.mjs <realm-dir> [--n 300] [--save before.bin | --against before.bin]
import { resolve } from 'node:path'; import { writeFileSync, readFileSync } from 'node:fs';
import { load } from './gym.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; }, N = +opt('n', 300), LR = load(resolve(args[0])); LR.gym();
const M = LR.mech; M.plan(); const buf = [];
const eat = (v) => { if (typeof v === 'number') buf.push(v); else if (typeof v === 'boolean') buf.push(+v); else if (Array.isArray(v)) v.forEach(eat); else if (v && typeof v === 'object') for (const k of Object.keys(v).sort()) if (k !== 'move' && k !== 'A' && k !== 'B') eat(v[k]); };
const us = M.units.filter((u) => !u.avatar), each = {}, from = {};
if (opt('save') || opt('against')) for (const u of us) { from[u.name] = buf.length; if (u.aware === undefined) u.aware = { w: 0, yaw: 0, pitch: 0 }; for (let i = 0; i < 160; i++) { const r = M.poseAt(u, i * 1.37 + 0.11); eat(r.W); eat(r.cmd); } }
let ms = 0; for (const u of us) { for (let i = 0; i < 60; i++) M.poseAt(u, 50 + i / 60); const t0 = performance.now(); for (let i = 0; i < N; i++) M.poseAt(u, 100 + i / 60); each[u.name] = (performance.now() - t0) / N; ms += each[u.name]; }
console.log(`${us.length} units · ${ms.toFixed(3)} ms a frame\n` + Object.entries(each).map(([k, v]) => `${k} ${v.toFixed(3)}`).join(' · '));
if (opt('save')) { writeFileSync(opt('save'), Buffer.from(new Float64Array(buf).buffer)); console.log(`${buf.length} numbers saved`); }
if (opt('against')) { const b = readFileSync(opt('against')), a = new Float64Array(b.buffer, b.byteOffset, b.length / 8); let d = 0, at = 0; if (a.length !== buf.length) { console.log(`FAIL ${buf.length} numbers, ${a.length} before`); process.exit(1); }
  for (let i = 0; i < a.length; i++) { const e = Math.abs(a[i] - buf[i]); if (e > d || e !== e) { d = e !== e ? Infinity : e; at = i; if (e !== e) break; } } console.log(`${d < 1e-7 ? 'ok' : 'FAIL'}   ${a.length} numbers · largest difference ${d} (${Object.keys(from).filter((k) => from[k] <= at).pop()}, ${a[at]} → ${buf[at]})`); process.exit(d < 1e-7 ? 0 : 1); }
