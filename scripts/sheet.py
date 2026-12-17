#!/usr/bin/env python3
"""machine-wilds · sheet.py — two runs of scripts/stills.mjs side by side, one row per still, each labelled.
   python3 scripts/sheet.py <before-dir> <after-dir> <sheet.jpg> [--width 720] [--only a,b] [--crop x,y,w,h]
   --crop takes a part of every still at 100 % (fractions of the frame, e.g. 0.3,0.55,0.3,0.3) instead of the whole of it scaled down."""
import sys, os
from PIL import Image, ImageDraw

a = [x for x in sys.argv[1:] if not x.startswith('--')]
opt = lambda k, d: sys.argv[sys.argv.index('--' + k) + 1] if '--' + k in sys.argv else d
before, after, dest = a[0], a[1], a[2]
width = int(opt('width', 720)); only = opt('only', None); crop = opt('crop', None)
names = sorted(f[:-4] for f in os.listdir(after) if f.endswith('.jpg') and os.path.exists(os.path.join(before, f)))
if only: names = [n for n in names if n in only.split(',')]
if not names: sys.exit(f'no shot is in both {before} and {after}' + (f' among {only}' if only else ''))
rows = []
for n in names:
    pair = []
    for d in (before, after):
        im = Image.open(os.path.join(d, n + '.jpg')).convert('RGB')
        if crop:
            x, y, w, h = [float(v) for v in crop.split(',')]; W, H = im.size
            im = im.crop((int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)))
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        pair.append(im)
    rows.append((n, pair))
bar = 22
H = sum(p[0].height + bar for _, p in rows)
sheet = Image.new('RGB', (width * 2, H), (16, 16, 16)); dr = ImageDraw.Draw(sheet); y = 0
for n, (b, c) in rows:
    dr.text((8, y + 5), 'Before · ' + n, fill=(230, 230, 230)); dr.text((width + 8, y + 5), 'After · ' + n, fill=(230, 230, 230))
    sheet.paste(b, (0, y + bar)); sheet.paste(c, (width, y + bar)); y += b.height + bar
sheet.save(dest, quality=86)
print(dest, sheet.size)
