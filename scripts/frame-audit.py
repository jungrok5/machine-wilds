#!/usr/bin/env python3
# machine-wilds · frame-audit.py — find what a contact sheet hides: places in a shot that flicker from frame to frame
# (a light that blinks blocks on a surface, a texture that sizzles, a cloud that swims) and edges that step in blocks.
#   python3 scripts/frame-audit.py <shot-dir> [<shot-dir> ...] [--out <dir>] [--top 3] [--thr 10] [--fail 8] [--warn 1] [--reach 12] [--scale 2]
#   python3 scripts/frame-audit.py --cut <shot-dir> ...   (a shot's first frames: is the cut-in frame smeared? see below)
#   --known <realm>/audit-known.json   shots whose flag was opened at 100 % and found to be motion (see below)
# A <shot-dir> holds a shot's frames in order (f_00000.jpg …, as trailer.mjs draws them; 12 or more in a row is enough).
#
# Why it exists (2026-11-29): the owner saw the giant's legs "sizzling" at night in a preview that had been judged on
# contact sheets — 2 frames a second, 320 px — where a flicker cannot show: it lives between two consecutive frames, at a
# pixel's size.  This looks where a person cannot look at that scale.
#
# How: for every pixel and three frames in a row, the change in and the change out.  Movement (the camera, a walking
# machine) changes a pixel one way and keeps going; a flicker goes up and comes back down (or down and up).  A pixel whose
# changes flip sign, both larger than --thr levels (of 255), and that comes back to where it was (texture sliding past a pixel
# goes on to something else; a flicker returns), after the whole frame's brightness change is taken out (a
# lightning flash is not a flicker), counts.  Counted over the frames, in 16 px blocks: a block that flips in more than a
# fifth of its frame triples is a flicker; the shot's score is how much of the picture flickers, ‰.  Lightning frames (a
# frame much brighter than its neighbours) are left out.
# Writes <out>/<shot>-flicker.jpg: the middle frame with the flickering blocks in red, the worst ones boxed and their
# 100 % crops beside it.  Prints one line a shot: FLICKER above --fail ‰ (exits 1), look (open its sheet: a wing beat, an arc,
# or a small fault) above --warn ‰, ok below.  Calibrated on the night giant's GI blocks: 22 ‰ before the fix, 0.2 ‰ after; the
# walker's beating wings alone come to about 3 ‰.
import sys, os, glob
import numpy as np
from PIL import Image, ImageDraw

args = sys.argv[1:]
def opt(k, d):
    if '--' + k in args:
        i = args.index('--' + k); v = args[i + 1]; del args[i:i + 2]; return v
    return d
out = opt('out', 'out/audit'); top = int(opt('top', 3)); thr = float(opt('thr', 10)); fail = float(opt('fail', 8)); warn = float(opt('warn', 1))
DS = int(opt('scale', 2))      # (read at 1/DS size: what flickers is a patch, not a blade of grass or a needle swaying)
R = int(opt('reach', 12))      # (how far a block may have moved between two frames, in half-size pixels: ±24 px of the picture — a camera chasing a kite moves the land more than ten)
# --known: { shot: { "ceiling": ‰, "what": …, "seen": date } } — a shot whose flag a person opened at its 100 % crops and found
# to be motion the audit cannot match (grass a metre from the lens, crowns against a bright sky: every blade and leaf moves its
# own way). Why (2026-12-04): the long cut's V1, V2, H1 and R2 stopped the join at 27–214 ‰, the same shots and about the same
# scores as the 2026-12-03 baseline judged motion. The ceiling is the shot's own full-length score with a quarter's headroom, not
# the global limit raised: the shot passes as "motion" only up to it, and a new fault that pushes it higher still fails.
known = {}
kp = opt('known', None)
if kp and os.path.exists(kp):
    import json; known = json.load(open(kp))
