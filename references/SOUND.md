# Sound

Everything heard is recorded-style sound from **VARCO Sound** (the owner's call: films 2026-12-09, the live page
2026-12-21), laid where the engine says each thing happens. The engine's own synthesized voices were turned down
(2026-11-28) and are gone.

## The live page

| part | file | does |
| --- | --- | --- |
| the ear | `lib/87_ear.js`; the realm's own, `examples/iron-valley/src/36_ear.js` | every frame, what happened (feet, joints, calls, faults, wings, the lift) and what lasts (hum, drone, winch, wind past a flight), each with its place |
| the engine | `lib/85_audio.js` | puts each sound at its place **as the camera sees it**, every frame: panner, level by distance, the air's filter, delay past 60 m, ridges, roofs, two rooms (valley, hall); beds, life in the trees, music |
| the library | `sounds/` (`library.json` the prompts and takes, `sounds.json` the cuts, one MP3 a kind) | every realm's; a realm's own `sounds/` adds kinds or stands in for them |
| the baker | `python3 scripts/sound/bake.py sounds --raw <takes>` | cuts blows out of takes, evens and closes loops, levels everything alike |
| the check | `node scripts/sound/sound-check.mjs <realm>` | measured: left is left, turning swaps the ears, far is duller, a voice follows its maker; played: 40-odd kinds heard while the walker plays |

`fetch-assets.mjs` copies the library into `assets/sounds/` (`--sounds-only` does just that); a `--cdn` build reads it from
jsDelivr at the pinned `--ref`, so push the commit that changes `sounds/` before building the site. A sound is fetched
when it is first wanted; music streams. `M` sound, `U` music.

Tune a kind in the table `K` of `lib/85_audio.js`: bus, half-level distance in metres, level, share of echo. Judge a take
before it goes in with an audio model and numbers (what it hears, blows, level, evenness), not by its prompt: a third of
the first takes were not what they were asked to be.

## A film: three steps

| step | tool | gives |
| --- | --- | --- |
| 1. where | `node scripts/sound-events.mjs <realm> --ranges <cut.json> --name <name>` | `out/<name>/sound-events.json`: every shot stepped without drawing while the page's ear listens from the camera |
| 2. what | VARCO Sound (`varco_text_to_sound`, `varco_music_generate`) | the library, `out/sound/varco/<kind>_<n>.wav` and the music takes — never committed |
| 3. lay and mix | `python3 scripts/score.py <realm> --name <name> [--mux a.mp4,b.mp4]` | `out/<name>/score.wav` (-14 LUFS, -1.5 dBTP), stems, `a-sound.mp4` |

The plan, `<realm>/<name>-sound.json`, is committed: each shot's beds (hour, weather, place), the music's pieces (which take,
from where, under which shots), shots whose own scripted strikes the ear cannot hear (`flashes`: a thunder on each flash of
the drawn frames), and level trims (`musicDb`, `bedsDb`, `sfxDb`, `duckDb`, `gain` per kind).

## Events → sounds

| event (ear) | kind in the library | how it is laid |
| --- | --- | --- |
| `footfall` ≥ 1000 t | `giant` | carries far (half level at 110 m) |
| `footfall` 80–1000 t | `machine` | half at 45 m; `wet` adds a `splash` |
| `footfall` < 80 t, the walker's `step` | `small` (on metal `deck`, in water `splash`) | half at 14 m / 9 m |
| `land` | `land` | |
| `call` (a move's sound, a glance) / a flyer's `cry` | `call` / `cry` | horns carry (half at 170 m) |
| `crackle` (a fault burst) | `crackle` cut to the burst's length | |
| `sparks`, `hiss`, `servo` | `sparks`, `hiss`, `servo` | short; servo by the move's length |
| `thunder` (the ear's strikes and `flashes`) | `thunder` | always late by distance / 343 m/s |
| `wingopen` / `wingclose` / `wingbeat` | `wingopen` (reversed and softer for closing) / `wingbeat` | |
| `clank` (the cage) | `clank` | |
| loops: `drone`, `hum`, `air`, `ironrain`, `winch` | `drone`, `hum`, `air`, `roofrain`, `winch` | level frame by frame from distance and speed |
| beds (plan) | `dawn`, `day`, `rain`, `roofrain`, `snow`, `fire`, `night`, `mist`, `storm`, `brook`, `highwind`, `tube` | crossfaded a quarter second over each cut |

Takes of hits are cut at their onsets (a take of five footsteps is five hits) so each lands on its frame; a sound past
120 m is late by the extra distance; far sounds lose their top and go more to the valley's tail; a sound rings a third of a
second over its shot's cut, no more. The music ducks by up to `duckDb` under loud effects.

## A new library

One VARCO call returns up to five samples for the same credits: ask for five. Prompts in English, one thing each ("heavy
robot footstep on dirt, a large metal foot thudding into soil with a short hydraulic clank"); a bed asks for "continuous".
A take that comes back near silent is skipped by `score.py`. Music: one job at a time (about two minutes), two takes each,
about 3 minutes long — the plan picks the stretch that fits.
