#!/usr/bin/env python3
"""Flashes that can harm a photosensitive viewer: does a shot, or a film, flash more than three times in any second?

  python3 scripts/flash-check.py out/xfilm/WS [more shot folders]     frames f_*.jpg at --fps (24)
  python3 scripts/flash-check.py film.mp4                             a finished film (ffmpeg reads it)

The measure is the one broadcasters and WCAG 2.3.1 use: a flash is a pair of opposing changes of relative luminance of 0.1 or
more, the darker side under 0.8, together over more than a quarter of the picture; more than three in one second fails.  Read on
a grid of small blocks (80 x 45), each block's own turns counted, so a flash in one half of the sky does not hide in a mean.
Deep-red flashes are not measured.  It is a guide, not a certificate."""
import argparse, glob, os, subprocess, sys
import numpy as np
from PIL import Image
GW, GH = 80, 45

def lin(a):
    a = a.astype(np.float32) / 255; a = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); return a @ np.array([0.2126, 0.7152, 0.0722], np.float32)

def frames(src, fps):
    if os.path.isdir(src):
        fs = sorted(glob.glob(os.path.join(src, 'f_*.jpg'))); first = int(os.path.basename(fs[0])[2:-4]) if fs else 0
        return first, fps, [lin(np.asarray(Image.open(f).convert('RGB').resize((GW, GH), Image.BOX))) for f in fs]
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-vf', f'fps={fps},scale={GW}:{GH}:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return 0, fps, [lin(a) for a in np.frombuffer(raw, np.uint8).reshape(-1, GH, GW, 3)]

def turns(L):
    """per frame, the share of the picture that has just made a rise, and a fall, of 0.1 since its last turn"""
    lo = L[0].copy(); hi = L[0].copy(); d = np.zeros(L[0].shape, np.int8); up, dn = [0.0], [0.0]
    for x in L[1:]:
        rise = (d <= 0) & (x - lo >= 0.1) & (lo < 0.8); fall = (d >= 0) & (hi - x >= 0.1) & (x < 0.8)
        up.append(float(rise.mean())); dn.append(float(fall.mean()))
        d = np.where(rise, 1, np.where(fall, -1, d)).astype(np.int8)
        hi = np.where(rise | fall, x, np.maximum(hi, x)); lo = np.where(rise | fall, x, np.minimum(lo, x))
    return up, dn

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('src', nargs='+'); p.add_argument('--fps', type=int, default=24); a = p.parse_args(); bad = 0
    for s in a.src:
        first, fps, L = frames(s, a.fps)
        if len(L) < 2: print(f'?       {s}: no frames'); bad = 1; continue
        up, dn = turns(L); ev = sorted([(i, 1) for i, v in enumerate(up) if v > 0.25] + [(i, -1) for i, v in enumerate(dn) if v > 0.25]); alt = []
        for e in ev:
            if not alt or alt[-1][1] != e[1]: alt.append(e)
        worst, at = 0, 0
        for i, (f, _) in enumerate(alt):
            n = sum(1 for g, _ in alt[i:] if g < f + fps)
            if n > worst: worst, at = n, f
        fl = worst / 2; ok = fl <= 3; bad |= not ok
        print(f"{'ok     ' if ok else 'FLASHES'} {os.path.basename(s.rstrip('/')):10} {fl:g} flashes in the worst second" + (f' (from frame {first + at})' if worst else '')
              + ('' if ok else '  turns at ' + ' '.join(('+' if d > 0 else '-') + str(first + f) for f, d in alt)))
    sys.exit(1 if bad else 0)
if __name__ == '__main__': main()
