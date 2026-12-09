#!/usr/bin/env python3
# Machine Wilds · a film's sound from a library of recorded sounds (made with VARCO Sound, the owner's call 2026-12-09),
# each laid where the engine says it happens.  scripts/sound-events.mjs gives the events (every foot of every machine as it
# comes down, the calls, the faults' crackle, the strikes, the walker's feet and wings) with their distance and side, and
# the loops frame by frame (a giant near, the sky machine's drone, the air past a flight); the realm's plan
# (<realm>/<name>-sound.json) gives each shot's beds (the hour, the weather, the place) and the music.
#   python3 scripts/score.py <realm> --name youtube [--lib <realm>/out/sound/varco] [--mux a.mp4,b.mp4]
#     → <realm>/out/<name>/score.wav (+ stems/: sfx, beds, music), and a-sound.mp4 … with it under the picture
# The library is never committed (generated audio is a reference, CLAUDE.md): <kind>_<n>.wav, music as named in the plan.
# Each event: a hit from its kind's bank (one-shots are cut at their onsets: a take of five footsteps is five hits), turned
# down with distance (a giant's foot carries far, a woodlouse's does not), dulled by the air, late past 120 m by the extra
# distance over 343 m/s (a strike always by all of it), placed left or right, and some of it sent to the valley's tail.
# The music ducks under what is loud; the whole is brought to -14 LUFS, true peak under -1.5 dBTP, by ffmpeg.
import sys, os, json, glob, subprocess, zlib, numpy as np
from scipy.io import wavfile
from scipy import signal

args = sys.argv[1:]
def opt(k, d=None):
    return args[args.index('--' + k) + 1] if '--' + k in args else d
realm = os.path.abspath(args[0]); name = opt('name', 'youtube')
lib = os.path.abspath(opt('lib', os.path.join(realm, 'out', 'sound', 'varco')))
out = os.path.join(realm, 'out', name); SR = 48000
ev = json.load(open(os.path.join(out, 'sound-events.json'))); plan = json.load(open(os.path.join(realm, name + '-sound.json')))
L = ev['len'] + plan.get('card', 0); N = int((L + 2) * SR); rng = np.random.default_rng(7)

def load(path):
    if path.endswith('.mp3'):
        wav = path[:-4] + '.wav'
        if not os.path.exists(wav): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', path, '-ac', '2', '-ar', str(SR), wav], check=True)
        path = wav
    sr, x = wavfile.read(path); x = x.astype(np.float32) / (32768.0 if x.dtype == np.int16 else 1.0)
    if sr != SR: x = signal.resample_poly(x, SR, sr, axis=0)
    return x
def mono(x): return x if x.ndim == 1 else x.mean(1)
def rms(x): return float(np.sqrt(np.mean(x ** 2)) + 1e-9)
def fade(x, a=0.005, b=0.03):
    x = x.copy(); na, nb = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if na: x[:na] *= np.linspace(0, 1, na)[:, None] if x.ndim > 1 else np.linspace(0, 1, na)
    if nb: x[-nb:] *= np.linspace(1, 0, nb)[:, None] if x.ndim > 1 else np.linspace(1, 0, nb)
    return x

# ── the library: banks of hits (cut at onsets) and of whole takes, and loops ──
HITS = {'giant', 'machine', 'small', 'deck', 'splash', 'land', 'clank', 'wingbeat'}
def onsets(x):
    hop = int(0.01 * SR); e = np.array([rms(x[i:i + hop]) for i in range(0, len(x) - hop, hop)]); e = signal.medfilt(e, 3)
    pk, _ = signal.find_peaks(e, height=e.max() * 0.22, distance=int(0.18 / 0.01), prominence=e.max() * 0.12)
    out = []
    for p in pk:      # (back from the peak to where it rose: the hit's own start)
        s = p
        while s > 0 and e[s - 1] < e[s] and e[s - 1] > e[p] * 0.08: s -= 1
        out.append(max(0, s * hop - int(0.004 * SR)))
    return out
