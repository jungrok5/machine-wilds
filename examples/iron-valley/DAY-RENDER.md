# The long day — drawing and finishing it on a computer with a graphics card

Written for Windows with Chrome, Node and ffmpeg on the PATH (no Python needed). Run everything in the repository's root, in PowerShell or cmd.
The scans are read from the net by the built page (`docs/index.html`): nothing to fetch, but the computer must be online.

```
npm install --no-save playwright-core

# 1. a look first: three frames of three shots (a minute or two). "drawn by" must name the graphics card, not SwiftShader or Basic Render
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1920x1080 --out day --ranges examples/iron-valley/day-cut.json --keys --only L01,L12,L23

# 2. the film: 4412 frames into examples/iron-valley/out/day/<shot>/ (stopped, the same line goes on where it was)
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1920x1080 --out day --ranges examples/iron-valley/day-cut.json

# 3a. finished with the address on every picture (YouTube)
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --size 1920x1080 --w 1920 --out day --ranges examples/iron-valley/day-cut.json --wav long-day-score.flac --to long-day-address.mp4

# 3b. the same pictures without it
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --noaddress --size 1920x1080 --w 1920 --out day --ranges examples/iron-valley/day-cut.json --wav long-day-score.flac --to long-day-no-address.mp4
```

- The film is drawn on WebGL 2, like the films before it (the default of these commands): leave `--webgpu` out.
- If "drawn by" names a software renderer, add `--headed` to 1 and 2 (Chrome in a window; leave it uncovered). Draw all shots the same way: do not mix.
- The end card (4 s, title, the address, the © line) is made by step 3; there is no card at the start.
- Each file is 3:08. Over 200 MB, add `--crf 20` (then 22) to step 3.
- The sound, `long-day-score.flac` (3:08, the card included), is not in the repository: a film's frames, sound and MP4s are never committed here
  (`CLAUDE.md`). The owner has the file; put it in the repository's root. It was made by:
  `python3 scripts/sound/page-library.py examples/iron-valley/out/sound/page`, `node scripts/sound-events.mjs examples/iron-valley --ranges examples/iron-valley/day-cut.json --name day`,
  `python3 scripts/score.py examples/iron-valley --name day --lib examples/iron-valley/out/sound/page`.
- Before it is shown: the flicker audit, `python3 scripts/frame-audit.py examples/iron-valley/out/day/<shot>` for every shot (numpy and Pillow), and `references/FILM-QA.md`
  by eye: three frames in a row at 100 % in L01, L11, L12, L14, L23 (the lightning at frames 24–30, 94–100, 166–172) and L25.
- **No MP4 goes into any branch**: this repository is public.
