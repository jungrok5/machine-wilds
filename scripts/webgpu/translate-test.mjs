// node scripts/webgpu/translate-test.mjs <dir of {vs,fs} json pairs> — every pair through lib/09_wgsl.js and naga; prints what fails
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path'; import { tmpdir } from 'node:os'; import { createRequire } from 'node:module';
const require = createRequire(import.meta.url); const W = require('../../lib/09_wgsl.js');
const dir = process.argv[2], tmp = mkdtempSync(join(tmpdir(), 'wgsl-')); let ok = 0; const fails = [];
for (const f of readdirSync(dir).sort()) {
  const { vs, fs } = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  let r; try { r = W.pairToVk(vs, fs); } catch (e) { fails.push(`${f} convert: ${e.message}`); continue; }
  let good = true;
  for (const [st, code] of [['vert', r.vert], ['frag', r.frag]]) {
    const p = join(tmp, `${f}.${st}`); writeFileSync(p, code);
    try { execFileSync('naga', ['--input-kind', 'glsl', '--shader-stage', st, p, p + '.wgsl'], { stdio: 'pipe', env: { ...process.env, NO_COLOR: '1' } }); }
    catch (e) { good = false; const msg = String(e.stderr).replace(/\x1b\[[0-9;]*m/g, ''); fails.push(`${f}.${st}: ${(msg.match(/error: .*/) || [''])[0]} ${(msg.match(/= .*/) || [''])[0]} @ ${p}`); }
  }
  if (good) ok++;
}
console.log(`pairs ok ${ok} / ${readdirSync(dir).length}`); for (const x of fails) console.log(x);