dirs = [a for a in args if not a.startswith('--')]
if not dirs: print(__doc__ if __doc__ else 'usage: frame-audit.py <shot-dir> ...'); sys.exit(2)
os.makedirs(out, exist_ok=True)
B = 8      # (16 px of the picture: the frames are read at half size)
# (The match was to whole half-size pixels, two of the picture's: a camera moving an odd number of pixels a frame lined up in one frame and
# missed by one in the next, and every hard edge "flickered" — a still slid by 1 or 3 px a frame scored 140–165 ‰, 2026-12-23. So the best
# whole shift is refined to a quarter of a pixel of the picture, on the full-size frame. scripts/frame-audit-test.py holds both ends: a still that
# slides scores nothing, and a flicker put into it is found as before.)
FINE = [[(y / 2, x / 2) for y in range(-2, 3) for x in range(-2, 3)], [(y / 4, x / 4) for y in range(-1, 2) for x in range(-1, 2) if y or x]]
def compensate(src, ref, full):
    # src moved to line up with ref, block by block: the shift within ±R that leaves the least difference, per B×B block
    # full: src before it was halved, averaged DS×DS at every pixel (what halving it from any starting pixel gives)
    H, W = ref.shape; hb, wb = H // B, W // B; best = np.full((hb, wb), np.inf, np.float32); out = np.empty_like(ref)
    pad = np.pad(src, R, mode='edge'); shifts = np.zeros((hb, wb, 2), np.int32)
    for dy in range(-R, R + 1):
        for dx in range(-R, R + 1):
            s = pad[R + dy:R + dy + H, R + dx:R + dx + W]
            e = np.abs(s[:hb * B, :wb * B] - ref[:hb * B, :wb * B]).reshape(hb, B, wb, B).mean(axis=(1, 3))
            m = e < best; best[m] = e[m]; shifts[m] = (dy, dx)
    out[:] = src
    yy, xx = np.mgrid[0:hb * B, 0:wb * B]; by, bx = yy // B, xx // B; r = ref[:hb * B, :wb * B]; FH, FW = full.shape
    y0 = (yy + shifts[by, bx, 0]) * DS; x0 = (xx + shifts[by, bx, 1]) * DS; low = np.full((hb, wb), np.inf, np.float32); got = np.empty_like(r)
    for step in FINE:
        at = np.zeros((hb, wb, 2), np.float32)
        for oy, ox in step:
            y = np.clip(y0 + oy, 0, FH - 1.001); x = np.clip(x0 + ox, 0, FW - 1.001); iy = y.astype(np.int32); ix = x.astype(np.int32); fy = (y - iy).astype(np.float32); fx = (x - ix).astype(np.float32)
            v = (full[iy, ix] * (1 - fx) + full[iy, ix + 1] * fx) * (1 - fy) + (full[iy + 1, ix] * (1 - fx) + full[iy + 1, ix + 1] * fx) * fy
            e = np.abs(v - r).reshape(hb, B, wb, B).mean(axis=(1, 3)); m = e < low; low[m] = e[m]; at[m] = (oy, ox); k = m[by, bx]; got[k] = v[k]
        y0 = y0 + at[by, bx, 0]; x0 = x0 + at[by, bx, 1]
    out[:hb * B, :wb * B] = got
    return out
