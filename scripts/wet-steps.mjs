// machine-wilds · wet-steps.mjs — where and when the machines' feet go into water (a brook, a pond), for choosing a still or
// a shot that shows what water does round a foot (lib/56_ripples, the splashes).
//   node scripts/wet-steps.mjs <realm> [--from 0] [--to 900] [--step 0.5]
// Steps the machines alone (M.update, no drawing) through the clock and prints every footfall that lands in water: the time,
// the unit, the leg, where, and how deep the water stands there; then, per unit, the first time it is in water.
import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { join, resolve } from 'node:path';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const [realm] = args; if (!realm) { console.log('usage: wet-steps.mjs <realm> [--from s] [--to s] [--step s]'); process.exit(1); }
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(pathToFileURL(join(resolve(realm), 'index.html')).href + '?render=1&w=320&h=180&frames=1&q=low');
for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.READY === true || !!window.FAILED)) break; await new Promise((r) => setTimeout(r, 2000)); }
const out = await p.evaluate(([from, to, step]) => { const LR = window.realm.LR, M = LR.mech, L = LR.land, W = LR.water, seen = new Set(), rows = [], cam = LR.cam;
  for (let t = from; t <= to; t += step) { M.update(t, step, cam);
    for (const q of M.impacts || []) { if (q.age > step) continue; const lv = W.levelAt(q.x, q.z), g = L.h(q.x, q.z); if (lv < g + 0.05) continue;
      const key = q.unit.name + q.leg + q.k; if (seen.has(key)) continue; seen.add(key); rows.push([+(t - q.age).toFixed(1), q.unit.name, q.leg, +q.x.toFixed(1), +q.z.toFixed(1), +(lv - g).toFixed(2)]); } }
  return rows; }, [+opt('from', 0), +opt('to', 900), +opt('step', 0.5)]);
for (const r of out) console.log(r.join('\t'));
const first = new Map(); for (const r of out) if (!first.has(r[1])) first.set(r[1], r); console.log('\nfirst in water:'); for (const [u, r] of first) console.log(`  ${u}: ${r[0]} s at ${r[3]}, ${r[4]} (${r[5]} m deep)`);
await b.close();
