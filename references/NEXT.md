# Where the work stands, and how to go on

For whoever opens this repository next. Read `FEEDBACK.md` first (the owner's rules), then this. Keep it true: rewrite it at the end of a session, in the same PR; it is a state, not a log.

## State (2027-01-01)

- Everything is in `main` (up to the pull request this line came with) and live at <https://wilds.num2323.com/>. No pull request is open.
- Ten independent scores: the last five lie between 6.6 and 6.75 (`SCORECARD.md`, `score.json`); the goal is 9.5. The tenth read the build *before* the fifth woodlouse, so that has no score yet.
- "The long day" (`day-cut.json`, 25 shots, 3:08 with sound) and three upright films (`v1-`, `v2-`, `v3-cut.json`, 28–32 s) were designed on 2027-01-01 and drawn on the owner's own
  computer; their sound is made from the page's own sounds (`scripts/sound/page-library.py`, `*-sound.json`).
- Films: the X film (`x-cut.json`, 28 shots) and "The fifth" (`fifth-cut.json`, 7 shots, 52.8 s) are done, silent. The MP4s are with the owner, never here; a new render of either takes hours.
  The X film shows the wood's floor, the spruce and the steel as they were before PR #59: the owner was told, and it stays as it is.
- Five branches of 2026-11-28 (`art-pass`, `film-cameras`, `flight-motion`, `nimbus-cloud`, `post-pass`) show commits `main` lacks. Of a sample of their added lines about nine in ten are in `main` by another road.
  Do not merge them: they would bring old code back.

## What to do next

1. **Not another round of small mends.** Five rounds of them held the score level. What the last reviewers say would lift it:
   two or three more staged encounters with a consequence, like the fifth (`lib/86_lead.js`, KIT.md "Somebody to lead"); places composed by hand (the lookout has no view); voices for the tapes and logs
   (made voices: the owner's yes first).
   *The next time a model is made or finished* (not a job of its own): `scripts/finish-model.py` only collapses edges. The owner's other session went further from it (told here 2027-01-02, not tried here:
   a sword of 47 417 faces to 6 201, within 0.7 mm): a generated mesh is full of burrows nobody sees from outside, and they stop the collapse early. Its order: weld the points and drop the old UVs; close the gaps
   narrower than a pixel with a grid of that size; collapse; measure the distance to the original only where it is seen from outside; choose the count so that at the nearest view it stays within a pixel of the
   original; new UVs, with colour, occlusion, roughness and normals baked from the original; lighter copies for the distance on the same maps. Ask the owner for that session's tool first.
2. The small faults that are left, if one is in the way: the list under "Open" at the end of `SCORECARD.md`.
3. Never measured: a frame rate on a real graphics card, WebGPU on a phone, the sound by a person's ear. Say so whenever a score or a speed is quoted.

## The order of a piece of work

1. Branch from `main` in a worktree. A worktree shares `examples/iron-valley/assets/` by a link; without it run `fetch-assets.mjs`.
2. Change; `build.mjs <realm>` and see that it says how many sources it joined; look at stills (`stills.mjs`, `close-shots.mjs`, `play-shots.mjs`).
3. Push, then `fetch-assets.mjs <realm> --ref <that commit>` if an asset changed, then `build.mjs <realm> --cdn --out docs/index.html`, then `build.mjs <realm>`; commit `docs/`. `site-check` reads `docs/`: build it *before* the checks.
4. `bash scripts/check-all.sh <realm> <log-dir> checks` (about 45 minutes on four cores; nothing else drawn meanwhile), then `films` for what the change touches.
5. Pull request (Korean title and body, the headings of the last one), merge when all passed and GitHub says `clean`, then compare the live page with `docs/index.html` (under a minute after the merge).
6. **A film comes last**, when nothing that shows will change any more; a picture changed after it means filming again (the owner, FEEDBACK.md).

## A film, in order

1. `where.mjs` — where each machine is, and when, before a camera is written.
2. Shots in `src/82_trailer.js`, a cut in `<name>-cut.json`; key frames with `trailer.mjs . --keys`, laid out with `key-sheet.py`; move what stands in front of the lens. Then `trailer.mjs . --dry --ranges <cut>`: no `LEAP` that is not a cut, no `LENS NEAR`.
3. `cut.mjs … --try` — 24 frames from the middle of every shot: a step, a tremble, a sheet at 100 %. "The fifth" went without it, and five of seven shots were drawn twice (82 minutes).
   It is not quick: 15–23 minutes a shot, four shots at a time. Give it a cut file of the shots at risk (a camera that hardly moves, machines near it), not of all.
4. The shot list, the key sheet and the time it will take, to the owner; wait for the yes.
5. `cut.mjs` through `keep.sh`; look every 25 minutes, at frames and not only at the count (`near.py`).

**On a computer with a graphics card** the same film takes minutes, not hours: `trailer.mjs … --gpu --page docs/index.html` (installed Chrome, nothing to fetch), the finish with
`--join --wav`, and again with `--noaddress`; the exact lines are in `examples/iron-valley/DAY-RENDER.md` (Windows) and `VERTICAL-RENDER.md`.

What took how long here (four cores, no graphics card, 1440 × 810): four browsers at once draw a frame in 4.6–5.4 s between them; the flicker audits of seven shots take 20 minutes side by side; the join 5.
A shot begun in its middle draws 24 frames first that it does not keep, about seven minutes before the first file.

## Traps of the cloud machine

- GitHub: `gh api` (REST) only; `gh pr` and the like are refused. Merge with `gh api -X PUT repos/<owner>/<repo>/pulls/N/merge -f merge_method=merge -f sha=<full head sha>`.
- A command in the foreground that runs over two minutes is moved to the background or stopped: give a waiting loop at most 110 s, or run it in the background.
- Wait for a job by its process or by a file it writes last. A loop that asks `pgrep -f <words>` finds itself when the words are in its own command line.
- Four browsers are the most this machine carries. Several WebGPU pages at once end each other without an error or leave black frames.
- Timings here order the work; they are not frame rates.

## Asked by other projects, answered from here

Sessions building a WebGPU engine and a boss fight asked what carried over. The answers, each with its place in `LESSONS.md` or `PERF.md`; what is marked (opinion) was not measured.

- *What made it look better first?* The grade (true blacks, contrast), then light in the air between trees; neither needs WebGPU. Compute earned its place in what *remembers*: bent grass (256², 0.25 m), water rings (384², 0.125 m). (The order is opinion.)
- *What was not worth it?* A torch's bounced light (no pixel moved 4/255), a reflection probe for a dry concrete hall (2–3/255 at its ceiling). Fake an effect at full strength in one line before building it.
- *When does metal read as metal?* When wear follows place, not noise: paint gone at edges, rust run down from seams in finger-wide runs that stop, plates each a little off in tone and tilt
  (`lib/70_render.js`, SKIN; `lib/30_geo.js` `edge`). Stains larger than a part are camouflage. Wear thinner than a pixel fades to its mean or it glitters. (That it was this above all is opinion.)
- *Close up it goes smooth:* two turned layers of noise whose scales do not divide each other, from 8 m in, a fifth as strong on painted steel.
- *Metal goes black against the sky:* pure metal shows only what it mirrors. More light changes nothing; paint it. Look at albedo, normals and occlusion apart first (`dbg=1`, `2`, `5`).
- *From the start on WebGPU:* one stage reads sixteen textures at most: split the light pass's inputs early. Fill every mip yourself. Keep pipelines and bind groups; make no string keys a draw.
- *SwiftShader deceives:* it picks the `medium` tier (name the tier in a test); `--disable-vulkan-surface` draws and never shows (read a pixel back).
