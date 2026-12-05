// machine-wilds · cloud-crops.mjs — judge the clouds as a film draws them: three consecutive frames of each test shot at
// 1440×810, a 100 % crop of each, and how much the crop changes frame to frame (flicker shows as a jump in that number).
//   node scripts/cloud-crops.mjs <realm-dir> --out <name> [--only WC,WA,WS,NOON] [--no-build]
//   → <realm>/out/<name>/<shot>-<n>.jpg (the frames), <shot>-crop.jpg (the three crops side by side), crops.txt (the numbers)
// The test shots: WC (the walker climbing under the bank at 18.6, looking up), WA (sunset), WS (the storm side-on), and NOON
// (a clear midday still from the valley floor, drawn with ?cloudq=film, three stills 1/24 s apart).
// Compare two runs with --before <name>: the crops of both stacked, before over after → <name>/<shot>-vs.jpg.
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readdirSync, renameSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), has = (k) => args.includes('--' + k);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const realm = resolve(args.find((a) => !a.startsWith('--')) || 'examples/iron-valley'), here = dirname(fileURLToPath(import.meta.url));
const name = opt('out', 'crops'), out = join(realm, 'out', name), only = (opt('only', 'WC,WA,WS,NOON')).split(','), before = opt('before');
mkdirSync(out, { recursive: true });
const sh = (c) => { console.log('$', c.length > 200 ? c.slice(0, 200) + '…' : c); execSync(c, { stdio: 'inherit' }); };
if (!has('no-build')) sh(`node ${join(here, 'build.mjs')} ${realm}`);
// shot → frames (of N = dur × 24) and the crop (x, y, w, h at 1440×810)
const SHOTS = { WC: { n: 144, f: [68, 69, 70], crop: [300, 0, 720, 405] }, WA: { n: 240, f: [118, 119, 120], crop: [360, 120, 720, 405] },
  WS: { n: 264, f: [100, 101, 102], crop: [360, 150, 720, 405] }, NOON: { crop: [360, 60, 720, 405] } };
const trailer = join(realm, 'trailer.mjs');
for (const s of only) { const S = SHOTS[s]; if (!S) continue;
  if (s === 'NOON') { const t = 270.3, shots = [0, 1, 2].map((k) => `--shot "cam=122,84,-32.4,36,9.8;t=${(t + k / 24).toFixed(4)};tod=13;wx=clear;frames=1"`).join(' ');
    sh(`node ${join(here, 'render.mjs')} ${realm} --no-build --size 1440x810 --q "q=high&cloudq=film" ${shots} --out ${join("out", name)}`);
    for (let k = 1; k <= 3; k++) { const src = [join(out, `shot-${k}.jpg`), join(realm, out, `shot-${k}.jpg`)].find(existsSync); if (src) renameSync(src, join(out, `NOON-${k}.jpg`)); } }
  else { const at = S.f.map((f) => (f / (S.n - 1)).toFixed(6)).join(',');
    sh(`node ${trailer} ${realm} --keys --size 1440x810 --only ${s} --at ${at} --out ${name}`);
    for (let k = 1; k <= 3; k++) { const src = join(out, `key-${s}-${k}.jpg`); if (existsSync(src)) renameSync(src, join(out, `${s}-${k}.jpg`)); } } }
// crops and frame-to-frame change (mean absolute difference of the crop, 0–255; and its 99th percentile)
const py = `
import sys
from PIL import Image, ImageChops, ImageStat
out, shots, before = sys.argv[1], sys.argv[2].split(','), (sys.argv[3] if len(sys.argv) > 3 else '')
C = {'WC': (300, 0, 720, 405), 'WA': (360, 120, 720, 405), 'WS': (360, 150, 720, 405), 'NOON': (360, 60, 720, 405)}
lines = []
for s in shots:
    try: ims = [Image.open(f'{out}/{s}-{k}.jpg').convert('RGB') for k in (1, 2, 3)]
    except Exception: continue
    x, y, w, h = C[s]; cr = [im.crop((x, y, x + w, y + h)) for im in ims]
    sheet = Image.new('RGB', (w * 3, h)); [sheet.paste(c, (i * w, 0)) for i, c in enumerate(cr)]; sheet.save(f'{out}/{s}-crop.jpg', quality=92)
    for i in (0, 1):
        d = ImageChops.difference(cr[i], cr[i + 1]).convert('L'); hist = d.histogram(); n = sum(hist); acc = 0; p99 = 0
        for v, c in enumerate(hist):
            acc += c
            if acc >= n * 0.99: p99 = v; break
        lines.append(f'{s} {i + 1}->{i + 2}: mean {ImageStat.Stat(d).mean[0]:.2f}  p99 {p99}')
    if before:
        try:
            b = Image.open(f'{before}/{s}-crop.jpg'); a = Image.open(f'{out}/{s}-crop.jpg'); v = Image.new('RGB', (a.width, a.height * 2)); v.paste(b, (0, 0)); v.paste(a, (0, a.height)); v.save(f'{out}/{s}-vs.jpg', quality=90)
        except Exception as e: lines.append(f'{s}: no before ({e})')
open(f'{out}/crops.txt', 'w').write('\\n'.join(lines) + '\\n'); print('\\n'.join(lines))
`;
writeFileSync(join(out, '.crops.py'), py);
sh(`python3 -I ${join(out, '.crops.py')} ${out} ${only.join(',')} ${before ? join(realm, 'out', before) : ''}`);
