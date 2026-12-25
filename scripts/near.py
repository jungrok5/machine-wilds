#!/usr/bin/env python3
"""machine-wilds · near.py: frames in a row at 100 %, one row a shot, cut where the largest thing moves (grass that sways in place is averaged out): FILM-QA asks for this look at every shot (a sheet hides
what tears, doubles or trembles).
  python3 scripts/near.py <out.jpg> <frames-dir>[:first[:x,y]] … [--n 3] [--size 640x360]
first: the first frame's number (the middle of the shot unless given); x,y: the cut's top left corner, in place of the busiest part."""
import glob, os, sys
import numpy as np
from PIL import Image, ImageDraw
a = sys.argv[1:]
def opt(k, d):
    if '--' + k not in a: return d
    i = a.index('--' + k); v = a[i + 1]; del a[i:i + 2]; return v
n = int(opt('n', 3)); W, H = map(int, opt('size', '640x360').split('x'))
if len(a) < 2: sys.exit(__doc__)
out, dirs = a[0], a[1:]; sheet = Image.new('RGB', (W * n, H * len(dirs)))
for r, spec in enumerate(dirs):
    d, *more = spec.split(':'); files = sorted(glob.glob(os.path.join(d, 'f_*.jpg'))); nums = [int(os.path.basename(f)[2:-4]) for f in files]
    if len(files) < n: sys.exit(f'{d}: {len(files)} frames, {n} wanted')
    i = nums.index(int(more[0])) if more and more[0] else len(files) // 2 - n // 2; i = min(max(0, i), len(files) - n); ims = [Image.open(f).convert('RGB') for f in files[i:i + n]]
    if len(more) > 1: x, y = map(int, more[1].split(','))
    else:      # the window whose pixels change most from the first of the frames to the last
        w, h = ims[0].size; L = [np.asarray(im.convert('L').resize((w // 24, h // 24), Image.BOX).resize((w, h)), float) for im in (ims[0], ims[-1])]; D = np.pad((np.abs(L[1] - L[0]) ** 2).cumsum(0).cumsum(1), ((1, 0), (1, 0))); best = (-1, 0, 0)
        for y0 in range(0, max(1, h - H + 1), 30):
            for x0 in range(0, max(1, w - W + 1), 40):
                y1, x1 = min(h, y0 + H), min(w, x0 + W); s = D[y1, x1] - D[y0, x1] - D[y1, x0] + D[y0, x0]
                if s > best[0]: best = (s, x0, y0)
        x, y = best[1], best[2]
    for c, im in enumerate(ims):
        t = im.crop((x, y, x + W, y + H)); ImageDraw.Draw(t).text((6, 6), f'{os.path.basename(os.path.normpath(d))} {nums[i + c]}  at {x},{y}', fill='white'); sheet.paste(t, (c * W, r * H))
sheet.save(out, quality=90); print(out)
