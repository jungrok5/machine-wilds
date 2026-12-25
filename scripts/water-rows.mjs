#!/usr/bin/env node
// machine-wilds · water-rows.mjs — a stream looked at along its length, in numbers: where its sheet lies under the ground it runs through (dry), and how
// wide and deep it is elsewhere.  A brook that comes and goes is seen here in a minute, from above it takes a walk.
//   node scripts/water-rows.mjs <realm-dir> [--dry 0.12]        (build first)
import { open } from './render.mjs';
const args = process.argv.slice(2), dry = +(args.includes('--dry') ? args[args.indexOf('--dry') + 1] : 0.12), { browser, page } = await open();
try { const r = await page.evaluate((dry) => { const LR = window.realm.LR, L = LR.land; window.realm.shot({ cam: [0, 0, 0, 0], frames: 1 }); return LR.water.parts.filter((p) => p.rows).map((p, n) => { const out = []; let run = null, wet = 0;
    p.rows.forEach((q, i) => { let bed = 1e9, w = 0; for (let s = -q.a; s <= q.b; s += 0.35) { const h = L.h(q.x - q.tz * s, q.z + q.tx * s); bed = Math.min(bed, h); if (h < q.y) w += 0.35; } const d = q.y - bed, at = `${q.x.toFixed(0)},${q.z.toFixed(0)}`; if (d < dry) { if (!run) run = { from: at, n: 0, worst: d }; run.to = at; run.n++; run.worst = Math.min(run.worst, d); } else { wet++; if (run) out.push(run); run = null; } }); if (run) out.push(run);
    return { stream: n + 1, rows: p.rows.length, wet, dry: out.map((o) => `${o.from} → ${o.to}: ${o.n} rows, sheet ${(-o.worst).toFixed(2)} m under the ground`) }; }); }, dry);
  for (const s of r) { console.log(`stream ${s.stream}: ${s.wet} of ${s.rows} rows carry water (over ${dry} m)`); for (const d of s.dry) console.log('   dry ' + d); } } finally { await browser.close(); }