worst = 0.0
# --cut: the dirs hold each shot's first frames (its cut-in, 4 or more): the first must follow on from the second as the
# others follow on from each other. Why (2026-12-03): WP's and WA's first frames came out smeared across the whole picture —
# the history was warmed with a camera the shot did not keep (WP boards the walker at s = 0 and the camera swings), and the
# shutter blurred that swing. The flicker audit reads the middle of a shot and never sees a cut, and a sharpness measure
# misses it (the streaks are sharp). Measured: the mean change from frame 0 to 1 over the median change after it, at half
# size — 2.1 on both smeared cuts, about 1 on a clean one. SMEAR above --smear (1.5).
if '--cut' in args:
    args.remove('--cut'); dirs = [a for a in dirs if a != '--cut']; lim = float(opt('smear', 1.5)); bad = 0
    for d in dirs:
        files = sorted(glob.glob(os.path.join(d, 'f_*.jpg')))[:6]
        if len(files) < 4: print(f'{d}: fewer than 4 frames'); continue
        L = [np.asarray(Image.open(f).convert('L'), dtype=np.float32)[::2, ::2] for f in files]
        ch = [float(np.abs(L[i + 1] - L[i]).mean()) for i in range(len(L) - 1)]; k = ch[0] / max(0.05, float(np.median(ch[1:])))
        name = os.path.basename(os.path.normpath(d)); kn = known.get(name, {}); cin = float(kn.get('cutin', 0)); stp = float(kn.get('steps', 0))
        # (known: "cutin" — a shot that opens on a flash, its first frame lit and the next not; "steps" — a camera that shakes by
        # design, a giant's footfalls carried through the ground, ±2 px a frame at 5 Hz: each up to its ceiling, read on its frames)
        bad += k > lim and k > cin
        print(f'{("flash  " if k <= cin else "SMEAR  ") if k > lim else "ok     "} {name:10s} cut-in changes {k:4.2f}× as much as the frames after ({os.path.basename(files[0])})')
        # and, over a whole shot, a step: one frame-to-frame change well above its neighbours' (where saved frames were drawn by
        # two runs — a render that went on, two browsers on one shot — the history starts again; WA, 2026-12-03: 1.7× at 172 and 206)
        allf = sorted(glob.glob(os.path.join(d, 'f_*.jpg')))
        if len(allf) > 12:
            Q = [np.asarray(Image.open(f).convert('L'), dtype=np.float32)[::4, ::4] for f in allf]; mu = [q.mean() for q in Q]
            # (where either frame is bright is left out: a bolt of lightning or a lamp's flare is a step that belongs to the shot)
            ch = np.array([float(np.abs(Q[i + 1] - Q[i])[(Q[i] < 170) & (Q[i + 1] < 170)].mean()) for i in range(len(Q) - 1)])
            # (a flash — lightning lighting the land — changes the picture one way, brighter or darker, by most of its change: a
            # resumed history or a leap changes it both ways. E1's bolts: 0.6–0.7 one-sided; WA's resume seams 0.5; motion 0.1.
            # A flash and the three frames either side of it, while it dies away, are not steps)
            side = [abs(float((Q[i + 1] - Q[i]).mean())) / max(0.05, float(np.abs(Q[i + 1] - Q[i]).mean())) for i in range(len(Q) - 1)]
            flash = set(j for i, v in enumerate(side) if v > 0.6 for j in range(i - 3, i + 4))
            for i in range(1, len(ch)):
                if abs(mu[i + 1] - mu[i]) > 0.06 * max(mu[i], 1) or i in flash: continue      # (a flash: not a step)
                around = np.concatenate([ch[max(0, i - 6):i], ch[i + 1:i + 7]]); r = ch[i] / max(0.05, float(np.median(around)))
                if r > lim and r <= stp: print(f'shake   {name:10s} {os.path.basename(allf[i])} → {os.path.basename(allf[i + 1])} changes {r:4.2f}× as much as the frames round it (known: {kn.get("what", "")[:60]})'); continue
                if r > lim: bad += 1; print(f'STEP    {name:10s} {os.path.basename(allf[i])} → {os.path.basename(allf[i + 1])} changes {r:4.2f}× as much as the frames round it')
    sys.exit(1 if bad else 0)
