#!/usr/bin/env python3
"""machine-wilds · bake.py — the live page's sound library from raw takes (VARCO Sound).

  python3 scripts/sound/bake.py [<folder>] --raw <folder of <fileId>.wav|mp3> [--only kind,kind]

<folder> is sounds/ (every realm's) or a realm's own sounds/ (its kinds are added to those, or stand in for them).
Its library.json lists every kind: the prompt, the takes used (VARCO fileIds) and how they are cut.
  hits   a take of footsteps is cut at its blows; every blow becomes one sound of the kind
  shots  a take is one sound, its silence trimmed off (max: longest, s)
  loop   takes laid end to end with crossfades into one seamless round, mono (a sound with a place)
  bed    the same, stereo: the sides run through the takes in another order (the air all round)
  music  one track, re-encoded
All shots of a kind share one MP3 (a sprite), so a kind is one request.  Out: <folder>/<kind>.mp3 and sounds.json
{ kind: { file, type, at: [[start, seconds], …] | loop: [from, to] } }, in seconds of the file.  An encoder may shift a file by some
50 ms: a sprite's first blow is at a known time (HEAD) that the page measures after decoding, and a loop has more of
itself on both sides of its round, so neither depends on it.  Needs numpy, scipy, soundfile, ffmpeg."""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from scipy.signal import butter, oaconvolve, sosfilt, resample_poly
SR, HEAD, GAP, PAD = 44100, 0.1, 0.12, 0.25
a = sys.argv[1:]; out = a[0] if a and not a[0].startswith('--') else 'sounds'; raw = a[a.index('--raw') + 1]; only = a[a.index('--only') + 1].split(',') if '--only' in a else None
plan = json.load(open(os.path.join(out, 'library.json')))['kinds']
tab = os.path.join(out, 'sounds.json'); table = json.load(open(tab)) if os.path.exists(tab) else {}
db = lambda x: 10 ** (x / 20)

