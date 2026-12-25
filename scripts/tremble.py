#!/usr/bin/env python3
"""machine-wilds · tremble.py: does the camera of a shot tremble, and by how much?  `frame-audit.py --cut` says that a frame steps; this says which way the whole
picture went, in pixels: how far each frame's upper part (what is far off: it follows the lens, not the machines) moved from the last, less the smooth move round it.
  python3 scripts/tremble.py <frames-dir> … [--box x0,y0,x1,y1 as shares of the frame: 0.3,0,0.7,0.32]
Read it beside the audit, not in place of it: wind in the crowns and a machine crossing the box count too, so compare a shot with itself (`shake: 0` or not)."""
import glob, os, sys
import numpy as np
from PIL import Image
a = sys.argv[1:]; box = (0.3, 0.0, 0.7, 0.32)
if '--box' in a: i = a.index('--box'); box = tuple(map(float, a[i + 1].split(','))); del a[i:i + 2]
if not a: sys.exit(__doc__)
def shift(p, q, w):      # how far q lies from p (x, y), by the phase of their spectra, to a fraction of a pixel
    F = np.fft.fft2((p - p.mean()) * w) * np.conj(np.fft.fft2((q - q.mean()) * w)); c = np.fft.ifft2(F / (abs(F) + 1e-3 * abs(F).max())).real; y, x = np.unravel_index(c.argmax(), c.shape)
    def fine(v, i): n = len(v); l, m, r = v[i - 1], v[i], v[(i + 1) % n]; k = l - 2 * m + r; s = i + ((l - r) / (2 * k) if k else 0); return s - n if s > n / 2 else s
    return -fine(c[y], x), -fine(c[:, x], y)
for d in a:
    fs = sorted(glob.glob(os.path.join(d, 'f_*.jpg'))); name = os.path.basename(os.path.normpath(d))
    if len(fs) < 8: print(f'{name}: {len(fs)} frames, 8 wanted'); continue
    P = []
    for f in fs: im = Image.open(f).convert('L'); W, H = im.size; P.append(np.asarray(im.crop((int(box[0] * W), int(box[1] * H), int(box[2] * W), int(box[3] * H))), float))
    w = np.outer(np.hanning(P[0].shape[0]), np.hanning(P[0].shape[1])); S = np.array([shift(P[i], P[i + 1], w) for i in range(len(P) - 1)])
    smooth = np.array([np.median(S[max(0, i - 3):i + 4], 0) for i in range(len(S))]); R = S - smooth; m = np.abs(R); k = int(m.max(1).argmax())
    print(f'{name:8s} tremble across {np.sqrt((R[:, 0] ** 2).mean()):.2f} px, up and down {np.sqrt((R[:, 1] ** 2).mean()):.2f} px (rms) · most {m.max():.2f} px at {os.path.basename(fs[k + 1])} · {int((m.max(1) > 0.2).sum())} of {len(S)} frames over 0.2 px')
