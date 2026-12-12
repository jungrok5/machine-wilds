// node scripts/webgpu/wasm-test.mjs <pairs dir> [out dir] — every pair through 09_wgsl and vendor/naga.wasm (as the page will)
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs'; import { join, dirname } from 'node:path';
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url), root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const W = require(join(root, 'lib/09_wgsl.js')), N = require(join(root, 'lib/09_naga.js'));
await N.load(readFileSync(join(root, 'vendor/naga.wasm')));
const dir = process.argv[2], out = process.argv[3]; if (out) mkdirSync(out, { recursive: true });
let ok = 0, n = 0; const t0 = performance.now();
for (const f of readdirSync(dir).sort()) {
  n++; const { vs, fs } = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  try { const r = W.pairToVk(vs, fs); const v = N.wgsl(r.vert, 'vert'), fr = N.wgsl(r.frag, 'frag'); ok++;
    if (out) writeFileSync(join(out, f), JSON.stringify({ vs: v, fs: fr, block: r.block, blockSize: r.blockSize, tex: r.tex, attribs: r.attribs, targets: r.targets })); }
  catch (e) { console.log(f, String(e.message).split('\n').slice(0, 4).join(' | ').slice(0, 300)); }
}
console.log(`ok ${ok} / ${n} in ${(performance.now() - t0).toFixed(0)} ms`);
