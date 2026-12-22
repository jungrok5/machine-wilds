// machine-wilds · view-audit.mjs — film-audit for a place no film shot shows: frames in a row of any view, 1/30 s apart, then
// scripts/frame-audit.py on them (what flickers between two frames).
//   node scripts/view-audit.mjs <realm-dir> --shot "cam=61,-7,205,-14;tod=14;wx=clear" [--n 14] [--size 960x540] [--q q=medium] [--name view] [--webgpu] [--no-build]
// Writes out/<name>-audit/f_00000.jpg … and the marked sheet beside them; exits as frame-audit does.
import { writeFileSync, mkdirSync } from 'node:fs'; import { join, resolve, dirname } from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!args[0] || !opt('shot')) { console.error('usage: view-audit.mjs <realm-dir> --shot "cam=…;tod=…;wx=…" [--n 14]'); process.exit(1); }
if (!args.includes('--size')) process.argv.push('--size', '960x540'); if (!args.includes('--q')) process.argv.push('--q', 'q=medium');
const { open, parseShot } = await import('./render.mjs'), { browser, page } = await open(), dir = join(resolve(args[0]), 'out', opt('name', 'view') + '-audit'), o = Object.assign({ t: 60, frames: 16 }, parseShot(opt('shot'))); mkdirSync(dir, { recursive: true });
try { for (let k = 0; k < +opt('n', 14); k++) { const u = await page.evaluate(([o, k]) => { window.realm.shot(k ? { frames: 1, keep: 1, t: o.t + k / 30 } : o); return window.realm.canvas.toDataURL('image/jpeg', 0.95); }, [o, k]); writeFileSync(join(dir, `f_${String(k).padStart(5, '0')}.jpg`), Buffer.from(u.split(',')[1], 'base64')); } } finally { await browser.close(); }
process.exit(spawnSync('python3', [join(dirname(fileURLToPath(import.meta.url)), 'frame-audit.py'), dir, '--out', dir], { stdio: 'inherit' }).status);
