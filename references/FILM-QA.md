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
| Whole forest "sizzling" from the air — mostly the audit's own mistake | fine leaves moving several pixels a frame under a flying camera: each pixel sees leaf after leaf, which a per-pixel test read as flicker (440 ‰ with wind, shadows, GI, AA all ruled out) | frame-audit now matches each block's motion first (440 → 3 ‰) | the audit; and on the way, leaves flutter 2–4 Hz, leaf cut-out noise fixed to the leaf, the level-of-detail dither held still in films |
| Black world on the medium and low tiers, no console error | a shadow sampler bound to a depth texture never set up: every draw of the light pass invalid | site-check `lit` pages | render targets set up when made |
| Wings like foil / mirror | metal 1, roughness 0.3, blue temper tint | owner | everything old is matte, chipped and rusted (FEEDBACK "nothing shines") |
| Blue electric net over the whole walker and both wings in flight | the walker's skin glow ran at full | 100 % crop | skin glow held low, like the giants' |
| Take-off lost in a white-out of dust | a giant's heavy footfalls on a dirt road under the camera | preview | a shot may ask for less dust (`dust: 0…1`) |
| Camera through a giant's works; a landing hidden behind an awning | a chase camera on a moving giant; a landing spot under cover | key frames | cameras fixed in the giant's frame, outside it; cut where the action is seen |
| The walker missing in a shot's first frames | placed after the first frame drew | first frame of every shot | act runs before the first frame |
| A cloud ring / loop in clear weather | a divide by zero in the cloud's scud remap | 100 % crop | guarded |
| Lightning as a white sheet over the page | a HUD overlay brightening the whole screen per flash | live look | removed: lightning is a light with a place |

## Reading frame-audit

Calibrated on the night giant's GI blocks (18 ‰ before the fix, 0.2 ‰ after). It still over-reads two things that are
motion, not flicker, because their motion is not a block's: grass swaying a metre from the lens (B0, Y, PW, H1, R2) and
tree crowns against a bright sky (V1, G, T, WRECK, V2) — every blade and leaf moves its own way. A flagged shot is opened at
its 100 % crops: blades and leaf edges in new places is motion; a patch that lights and goes dark in place (a block, a
smear, a sparkle on a hard surface) is a fault. The audit of 2026-12-03 over all 43 shots found no fault of that kind once
the GI fix was in; its sheets and the list are the baseline to compare against.

## What not to trust

- A contact sheet, a downsized preview, or a single frame: they show composition, not faults.
- "check OK" and "site check OK" on the high tier alone: run the lower tiers too (site-check does).
- An agent's report: open its frames at 100 % yourself.