def bank(kind, maxlen=1.6):
    files = sorted(glob.glob(os.path.join(lib, kind + '_*.wav'))); takes = []
    for f in files:
        x = mono(load(f));
        if rms(x) < 0.003: continue      # (a take that came back near silent)
        x = x / (np.abs(x).max() + 1e-9) * 0.9
        if kind in HITS:
            on = onsets(x)
            for i, s in enumerate(on):
                e = min(len(x), on[i + 1] if i + 1 < len(on) else len(x), s + int(maxlen * SR)); h = x[s:e]
                if len(h) > 0.08 * SR and np.abs(h).max() > 0.3: takes.append(fade(h / np.abs(h).max() * 0.9, 0.002, 0.06))
        else:
            a = np.argmax(np.abs(x) > 0.05); takes.append(fade(x[max(0, a - int(0.01 * SR)):], 0.003, 0.08))
    if not takes: print('no takes for', kind)
    return takes
B = {k: bank(k, plan.get('hitlen', {}).get(k, 1.6)) for k in ['giant', 'machine', 'small', 'deck', 'splash', 'land', 'clank', 'wingbeat', 'wingopen', 'call', 'cry', 'crackle', 'sparks', 'hiss', 'servo', 'thunder', 'winch']}
print('banks:', {k: len(v) for k, v in B.items()})
pick_i = {}
def pick(kind):      # (round the bank, never the same hit twice running)
    b = B[kind]; i = pick_i.get(kind, -1); j = (i + 1 + int(rng.integers(0, max(1, len(b) - 1)))) % len(b) if len(b) > 1 else 0; pick_i[kind] = j; return b[j]

dry = np.zeros((N, 2), np.float32); send = np.zeros((N, 2), np.float32); beds = np.zeros((N, 2), np.float32)
def lowpass(x, fc):
    if fc >= 15000: return x
    b, a = signal.butter(2, fc / (SR / 2)); return signal.lfilter(b, a, x, axis=0).astype(np.float32)
def place(x, t, g, side, d, rate=1.0, tail=None, to=dry):
    if g < 1e-3 or t > L: return
    if rate != 1.0: x = signal.resample(x, max(16, int(len(x) / rate)))
    x = lowpass(x, float(np.clip(17000 * np.exp(-d / 220), 700, 17000)))
    if tail and len(x) > tail * SR: x = fade(x[:int(tail * SR)], 0.001, 0.12)
    s = int(round(t * SR)); x = x * g
    if s < 0: x = x[-s:]; s = 0
    e = min(N, s + len(x)); x = x[:e - s]; side = float(np.clip(side, -1, 1)) * 0.85; th = (side + 1) * np.pi / 4
    st = np.stack([x * np.cos(th), x * np.sin(th)], 1); w = float(np.clip(d / 260, 0.08, 0.7))
    to[s:e] += st * (1 - w * 0.5); send[s:e] += st * w
def att(d, ref, p=1.4): return 1.0 / (1.0 + (max(d, 0.5) / ref) ** p)

# ── events ──
G = plan.get('gain', {}); kinds = {}
# strikes the picture shows that the engine's ear did not hear (a shot's own scripted bolts): where its drawn frames flash —
# the first frame of each run of brightening — a thunder at the plan's distance, unless the ear already has one near
from PIL import Image
for sh in ev['shots']:
    fl = plan.get('flashes', {}).get(sh['name'])
    if not fl: continue
    fs = sorted(glob.glob(os.path.join(out, sh['name'], 'f_*.jpg')))
    if not fs: print('no frames for flashes in', sh['name']); continue
    r0 = int(os.path.basename(fs[0])[2:7]); m = np.array([np.asarray(Image.open(f).convert('L'))[::16, ::16].mean() for f in fs]); last = -9
    for i in range(1, len(m)):
        if m[i] - m[i - 1] > max(6, 0.25 * m[i - 1]):
            at = (i - r0) / ev['fps']
            if at - last > 1.2 and not any(e['kind'] == 'thunder' and abs(e['at'] + e['d'] / 343 - at - fl['d'] / 343) < 0.8 for e in sh['events']):
                sh['events'].append({'kind': 'thunder', 'at': at, 'd': fl['d'], 'side': fl.get('side', 0), 'flash': 1})
            last = at