def load(t):
    y, r = sf.read(os.path.join(raw, t + '.wav')); y = y.mean(1) if y.ndim > 1 else y
    y = resample_poly(y, SR // 100, r // 100) if r != SR else y
    return sosfilt(butter(2, 28, 'hp', fs=SR, output='sos'), y)
def env(y, w=0.012): n = int(SR * w); return np.sqrt(np.maximum(oaconvolve(y * y, np.ones(n) / n, 'same'), 0) + 1e-12)
def fade(y, i, o): y = y.copy(); i, o = min(int(i * SR), len(y) // 2), min(int(o * SR), len(y) // 2); y[:i] *= np.linspace(0, 1, i); y[len(y) - o:] *= np.linspace(1, 0, o) ** 1.6; return y
def level(y, target):                                             # its loudest tenth of a second at the target, its peaks bent under -1 dB
    y = y * db(target) / max(1e-6, env(y, 0.1).max()); k = 0.72; m = np.abs(y); return np.where(m <= k, y, np.sign(y) * (k + (0.89 - k) * np.tanh((m - k) / (0.89 - k))))
def trim(y, most, floor=-42):
    e = env(y); on = np.where(e > e.max() * db(floor + 14))[0][0]; s = max(0, on - int(0.006 * SR)); live = np.where(e > e.max() * db(floor))[0]; end = min(live[-1], s + int(most * SR)); return fade(y[s:end], 0.003, min(0.6, 0.35 * (end - s) / SR))
def hits(y, most, per):
    e = env(y); top = e.max(); found = []; o = np.argsort(-e[::64]) * 64
    for i in o:
        if e[i] < top * db(-13) or len(found) >= per: break
        if all(abs(i - j) > 0.3 * SR for j in found): found.append(int(i))
    r = []; found.sort()
    for n, p in enumerate(found):
        s = p
        while s > 0 and p - s < 0.12 * SR and e[s] > e[p] * db(-24): s -= 32
        s = max(0, s - int(0.004 * SR)); stop = min(len(y), s + int(most * SR), found[n + 1] - int(0.09 * SR) if n + 1 < len(found) else len(y)); seg = y[s:max(stop, s + int(0.12 * SR))]
        r.append(fade(seg, 0.002, 0.45 * len(seg) / SR))
    return r
def round_(ys, x=0.9):                                              # takes end to end, crossfaded, the last into the first
    ys = [y / max(1e-6, np.sqrt((y * y).mean())) for y in ys]; m = int(x * SR); ys = [y for y in ys if len(y) > 3 * m]; L = sum(len(y) - m for y in ys); o = np.zeros(L); p = 0; u = np.linspace(0, np.pi / 2, m)
    for y in ys:
        y = y.copy(); y[:m] *= np.sin(u); y[-m:] *= np.cos(u); o[np.arange(p, p + len(y)) % L] += y; p += len(y) - m
    return o
def steady(y, how):                                                 # slow swells evened by `how` (0 as it is, 1 flat)
    n = int(1.2 * SR); e = np.sqrt(np.maximum(oaconvolve(np.concatenate([y[-n:], y, y[:n]]) ** 2, np.hanning(n) / np.hanning(n).sum(), 'same')[n:-n], 0) + 1e-9); return y / (e / e.mean()) ** how
def write(kind, y, rate):
    y = np.asarray(y); f = os.path.join(out, kind + '.mp3')
    with tempfile.NamedTemporaryFile(suffix='.wav') as t: sf.write(t.name, y, SR, subtype='PCM_16'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', t.name, '-c:a', 'libmp3lame', '-b:a', rate, f], check=True)
    return f
for kind, k in plan.items():
    if only and kind not in only: continue
    t = k['type']; e = { 'file': kind + '.mp3', 'type': t }
    if t == 'music':
        src = os.path.join(raw, k['takes'][0] + '.mp3'); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-af', 'loudnorm=I=-20:TP=-2:LRA=11', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(out, kind + '.mp3')], check=True)
        e['seconds'] = round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(out, kind + '.mp3')])), 1); note = f"{e['seconds']} s"
    elif t in ('hits', 'shots'):
        segs = []
        for tk in k['takes']: y = load(tk); segs += hits(y, k.get('max', 0.8), k.get('per', 4)) if t == 'hits' else [trim(y, k.get('max', 6))]
        segs = [level(s, k.get('level', -13)) for s in segs if len(s) > 0.05 * SR]; y, at = [np.zeros(int(HEAD * SR))], []; p = len(y[0])
        for s in segs: at.append([round(p / SR, 4), round(len(s) / SR, 3)]); g = np.zeros(int(GAP * SR)); y += [s, g]; p += len(s) + len(g)
        write(kind, np.concatenate(y), k.get('rate', '80k')); e['at'] = at; note = f'{len(at)} sounds, {p / SR:.1f} s'
    else:
        ys = [load(tk) for tk in k['takes']]; ys = [y[int(0.15 * SR):len(y) - int(0.15 * SR)] for y in ys]
        A = steady(round_(ys), k.get('steady', 0.5))
        if t == 'bed':
            B = np.roll(A, int(len(A) * 0.43)); C = np.roll(A, int(len(A) * 0.71)); y = np.stack([A + 0.75 * B, A + 0.75 * C], 1)      # one air, two far sides
        else: y = A[:, None]
        y = y * db(k.get('level', -24)) / np.sqrt((y * y).mean()); m = np.abs(y); q = 0.6; y = np.where(m <= q, y, np.sign(y) * (q + 0.29 * np.tanh((m - q) / 0.29))); n = int(PAD * SR)
        write(kind, np.concatenate([y[-n:], y, y[:n]]), k.get('rate', '128k' if t == 'bed' else '80k')); e['loop'] = [PAD - 0.1, round(PAD - 0.1 + len(y) / SR, 5)]; note = f'{len(y) / SR:.1f} s round'
    table[kind] = e; print(f"{kind:14} {t:5} {note:24} {os.path.getsize(os.path.join(out, kind + '.mp3')) / 1024:6.0f} KB")
table = { k: table[k] for k in plan if k in table }; json.dump(table, open(tab, 'w'), separators=(',', ':'))
print('all', round(sum(os.path.getsize(os.path.join(out, v['file'])) for v in table.values()) / 1048576, 1), 'MB')
