# PERF — where the time goes and how the frame is kept

## What machines cost (machine-wilds)
- **Drawing**: a unit is one draw call in the G-buffer and one in each shadow cascade it reaches, whatever its part
  count: every vertex carries its bone's number and reads three texels of a float texture (192 bones × 16 units).
  Three builds a kind — the example's are 33 k / 13 k / 7 k triangles (crane), 46 k / 18 k / 10 k (relic) — chosen by
  distance against the kind's size; a unit outside the frustum is not drawn.
- **Posing**: `poseAt(unit, t)` is a few hundred microseconds of JavaScript a unit (a command is 13 samples of what
  the feet say about the ground; each trailing part poses the body once more a little earlier).
- **Lamps**: 12 a frame in the air pass at half size (a ray–sphere test, an arctangent, and for a beam a quadratic and
  six steps) and in the light pass (one more loop like the point lights').
- **Land**: a realm with a way near its rim wants the editable middle wider (`half: 320` is 1281² heights and cover
  maps of 13 MB; the build takes about half as long again as `half: 256`).
None of this was measured on a real GPU here (see below).


The page was built and checked on a machine with no GPU (Chromium's CPU rasteriser), so **frame rates on real GPUs are
not measured here**. What is measured is what can be counted: draw calls, triangles, passes and buffer sizes. What
follows is the design that keeps those in hand, and the knobs to turn if a device struggles.

## The frame
| pass | size | what it costs |
|---|---|---|
| shadow atlas | 1–4 k × cascades | geometry only (it also writes its depth in two bytes of colour, which is what the soft shadow reads); **staggered**: cascade 0 every frame, 1 every 2nd, 2 every 4th → about 1.75 cascade renders per frame instead of 3; trees use their middle level of detail; grass never casts |
| G-buffer | internal | 3 × RGBA8 + depth24; every surface opaque (no sorting, no blending); alpha-tested foliage dithered for TAA |
| ambient occlusion | ½ | 2 slices × 3–4 steps of horizon search + a depth-aware blur; off on `low` |
| air | ½ | 8–24 fog steps, one shadow tap each; the far part is a closed form |
| lighting | internal | one full-screen pass: the sun's shadow **widens with the distance to what throws it** (6 depth taps to find that distance, then 8–16 compare taps on a disc that grows with it — `medium` and above; 4 fixed taps on `low`), sky and bounce from an octahedral environment map, up to 24 lamps in a loop with a range test |
| see-through | internal | water (one mesh), then particles — each kind is **one draw**, positions computed in the vertex shader from time (nothing simulated, nothing uploaded); the giants' effects (`lib/62_vfx.js`) are six more draws: footfall bits / puffs / rings read 24 slots of uniforms (12 on `low`) that the CPU fills each frame from the footfalls and lifts nearest the eye (a few hundred µs: one `cmd` and one leg solve a lifting leg within 220 m); rain on iron is 9 k points on the machines (×`fx` of the tier) that die in the vertex shader unless it is wet and the machine is near and in view |
| lens | internal | on the tour, in a still that asks, or while walking after `L`: the focus (the median of nine depths, eased), a map of the largest blur in each 8 px tile, then 9 / 14 / 22 taps on a disc the size of the pixel's blur — pixels in focus skip it; none on `low` |
| temporal resolve | canvas | reprojects (the history is read with a five-tap Catmull-Rom filter), clips to the neighbourhood, and **resolves up** to the canvas grid: a canvas pixel takes each frame by how near that frame's sample fell to it |
| bloom, adapt, grade | canvas → small | dual-filter chain, 4–6 levels |

## What keeps it fast
- **Internal resolution is separate from the canvas.** The world is rendered at 40–100 % of the canvas size and
  resolved up over the frames: each frame's samples fall at another place within a pixel (16–48 places, more the
  smaller the frame), a canvas pixel listens to a frame by how near its sample fell, and textures are read as fine as
  the canvas asks (a level bias of log2 of the scale) — so a view held still comes up to the canvas's own detail, not
  to the small frame stretched. A governor (`lib/88_hud.js`) watches the frame rate twice a second and moves the scale
  in 0.1 steps between the tier's limits, probing upward with back-off. History stays at canvas size, so a change of
  scale does not flash. `?off=taau`, `?off=lodbias` and `?off=cubic` switch the three parts of the resolve off, to compare.
- **A phone is given pixels before frames.** Its canvas has two pixels a CSS pixel on every tier (2.4 M pixels at
  most — a tablet), it starts at 0.7 of that, and its governor aims at thirty frames a second, not sixty (`?fps=60`
  asks for sixty; `?dpr=` pins the canvas). One that holds full scale with half its frames to spare is given a canvas
  of two and a half pixels a CSS pixel, once (the scale steps down to match, and the governor goes on from there). Before, `low` drew 0.4–0.8 of a canvas of 1.5 pixels a CSS pixel and
  chased sixty: 230–350 pixels across a screen of 1170, and the page looked out of focus from its first frame
  (`references/LESSONS.md`).
- **Tiers** (`lib/10_gpu.js`): `low` (phones), `medium` (integrated GPUs), `high`, `ultra` set material size, shadow
  size and cascades, occlusion quality, fog steps, grass density and reach, tree detail distances, particle counts,
  lamp count, the steps of the water's reflection march (`ssr`: 0 on `low`, 12 / 18 / 26 above — only water pixels pay
  for it), contact shadows (`contact`: 8 steps on `high`, 12 on `ultra`, off below), the screen-space bounce (`gi`: 2 rays of
  8 steps per half-size pixel on `medium`, 3 on `high`, 5 on `ultra`, off on `low`), sky share from the height map of
  built things (8–16 taps on lit pixels within 90 m; `?off=skyshare`), the mirror on wet ground (`mirror`: 8 / 12 / 18 / 24 steps along the reflected ray's line on the
  screen and three to five halvings onto the crossing, only on smooth pixels — a dry day pays nothing), rays toward the sun (20–36 depth taps at half size, `medium` and above), the canvas's pixels a CSS pixel on a desktop. The tier is guessed from the device and can be forced with `?q=` or the gear
  button (reloads at the same spot); a device far below its tier is stepped down once automatically.