for d in dirs:
    files = sorted(glob.glob(os.path.join(d, 'f_*.jpg')))
    if len(files) < 3: print(f'{d}: fewer than 3 frames'); continue
    # (at half size, 2×2 averaged: the film's grain is new every frame and a pixel wide — it is not a flicker; a flicker is a
    # patch, two pixels and more)
    def load(f):
        a = np.asarray(Image.open(f).convert('L'), dtype=np.float32); h, w = a.shape[0] // DS * DS, a.shape[1] // DS * DS; p = np.pad(a[:h, :w], ((0, DS - 1), (0, DS - 1)), mode='edge')
        full = sum(p[i:i + h, j:j + w] for i in range(DS) for j in range(DS)) / (DS * DS); return full[::DS, ::DS], full
    both = [load(f) for f in files]; lum = [b[0] for b in both]; fulls = [b[1] for b in both]
    H, W = lum[0].shape; hb, wb = H // B, W // B
    means = np.array([l.mean() for l in lum])
    count = np.zeros((hb, wb), np.float32); n = 0
    for i in range(1, len(lum) - 1):
        m0, m1, m2 = means[i - 1], means[i], means[i + 1]
        if m1 > 1.25 * max(m0, m2) + 4 or m1 < 0.8 * min(m0, m2) - 4: continue      # (a flash frame: not counted)
        a = lum[i - 1] * (m1 / max(m0, 1)); b = lum[i]; c = lum[i + 1] * (m1 / max(m2, 1))
        # (each block's motion taken out first: the camera flying over a forest moves fine texture several pixels a frame, and a
        # pixel then sees one leaf after another — values that jump about, not a flicker. Each 16 px block of the middle frame
        # is matched in the frame before and the frame after within ±R half-size pixels, and compared with what it matched)
        a = compensate(a, b, fulls[i - 1] * (m1 / max(m0, 1))); c = compensate(c, b, fulls[i + 1] * (m1 / max(m2, 1)))
        d1 = b - a; d2 = c - b
        flip = ((d1 * d2) < 0) & (np.abs(d1) > thr) & (np.abs(d2) > thr) & (np.abs(c - a) < 0.5 * np.minimum(np.abs(d1), np.abs(d2)))      # (and it comes back to where it was: texture moving under a pixel goes on to something else)
        f = flip[:hb * B, :wb * B].reshape(hb, B, wb, B).mean(axis=(1, 3))
        count += (f > 0.08).astype(np.float32); n += 1
    if n == 0: print(f'{d}: every frame a flash'); continue
    rate = count / n
    rate[:1, :] = 0; rate[-1:, :] = 0; rate[:, :1] = 0; rate[:, -1:] = 0      # (the picture's edge: what comes in there has no match)
    bad = rate > 0.2
    score = bad.mean() * 1000.0
    name = os.path.basename(os.path.normpath(d))
    ceil = float(known.get(name, {}).get('ceiling', 0))
    if not (score > fail and score <= ceil): worst = max(worst, score)
    # the picture: the middle frame, flickering blocks tinted red, the worst boxed, and their crops at 100 % beside it
    mid = Image.open(files[len(files) // 2]).convert('RGB'); ov = np.asarray(mid, dtype=np.float32).copy()
    for y in range(hb):
        for x in range(wb):
            if bad[y, x]: ov[y * 2 * B:(y + 1) * 2 * B, x * 2 * B:(x + 1) * 2 * B] = ov[y * 2 * B:(y + 1) * 2 * B, x * 2 * B:(x + 1) * 2 * B] * 0.5 + np.array([255, 0, 0]) * 0.5
    im = Image.fromarray(ov.astype(np.uint8)); dr = ImageDraw.Draw(im)
    order = np.dstack(np.unravel_index(np.argsort(-rate, axis=None), rate.shape))[0]
    boxes = []
    for (y, x) in order:
        if rate[y, x] <= 0.2 or len(boxes) >= top: break
        cx, cy = x * 2 * B + B, y * 2 * B + B
        if any(abs(cx - bx) < 160 and abs(cy - by) < 120 for bx, by in boxes): continue
        boxes.append((cx, cy))
    crops = []
    for (cx, cy) in boxes:
        x0, y0 = min(max(0, cx - 120), mid.width - 240), min(max(0, cy - 90), mid.height - 180); dr.rectangle((x0, y0, x0 + 240, y0 + 180), outline=(255, 255, 0), width=3)
        frs = [Image.open(files[len(files) // 2 + k]).crop((x0, y0, x0 + 240, y0 + 180)) for k in (-1, 0, 1)]
        strip = Image.new('RGB', (720, 180))
        for k, fr in enumerate(frs): strip.paste(fr, (k * 240, 0))
        crops.append(strip)
    sheet = Image.new('RGB', (im.width + (720 if crops else 0), max(im.height, 180 * len(crops))), (16, 16, 16))
    sheet.paste(im, (0, 0))
    for k, s in enumerate(crops): sheet.paste(s, (im.width, k * 180))
    path = os.path.join(out, f'{name}-flicker.jpg'); sheet.save(path, quality=85)
    tag = ('motion ' if score <= ceil else 'FLICKER') if score > fail else 'look   ' if score > warn else 'ok     '
    note = f'   (known: {known[name].get("what", "")}; ceiling {ceil:g} ‰)' if name in known and score > fail else ''
    print(f'{tag} {name:10s} {score:6.2f} ‰ of the picture flickers ({n} frame triples) → {path}{note}')
sys.exit(1 if worst > fail else 0)
