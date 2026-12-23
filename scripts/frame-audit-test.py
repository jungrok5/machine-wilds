#!/usr/bin/env python3
# machine-wilds · frame-audit-test.py — is the flicker audit itself right?  One still is slid across the frame by a known amount, which cannot
# flicker, and slid again with a real flicker put in, which must be found.  Run it after any change to frame-audit.py.
#   python3 scripts/frame-audit-test.py <still.jpg> [--audit scripts/frame-audit.py]
# Kinds: slide — bicubic, v pixels a frame: must score under 1 ‰.  Faults, each on a known part of the picture: blocks — 32 px squares that go
# up and down by 14 levels (the night giant's GI blocks); lights — thin lines at 40 levels (a sizzling texture); both must score at least
# half of what the same fault scores in a still that does not move.
import sys, os, re, subprocess, tempfile
import numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
a = sys.argv[1:]; audit = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'frame-audit.py')
if '--audit' in a: i = a.index('--audit'); audit = a[i + 1]; del a[i:i + 2]
if not a: print('usage: frame-audit-test.py <still.jpg>'); sys.exit(2)
im = Image.open(a[0]).convert('RGB'); im = im.crop((0, 0, min(im.width, 960), min(im.height, 480))); W, H = im.size; tmp = tempfile.mkdtemp(prefix='fat-'); yy, xx = np.mgrid[0:H, 0:W - 60]
part = {'slide': None, 'blocks': (((yy // 32) % 6 == 2) & ((xx // 32) % 6 == 2)) * 14.0, 'lights': (((yy // 48) % 5 == 2) & ((xx // 48) % 5 == 2) & (yy % 8 < 3)) * 40.0}
def one(job):
    kind, v = job; name = f'{kind}-{v}'; d = os.path.join(tmp, name); os.makedirs(d)
    for i in range(8):
        f = im.transform((W - 60, H), Image.AFFINE, (1, 0, 10 + v * i, 0, 1, v * i * 0.4), Image.BICUBIC)
        if part[kind] is not None: f = Image.fromarray(np.clip(np.asarray(f, np.float32) + part[kind][..., None] * (1 if i % 2 else -1) / 2, 0, 255).astype(np.uint8))
        f.save(os.path.join(d, f'f_{i:05d}.jpg'), quality=94)
    r = subprocess.run([sys.executable, audit, d, '--out', os.path.join(tmp, 'audit')], capture_output=True, text=True).stdout; return job, float(re.search(r'([\d.]+) ‰', r).group(1))
jobs = [(k, v) for k in part for v in ((0, 0.5, 1, 1.7, 2, 3, 5) if k == 'slide' else (0, 1, 1.7, 3))]
with ThreadPoolExecutor(3) as ex: got = dict(ex.map(one, jobs))
bad = 0
for (k, v), s in got.items():
    ok = s < 1 if k == 'slide' else s >= 0.5 * got[(k, 0)] and s > 8; bad += not ok; print(f'{"ok  " if ok else "FAIL"} {k:7s} {v:4} px a frame  {s:7.2f} ‰')
print('frame-audit-test ' + ('OK' if not bad else f'{bad} FAILED')); sys.exit(1 if bad else 0)