- **Materials are two texture arrays.** Every built thing is drawn by one shader with a layer index per vertex, so a
  whole house — stone, plaster, timber, tiles, glass, iron — is **one draw call**.
- **Culling.** Buildings are one mesh each; props are batched per 48 m cell; the land is chunked in rings (1 m, 2 m,
  8 m, 64 m) stitched without cracks; trees are culled and given a level of detail per instance on the CPU each frame;
  grass is drawn in tiles that are culled against the view.
- **Stateless motion.** Wind, rain, snow, smoke, flames, fireflies, birds, leaves, motes and fountain water are closed
  forms of time in vertex shaders: zero CPU per particle, zero buffer uploads per frame.
- **The sky is a table.** Scattering is integrated into a 256 × 128 texture only when the sun or the air changes; the
  environment map (128², mip-mapped) is refreshed a few times a second.
- **Weather is a few uniforms.** Wetness, puddles, snow and season are applied where surfaces write the G-buffer; the
  only extra texture is the top-down rain map, rendered once at load.

## If it is slow
0. What the look costs on `high` and above, all per pixel and all switchable: relief on stone and paving within 24 m
   (eight height taps, `?off=` has no switch — lower the tier), contact shadows (`?off=contact`, 8–12 depth taps on lit
   pixels), the bounce (`?off=gi`, half size: ~24 depth taps and a blur), the mirror on wet
   ground (`?off=mirror`; it costs in rain, when most of the ground is smooth), rays toward the sun (`?off=shafts`), the water's reflection march (`?off=ssr`). `medium` and `low` have the mirror and the water's reflection, with fewer steps, and none of the rest.
1. Look at the numbers: `P` on the page, or `realm.info()` in the console: fps, internal size, draw calls, triangles.
2. `?off=` switches parts off to find the cost: `ao`, `shadow`, `bloom`, `taa`, `grass`, `fx`, `water`, `audio`
   (and whatever the plant kits honour). `?scale=0.5` pins the internal scale; `?q=low|medium|high|ultra` pins the tier; `?fps=` sets the rate the governor holds.
3. Usual causes, in order: too many grass triangles in view (lower `tier.grass` / `grassDist`), too many full-detail
   trees near the eye (thin the planting near ways, lower `treeNear`), a view down a long street with every building
   in it (accept it, or bend the street), too many lamps in range (the loop is per pixel: keep `tier.lights` modest).
4. Budgets `check.mjs` warns about, per view on `medium`: 580 draw calls (a still draws all three shadow cascades —
   the check prints how many of the calls are shadows; the live page draws one or two cascades a frame), 4.2 M triangles.
5. `?prof=1` says which pass it is (below); `?off=pcss` goes back to the fixed shadow filter.

