# The three upright films — drawing and finishing them on a computer with a graphics card

The same computer and set-up as `DAY-RENDER.md` (read its notes on "drawn by" and `--headed` first). In the repository's root. Shots and order: `VERTICAL-SCENARIO.md`.

```
npm install --no-save playwright-core

# v1 · the giant: 570 frames, 23.8 s + the card's 4 s = 27.8 s
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1080x1920 --out v1 --ranges examples/iron-valley/v1-cut.json --keys --only VA1,VA4
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1080x1920 --out v1 --ranges examples/iron-valley/v1-cut.json
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --w 1080 --size 1080x1920 --out v1 --ranges examples/iron-valley/v1-cut.json --wav v1-score.flac --to upright-v1-address.mp4
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --noaddress --w 1080 --size 1080x1920 --out v1 --ranges examples/iron-valley/v1-cut.json --wav v1-score.flac --to upright-v1-no-address.mp4

# v2 · the hands on it: 576 frames, 24.0 s + the card's 4 s = 28.0 s
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1080x1920 --out v2 --ranges examples/iron-valley/v2-cut.json --keys --only VB1,VB2
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1080x1920 --out v2 --ranges examples/iron-valley/v2-cut.json
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --w 1080 --size 1080x1920 --out v2 --ranges examples/iron-valley/v2-cut.json --wav v2-score.flac --to upright-v2-address.mp4
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --noaddress --w 1080 --size 1080x1920 --out v2 --ranges examples/iron-valley/v2-cut.json --wav v2-score.flac --to upright-v2-no-address.mp4

# v3 · what the code does: 672 frames, 28.0 s + the card's 4 s = 32.0 s
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1080x1920 --out v3 --ranges examples/iron-valley/v3-cut.json --keys --only VC1,VC4
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --page docs/index.html --size 1080x1920 --out v3 --ranges examples/iron-valley/v3-cut.json
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --w 1080 --size 1080x1920 --out v3 --ranges examples/iron-valley/v3-cut.json --wav v3-score.flac --to upright-v3-address.mp4
node examples/iron-valley/trailer.mjs examples/iron-valley --gpu --join --nohead --noaddress --w 1080 --size 1080x1920 --out v3 --ranges examples/iron-valley/v3-cut.json --wav v3-score.flac --to upright-v3-no-address.mp4
```

- For each film: a look at two shots, the frames (stopped, the same line goes on where it was), the finish with the address, the finish without it.
- The sounds `v1-score.flac`, `v2-score.flac`, `v3-score.flac` are not in the repository (`CLAUDE.md`); the owner has the files: put them in the root. They were made by
  `node scripts/sound-events.mjs examples/iron-valley --ranges examples/iron-valley/v1-cut.json --name v1` and
  `python3 scripts/score.py examples/iron-valley --name v1 --lib examples/iron-valley/out/sound/page` (and v2, v3), from the plans `v1-sound.json` … and the page's own sounds.
- Before one is shown: `references/FILM-QA.md` by eye, three frames in a row at 100 %: VA1 (the foot), VA3 (the lightning at frames 12–18, and its later strokes), VB1 (the jump), VB2 (leaves), VC1 (rain), VC4 (the line of light).
  Where there is Python: `python3 scripts/frame-audit.py examples/iron-valley/out/v1/<shot>` for every shot.
- **No MP4 goes into any branch**: this repository is public.
