// machine-wilds · tris.mjs — what each machine's three builds cost, in Node, in seconds: triangles and vertices of the near,
// middle and far build of every kind (or those named), against the budget in references/MACHINES.md (≤ ~120 k near, ≤ ~25 k middle).
// The parts are built by the real kit with the real three.js; nothing is drawn.  Run it after adding fittings to a kind.
//   node scripts/tris.mjs <realm-dir> [kind,…]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { load } from './gym.mjs';

const here = dirname(fileURLToPath(import.meta.url)), skill = resolve(here, '..'), args = process.argv.slice(2), dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const THREE = await import(pathToFileURL(join(skill, 'vendor', 'three.module.min.js')).href);
// the gym's numbers-only world, then the parts the gym leaves out: materials (names only), the geometry writer, the kit
const LR = load(dir); LR.gym();
const run = (f) => new Function('LR', 'THREE', 'V', readFileSync(join(skill, 'lib', f), 'utf8'))(LR, THREE, LR.V);
LR.U = { uMatA: { value: null }, uMatB: { value: null } }; LR.q = () => null; LR.qn = (k, d) => d; LR.chunk = {}; LR.ASSETS = null;
for (const f of ['15_materials.js', '16_matlib.js', '17_mechmats.js', '30_geo.js', '48_mech_kit.js', '48_mech_kit_fit.js', '48_mech_wings.js']) run(f);
{ const L0 = LR.mat.L; LR.mat.L = (n) => (LR.mat.id[n] === undefined ? LR.mat.define(n, {}) : L0(n)); }      // (a realm's own scanned materials are named in its materials step, not run here)
const M = LR.mech, want = args[1] ? args[1].split(',') : Object.keys(M.kinds), k1 = (v) => (v / 1000).toFixed(1) + 'k';
for (const kind of want) { const T = [0, 1, 2].map((lod) => { const K = M.kinds[kind]; K.geo = []; const g = M.geometry(kind, lod); return [g.tris, g.geometry.attributes.position.count]; });
  console.log(`${kind.padEnd(10)} near ${k1(T[0][0])} tris (${k1(T[0][1])} verts)${T[0][0] > 120000 ? ' OVER' : ''} · middle ${k1(T[1][0])}${T[1][0] > 25000 ? ' over' : ''} · far ${k1(T[2][0])}`); }