## Loading
The page compiles about sixty shader programs, bakes its material layers and builds the place before the first frame.
**It does not wait for the scans** (254 MB for the village, 63 MB for the starter — JPEGs and geometry, once; the
browser caches them; a phone and the `low` tier leave out the scans marked `heavy`, the whole trees, and fetch
149 MB and 41 MB):
- every surface is baked from its generated recipe at once, and the walk begins; each scan then takes its layer as its
  maps arrive (four fetched ahead, each freed after its layer), and the credit line counts them in;
- every model is placed from the box `fetch-assets.mjs` measured — stood in for props, bumped into — and is drawn
  from the frame its triangles and maps arrive, three models at a time. On arrival its maps are re-baked (two small
  passes) and its levels of detail are made (meshoptimizer, a few to a few tens of milliseconds a model: the one thing
  that can cost a frame while you walk). Which comes next is asked each time a place is free (`LR.models.wanted`): the
  one whose largest placement fills most of the view from where the walker is; before anything is placed, the order of
  the realm's own list, so what stands round the start is named first there. The surfaces come in the order the realm
  asks for them, the ground first. The heavy ones come last; a download is given up when nothing has arrived
  for `?scanwait` seconds, not when it is long (a 45 MB tree on a slow line is slow, not lost);
- only the foliage atlases (3–4 MB) are waited for: the trees' leaves are painted from them.
Stills, films and `check.mjs` (`?render=1`) wait for everything, so they are the same every time; `?stream=0` makes
the live page wait too.

**Programs are prepared before the first frame** (`LR.warm`: every full-screen pass and every material of the three
scenes is compiled and linked in the background — `KHR_parallel_shader_compile` — and waited for, the veil showing
`shaders`). Compiled on first use instead, one long shader can hold the graphics process longer than a browser's
watchdog allows on Windows, and the page is left with a dead canvas. If the context is lost all the same, the page
reopens itself once with `?safe=1` (lowest tier; bounce, contact shadows, mirrors, shafts, soft shadows, sky share and
occlusion off), and after that shows a panel that says what happened (`references/LESSONS.md`). A map that has not arrived after `?scanwait=40` seconds is given up and that layer stays its
recipe. Shader compilation takes a few seconds on most systems, longer the first time on Windows.

What a bake has read is freed through `LR.settle()`: finished first where stills are made, a moment later on the
live page. Freeing a source texture straight after the pass that read it is legal, and a software renderer under a
load of fifty model bakes lost those passes — whole material layers came out empty (`references/LESSONS.md`).

## Scanned objects and the frame
Every scanned object — a barrel, a boulder, a fern, an apple — is **instanced**: one draw call for all the copies of
one level of detail of one model in view. Each frame, on the CPU, cells of copies (32 m, 16 m for plants) are tested
against the view and the range, each copy picks its level by distance, and the instance buffers are refilled (sixteen
numbers a copy).

| | how |
|---|---|
| levels | made at load by meshoptimizer: 26 %, 6.5 % and (dense scans) 1.6 % of the triangles for solid things; for plants fewer triangles a card, then fewer cards |
| which level | the one whose triangles are about two pixels wide: `584 × size / √triangles` metres (plants `350 ×`); tiers scale it 0.6 / 0.8 / 1 / 1.3 |
| how far | solid things `320 × size` (an apple 45 m, a barrel 300 m), plants 16–45 m, thinned out by a dither over the last fifth |
| shadows | a small solid thing an eight-sided hull (28 triangles), big ones their lowest level, plants over 0.9 m their lowest level within 26 m, goods none |
| textures | two a model, sized to the thing (128–1024 px), never larger than its files |
| a whole tree | seven levels made at load (`lib/46_lods.js`): leaves thinned by lottery and enlarged, wood dropped thinnest first and then simplified — the 3.4 m thorn is 1 072 k → 498 k → 124 k → 44 k → 17 k → 5.8 k → 2 k triangles; a tree over 600 k is never drawn whole, a tree under 4.5 m has five levels; its shadow is its fourth or fifth |
| each copy | culled, sorted into cells and given its level by its own middle and its own scale — a kit piece lies tens of metres from its file's origin, and a boulder at 0.4 of the largest switches level sooner |
| memory | a geometry's vertex arrays are let go once they are on the card (`?keep=1` keeps them): the village holds about 260–290 MB of buffers, 350 MB if they were kept, 190 MB without the heavy scans |

Measured on the village on `high`, per view (drawn = everything the frame draws, shadows included):

