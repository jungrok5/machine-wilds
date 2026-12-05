// machine-wilds · strip.mjs — a per-frame strip of a shot's rendered frames, every frame at the film's rate, numbered: how
// motion is judged here (a snap is one frame; a curve says nothing).  Frames come from trailer.mjs (out/<cut>/<shot>/f_*.jpg).
//   node scripts/strip.mjs <frames-dir> <from> <to> [--cols 8] [--w 320] [--out strip.jpg]   → a grid of frames from..to-1
//   node scripts/strip.mjs <frames-dir> --mp4 <out.mp4> [--from n --to n]                      → the frames as a 24 fps MP4 (a preview)
// Nothing it writes is committed (out/ is git-ignored).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, symlinkSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] !== undefined ? args[i + 1] : d; };
const dir = resolve(args[0] || '.'), f = (n) => join(dir, `f_${String(n).padStart(5, '0')}.jpg`);
const ff = (a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) { console.error('ffmpeg failed'); process.exit(1); } };
if (opt('mp4')) { let a = +opt('from', 0), b = +opt('to', 1e9); while (!existsSync(f(a)) && a < 99999) a++; let n = a; while (existsSync(f(n)) && n < b) n++;
  ff(['-framerate', '24', '-start_number', String(a), '-i', join(dir, 'f_%05d.jpg'), '-frames:v', String(n - a), '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', resolve(opt('mp4'))]); console.log(opt('mp4'), `${n - a} frames`); process.exit(0); }
const from = +args[1], to = +args[2], cols = +opt('cols', 8), w = +opt('w', 320), out = resolve(opt('out', join(dir, `strip-${from}-${to}.jpg`)));
const tmp = mkdtempSync(join(tmpdir(), 'strip-')); let k = 0; for (let n = from; n < to; n++) if (existsSync(f(n))) symlinkSync(f(n), join(tmp, `s_${String(k++).padStart(5, '0')}.jpg`));
if (!k) { console.error('no frames in ' + dir + ' between ' + from + ' and ' + to); process.exit(1); }
const rows = Math.ceil(k / cols); ff(['-i', join(tmp, 's_%05d.jpg'), '-vf', `scale=${w}:-1,drawtext=fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf:text='%{eif\\:n+${from}\\:d}':x=6:y=6:fontsize=${Math.round(w / 14)}:fontcolor=yellow:box=1:boxcolor=black@0.5,tile=${cols}x${rows}`, '-frames:v', '1', '-q:v', '3', out]);
rmSync(tmp, { recursive: true, force: true }); console.log(out, `${k} frames`);
