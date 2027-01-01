# Film QA: what has gone wrong in a frame, and how it is caught

Every film, preview or still that goes to the owner passes this first (FEEDBACK.md: "frames are judged at 100 % over
consecutive frames"). The list grows with every new kind of fault the owner finds: write the fault, how it showed, how it
is caught, and the fix. Nothing here is judged on a contact sheet — a contact sheet (2 frames a second, 320 px) hides every
fault that lives between two frames or at a pixel's size, which is why several of these reached the owner.

## The pass, in order

1. Render the shots at the film's own size (1440×810), 24 frames or more in a row each (`cut.mjs` and `film-audit.mjs` do).
2. `python3 scripts/frame-audit.py <shot dirs…>` — fails a shot where part of the picture flickers (goes and comes back
   between frames). Open each `<shot>-flicker.jpg`: the red blocks and the boxed 100 % crops of three frames in a row.
   `cut.mjs` runs it on every shot after the render and refuses to join a cut that fails it, unless `--no-audit`.
3. Look at three consecutive frames of every shot at 100 % in the places this list names (machines under lamps, foliage
   in motion, clouds, the walker's wings, lamp beams in mist, the first frames of a shot).
4. Look at the live page on the **medium and low** tiers as well as high: `site-check.mjs` fails an unlit picture there.
5. To find a fault's source, switch passes off one at a time and compare: `?off=gi`, `?off=ao`, `?off=lamps`,
   `?beamsh=0`, `?off=cloud`, `?off=taa`, `?off=mblur`, `?q=medium`, `?q=low`.

## Faults found so far

| Fault (how it showed) | Cause | Caught by | Fix |
|---|---|---|---|
| Giants' legs and body "sizzling" with pale and orange blocks at night | screen-space bounce (GI) picked up a lamp's lens and threw hot half-size blocks that moved every frame | frame-audit; `?off=gi` | GI takes nothing from what glows, and nothing hotter than a sunlit wall (`75_post.js` giFS) |
| Pale flat cut-outs of a giant's legs in its own eye beams in mist | beam air glows behind the legs (no shadow); a leg beside a shaft read black | 100 % crop; `?off=lamps` | beam shadow maps (high/ultra/film), a soft fill from the beam's mist, narrower and softer eye beams, N1 in haze |
| Storm cloud "grainy", blocks and streaks | cloud raymarched at half size; history blended over a moving ship and camera smeared | frame-audit; 100 % crop | film tier QF: full size, twice the steps, each frame alone (`64_cloud.js`) |
| Leaves against a bright sky "flickering" in a tracking shot — the audit's own mistake | blocks matched to whole half-size pixels: an odd speed lines up and misses in turn (a sliding still scored 165 ‰) | a still slid by known amounts | frame-audit.py matches to a quarter pixel; `scripts/frame-audit-test.py` after any change to it (2026-12-23) |
| Whole forest "sizzling" from the air — mostly the audit's own mistake | fine leaves moving several pixels a frame under a flying camera: each pixel sees leaf after leaf, which a per-pixel test read as flicker (440 ‰ with wind, shadows, GI, AA all ruled out) | frame-audit now matches each block's motion first (440 → 3 ‰) | the audit; and on the way, leaves flutter 2–4 Hz, leaf cut-out noise fixed to the leaf, the level-of-detail dither held still in films |
| Black world on the medium and low tiers, no console error | a shadow sampler bound to a depth texture never set up: every draw of the light pass invalid | site-check `lit` pages | render targets set up when made |
| Wings like foil / mirror | metal 1, roughness 0.3, blue temper tint | owner | everything old is matte, chipped and rusted (FEEDBACK "nothing shines") |
| Blue electric net over the whole walker and both wings in flight | the walker's skin glow ran at full | 100 % crop | skin glow held low, like the giants' |
| Take-off lost in a white-out of dust | a giant's heavy footfalls on a dirt road under the camera | preview | a shot may ask for less dust (`dust: 0…1`) |
| Camera through a giant's works; a landing hidden behind an awning | a chase camera on a moving giant; a landing spot under cover | key frames | cameras fixed in the giant's frame, outside it; cut where the action is seen |
| The walker missing in a shot's first frames | placed after the first frame drew | first frame of every shot | act runs before the first frame |
| The walker a flat pale silhouette for one frame at a cut (WC: put into the air at s = 0) | the shutter's motion pass still held the bones of before the cut: the history is warmed with the clock standing still, and the last bones only move on when the clock does | `film-audit.mjs` cut-in (2.57×); `?off=mvel` | after the warm-up the last bones are set to this frame's (`89_cine.js`) |
| A cloud ring / loop in clear weather | a divide by zero in the cloud's scud remap | 100 % crop | guarded |
| Cloud bank as smooth brown blobs, no billows, no lit rims (WC, from below at 18.6) | erosion thresholds all ~0.5 (a Worley fbm's narrow band); an outline remapped by its coverage (a cliff); a forward phase seen side-on | 100 % crop; `L = vec3(threshold)` debug | film path CLOUD_FILM (`64_cloud.js`): stretched noise, fixed-depth margin, deep two-scale erosion, in-scatter-weighted octaves |
| Moiré of fine diagonals over the whole bank in a film frame | interleaved gradient noise held still with no history; one light jitter per pixel | 100 % crop of a still | white hash jitter, the light's jitter per step |
| Ghosts of trees and grass inside the cloud (WA) | not pinned down (it went with the film path's new march; watch for it) | 100 % crop | — |
| Storm cloud round the hull speckled white and black in a rod strike (WS) | one march a pixel through thin, hotly lit cloud, no history | 100 % crop of the flash frames | three marches a pixel on a flash's frames (film) |
| White sky clouds flat and blurry | a 2D map blurred, and the lens: WC focuses on the walker | `?off=dof` | film sky clouds marched as a 1400–2150 m layer (`20_sky.js` cloudsVol); the lens is the shot's choice |
| Lightning as a white sheet over the page | a HUD overlay brightening the whole screen per flash | live look | removed: lightning is a light with a place |

## Reading a FLICKER that is not a fault

frame-audit counts anything that goes and comes back within three frames. Some real motion does that; confirm on the
three 100 % crops before calling it a fault, and write the shot down here so the next pass does not chase it again.

- **Big wings beating near the lens (WC, ~10 ‰, 2026-12-03).** The walker's wings fill a fifth of the picture and sweep
  in and out of the same blocks every beat. The crops show a wing moving smoothly through three poses — motion, not a
  render fault. The arc on its skin was ruled out first: with it held still (`calm: true`) the score did not move.
  A shot may still say `calm: true` when a crackle on the walker would read as a glitch.
- **Grass at the lens and crowns against a bright sky (V1, V2, H1, R2: 11–214 ‰ over a whole shot, 2026-12-04).** Every
  blade and leaf moves its own way, faster than a block can be matched (R2's blades are a metre from a low lens and new
  every frame; V2 looks up through needles as the camera swings). The crops show blades and leaf edges in new places, lit
  the same frame to frame — no patch that lights and goes dark in place. The same shots scored the same on 2026-12-03.
  Such a shot is written in `<realm>/audit-known.json` with what was seen and a ceiling (its full-shot score + a quarter);
  `cut.mjs` passes the list to `frame-audit.py --known`, which prints `motion` up to the ceiling and still fails above it.
  Add a shot there only after opening its crops; never raise `--fail`. The ceilings are for whole shots (`cut.mjs`): a
  one-second window from `film-audit.mjs` can score higher and is read on its crops.

- **A lightning stroke (E1, 2026-12-22).** The bolt, its light on the wet floor and on the wall come and go in three frames.
  Over the audit's own length (24 frames at 1440×810) that is 1.3 ‰; over 12 frames at 960×540 the same stroke is most of the
  window and scores 10–29 ‰. Compare scores only at the same length and size, and judge a shot at the defaults.

## The cut-in frame

Every shot's first frame is a cut, and a cut is where the renderer's history (the TAA and the shutter's previous camera)
starts again. On 2026-12-03 the first frames of WP, WA and WS came out wrong — WP and WA smeared across the whole picture,
WS lit by a stale flash — because the history was warmed before the shot's first `act` ran: WP boards the walker at s = 0
and its camera, which looks at the walker, swung; the shutter blurred the swing. One frame, at every cut: a person sees a
jolt; the flicker audit, which reads the middle of a shot, never sees it.

- The fix is in `lib/89_cine.js`: the history is warmed on the shot's first drawn frame, after its `act` and with the camera
  it really has. Keep it there; do not warm in `C.begin`.
- `node scripts/film-audit.mjs` now also draws each shot's first 5 frames into `out/<name>-cut/` and runs
  `python3 scripts/frame-audit.py --cut` on them: SMEAR when the change from frame 0 to 1 is more than 1.5× the median
  change after it (2.1 on the smeared cuts, about 1 on clean ones). A shot whose first frame really jumps (a flash at s = 0)
  is read on its frames, not waved through.
- A cut inside a shot (WU, WR and WL cut on the frame the wings open or the walker lands) is a cut too: `step` notices
  the eye leap (more than 6 m or 25° in a frame) and starts the history there. WU's frame 50 had been smeared in every render.
  `node trailer.mjs . --dry` prints `LEAP at frame k` for each one.
- Frames saved by two runs (a render that went on after it stopped; two browsers on one shot) used to step where the
  second run began: only 4 frames were drawn ahead of it and the history keeps 0.9 of itself a frame. `trailer.mjs` now
  draws 24 (`LEAD`).
- `frame-audit.py --cut` also reads a whole shot for a STEP: a frame-to-frame change above 1.5× the frames round it
  (bright pixels left out; a lightning flash, which changes the picture one way, and the frames round it skipped). Run it
  on every shot of a film before it is joined: `python3 scripts/frame-audit.py --cut out/<film>/*`.
- The camera running into something (N1, 2026-12-03: a low camera pushed into a mossy boulder; the rock's surface and its
  near-plane cut filled a third of the frame for a second). `node trailer.mjs . --dry --ranges <cut.json>` prints one
  `LENS` line a shot: the nearest placed object's box to the camera within the frames the cut keeps. `NEAR` (under 0.15 m)
  is a prompt to look at those frames, not a verdict: a box is coarser than its mesh (DROP's dry branches and DV's
  floodlight pole came out clean on the frames; N1's boulder did not).
- **The camera through a tree** (the long day's L07, found on the finished frames by the owner's other session, 2027-01-01): the lens went through the
  top of a birch, 3 cm thick there, and the near plane cut it open. The `LENS` line knew placed objects only. It now knows the trees too
  (`LR.flora.lens`): `NEAR tree:…` is a stem or a bough under 0.6 m from the lens that stands wide *in the picture*. That one is a fault until
  the frames say otherwise. It was proved on the old camera (frame 54) before it was believed: a first version passed it, having left out thin wood.
  Leaves it does not know, nor the trees that grow on a machine's deck.

- **A camera aimed at the walker jerks when the walker's height jumps (2026-12-04).** LIFT1 (boarding the cage: the body
  steps up onto its floor in one frame) and WR (landing on the relic's walkway) each jumped 6–8 px in one frame and held —
  a STEP the flicker audit cannot see. A camera that looks at the walker through a moment its height snaps aims at the
  ground under it (LIFT1) or eases its height (WR). DROP's third-person camera opened one frame off its framing at the cut
  frame 112: the cut now starts at 113. `cut.mjs` now runs `frame-audit.py --cut` on every shot before the join, as this
  page always asked; a shake designed in (a giant's footfalls through the ground, ±2 px at 5 Hz: Y, SNOW, E1, N1) or a shot
  that opens on lightning (WS) is written in `audit-known.json` with `steps` / `cutin` ceilings after its frames are read —
  how to tell them apart: `shake` moves the whole picture ±2 px and back; a jerk moves it once, further, and holds.

## The X cut's review (2026-12-24)

Four things a contact sheet had passed three films running:
- **The walker lost at its own moment** (take-off, lift, deck landing, relay): 25 px of grey on grey. For every shot, name what it is
  about and find it at 320 px wide; if you have to look for it, the lens is wrong. A longer lens or the other side of it, not more light.
- **Violet and green stains after a flash** (WS): the history's clamp kept a fixed slack in films, as large as a night picture. It is now a
  share of what is there, in films as live. Look at the frame *after* every flash.
- **A line of light broken by cloud far behind it** (RL): what is drawn before the clouds are joined is covered by them. Such a thing
  draws in `LR.render.after`.
- **A shot fighting its weather**: `fog: k`, `ev: k` and `lamp: false` belong to a shot (`lib/89_cine.js`): fog lit by a fire is milk (SNOW), and the
  walker's lamp in the lens is a white disc.

`trailer.mjs --keys --ranges <cut>` takes `--at` inside the cut's frames. Before, it took it over the whole shot, and a third of the keys
reviewed were not in the film.

## What not to trust

- A contact sheet, a downsized preview, or a single frame: they show composition, not faults.
- "check OK" and "site check OK" on the high tier alone: run the lower tiers too (site-check does).
- An agent's report: open its frames at 100 % yourself.
- *(2026-12-24)* The storm's flash, looked at large: the cloud's underside was cut flat (its marching box ended above the ragged base); the sky over
  the ridge stood black while the land's air flashed (the sky's cloud layer was laid over the lit sky afterwards: the flash now lights that layer);
  the bolt was a white blob (its least width was reckoned for a wide lens). *Look at a flash's frames at 960 px or more, one by one: at contact-sheet
  size a hole in the sky reads as a dark cloud.* And no more than half a second of black between two flashes, or after the last.
- *(2026-12-24)* A flat lime patch in the wood under the airship's deck (WL): bare turf between the painted maps' edge and the far wood (LESSONS.md
  "Two maps that end in different places"). *In a shot from the air, look at the ground 250–400 m out, at full size, for one flat colour with a hard edge.*
- *(2026-12-24)* The crayfish's lamps swing round to the lens (C): from there the lit mist lies over the whole frame, pale and flat (median 0.16 → 0.28,
  nothing near black left), and dark flecks of clear sky show between the leaves. The cut now ends as the light turns. *Look at the last frames of a shot with a
  lamp in mist, and measure them: a contact sheet shows its middle.* The lamp's air was not on the sky behind the leaves: fixed the same day (LESSONS.md "Every beam ended where the sky began").
- *(2026-12-24)* The storm (WS) flashed five times in its worst second over the whole sky: more than three is the line broadcasters and WCAG 2.3.1 draw for
  photosensitive viewers. A burst in the cloud now has two or three flashes, 0.22–0.32 s apart (`lib/64_cloud.js`). *`scripts/flash-check.py` counts them, a shot's
  folder or a finished MP4; `cut.mjs` runs it before the join. Never raise its line.*
- *(2026-12-25)* A still, low camera beside a file of small machines trembled by a third of a pixel, five times a second: thirty small footfalls, not one great one. *`--cut` calls it a STEP;
  the shot takes `shake: 0` (LESSONS.md "A file of small machines makes a still camera tremble"), never a ceiling in `audit-known.json`.* `cut.mjs` now audits as many shots at once as it draws,
  and `cut.mjs --try` finds such a tremble before the long render (`tremble.py`: 0.30 px up and down with the shake, 0.00 without).
- *(2027-01-01, the long day's L23)* **A black line round every leaf and girder in a flash's frames**: the dark frame before lay inside the
  history's clamp at every edge. On a flash's steps (`uMove.z`, 75_post) the pixel is now this frame's. *Look at the flash's own frames at 200 %.*
- *(2027-01-01, L23)* **The searchlight white over the trees, the sky behind them black**: the airship's cloud bank is laid over the picture last and
  had no lit air before it. 64_cloud now adds the beam's (`searchAir`, a chunk of 75_post) in front of the bank. *Key frames are three instants: a
  light that sweeps past between them is found by drawing ranges (`--ranges` with `"L23":[20,27]`), not by more stills at the same places.*