for sh in ev['shots']:
    T0, ln = sh['at'], sh['len']
    for e in sh['events']:
        k, d, side, at = e['kind'], e.get('d', 10), e.get('side', 0), e['at']
        late = d / 343 if k == 'thunder' else max(0, d - 120) / 343; t = T0 + at + late
        if at + late > ln + 0.35 or at + late < -0.3: continue      # (heard in another shot: cut with the picture)
        cut = max(0.05, ln + 0.35 - (at + late))      # (rings a third of a second over the cut, no more)
        g = G.get(k, 1.0); kk = k
        if k == 'footfall':
            tn = e.get('tonnes', 50); feet = 1 + 0.25 * (e.get('feet', 1) - 1)
            kk = 'giant' if tn >= 1000 else 'machine' if tn >= 80 else 'small'
            ref, base = (110, 1.0) if tn >= 1000 else (45, 0.75) if tn >= 80 else (14, 0.42)
            gg = base * feet * att(d, ref) * G.get(kk, 1.0); rate = float(np.clip((300 / max(tn, 5)) ** 0.06, 0.85, 1.12)) * (1 + rng.uniform(-0.04, 0.04))
            place(pick(kk), t, gg, side, d, rate, tail=cut)
            if e.get('wet'): place(pick('splash'), t, gg * 0.7, side, d, 1.0, tail=cut)
        elif k == 'step':
            kk = 'deck' if e.get('surface') == 'metal' else 'splash' if e.get('surface') == 'water' else 'small'
            place(pick(kk), t, 0.3 * (1.3 if e.get('run') else 1) * att(d, 9) * G.get('step', 1.0) * (0.4 if kk == 'splash' else 1), side, d, 1.15 + rng.uniform(-0.05, 0.05), tail=min(cut, 0.5))
        elif k == 'land': place(pick('land'), t, 0.8 * att(d, 16) * g, side, d, tail=cut)
        elif k == 'call':
            if e.get('cry'): kk = 'cry'; place(pick('cry'), t, 0.4 * e.get('gain', 0.5) * att(d, 140) * G.get('cry', 1.0), side, d, tail=min(cut, 2.5))
            else: place(pick('call'), t, 0.7 * e.get('gain', 1) * att(d, 170) * g, side, d, float(np.clip(e.get('f', 80) / 80, 0.7, 1.3)) ** 0.3, tail=min(cut, max(1.5, e.get('len', 2) + 1.2)))
        elif k == 'crackle':
            dur = float(np.clip(e.get('envLen', 60) / 200, 0.2, 1.6)); src = pick('crackle'); o = int(rng.integers(0, max(1, len(src) - int(dur * SR))))
            place(fade(src[o:o + int(dur * SR)], 0.004, 0.06), t, (0.5 if e.get('own') else 0.38) * e.get('power', 1) * att(d, 9) * g, side, d, tail=cut)
        elif k == 'sparks': place(pick('sparks'), t, 0.32 * min(1.5, e.get('size', 1)) * att(d, 14) * g, side, d, tail=min(cut, 0.7))
        elif k == 'hiss': place(pick('hiss'), t, 0.26 * min(1.5, e.get('size', 1)) * att(d, 18) * g, side, d, tail=min(cut, 0.4 + 0.3 * e.get('size', 1)))
        elif k == 'servo': place(pick('servo'), t, 0.24 * (e.get('tonnes', 100) / 300) ** 0.25 * att(d, 30) * g, side, d, tail=min(cut, max(0.6, e.get('len', 1.5))))
        elif k == 'thunder': place(pick('thunder'), t, 0.95 * att(d, 700, 1.0) * g, side * 0.5, min(d, 200), tail=max(cut, 2.0))
        elif k == 'wingopen': place(pick('wingopen'), t, 0.75 * att(d, 18) * g, side, d, tail=cut)
        elif k == 'wingclose': place(pick('wingopen')[::-1].copy(), t, 0.35 * att(d, 18) * g, side, d, 1.1, tail=cut)
        elif k == 'wingbeat': place(pick('wingbeat'), t, 0.6 * e.get('amp', 1) * att(d, 16) * g, side, d, tail=min(cut, 0.7))
        elif k == 'clank': place(pick('clank'), t, 0.7 * e.get('size', 1) * att(d, 20) * g, side, d, tail=cut)
        else: continue
        kinds[kk] = kinds.get(kk, 0) + 1