| view | drawn | of which the scans | copies · draw calls |
|---|---|---|---|
| the old fort, from the meadow | 4.15 M | 0.61 M | 176 · 88 |
| inside the fort's gate | 4.80 M | 0.63 M | 433 · 129 |
| the scanned pier | 3.97 M | 0.19 M | 104 |
| beside a whole scanned tree (8.5 m) | 4.97 M | 0.77 M | 370 |
| a grove of scanned saplings | 4.68 M | 0.84 M | — |
| tor (fifty boulders) | 4.90 M | 0.75 M | — |
| lane | 4.65 M | 0.29 M | 457 · 117 |
| square (market) | 4.13 M | 0.30 M | 387 · 96 |
| meadow | 4.27 M | 0.63 M | 226 |
| deep wood | 4.15 M | 0.14 M | 214 · 26 |

The rest of a frame is what it was: grass 0.6–1.0 M, the land 0.4 M, trees 0.05–0.6 M, buildings and props 0.25 M,
and 1.6–1.7 M in the shadow cascades. Before the levels were right the same views drew 11–14 M: forty boulders whole
(2.8 M, and again in the shadows) and every twig pile in the forest (1.1 M) — `references/LESSONS.md`, round 2. In
round 3 the grove first drew 1.48 M of scans (one tree whole, 3.5 m from the eye) and the tor 1.53 M (the largest
boulder's distances applied to all fifty) — hence the two rules in the table above.
`check.mjs` prints `scans <copies> × <M tris>` for every view; read it. On `medium`, as the check runs it: 2.9–3.95 M
triangles and 480–570 draw calls a view — 330–380 of the calls the three shadow cascades a still draws — with 0.21–0.25 M
of the triangles the scans' (320–330 copies); 23 525 copies are placed in the whole village (13 081 of them ferns), and a
frame looks at the handful of cells near the eye.

## Where a frame's time goes — `?prof=1`
`?prof=1` (it opens the numbers panel, `P`) shows milliseconds a pass: shadows, G-buffer, occlusion, air, bounce,
lighting, see-through, lens, resolve, bloom, final. They are measured by the graphics card itself
(`EXT_disjoint_timer_query_webgl2`: desktop Chrome and Edge have it; where it is missing only the CPU side is shown),
smoothed over a few frames. This is the first thing to look at on a real machine — nothing here could measure it.

## The same picture for less (2026-12)
*(This round was held to the pixel. Since 2027-01-03 speed comes first and the eye decides: `FEEDBACK.md` "Speed". What was left out below because it changes pixels is open again.)*

Everything here was accepted only with `scripts/same-picture.mjs`: the old and the new build draw the same stills and the same
live frames in pairs and the pixels are compared, on WebGL 2 and on WebGPU. Stills differ by a mean of at most 0.02 of 255;
after a sharp turn up to 1.2 pixels in a thousand differ by more than 8, because a shadow cascade is redrawn a frame earlier.

| a live frame on `medium`, mean of nine views | before | after |
|---|---|---|
| draw calls | 400 | 240 |
| triangles | 3.36 M | 2.72 M |
| memory the page asks for (two views, same conditions) | 5.4–6.0 MB | 1.5–1.7 MB |
| JavaScript (two views, same conditions, this machine's CPU) | 14.9 ms | 11.0 ms |
| the whole frame on the software renderer, every cascade drawn (two views, twice each, alone) | 5.8–7.2 s | 3.7–4.4 s |
| of that: the three shadow cascades | 4.1–4.7 s | 2.2–2.5 s |
| of that: the G-buffer | 1.4–2.2 s | 1.1–1.5 s |

- **Shadow casters are culled by the picture**: a caster is drawn in a cascade only when its sphere, swept along the light, meets
  the view (`SH.seen`, `lib/70_render.js`), with a list of copies for each cascade. A cascade kept over frames is culled for a
  view 0.14 rad wider and 4 m larger, and redrawn when the eye has gone beyond that. `?off=shadowcull` shows the old way.
- **Parts of one material are one mesh** at each level of detail (`realise`, `lib/47_models.js`): the hall was 720 calls, now 309.
- **Nearest first**: trees, scans and, along the light, the crowns in each cascade; the land last. Depth turns away what is behind.
- **The land reads only what shows**: a layer under a weight of 0.144 adds exactly nothing and one over 0.856 hides all below, so
  neither is read; of the three turned copies, the normal is read only of those over 1/500 of the join.
- **A leaf's shadow asks one map** while no leaf falls (an evergreen, or any tree before autumn).
- **Lamps outside the view are dropped** before the light pass (`?off=lightcull`).
- **Poses** make no arrays (4.4 → 1.0 ms for the valley's machines, `scripts/pose-bench.mjs`: every number within 2.1e-11);
  `LR.hyp` stands for `Math.hypot`, which allocates and is slow.
- **A WebGPU draw is made ready without strings**: program, pipeline and bind group are kept, and only changed state is set.

The tools: `frame-cost.mjs` counts calls, triangles, JavaScript and memory by layer and function; `pass-cost.mjs` times each pass
(`--by`: each layer) on whatever draws the page; `land-hides.mjs` says what the land hides. Milliseconds from this machine are a
CPU's: they order the work, they are not a frame rate.

Tried on paper or measured, and left out:
- **Occlusion culling**: in the nine views the land hides no tile of itself, and 0–11 of 101–179 trees (at most 3 k triangles).
  It would cost more than it saves. (Buildings hiding things behind them were not measured.)
- **Dropping WebGL 2**: none of the above was held back by it, and phones and every script here draw with it.
- **Compressed textures, smaller maps, fewer samples, shorter ranges**: they change pixels. *(Open again, and the first to try if a real card misses the goal: seen side by side, in motion, by somebody who is not told which is new.)*
- **Culling on the GPU, indirect draws, render bundles**: the calls left are about 240 and WebGPU only; not worth a second path until a
  real card's `?prof=1` says the CPU is what waits.

## What the shore, the clouds and the far range cost (2026-12-22)

`pass-cost.mjs`, this machine's processor drawing 640×360, medium: at the brook 2 713 → 2 877 ms (+6 %), from the air over the ridge 1 440 → 1 663 ms
(+15 %). Of those 220 ms some 200 are the far ring's triangles (64 m cells for 128: 98 k for 24 k; `?farcell=128` puts the old ring back), which a graphics
card hardly notices and a processor drawing by hand does; the low tier keeps 128 m. The pixels' own work is the rest: about 2 %.

## What is not done
- No occlusion culling (measured: above), no GPU-driven
  culling, no compressed textures (materials are baked at load, uncompressed: about 70 MB at 512², 270 MB at 1024² — a scan
  costs the same as the recipe it replaces; each scanned model adds two textures of 0.1–11 MB).
- Scanned objects keep no metalness per texel (one number an object), no per-instance culling on the GPU (the CPU
  does it by cells), and no impostors: beyond its range a thing is gone, not a picture of itself.
- No moving shadow-casting lights other than the sun and the moon; lamps do not cast shadows.

## Measured by playing (2027-01-03)

The owner plays on a phone; nobody reads numbers off its screen. `node scripts/phone-test.mjs` builds a page of its own into
`examples/iron-valley/out/phone-test/`: a menu of four ways (WebGL 2 or WebGPU, thirty or sixty frames a second), the game, and a
recorder (`scripts/phone-test/probe.js`) that writes how every five seconds went (half, 95 % and longest frame, the page's own work, pixels,
calls, triangles, the place, the hour) into the page's database. It lives as a **private** Claude artifact that declares `db` with
`{ path: 'runs', read: 'admin', write: 'admin' }`; a session reads it with the artifact server's `db_list` (`collection: 'runs'`, `as_file`) and
`node scripts/phone-test.mjs --read <file>`. The public page carries none of it and has no such store.

- The scans travel in packs of six megabytes, fetched once by the menu for all four ways. A pack must not begin with a picture's first bytes (it
  is refused as a picture with a wrong name): each has a line of its own in front. At most 64 MB a call, so three calls; after a change of the
  code alone only `index.html` and `game.html` go again.
- A note is itself a long frame: one when the world is up, one at half a minute, then one a minute, and one when the page is left.
- After the graphics stop, an empty page runs at sixty frames a second: the recorder stops there and says `stopped`.
- What each pass costs is read from the graphics chip's own clock (`R.prof`) for forty frames at a time, by itself, every twenty seconds and where it
  runs slowly. The first version drew a pass and read a pixel back: on the Adreno 840 it told 7.5 ms of a 25 ms frame (a phone does not wait for
  other targets), so its shares are worth nothing there.
- The governor trades pixels for frames: compare the scale beside the milliseconds, and the first minute with the third (heat).
- A phone draws with WebGL 2 by `LR.wantWebGPU`'s own choice, not because it cannot do more; whether WebGPU is better there is what this page is to say.

First play (2027-01-03, Adreno 840, Android WebView, 120 Hz, WebGL 2 as the public page draws): opened 12 s after the scans; 575×1030 at 120 fps, 925×1656 at
88, then the governor, which asks a phone for thirty only, took 1028×1840 and the frame went to 18–33 ms (95 % 25–58; longest 92). The page's own work
7–9 ms (95 % 10–12). Sixty is there at a smaller picture; the time does not follow calls or triangles (100 calls 29 ms, 243 calls 19 ms) but the place.
