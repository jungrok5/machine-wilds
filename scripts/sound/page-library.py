#!/usr/bin/env python3
"""machine-wilds · page-library.py: the live page's own sounds (sounds/, committed) laid out as the library scripts/score.py reads, so a film can be given
sound on any machine, with nothing made anew and nothing fetched.
  python3 scripts/sound/page-library.py <out-dir>        then: python3 scripts/score.py <realm> --name <film> --lib <out-dir>
Writes <kind>_<n>.wav (each hit or shot of sounds.json by itself, each loop whole) and the music as it is (music_day1.mp3 …, the names a plan uses)."""
import json, os, shutil, subprocess, sys
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'sounds')
if len(sys.argv) != 2: sys.exit(__doc__)
out = sys.argv[1]; os.makedirs(out, exist_ok=True); S = json.load(open(os.path.join(here, 'sounds.json')))
# score.py's kind → the page's
KINDS = { 'giant': ['foot_giant'], 'machine': ['foot_machine'], 'small': ['foot_small', 'step_gravel'], 'deck': ['step_metal'], 'splash': ['step_water', 'splash_big'], 'land': ['land'], 'clank': ['clank'], 'wingbeat': ['wingbeat'],
  'wingopen': ['wingopen'], 'call': ['call_giant', 'call_mid'], 'cry': ['cry'], 'crackle': ['crackle'], 'sparks': ['sparks'], 'hiss': ['hiss'], 'servo': ['servo'], 'thunder': ['thunder', 'thunder_near'], 'winch': ['winch'], 'drone': ['drone'],
  'hum': ['hum'], 'air': ['air'], 'highwind': ['air'], 'roofrain': ['bed_roof'], 'dawn': ['bed_dawn'], 'day': ['bed_day'], 'night': ['bed_night'], 'mist': ['bed_night'], 'rain': ['bed_rain'], 'snow': ['bed_snow'], 'storm': ['bed_storm'],
  'fire': ['fire'], 'brook': ['brook'], 'frogs': ['frogs'], 'relay': ['relay'], 'tube': ['tube'] }
def ff(a): subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)
for kind, names in KINDS.items():
    n = 0
    for name in names:
        e = S.get(name); src = os.path.join(here, name + '.mp3')
        if not os.path.exists(src): print('no', name); continue
        cuts = e.get('at') if e and e.get('type') in ('hits', 'shots') else None
        for c in cuts or [None]: n += 1; ff([*(['-ss', str(c[0]), '-t', str(c[1])] if c else []), '-i', src, '-ar', '48000', '-ac', '2', os.path.join(out, f'{kind}_{n}.wav')])
    print(kind, n)
for f in sorted(os.listdir(here)):
    if f.startswith('music_'): shutil.copy(os.path.join(here, f), out)
