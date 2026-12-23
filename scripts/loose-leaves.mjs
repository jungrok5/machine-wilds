#!/usr/bin/env node
// Leaves that hang on nothing: for every tree variant and each of its two meshes (near, far), how far the base of each leaf card stands from
// the nearest wood that mesh really draws, in lengths of the card.  A card further off than half its own length floats against the sky.
//   node scripts/loose-leaves.mjs <realm-dir>        (fails when more than 2 % of any mesh's cards are loose)
import { open } from './render.mjs';
const { browser, page } = await open();
try {
  const rows = await page.evaluate(() => { const LR = window.realm.LR; return LR.flora.variants.map((v) => { const one = (lod) => { const wood = v.tree.branches.filter((b) => LR.flora.draws(v.def, b, lod)), segs = []; for (const b of wood) for (let i = 1; i < b.pts.length; i++) segs.push([b.pts[i - 1], b.pts[i]]);
      const off = LR.flora.kept(v.tree, lod).map((k) => { let m = 1e9; for (const [a, b] of segs) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [k.p[0] - a[0], k.p[1] - a[1], k.p[2] - a[2]], t = Math.max(0, Math.min(1, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1))); m = Math.min(m, Math.hypot(q[0] - d[0] * t, q[1] - d[1] * t, q[2] - d[2] * t)); } return m / k.size; });
      return { cards: off.length, wood: wood.length, tris: v.tris[lod], loose: off.filter((d) => d > 0.5).length / (off.length || 1), worst: Math.max(0, ...off) }; }; return { name: v.def.name + ' ' + v.k, near: one(0), far: one(1) }; }); });
  const f = (q) => `${String(q.tris).padStart(6)} tris ${String(q.wood).padStart(4)} limbs ${String(q.cards).padStart(4)} cards  loose ${(q.loose * 100).toFixed(1).padStart(5)} %  worst ${q.worst.toFixed(2)}`;
  for (const r of rows) console.log(r.name.padEnd(12), '| near', f(r.near), '| far', f(r.far));
  const bad = rows.filter((r) => r.near.loose > 0.02 || r.far.loose > 0.02); console.log(bad.length ? `FAIL: leaves that hang on nothing: ${bad.map((r) => r.name).join(', ')}` : 'loose-leaves OK'); if (bad.length) process.exitCode = 1;
} finally { await browser.close(); }
