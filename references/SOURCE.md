# SOURCE — what this skill is made from

**The request.** The owner asked (in the motion-skills repository, https://github.com/jungrok5/motion-skills) for a walkable world in scanned-realm's quality: a thick forest
grown over the ruins of a fallen civilisation, with giant walking machines roaming it — a long-necked four-legged one
like machine-build-reel's, and others — on ground that rises and falls instead of scanned-realm's level plateau, dark,
with the lights of the machines' eyes coming through the mist; and, when the plan was shown, that the machines' legs be
solved to the uneven ground naturally (IK on slopes and bumps). The mood named was that of a well-known game of
overgrown ruins and animal-shaped machines. A mood is not a design: **no machine, name, marking, place, interface or
asset of that game (or any other) is used or imitated here**, and a realm made with this skill designs its own.

**What came from where**
| part | from | what was taken | what is new here |
|---|---|---|---|
| the engine (renderer, scans, plants, weather, walker, HUD, sound) | `scanned-realm` in motion-skills (the `living-realm` engine with scans allowed; its look after Rez's Unreal clip — see that skill's SOURCE) | all of `lib/` and `scripts/` as they stood | the skinned path, lamps in the air and light passes, `mist`, slopes for the walker, footfalls and calls, dust |
| machines as mechanisms | `machine-build-reel` (after apek's Stilt video and AnyMachine, MIT) | the method: planar limbs solved in closed form, a drum between fork cheeks on a pin, two-part cylinders whose anchors a search finds, every part on one bone, key-posed moves, checks with numbers | written again in JavaScript for the page; the ankle that leans with the fold; a wider anchor search; levels of detail; lamps |
| the walk | `walking-colossus` (after Walking Block by Leonxlnx, MIT) and `machine-build-reel`'s `motion.py` | a stateless gait: phase offsets, a planted foot fixed in the world, the body sinking into each step | footfalls planned on real land, the body from its feet, the soft reach limit, shorter steps on a grade, halts with arrival and leaving, ways worn into the land |
| scans | <https://polyhaven.com> (CC0) | surfaces, models and leaf atlases, listed per realm and fetched by script | — |
| the example's own props (`examples/iron-valley/models/`: a box van, a forklift, an engine hoist) | Varco 3D, <https://3d.varco.ai> — made on 2026-11-26 for this realm (the owner's account, private licence): an image from a prompt, then a mesh with PBR maps from the image | the prompts: "a single abandoned 1980s box delivery van … faded off-white paint with a dull orange stripe, heavy rust streaks … flat tyres, cracked windscreen … moss and dead leaves on the roof, side cargo door slid half open" · "a single old industrial forklift truck left for decades, yellow paint mostly gone to rust … bent mast with forks lowered … a few vines on the overhead guard" · "a single workshop engine hoist … red paint chipped and rusted, its chain holding a greasy old car engine block … a drip tray under it" | finished in Blender (`scripts/finish-model.py`: one mesh, real size, 10–16 k triangles, 1k maps); placed and lit at the Old Depot (`src/30_details.js`) |
| the sounds (`sounds/`: 52 kinds of effects, loops and beds, 6 pieces of music) | VARCO Sound, <https://sound.varco.ai> — made on 2026-12-21 (`squeal`, `grease`: 2026-12-23); every prompt and take in `sounds/library.json`, cut and levelled by `scripts/sound/bake.py` |
| the shelled kinds of the example (turtle, crayfish, woodlice) | a request made after seeing the shelled machines of AnyMachine, <https://github.com/apekshik/anymachine> (MIT) | the idea that a machine may carry a shell — nothing else: its code was not read for this, no design, name or asset is taken | three kinds designed for this valley: a dome of bolted scutes on four sprawled legs, overlapping oxide-red plates with claws and a jointed tail on eight, seven arch plates on six; built with this skill's kit, judged by its gym |
| films drawn frame by frame (`trailer.mjs`, `?sub=N`) and the film sky | a reference the owner gave on 2026-12-01: The Golden Line, <https://github.com/StarKnightt/golden-line> (MIT) — a code-only three.js ride whose film is drawn frame by frame from the running build | read for how it captures its film and lights its sky; no code, design or asset of it is used | each instant drawn more than once with other jitters, the film cloud tier, the frame audit |
| the clouds' shapes and light (`lib/64_cloud.js` light cache, `lib/20_sky.js` SKY3D cumulus) | a reference the owner gave on 2026-12-14: cloud-lab, <https://github.com/lovisdotio/cloud-lab> (no licence: all rights reserved) | read for its ideas only: Perlin-Worley shapes with height-graded erosion, several phase lobes and scattering octaves, a cached volume of the sun's light | written here from those ideas; no line of its code is copied, its shaders were not pasted or translated |

**What is not here.** Offline film frames (walking-colossus renders a film; this is a place to walk), generated
video, motion or sound, any downloaded rig or animation. Blender is used only to finish a realm's own props (above);
the machines are built in the page.

**Licences.** three.js and meshoptimizer (MIT, `vendor/`); naga, the wgpu project's shader translator, built to
`vendor/naga.wasm` from `tools/naga-wasm` (naga 31.0.1, MIT or Apache-2.0, <https://github.com/gfx-rs/wgpu>). Poly Haven assets are CC0; a page that reads them from
Poly Haven's server keeps the credit on the glass.