print('events laid:', kinds)

# ── loops, frame by frame (each shot's own, cut with it) and beds by the plan ──
def looped(kind_or_file, n, seed=0):
    files = sorted(glob.glob(os.path.join(lib, kind_or_file + '_*.wav'))) or [os.path.join(lib, kind_or_file)]
    xs = [mono(load(f)) for f in files]; xs = [x / rms(x) * 0.1 for x in xs if rms(x) > 0.0006]      # (a take that came back near silent is left out; the rest brought to one level)
    r = np.random.default_rng(seed); y = np.zeros(n + SR, np.float32); p = 0; xf = int(0.6 * SR)
    while p < n:      # (takes end to end, each crossfaded into the next at a random point of its own)
        x = xs[int(r.integers(0, len(xs)))]; o = int(r.integers(0, max(1, len(x) // 3))); seg = x[o:]
        if len(seg) < 2 * xf: continue
        seg = seg.copy(); seg[:xf] *= np.sqrt(np.linspace(0, 1, xf)); seg[-xf:] *= np.sqrt(np.linspace(1, 0, xf))
        e = min(len(y), p + len(seg)); y[p:e] += seg[:e - p]; p += len(seg) - xf
    return y[:n]
def stereo(x, seed):      # (a bed is wide: the two sides a little apart in time)
    k = int(0.013 * SR * (1 + seed % 3)); return np.stack([x, np.concatenate([x[k:], x[:k]])], 1)
LOOP = {'drone': ('drone', 0.55, 230), 'hum': ('hum', 0.34, 38), 'air': ('air', 0.5, 25), 'ironrain': ('roofrain', 0.28, 12), 'winch': ('winch', 0.4, 20)}
loopbuf = {k: looped(v[0], N, 11 + i) for i, (k, v) in enumerate(LOOP.items())}
for sh in ev['shots']:
    T0, ln, fr = sh['at'], sh['len'], [f for f in sh['frames'] if f['t'] >= -0.05]
    s0, s1 = int(T0 * SR), int((T0 + ln) * SR); n = s1 - s0; tt = np.linspace(0, ln, n, endpoint=False); ft = np.array([f['t'] for f in fr])
    for k, (src, base, ref) in LOOP.items():
        gl, sl = np.zeros(len(fr)), np.zeros(len(fr))
        for i, f in enumerate(fr):
            for l in f['loops']:
                if l['kind'] != k: continue
                g = base * att(l['d'], ref) * G.get(k, 1.0)
                if k == 'hum': g *= (l.get('tonnes', 100) / 1000) ** 0.2 * (0.55 + 0.45 * l.get('moving', 0))
                if k == 'air': g = base * l.get('lv', 1) * float(np.clip(l.get('speed', 5) / 10, 0.3, 1.3)) * G.get(k, 1.0)
                if k == 'ironrain': g *= l.get('rain', 0.5)
                if g > gl[i]: gl[i], sl[i] = g, l['side']
        if gl.max() < 1e-3: continue
        g = np.interp(tt, ft, signal.savgol_filter(gl, min(len(gl) // 2 * 2 - 1, 9), 2) if len(gl) > 9 else gl).clip(0); sd = np.interp(tt, ft, sl) * 0.7
        x = loopbuf[k][s0:s1] * g; th = (sd + 1) * np.pi / 4; st = np.stack([x * np.cos(th), x * np.sin(th)], 1)
        dry[s0:s1] += fade(st, 0.06, 0.12)
    for b, w in plan['beds'].get(sh['name'], {}).items():      # (the shot's beds, crossfaded a quarter second either side of its cuts)
        a, e = max(0, s0 - int(0.25 * SR)), min(N, s1 + int(0.25 * SR))
        x = stereo(looped(b, e - a, zlib.crc32((sh['name'] + b).encode()) % 1000), zlib.crc32(b.encode()) % 7) * w * G.get('beds', 1.0) * 0.32
        beds[a:e] += fade(x, 0.25, 0.25)

# ── the valley's tail: one long dark reverb for everything sent to it ──
ir_n = int(2.2 * SR); r = np.random.default_rng(3); ir = r.standard_normal((ir_n, 2)).astype(np.float32) * np.exp(-np.arange(ir_n) / (0.55 * SR))[:, None]
ir = lowpass(ir, 3500); ir /= np.sqrt((ir ** 2).sum(0)); ir[:int(0.03 * SR)] = 0
wet = np.stack([signal.fftconvolve(send[:, c], ir[:, c])[:N] for c in range(2)], 1).astype(np.float32) * 0.55
sfx = dry + wet

# ── music: the plan's pieces, each from its take at its own point, crossfaded; ducked under what is loud ──
mus = np.zeros((N, 2), np.float32)
for m in plan['music']:
    x = load(os.path.join(lib, m['file'])); x = x if x.ndim == 2 else np.stack([x, x], 1)
    a, b, o = int(m['from'] * SR), int(m['to'] * SR), int(m.get('offset', 0) * SR); seg = x[o:o + (b - a)]
    seg = fade(seg, m.get('fadeIn', 1.5), m.get('fadeOut', 2.5)) * (10 ** (m.get('db', 0) / 20)); mus[a:a + len(seg)] += seg
env = np.sqrt(signal.lfilter([0.002], [1, -0.998], np.mean(sfx ** 2, 1)))      # (the effects' level, smoothed ~0.1 s)
env = signal.lfilter([0.0004], [1, -0.9996], env); duck = 10 ** (-float(plan.get('duckDb', 5)) * np.clip(env / (env.max() * 0.35 + 1e-9), 0, 1) / 20)
mus *= duck[:, None] * (10 ** (plan.get('musicDb', -6) / 20)) * 0.9

mix = sfx * (10 ** (plan.get('sfxDb', 0) / 20)) + beds * (10 ** (plan.get('bedsDb', 0) / 20)) + mus
end = int(L * SR); mix = mix[:end]; mix[-int(2.5 * SR):] *= np.linspace(1, 0, int(2.5 * SR))[:, None] ** 1.5
os.makedirs(os.path.join(out, 'stems'), exist_ok=True)
def save(p, x): pk = np.abs(x).max(); wavfile.write(p, SR, (np.clip(x / max(1, pk / 0.98), -1, 1) * 32767).astype(np.int16))
for nm, x in [('sfx', sfx[:end]), ('beds', beds[:end]), ('music', mus[:end])]: save(os.path.join(out, 'stems', nm + '.wav'), x)
raw = os.path.join(out, 'score-raw.wav'); save(raw, mix)
# loudness: two passes of ffmpeg's loudnorm (measure, then apply), -14 LUFS, -1.5 dBTP
m = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(m[m.rindex('{'):m.rindex('}') + 1]); dst = os.path.join(out, 'score.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true", '-ar', str(SR), dst], check=True)
print(dst, f"{L:.1f} s · in {j['input_i']} LUFS, LRA {j['input_lra']} → -14 LUFS")
# --mux a.mp4,b.mp4: the picture copied as it is, this sound under it → a-sound.mp4 (AAC 256 kb/s)
for v in [x for x in (opt('mux') or '').split(',') if x]:
    dst = v[:-4] + '-sound.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', v, '-i', os.path.join(out, 'score.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', dst], check=True)
    print(dst)
