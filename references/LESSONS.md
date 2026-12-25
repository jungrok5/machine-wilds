# LESSONS — what went wrong, why, and the fix

Three parts. First what was learned putting **walking machines on uneven land** into the engine (this skill). Then what
was learned putting scans into it (scanned-realm), then the engine's own list (living-realm): every one still holds.

## Machines on the land (machine-wilds)
- **The body jumped a metre and a half when a foot lifted.** → Its height was "ride over the mean of the feet, then, if
  a leg is over-stretched, come down by the excess": the excess vanished the moment the stretched leg went into swing.
  → The height is bounded by every leg's own limit — hip height over that leg's ground, a swinging leg counted through
  its swing (its ground eases from the last footfall to the next) — the bound is soft (a smooth minimum), and the
  whole is eased through a window. The instant correction stays as a last resort and `gym` fails if it runs.
- **A five-tap average is not smooth.** → The body's vertical speed stepped whenever a tap crossed a kink: 3 m/s² on a
  machine of 86 tonnes. → Thirteen taps of a raised cosine; the limit of a leg rounded off; the sink into a landing a
  raised-cosine pulse instead of `t·e^-t` (whose second derivative at the start is its largest value). The check
  measures the body's acceleration over 0.3 s and fails over 1.6 m/s² for heavy machines.
- **The ankle folded backward at a long reach forward.** → A three-segment leg's tarsus leaned a fixed angle; with the
  foot far ahead and the leg nearly straight the shin came round past it. → The tarsus leans with the fold (it takes
  60 % of the shin's swing) and never comes within 20° of the shin's line.
- **No cylinder fitted the knee.** → Twice. First the leg stood too crouched (75 % of its reach): every joint swung
  twice as far as with 86 %. Then the search only tried anchors in the middle of each part: a wide swing wants one eye
  near the pin and the other far along its part, where the length changes little with the angle. → `ride` set for
  80–88 %; the search covers 10–85 % of the upper part and 8–62 % of the lower; barrel radius is its own number
  (`bar`) so a colossus does not get a barrel 1.7 m thick.
- **Footprints tripped the next foot.** → A print 22 cm deep in a 1.7 m bowl has a 23° wall; the hind foot landed on
  the front foot's wall and the check said the sole could not turn that far. → Prints are 6 % of their radius deep,
  with a wide soft profile.
- **A way cut a bench into the hillside with a wall of stretched earth above it.** → The engine's `road()` eases the
  ground with a 2.5 m margin. → Ways are eased by the machine code: toward level across, a skirt 1.2 half-widths or
  2.6 times the cut on either side, the grade along it capped (cut and fill), its bumps put back afterwards.
- **A way worn level makes the terrain walk pointless.** → Eased 80 %, not 100 %, with its own roughness returned and
  the rises and falls along it kept: on the side-view sheet the legs must be at different lengths.
- **The land's edit zone ends before its edge.** → The colossus's way ran where strokes fade out (the last 28 m of
  the editable middle): half-eased ground, cliffs. → The land was made 640 m wide for a way at 240 m.
- **Three carriers walked through each other.** → 9.5 s apart at 1.5 m/s is 14 m for a machine 12 m long with legs.
  → `check.mjs` walks every pair of units through a lap and fails when two come within their legs' reach.
- **Stains swam over a walking machine.** → Grime, moss and grain were looked up at the world position. → A skinned
  mesh passes its rest position to the fragment shader and those lookups use it.
- **A still at the wrong hour.** → Still mode took the engine's default (16:24, clear), not the realm's
  (`weather: { tod, weather }`); twenty minutes of renders were of a sunny afternoon. → A still starts in the realm's
  own hour and weather.
- **A lamp at 100 m, looked into, whites out the picture.** → The beam's forward peak times a power set for seeing it
  from the side. → Powers are set looking into the beam; a relic's eyes at 150, a crane's search light at 90, a
  carrier's at 22 read as cones from the side and as a glare (not a blank) from in front.
- **Guessing where a machine is costs two minutes a guess.** → On a CPU a still takes that long. → The walk is a pure
  function of time, so Node knows where every unit is at any second: ask it for the camera, then render once.
- **A vm context made the land take 28 s in Node.** → Every `Math` and `LR` was looked up through the context's
  interceptors. → The gym runs the sources as one function with their globals passed in: 1.4 s.
- **Night in the mist was a blank picture.** → `check.mjs` measured it: light 0.13 ± 0.02. Fog after dark was lit only by
  what the sky dome gave, which is what the trees got too: everything the same dark. → The mist holds a light of its own
  after dark (`glow` in the look → `uAirGlow` in the air pass, on the marched part and on the far haze): trunks and machines
  are shapes against it, and the lamps still own the picture. The dawn hour (5–6) needs nothing: the engine's morning mist
  with a low sun is already shafts through the trees.
- **A crane's neck went through the viaduct it walked under.** → Its way crossed the viaduct line twice: once through the gap
  made for it, once under a standing span 20 m up — and the machine is 25 m tall. Nothing checked heights. → The way goes
  round the south abutment (and now crosses the walker's road by the way in, which is the better picture). Draw every way
  over the ruins on the map before building either.
- **Parapets 22 m up stopped the walker on the ground beneath them.** → Solids are circles and boxes on the map. → A solid may
  carry `{ y0, y1 }`: it stops only who is at that height, and neither the footing nor the way check counts it.
- **A still inherits the hour of the still before it.** → `shot({ cam })` without `tod` and `weather` keeps whatever the last
  one set: a batch that mixes hours must name them every time.
- **A tour along the road walked through the cars parked on it.** → The walk map (`check.mjs --walk`) shows it in
  one picture; the cars went to the verge.
- **"Rusted, mossed hydraulics under some pale shells" was asked for; the watcher came out showroom white.** → The
  materials had rust and moss in them, but a pale ceramic shell never reached the threshold of either, and nothing on
  a cast sheet at noon asks "how old is this?". → Every kind has an `age`: the kit lowers the vertex's alpha in
  patches laid in the machine's own space (more on what faces up), and the surface turns that into grime, into rust
  streaks that run down from seams, and into moss — all walking with the machine. *Rule:* read the look the owner
  named off the cast sheet word by word before any mood still; mist hides exactly what was asked for.
- **A flyer turned about in a circle is never level.** → The first kite sheet showed wings "hanging" in every side
  view: the studio's oval kept it banked 25° the whole way round. → A flyer's studio is two long straights joined by
  half circles; it is turned about on a straight, in the middle of a downstroke, and shown banked on purpose after.
- **A skein strung out over 180 m is five birds, not a flight.** → Offsets of three seconds at 14 m/s are 45 m apart.
  → Closed up to about a second — and then, in the one tight turn of the line, two of them came within six metres with
  nine-metre wings: the gym judges each unit alone, only `check.mjs` measures pairs, and it had not been run after
  the change. Two seconds apart, a little to one side and above. *Rule:* after moving any unit's offset or shift, run
  the pair check before anything is rendered — a film was made with the wrong spacing.
- **The kites' line climbed 27° and pulled 2.6 g.** → A line through points sixty metres apart with twenty metres of
  height between them is a roller coaster. → No turn tighter than forty metres at 14 m/s, no more than one in four up
  or down; `gym` fails on pitch, bank and load.
- **Mist at dawn was a white wall.** → The engine thickens the air sixfold at dawn, which is right for clear weather
  and absurd on top of a look that is already mist. → Capped; a look that is mist grows by a quarter at most.
- **Far hills in lawn green with white caps turned a noon still into a cartoon.** → Above the far forest's tree line
  the land fell back to turf, and the far forest's own albedo was nearly a meadow's. → A wood seen across a valley is
  dark (its crowns shade each other), and above the trees the biome is rock. Look at one clear-noon still for the
  horizon even if the piece is all mist.
- **A lone dark cloud hung in the mist like an ink blot.** → Under mist the sky still broke into clouds, unlit at night
  against the glowing air. → A mist look closes the sky (`cloud: 1`).
- **A planted tree stood on a way that had been moved.** → Scatters ask `wayDist`; three trees placed by hand did not.
  → `check.mjs` names the first solid on a way; hand-placed things are checked like the rest.
- **The film's sound came back empty.** → Audio is off in a render page; the offline render refused too. → `film.mjs
  --sound` opens the page with `sound=1`.
- **"Can't I jump off the bridge and go to the machine? It stops me."** → The set piece put the walker 26 m from a
  machine and behind a three-metre invisible wall: the barriers' solids had been given `y1: Y + 3` so that nobody could
  leave the deck. The owner's first wish on the live page was the obvious one. → Solids carry their real tops; a hop
  gets a walker onto anything about a metre high and over it; stepping off a deck is a fall with gravity, a landing and
  a way on. *Rule:* never fence the walker off from the thing the place is about — if the picture makes them want to
  go there, the page lets them, and the brief says how they get back.
- **A trailing `//` swallowed the rest of a one-line handler — for the third time.** → The page loaded to nothing and
  the test waited ten minutes for it. → `new Function(source)` on every edited file before a build; a test that waits
  for a page has a timeout and prints the page's errors as they come.
- **A body that follows a hand cannot be planned — and the first rule for its feet left one a metre behind.** → "Lift a
  foot when it is half a step behind" works only in a steady walk: from a stand both feet are under the hip, the first
  lifts late, and by the time it lands the other is beyond the leg's reach; the reach guard then dropped the body two
  metres. → A foot leaves when the other can carry the body for as long as the swing takes (from a stand: at once, a
  short quick step); a foot the hip has outrun is lifted whatever else is true; the hip's height is bounded by what
  the legs reach, never corrected by more than a hand's breadth in a frame.
- **Walking down a steep bank, the body dropped a hand's breadth at every step.** → Its height came from the feet that
  were down; the leading foot lands lower, and the limit arrived with it. → Through each swing the limit comes down
  from the foot that stands to the place the other will: a descent is walked down.
- **Everything added to the hip's height after the limit must only lower it** (a breath, the rise of mid-stance, a
  landing's rebound) — or the leading knee goes straight exactly where the leg is longest.
- **A 76° knee found no cylinder on a small leg.** → Drum and barrel sized like a colossus's in proportion left no room
  between pin and lug. → Slim joints on a small machine; a hip that swings through a right angle is a rotary drive.
- **The avatar's exercise must be walked again after the land is pressed** — its footfalls stood 78 mm off ground that
  the other machines' footprints had since lowered.
- **A still's camera is not the walker.** → The body (and its shadow, and its lamp) stood at the spawn point in every
  still. → Hidden in the first view; no shadow and no lamp in a render unless asked (`torch=1`).
- **Cast-sheet tiles of a walk were blocked by the 1.75 m figure** — it stood beside a way, and the walker's body walks
  past where it stands. It stands behind the start instead.

- **"Put in the ones with shells too — monsters, all sorts."** → Three more kinds for one valley (a turtle under a dome,
  a crayfish in plates with claws, a file of woodlice) took more from the numbers than from the parts. A woodlouse's
  body snapped about for a third of its lap: the swing's default clearance is a quarter of a metre, a third of its leg
  → `clear` in its own size. The course asked it to step off a wall taller than itself → the course's drop, ditch and
  mound now come in the kind's size. The turtle's hip cylinders found no anchors until its legs were longer — and then
  it stood a metre and a half above its `ride`, on tanks that hung below its `belly` box → both declared as built.
  Four in file walked into each other at the first halt → halts placed per machine so the file stops as one. A post
  with a 14 s breath and a 20 s move was "150 mm off a lap later" → the loop made whole breaths. See MACHINES.md,
  "Small kinds, sprawled kinds, files and posts".
- **A shell is a loft with half its ring left out.** → `k.loft(axis, rings, { from, to, caps: false })` over the upper
  half is a dome; the same rings a few centimetres larger over a narrow band are its rim; plates that overlap are short
  lofts, each a little smaller than the one before, each ending a little wider than it begins. Scutes are `k.hatch`
  along the dome's own normal. Nothing here needed a new part in the kit.

- **"Like a trailer: a free camera that roams, follows a bird down, then goes to the character."** → The reel (`film.mjs`)
  has cameras but no body in it; the player film had the body but only its own eye. A trailer needs both: the body driven
  by keys every frame (`P.keys`, `P.update`), the camera placed after it (`cam.position`, `cam.rotation`) and before the
  frame is emitted, the clock owned by the script. `examples/iron-valley/trailer.mjs` is that: shots as `{ T0, start,
  act(s, keys), cam(s) }`, a dry pass first (where does the body go), three key frames a shot (is it in the picture), then
  the long render. Found on the way: the walk ended 18 m short of the rim way, so nobody could go under the relic → the
  realm's `world.radius` to 262; a low camera in reeds sees reeds → two metres up at the tarn; a body on a bank below the
  camera falls out of the bottom of the frame → check its feet's height, not just its place on the map.
- **A red rectangle in the mist.** → With the crayfish's lamps at 2.4 × and the camera 20° off its nose, hard straight
  edges crossed the picture: the camera was inside a lamp's cone, and a cone seen from inside ends on straight lines. →
  Camera 60° off the nose (beams read as shafts), the flare lowered to 1.5 ×. The beam's edge in the air pass is still
  hard from inside; a film keeps its camera out of the beams.

- **Beside a painting of a walking rig in a drowned city, ours was a rust-red lump on thin legs.** → The owner brought a
  reference picture and asked what would lift ours. What differed, in order of what it cost the eye: one colour (every
  role was rust plate) → works paint: grey frames, cream casings, yellow on what moves, all let go to rust by the same
  weathering; legs like table legs → a `casing` leg style (the spar boxed in plate, a round housing over each joint, a
  pad under the foot) and a wider leg; a flat silhouette → a landing stage off one quarter, cables slung under the edges,
  trees on the deck; red, hard evening light → a `haze` look, a thin bright mist the sun comes through, shot against the
  light. A reference is for what is missing, never for the design: the relic is still this valley's walking relay
  station. Water lying on the floor with the machines in it, vines on the ruins and lettering are still to do.

- **"Make the film something the page plays, and make the video from that."** → A film script outside the page (a
  browser driven frame by frame) cannot be watched; the same shots as data in the realm can be both played and stepped. →
  `lib/89_cine.js`: shots `{ dur, tod, weather, T0, start, act, cam }` in the realm's source, `?film=1` plays them at the
  page's own frame rate, a script steps them at 24 a second and saves what is drawn. One definition, two ways through it —
  and the live way was only trusted after it was driven through every cut in one page (28 shots, the title, the hand-over).
- **Half of a frame was the shadow maps.** → Without a GPU a 960 × 540 frame took 8.7 s; a 640 × 360 one, 7.7 s. Not the
  pixels, then. Timed with one number of the tier changed at a time (`?tierx=`): shadow maps at 1024 instead of 2048 → 4.1 s,
  and no one could tell the two pictures apart side by side; GI, reflections and AO together → 0.3 s. Measure before
  cutting what shows. (And `gl.finish()` does not wait in this browser: time a frame by reading one pixel back.)
- **Three key frames a shot, before three hours of render.** → Of 29 shots laid out blind from the gym's numbers, eight were
  wrong in ways only a picture shows: a rock in front of the lookout, a camera inside a bush, a crane hidden behind a hall,
  a body below the frame, a walker facing away from what it had come to see. One was dropped; none cost more than a minute
  to find.

- **"The film looks hazy — is that the CPU?"** → Not the pixels the CPU drew: a frame laid beside the same frame at a
  higher tier was as sharp. What made it soft was around them. The film was 960 × 540 and a player enlarged it three
  times with a blurring filter → `trailer.mjs --join` enlarges it itself to 1080p with a sharp filter and a touch of
  unsharp. Without `?q=` a page with no GPU picks the `medium` tier (512 px materials) and nothing said so → the script
  asks for `q=high`. Eleven of twenty-eight shots are haze, mist, rain or snow by design, and the woods hold damp air.
  And a 1080p encode of a forest at a quality that keeps the needles is 460 MB: the copy sent was capped at 6 Mb/s. On a
  machine with a GPU the page itself (`?film=1`) plays at the screen's own size on the `high` tier — that is the sharp one.
- **The work's name and where it lives.** → The owner asked for the repository's name small at the foot of every frame
  and on a card at both ends. `title.repo` in the realm's film; the page shows it (a card before the first shot, a mark
  at the bottom right, the card again at the end) and `--join` draws the same on the MP4. `--mute` for a silent copy.

- **The art director's pass (2026-11-28): rust read as camouflage.** → Two causes, both noise with no reason in it: the
  `paintmetal` scan (`rusty_metal_02`) carries its own big rust blotches and tiles them across a 60 m machine, and the kit's
  age patches (`weather()`) were thresholded from a low-frequency noise into rust, grime and moss. Neither knew where an edge,
  a seam or a drip would be. → The kit's geometry writer now carries, per vertex, where it lies on its panel (`edges(k)`,
  lib/30_geo: `(a, A, b, B)` in centimetres, b up the panel when it stands; boxes and polygons exactly, lofts by their ends,
  open rims and squared corners, tubes and lathes by their ends, not their poles). The machine shader reads the distance to
  the nearest edge and how far under the top edge it is: paint chips at edges and corners, rust lifts the paint beside them,
  streaks run 0.5–2 m down from every seam, grime lies along a face's foot. New materials `works` (paint) and `oxide` (old
  rust) carry no rust of their own (`wear` in their definition turns the shader on) and the age left in the vertex is even.
  The old names keep their old look: the sky machine and the walker still use them. *Rules:* a weathering pattern must have
  a cause you can point at (an edge, a seam, gravity, where water stands); a scan with baked damage is never a livery's base;
  8 bytes a vertex is the price, and a cap only gets a centre vertex when it is big enough to have a middle (≥ 15 cm) — the
  first try put one in every rivet and added 12 k triangles to the plover, which is another agent's.
- **Sky blue on a yellow leg was a mirror, not a paint.** → The "blue stickers" on Ridge's legs were the casing style's
  inspection hatch in the `joint` role: forged steel, metal 1, roughness 0.4, floating 0.6 m in front of the casing (its
  place was worked out for the shell style's bulge) — a flat mirror of the sky. The round "blue" hip caps were the same
  steel. → A casing leg has its own fittings: an access hatch let into the plate (`k.inset`: a dark groove, the cover flush
  in the casing's paint, hinges, a latch, a stencilled warning), louvres in the back, chevrons on the band under each
  joint, and joint housings in painted `works`. *Rule:* a metal surface that faces the sky shows the sky — paint what is
  painted; and a fitting placed by another style's numbers must be checked from a metre away on the close sheet.
- **A colossus has ~120 k triangles near and they go fast.** → The first pass of hatches, chevrons, cleats, bellows and
  rivets down every casing corner took Ridge from 108 k to 144 k near and 32 k to 46 k middle. `scripts/tris.mjs` builds
  every kind's three levels in Node in seconds: run it after adding fittings, before any render. Rivets are 20 triangles
  each — the first thing to drop; hinges, latches, cleats and armour plates are near-build only.
- **Far hills tiled in a grid of dark blotches.** → The engine's noise texture repeats every 1/f metres: at the far
  canopy's 0.031 that is a 32 m grid, and on a hillside a kilometre away 32 m is a few pixels — a regular pattern of dark
  dots. → Every far lookup is read twice, the second copy turned (a rotation matrix) and at a scale that does not divide the
  first, re-stretched for contrast; stands of dark conifer and lighter broadleaf come from a third, slower field; scree runs
  on steep far slopes. That was not all of it: the same frame after the fix still showed the grid. The rest was the land
  itself — the country beyond the walk was one band of noise (hills all ~220 m across), its biome chose forest or rock by
  slope, read once per far vertex (8 and 64 m apart), so every hill was a dark wooded back and a pale steep face, all the
  same size, in rows. → The far hills are domain-warped and given a second, slower octave (only beyond 300 m: the gym's
  numbers did not move), the slope limit wanders with a noise, a far vertex's biome is the mean of four reads round it,
  and the shader roughens the edge between wood and rock. *Rules:* any `texture(uNoise, xz * f)` that can be seen from far
  away needs a second, rotated octave; a pattern that survives a fix to the texture is in the geometry — look at a
  crop at 3× before changing the shader again.
- **A far wood was a carpet of white specks against a low sun.** → The billboards were given full albedo, a gloss of 0.5
  and translucency 0.6: each card caught the sun as a speck. → Far cards −30 % albedo, roughness 0.8–0.9, translucency 0.3;
  near leaves no glossier than 0.62 and 70 % of their translucency. The lime of the stock birch was a quarter too saturated
  and a quarter too bright for this valley (overridden in the realm, not the stock).
- **The rim way was a raw heightfield.** → The way's pressing (cut and fill, a skirt, a dirt print 5 m across for every one
  of Ridge's footfalls) painted the whole corridor and its banks bare `mud_forest`. Ridge passes a place once a lap. →
  After the press, the realm paints the corridor back: litter everywhere, grass where it is level, ferns on the banks and
  thickest in the hollows at their foot, the prints left at a third; and strews stones, boulders, logs and branches (not
  solid). *Rule:* what a machine's way does to the ground depends on how often it passes — paint the cover back for a
  giant that comes once in ten minutes.

## Scans in the engine (scanned-realm)
## Scans

**A scan's name is not its use.** `medieval_wood` on the beams read as courses of stone blocks from across the
square; `Barrel_01` is an oil drum (its maps are named "explosive"); `rock_07` is a 20 cm pebble with 15 000
triangles. *Fix:* read the tags, the `dimensions` and the `polycount` from the API before fetching, then judge each
on the material sheet (`?view=mats`) and on a wall from five metres — never from the id.

**Photographed albedo sits brighter than the recipes around it.** The first pass of scans made a pale village: the
sandstone quoins glared, the planks were dark, the plaster right — and the paving, which looked fine, put the square
at noon at 0.59 mean light against 0.55 generated: `check.mjs` called it washed out. The light was fine; the tones
were not matched. *Fix:* `gain` per scan (0.6 on the cobbles, 0.82 on the sandstone, 1.2 on the planks), set
against `check.mjs`'s day numbers — not by turning the sun down.

**One material name is used by many things.** Replacing `thatch` with a roof scan made every haystack a dark roof.
*Fix:* a `hay` material of its own (a copy of the generated thatch) for the props; before replacing a name, grep the
kit for who else uses it.

**A scan's height is not a recipe's height.** The engine reads a layer's height to decide where moss grows, where
paint has flaked and where water stands: recipes keep most of a surface high and its creases low. A scan with no
height map was given its brightness, a dark scan read as one deep crease, and the starter's plank walls came out
moss-green from sill to eave. *Fix:* the baker centres every scan's height (its displacement map, or its brightness
when it has none) on that map's own mean — read from its smallest mip — and lays it at 0.62 like the recipes.

**A scan cannot be turned.** Roof courses and plank grain have a direction; the baker lays every scan the same way up.
*Fix:* choose scans whose direction matches how the kit lays that material (courses across, grain along the board);
look at one roof and one door before accepting.

**A set is not an object.** Placing `rock_moss_set_01` put six boulders in a tidy 2 × 3 grid. *Fix:* every root node
of a model is also an object of its own (`'<id>#<k>'`), centred on itself.

**The scan's origin is the ground.** Seating a rock on its lowest vertex stood it on the earth it had been dug out
of: the brown underside showed and it looked dropped. *Fix:* the model's y = 0 is the land; rocks are sunk a little
further and tilted less than the generated ones (0.16 rad at most), or the earth-coloured foot comes up on one side.

**A scanned object is only as sharp as one material layer.** Six scanned boulders were the first thing wanted from
"assets allowed". They share one 1k texture — a third of it each — and a model's maps are re-baked into a single
layer of the material array (768 px on `high`): at arm's length they were smooth tan lumps, worse than the generated
blobs beside them, which wear a tiling scanned rock surface at full sharpness. *Fix:* rocks stayed generated shapes
with the scanned surface; scanned objects are kept for things a metre or so across (barrel, crate, bucket, stump,
fire pit) and one long trunk seen from a few steps. Judge an object by its texels per metre, not by being a scan.

**Sixty scanned objects cost two million triangles a frame.** The world's copies came to 0.72 M triangles, yet the
same view went from 3.3 M (no scans) to 5.2 M: everything written into the prop batches is drawn again in each of
three shadow cascades. `check.mjs`'s per-view numbers showed it; the totals alone did not. *Fix:* scans go into
batches of their own that are drawn into the G-buffer only, and an eight-sided hull per copy (48 triangles, back
faces only, so it cannot shade the scan inside it) throws the shadow and marks the rain map: 3.6 M, the same picture.
Compare a view with `?scan=0` in triangles, not only in looks.

**First come, first served starves the named pieces.** With one triangle budget, a hundred stand-in rocks used it up
before the fire pit, the buckets and the stumps — the objects placed on purpose — were reached; they silently did not
appear. *Fix:* stand-ins stop at 70 % of the budget; a prop called with `{ hero: true }` and every `place()` by
name may use all of it; `check.mjs` warns when a named object did not fit.

**Do not simplify a photogrammetry mesh by merging vertices.** A grid-clustered "light" copy looked like the cheap
answer to thirty-five barrels. Merged vertices average texture coordinates that belong to different islands of the
atlas: the barrels came out with torn zigzag hoops and black wedges. *Fix:* removed. Fewer copies, a lighter model,
a higher budget — a copy costs what it costs.

**A model's files do not sit together on the server.** Locally a glTF finds `textures/…` and its `.bin` beside it;
on Poly Haven's server the `.bin` lives under another resolution's folder. *Fix:* the manifest records the address of
every included file; the reader looks there first.

**Blended and cut-out materials do not belong in an opaque world.** The lantern's glass panes came in as black
cards. *Fix:* the reader skips materials with `alphaMode` `BLEND` or `MASK` — which is also why scanned plants are
not carried (`references/LOOK.md`).

**Textures do not load from `file://`.** The page that used to run from disk showed its generated recipes with no
error in sight. *Fix:* the render and check scripts open the page with file access allowed; a person serves the
folder; `check.mjs` fails when a scan is missing instead of passing a different picture.

**Holding every photograph at once is a quarter of a gigabyte.** Sixty 1k maps decoded and uploaded together.
*Fix:* maps are fetched four layers ahead of the baker and freed after their layer.

**A page must not hang on somebody else's server.** With `--cdn` every map comes from Poly Haven. *Fix:* each map and
model has a time limit (`?scanwait`, 40 s); what does not arrive is drawn from its recipe or its generated prop, and
the list is printed.

**Never write `//` in the middle of a one-line statement.** Twice in this build a trailing comment swallowed the rest
of a long line. *Fix:* `/* … */` inside a line; `node --check` every file after a scripted edit.

**Open — earth painted close to the starter's cabin is drawn as short turf.** Round Tarn Cabin (within about five
metres of its walls) a `dirt` patch or road clears the grass blades, and the cover map read back on the CPU says
`dirt 1.0`, but the land is drawn as turf there; the same road shows as earth a few metres further on. It is the
same in the engine this came from and has nothing to do with scans (`?scan=0` shows it too). Not yet explained:
the splat texture holds the right values and was re-uploaded, the land mesh there is the inner one, no other mesh
covers it. The village's ways and yards do not show it. Until it is found, do not rely on a painted yard right
against a small house on a small (`half: 128`) land — look at a still.

### Round 2 — instancing, plants, leaves (what the first round's lessons turned into)
Three of the lessons above were limits of the first design, and are gone: a scanned object is no longer "one material
layer" (it has two textures of its own), sixty of them no longer cost two million triangles (they are instanced with
levels of detail), and cut-out materials are carried (plants). The triangle budget and `hero` are gone with them.

**The catalogue's triangle count is not the file's.** The first triage threw out every grass and flower set as "a
million triangles": `grass_medium_01` is listed at 1.6 M and its glTF holds 24 730; `celandine_01` 9 000. *Fix:*
`fetch-assets.mjs` counts triangles from the file and prints them; choose from that, and per member of a set
(`dandelion_01#0` is 23 000, `#2` is 2 300).

**A plant's cut-out is not in its glTF.** The first ferns were green rectangles: Poly Haven's glTF carries a JPEG
colour map, and the cut-out is a separate file (`Alpha`, `opacity`) that only the Blender file wires up; the glTF's
`alphaMode` cannot be trusted either way. *Fix:* the fetch takes the cut-out map whenever the asset has one, and a
model that has one is drawn cut-out.

**A simplifier that keeps seams stops on a scan that is all seam.** `boulder_01` (66 000 triangles) has two vertices
to every position: photogrammetry unwraps into thousands of small islands. meshoptimizer's `simplify` treats every one
as a seam and stopped at 82 % whatever error it was allowed — so the level was rejected, the boulder had one level, and
forty of them were 2.8 M triangles in the view and as many again in the shadows. *Fix:* when the result is far from
the target, collapse **across** seams (`simplifyWithAttributes` … `'Permissive'`) with the texture coordinates
weighing in the error: 4 % of the triangles end up spanning islands at a quarter of the count, 16 % at a fifteenth,
where they are a few pixels of rock among rock. Grid clustering (`simplifySloppy`) tears 27–80 %. `check.mjs` warns
by name on a dense scan with fewer than three levels.

**Reach is not size.** Solid things are drawn to 320 × their size, which is right for a statue and gave every pile of
twigs in the forest a reach of 450 m: 1 270 of them, a million triangles, in a view of the lane that has no forest in
it. *Fix:* what `scatter` strews gets a short reach (24–70 m) and no shadow when small; a plant is gone at 16–45 m.
Read the per-model numbers, not the total — the total said "the scans are heavy", the list said which two.

**Level by size was wrong for both ends.** Switching at 9 and 26 times a thing's size kept a 66 000-triangle boulder
whole to 21 m and would have switched a 950-triangle table for nothing. *Fix:* a level is used while its triangles are
about two pixels wide — `584 × size / √triangles` metres on a 1080-line screen. Measured on `high`: the village's
views went from 11–14 M triangles drawn to 3.4–4.2 M (`?scan=0` is 3.1–3.7 M), the scans from 3–4 M to 0.07–0.23 M
in 93–331 copies and 27–82 draw calls.

**Freeing a texture right after the pass that read it lost the pass.** With fifty models baked before the material
layers, every layer came out empty — a black world with correctly lit grass. The draw calls were there, their state
was right, a read-back straight after each draw showed the pixels; at the end the textures were zero. Nothing had
cleared, re-allocated or deleted them: the sources of each bake had been freed in the same breath as the bake, and
the software renderer, loaded with uploads, dropped passes whose inputs were gone (it is legal WebGL, and it worked
with fifteen models). *Fix:* everything a bake has read is freed through `LR.settle()` — passes are finished first
where stills are made, and the freeing waits a moment on the live page. `check.mjs` now reads the smallest copy of
every layer and every model map and fails on an empty one. *Finding it:* halve the list until it works (36 models
fine, 42 not), then stop guessing and log — draw state, then deletions and re-allocations with stacks, then each
texture's content at draw time against the end.

**A card that is all leaf makes a crown that reads as cabbage.** The first photographed sprays were laid as densely as
the painted ones, with leaves half as large again: every card became a solid green polygon, and bushes turned into
balls of shards. *Fix:* fewer, smaller leaves (`fill` 0.72, `size` 1.15), each shading the ones under it in the atlas;
crowns darker inside, under and within a clump (0.4 → 1), with less light filtering down the deeper a leaf sits; far
cards cut out by a hash instead of a threshold on a blurred map, so a crown thins into lace.

**A box round one piece of an atlas catches its neighbour.** The pine sprays came out with grey triangles in them:
corners of the bark that shares the picture. *Fix:* only the largest connected piece inside a box is kept (grown by
two texels first, so a needle a hair off its twig still belongs).

**Not every atlas is a photograph.** `tree_small_02`'s leaves are a flat-shaded drawing. Look at an atlas with its
cut-out applied before giving it to a species.

**A generated bark beside scanned ground reads as a drawing.** The conifers and beeches still wore recipes (plates
with black cracks) after the oaks had a scan, and were the first thing the eye caught in the woods. *Fix:* a bark
scan for every kind of tree; `like:` lets a new material name fall back to an old recipe when the scans are away.

**Soft shadows need the depth the shadow map will not give back.** A depth texture set up for comparison cannot be
read as a number, and the distance to what throws the shadow is what sets its width. *Fix:* every shadow pass writes
its depth again into two bytes of colour. And a wide disc on a surface that leans from the light finds the surface
itself in its own way: each tap is compared at the depth the surface has *there* (its plane, from the normal).

**The licence is part of the asset.** Megascans, asked for by name, is free now — and cannot be served by a web page
or fetched by a script (`references/ASSETS.md`). Find that out before designing around a library, not after.

**126 MB is not a loading screen.** Fifty models and eighteen surfaces at 1k. *Fix:* the walk starts on the recipes
and the measured boxes; scans arrive in it. `maps` per asset (`"d"` for plants, tools and food) took a fifth off.

**A page that works on the machine it was built on has not been run on a PC.** The owner opened the live pages on a
Windows PC: one realm's canvas went white with the browser's broken-picture mark (the WebGL context was lost while the
page started) and the next page could not make a context at all ("Error creating WebGL context", printed as a stack
trace). Nothing here could reproduce it — the pages had only ever run on a CPU rasteriser and on phones — so the cause
is not proven; the likely ones are a graphics process killed while one long shader compiled (Direct3D's compiler is
slow on long shaders and the browser's watchdog does not wait), or a first frame too heavy for the card the tier was
guessed for. After a few such crashes the browser stops handing out contexts until it is restarted. *Fix:* every
program is prepared in the background before the first frame (`LR.warm`, `KHR_parallel_shader_compile`); small and old
graphics chips start on `medium`, and a guessed tier in the middle of its resolution range; a lost context reopens the
page once in safe mode (`?safe=1`: lowest tier, optional passes off — the smallest shaders); and when there is no
context a panel says so in the realm's language, with what to do, the card's name and the ways on. *Rule:* a failure
to start is a screen the visitor reads — never a stack trace, never a blank canvas.

### Round 3 — whole trees, kits of structures, a lens, ground that does not repeat
Asked for: the three things the second round said it had not done.

**"Scanned trees" is decided by a table, not by wanting them.** The catalogue lists a tree's triangles for another
version of the model; the files said: the full-grown fir and pine are 7.0 and 17.2 million triangles and 465 and
914 MB each, the jacaranda 3.9 million and 205 MB. A page that reads originals from the library's server cannot take
those. What it can take: one gnarled 3.4 m tree at 1.07 million and 45 MB, sets of saplings and shrubs at 0.4 million
and 19–23 MB. *So:* measure every candidate from its glTF (triangles, megabytes, objects, which materials are cut
out) before promising anything; say which trees are scans and that the forest is not.

**A tree's levels of detail cannot be edge collapse.** A crown is tens of thousands of leaves that do not touch each
other or the twig: a simplifier that works within connected pieces stops at "every leaf is still two triangles".
*Fix (lib/46_lods.js):* find the pieces (weld by position, union over triangles); leaves are dropped by a fixed
lottery — each level a subset of the one before — and the ones kept are enlarged about their own middles (growth
`(1 / share)^0.45`, capped at 6, less for a spray several times the usual size); twigs are ranked by their share of
the surface and dropped thinnest first, which is what "sub-pixel from here" means; a ceiling on the triangles of each
wood level keeps a trunk from staying at ten thousand. The first version called anything six times the median a stem
and never dropped it: a fir's bigger sprays are that, and the far levels would not go under 16 000.

**A level in view is a draw call, and a tree has seven.** Five kinds of shrub and six of sapling, two or three
materials each, seven levels: the lane went from 444 draw calls to 602. *Fix:* parts of a tree that wear the same
maps (a shrub's leaves and twigs off one atlas) are one part; a sapling or a shrub takes five levels, not seven;
wood that has come down to a few triangles is not drawn; fewer kinds. 545 — and the count now says how many of them
are the shadow cascades (a still draws all three, the live page one or two a frame).

**The second level, at nine metres, looked like a different tree.** A third of the leaves, enlarged, is right at
thirty metres and wrong where you stand under the crown. *Fix:* a tree's levels are kept to 14 / 30 / 60 / 110 / 190 m
(a sapling a third of that) — a hero tree is one tree and can afford every leaf when you are beside it. Not every
triangle, though: a still taken 3.5 m from one drew 1.07 M for it alone, so a tree of over 600 000 triangles starts
at its first level (every leaf, at half the triangles).

**A scanned tree needs the year too.** It stood green among gold neighbours in autumn and kept every leaf in the snow.
*Fix:* its leaves turn early and whole, each tree and clump to its own gold or russet, and are shed in clumps by the
season (`fall`); the shadow pass sheds the same leaves, or a bare tree throws a full crown's shadow.

**A kit piece is not where its file's origin is.** The fort's pieces are laid out in a field 70 m across; a piece is
placed about its own middle by moving the copy's origin — and culling and distance used that origin. The tower was
there from the woods and gone from the meadow; two corners were missing from above. It looked like a placement
mistake and was not. *Fix:* each copy keeps where its middle is, and view, range and level are decided there.

**A kit's wall tiles.** Its UVs run from −7 to 11; baked maps clamped at the edge drew a smear. *Fix:* a model's maps
repeat when any of its UVs leave 0–1 (measured at load). The same was true of a sapling's bark.

**"Stand it on its lowest point" lifts a pier.** Pieces whose poles go 0.6–0.9 m below their zero were each lifted
by a different amount. *Fix:* `arrange` and `swing` keep the model's own zero (`base: false`).

**Draw a kit before placing it.** Twenty-two pieces with names like `wall_thin_corner_02` say nothing about which
face is the outside or where the open ends are. Sixty lines that plot each piece's triangles from the front, the side
and above (no renderer) answered it in a minute: walls run along z, the outside is −x, a corner's two arms. Then the
plan was set out in the kit's frame with quarter turns, and looked at from above in the engine (`up=48`) before
anything else — which is where the missing tower showed.

**Letting go of vertex copies found the one place that still read them.** Dropping a buffer's array once the
graphics card has it saved 60 MB after one still (347 → 286 MB of array buffers) and crashed the next frame: the
renderer measures a geometry's bounding sphere when it first draws it, and another level shared the positions that
were gone. *Fix:* every scan geometry is given its sphere when it is made. And measure memory after a forced
collection — before one, the heap figure was 553 MB with or without the change.

**A lens before the resolve, not after.** Fourteen taps a pixel is a noisy blur; after temporal anti-aliasing it would
stay noisy and would read a depth buffer that jitters. Between the lit picture and the resolve, with the disc turned
every frame, the resolve adds the frames up and a still has two hundred taps. A map of the largest blur in each 8 px
tile sizes the disc (and lets the sharp parts of the picture skip the pass); what is behind a sharper pixel may not
spread over it. The focus is the median of nine depths in the middle of the picture, eased in dioptres. The first
stills had the bottom third of every picture melted — real for that aperture, wrong for a walk: the near side is held
back to six tenths, and the amount came down. **Focus on a subject, not on a distance:** the first "close-up" still
named 2.5 m and focused on grass.

**A tile shows from above, most on what is laid in rows.** The cobbled lane from seven metres up showed a grid of
the same dark stone; stains and relaid patches did not hide it. *Fix:* each ground layer is read twice with offsets
that change from patch to patch of a noise that does not repeat, and the two are joined along whichever stands
taller — the join runs round stones. Offsets only, so normals stay true; explicit gradients, so the mip level does not
jump at a patch's edge. Cobbles were the worry (two layouts cross-faded would ghost) and were fine: a height blend is
not a cross-fade.

**A time limit on a whole file fails exactly the big ones.** The live test, run while stills were rendering on the
same machine, reported 54 of 58 models: the four trees had "not arrived". Each request had forty seconds; a 20–45 MB
file read between slow frames took longer — and so it would on a slow line with nothing else wrong. *Fix:* a
download is given up when nothing of it has arrived for forty seconds, not when all of it has taken that long. Test
the live page under load, and with the heavy scans forced on (`?heavy=1`): the still renderer waits for everything
and would never have shown this.

**254 MB is a decision, not a detail.** The four heavy scans are 105 MB of it. They are marked, come last, and a
phone, the lowest quality and safe mode do without them — the button a framed page waits behind states what *that*
device will fetch — and every one of them has the engine's own tree as its fallback, so the place is whole either way.

## The engine
**The picture**
- Shade under eaves and jetties was black → the computed sky was physically dim next to the sun (single scattering
  only), so sky light could not fill shade → the sky table is scaled up and given a stand-in for multiple scattering,
  shade gets a small floor, and occlusion is tinted by the surface's own colour (light walls lose less).
- Night looked like day with stars → moonlight was a twelfth of sunlight and night exposure twenty times the day's →
  the moon is a fiftieth, night exposure about seven times; windows and lamps, not the moon, carry a night.
- Lit windows were white rectangles and lamp halos white discs → emissive strength multiplied by night exposure blew
  past the filmic curve → emissives are kept at 1.5–5 × their colour, halos scale with how misty the air is.
- Looking toward a low sun the whole frame went white → the fog's in-scatter carried an extra factor of π and an
  uncapped forward phase → radiance = illuminance × phase, with the phase capped below 1.
- Whole roofs turned green → the moss law reads vertex occlusion ("damp creases"), and the geometry writer kept the
  previous material's occlusion value for the next one → `g.mat()` resets occlusion unless it is given.
- A signpost's arms and a cart's wheels came out dark and mossy → the "dark at the foot" shading read *local* height
  inside a nested transform → shading functions receive world coordinates as well (`aoFn(x, y, z, wx, wy, wz)`).
- Tints made timber black and shutters black → a tint multiplies the material; mid-brown × mid-brown is black → base
  materials are pale where they are meant to be painted (`boards`, `cloth`, `plaster`), tints for the rest stay near white.
- Stone walls looked like a cartoon map → cell colours differed in hue (blue next to ochre) with black joints → one
  stone colour varied a few percent in value and warmth, joints lighter than the stones and wide.
- In rain the lawn became a pond with rings on it → every porous material was given a mirror's roughness when wet, and
  the puddle level put all paving under water → wet roughness depends on porosity (earth and turf stay rough, stone
  shines), puddles fill about half of the low places, and grass holds none.
- Snow painted posts and bench legs white → the cover threshold let vertical faces through at full snow → snow needs a
  face that looks up; walls stay bare, and the rain map keeps the ground under eaves and stalls clear.
- The brook was swimming-pool cyan → the water's body colour was treated as a lit surface's → a far smaller
  back-scatter colour and much clearer water, so a shallow brook shows its bed and only the far water mirrors the sky.
- The pond was a sheet of sky with trees standing round it unmirrored → the water marches its reflected ray through
  the depth buffer (steps that grow with distance, a per-pixel start offset, five bisections at the hit) and takes the
  lit scene there; the sky stays where nothing is hit. It is the one place screen-space reflection is cheap: only water
  pixels run it, and what a pond mirrors — the far bank — is nearly always on screen.
- Dirt paths looked strewn with broken glass → sparse, pale, sharp voronoi "pebbles" → smaller, fewer, close to the
  earth's own colour.
- A thin dark line crossed the grass 12 m ahead → skirts hung under terrain chunk edges won single pixels along the
  seam and were (correctly) in shadow → no skirts: on a ring's outer edge the finer mesh takes the coarser ring's line.

**Judged against the reference, and what closed the gap**
- The first complete village read as a tidy indie game, not as the reference: bright flat woods, no shafts, toy
  paving, neon lawn. Scoring it frame against frame gave the order of work — air and light first, then plants, then
  surfaces — and each step was judged again from stills before the next.
- Woods were as bright as a lawn and sun shafts had nothing to stand against → every place under the sky got the same
  sky light → a 1 m map of crown cover built from the planted trees (`lib/72_canopy.js`): under crowns the sky's light
  drops to under half, a little green comes back from the leaves, and reflections dim with it.
- No shafts between trunks even with fog → clear-day fog is too thin for the few lit metres under a canopy, and what
  the fog scattered was mostly sky light → woods hold their own damp air (a density added under crowns, thick at dawn
  and toward evening, thin at noon), the sky's share of the scatter is cut under crowns, and a little of the sunlight
  is scattered every way so shafts read from the side too. A dense stand closes completely and has no shafts at all:
  plant woods with a density that varies (noise) so the sun has holes to come through.
- A forest interior was nearly black → the eye-adaptation range was a camera's, not an eye's → it may now open 2.5 ×.
- Back-lit crowns were black slabs → leaves were shadowed like walls → part of the sun passes through foliage, and the
  back-light term no longer needs an unshadowed leaf.
- Ferns and leaves shone like plastic → roughness 0.36 on ferns, 0.6 on leaves, and a normal tilt per pinna that
  striped the fronds white → rougher, gentler tilt, less light through.
- Sunlit and shaded sides had the same temperature → the key light is warmed a little after the atmosphere, the film
  grade cools the shade and warms the light and adds a soft S-curve.
- A view sat in flat light for no visible reason → the sun was behind a fair-weather cloud's shadow → cloud shadow
  strength follows cover: slight on a clear day, full under overcast.
- Paving was one sheet to the horizon and houses stood on mown lawn → paving wears through to earth in patches, every
  house gets a ragged apron of earth and a border where weeds and flowers are left, bushes at some corners; walls get
  grime where they are creased or low and broad stains across them.
- The lawn was neon → the grass colour law was pulled toward olive; blades and ground share it, so one edit moved both.
- Rain put white rings on everything → ring strength and puddle level halved; snow lay as a flat white sheet → drift
  normals at two scales and a slight tone variation.
- The tour walked through the inn (it stood on the road to the bridge) → found by `check.mjs`, which walks the whole
  tour against every solid; the inn moved off the road.
- With the inn fixed the check found the next block, then the next: it reported only the worst one, and the way-points
  had been placed by reading coordinates. → `check.mjs --walk` now lists every blocked stretch in one page load and
  draws `out/walk.png` (solids, water, ways, decks, the tour, the views, from above) with a close-up of each. The map
  showed twelve at once: a market stall, the smithy, a log and a lamp on the way — and two real faults in the plan
  that no still had shown: the farm's fence ran across its own road, and a house stood on the way to the pond.
  Look at the walk map as soon as there is a tour, and again after every building or fence that moves.
- Every view had been judged, the tour never: it is the first thing the page shows, and it is not a list of views.
  → `render.mjs --tour 16` renders stills along it as its camera looks. One stretch walked up to the chapel porch and
  turned round staring into the gap between two walls → the tour now passes the chapel across the green, where the
  whole of it is in view, and never walks into a dead end to turn. (The same strip showed that stills taken on the
  bridge stood on the land under it — still mode now stands on decks and ice like the walker.)

**Judged against a second reference, measured — "too flat"**
The owner's verdict on the first delivery was "too flat", with a link to a farm generated the same way (`SOURCE.md`).
It ran in the same headless browser, so both were rendered at the same hours and reduced to numbers (mean luma,
saturation, 5th-percentile luma). The village was a third brighter and far less saturated: flat was tone.
- The sky was brighter than sunlit paving → the shade was filled by it and the sky itself pale. The sky's radiance
  is scaled against the sun (`LR.sky.skyGain` 0.62) and the fill is one number (`LR.wx.fill`). A clear zenith is
  darker than a sunlit grey card: check that in a still before anything else.
- Mist came with every low sun, so every evening was a white-out toward the light (in-scatter was ten times the lit
  ground) → thick mist belongs to dawn and burns off by nine; an evening only goes golden. Clear-day fog was halved twice.
- Exposure rose three-fold by late afternoon and the meter was not allowed to pull it back → a gentler curve, a wider
  meter (0.5–2.2), a lower key (0.15).
- The ACES fit left colours chalky at this key → AgX with a look applied in its log space (power 1.2, saturation 1.27).
- The sun at 15° was white → its colour is deepened as it sinks (clean-air extinction alone is too pale).
- Grass was green to the root on green ground: a carpet → dark earth under standing grass (fading out where the blades
  end) and blades that start at 0.17 of their colour. Depth in a meadow is its dark roots.
- Walls were clean → plaster loses patches in world space (not in the tiling texture) and the brick behind shows.
- Small things floated → contact shadows: eight steps toward the sun through the depth buffer, on `high` and above.
Rule: when a picture is called flat, measure it against the reference before touching geometry.

**A second opinion on one close-up (the owner asked another model what it lacked)**
Four findings, each true of the still it was shown — a stone wall with blue shutters, from an arm's length:
- "Flat stone, angular corner blocks" → the relief was two parallax steps and joints as wide and pale as drawn outlines.
  Now: tight dark joints, each stone its own value, eight-layer parallax through the height field (explicit
  gradients, so nothing implicit sits in the loop), deeper normals; dressed blocks get knocked-off corners, tool
  rows, lichen and rain streaks; moss keeps to the joints and the foot of the wall.
- "Shutters one clean colour" → paint flakes from the board edges and along the grain to bare grey wood, crackles,
  streaks; iron straps rust. The trick that makes any paint colour work: a material flagged `paint: 1` takes the
  vertex tint only where its height says paint is still there. (First try: moss grew in the flaked wood, because moss
  likes low height — a painted material is given no moss.)
- "Hazy, weak shadow edges" → the tone pass above, plus contact shadows.
- "Lawn cut along the path with scissors, bare earth" → way edges are broken up by noise before the height blend,
  the track has stones in dark sockets, twigs and chaff (keep stones close to the earth's colour: bright ones read
  as broken glass — the second time that lesson was learned).
Rule: judge materials from an arm's length as well as from the view; a walker stands next to walls.

**"Is it the GI?" — the bounce, and what it did not change**
The owner asked whether missing global illumination was why it looked cheap. Half: the model was physically based
from the start; what was wrong was the numbers on top of it (above). But indirect light was only sky + occlusion.
- Added a screen-space bounce: half size, 3–5 cosine-spread rays of eight growing steps (reach ≈ 8 m) through the
  depth buffer; a hit that faces back returns last frame's lit picture there, so light goes round more than once;
  a depth-aware blur, then the temporal resolve cleans the rest.
- It is subtle outdoors (mean change under one grey level in an open lane) because an open sky is most of the
  indirect light and grass and stone are dark; it shows in shaded lanes, under eaves and by lamplight. Say so: the
  jump in quality came from tone and wear, not from this.
- Do not judge it in a debug view that replaces the picture: the history it reads then holds the debug view. Compare
  two stills, `?off=gi` and not, and subtract.
- First attempt reached 2–3 m and did nothing visible: light bounces across a lane, not across a doorstep.

**A picture of the target (the same four views, at a film still's finish)**
Read it as a list of what is in it that the engine lacks, not as a style to imitate; take what a frame budget allows:
- Wet paving that mirrors → smooth pixels (wet stone, puddles, ice, glass) march their reflected ray through the depth
  buffer and take last frame's picture; rough ones keep the sky. Wet cobbles were made glossier (porosity 0.55).
  It reads at grazing angles and in puddles; a lamp is small, so its mirror image is small — streaks need a lamp
  that is large or close.
- Rays from the sun → the air pass walks across the screen to the sun and counts open sky. First try painted a bright
  column on the grass under the sun: a ray shows in the air it crosses, so it is weighted by how much air the line of
  sight holds, and the glow is kept within a few degrees of the sun.
- Stars → a wider, cloudier Milky Way with dust lanes; it only shows when the moon is down and the sky is clear.
- The shot list carried state from one still to the next (a wet meadow, an autumn map) → every still that follows a
  weather still names its own weather.
What that picture has and this does not is said in `SOURCE.md` and `LOOK.md`; do not promise it.

**"Is it the lighting?" — no: it is what stands there**
After tone, wear and the bounce, what still separated the village from the target picture was not light transport but
things: nothing grew up the walls, nothing stood by the doors. → `A.dress(house)` puts against each house what people
leave there (a climber or two, pots by the door, a planter under a window, barrels, crates, a woodpile), all within a
metre of the wall and all found by the walk check; a `climber` species (a tall narrow bush planted 0.1 m from the wall:
half of it is in the wall, the rest covers it); bulbs on a string from lamp post to lamp post (`bunting` with
`lights`, lit when the lamps are). Forty-seven things and six strings changed the lane more than the bounce did.
- Rain was only visible in a lightning flash: the streaks took the sky's light, and the sky had just been made
  darker. They were then made three times brighter and half as long again, and a still looked slashed with chalk.
  A streak wants to be a little brighter than what is behind it, thin, and many. Check rain in a still at noon and
  under a lamp, not only in the dark.
- Outlines: a roof drawn as two planes meets the sky in ruled lines, and that reads as a model before anything else
  does. → the roof builder lays single cap tiles along the ridge (each a little askew, one in a dozen slipped), tile
  butts of uneven length along the eaves and across the verges, a shaggy fringe on thatch (`ragged: false` switches it
  off); corner stones differ in length, height and how far they stand proud. About 2,400 triangles a house.
- Indirect light again: besides the bounce, the lighting pass now asks the top-down height map of built things how
  much sky a point can see (eight directions, two reaches) and gives a lane or the foot of a wall less of the sky's
  light. Like the bounce it is a small number (under one grey level across an open lane) that grounds things; `medium`
  now runs the bounce too (two rays). Neither is Lumen: say so.

**"It looks too honest" — everything was plumb, level and even**
The owner's word for what was still wrong, after light, wear and things: 정직하다 — ruled. Environment artists' notes
on game towns say the same in other words (`LOOK.md`, "What makes a built place read as natural"): traces of use,
uneven ground, buildings grounded in the land, repetition broken at every scale, outlines that vary.
- The land was level wherever it had been levelled → `LR.land.roughen()` lays a gentle swell under everything (less
  under paving), called after the ways are laid and before anything is built, so sites are still flat where they must be.
- Paving was one pattern from end to end → the land shader relays it in stretches (a noise picks another size and
  direction of the same cobbles), and the worn gaps where earth shows are wider.
- Lawns were even → rank grass and weeds in patches, worn earth where feet turn, flowers in drifts (cover maps
  painted by noise inside the village).
- Every house stood plumb and every ridge sagged alike → each house leans its own half degree, each roof sags by its
  own amount.
Rule: after the plan is right, go through it with one question — what here is straight, level, even or repeated? —
and break each at the scale it shows.

**"Is it because there is no GPU here?"** — no, and it is worth saying exactly. The page is a GPU program; the
machine it is developed on has none, so every still is the same shaders run by a CPU rasteriser: the same pixels, a
minute apiece. A GPU machine shows it moving, sharper (`ultra`, more pixels) and lets it be tuned by eye and measured —
faster progress, not another class of picture. What sets the ceiling is the method: generated geometry and
screen-space light. This skill lifts one part of it — surfaces and small objects are scans — and the rest stands: a
film still needs sculpted or scanned buildings and plants too, and an engine's or an offline renderer's light. Say
this when asked; do not let "no GPU here" stand in for it.
- Up close a baked texel is a centimetre wide and surfaces went smooth → a fine grain (normal, tone, roughness) from
  the noise texture within eight metres, on built things and on the land.
- The square at noon measured washed out because its paving was pale and even → darker cobbles, each its own value.
- Leaves were painted at 512 px on every tier above `low` → 768 on `high`, 1024 on `ultra`.
- The square was dressed house by house and stood empty in the middle of its own market → goods in groups round
  each stall (what is sold there), a cart, and open paving between.

**The engine**
- `flat` is a reserved word in GLSL ES 3.00 (a local variable named `flat` failed every surface shader at once).
- A `RawShaderMaterial` with its own `#version` line fails: three.js writes defines above it → use `glslVersion: GLSL3`.
- three.js r170 has no 10-bit target type → normals are packed octahedral into 12 + 12 bits of an RGBA8 target.
- Mip-maps of a texture array are regenerated every time three.js leaves the target → switched off after the first
  layer and on again for the last (one generation instead of one per material).
- The highest tier rendered everything in shadow on some devices → three 4096 cascades side by side exceed an 8192
  texture limit and the frame buffer is incomplete → the cascade size is clamped to the device's limit.
- One "water level" for the whole land rejected every tree below the highest point of the brook → water level is asked
  per place (`LR.water.levelAt`), never kept as one number.
- Far land rings cost sixty draw calls for a few thousand triangles → joined into one mesh per quarter of the compass.
- What a CPU rasteriser cannot show has to be read in the shaders: Direct3D (Windows, through ANGLE) must unroll any
  loop that samples with implicit derivatives, and flattens a branch that does. The shadow compare sat inside the
  cascade loop, the tap loop and the 24-step fog march → it samples with an explicit level (`textureLod(…, 0.0)`), as
  do the G-buffer reads inside the lighting branch and the baker's cavity loop. Rule: inside a loop, or a branch
  that should stay a branch, never `texture()` — `textureLod` or `texelFetch`.

**Working without a GPU**
- A 720p still takes 10–60 s on a CPU rasteriser and far longer when several renders share the cores → bake materials
  small (`?mat=256`), render several shots per page load (`render.mjs --shot … --shot …`), judge at 960 × 540.
- Frame rate cannot be measured there → count instead (draw calls, triangles, passes) and say so.

**Working with helpers**
- Trees, ground cover and sound were written in parallel by three workers against the engine as it stood. What made it
  work: each owned named files only and was forbidden the rest; each had to render stills and judge them against the
  reference frames; anything they wanted changed in a shared file came back as a note, not an edit (that is how the
  shadow-atlas limit and the turf tiling were found).

**On a phone the picture looked out of focus — from its first frame.** The owner's words: not crisp, hazy, as if the
focus were off, and so from the start. Nothing here had looked at a phone's picture at a phone's size: every still
was 1280 × 720 at full scale. Rendered the way a phone ran it (the tour's frames at the canvas and scale of the `low`
tier, stretched to the screen's 1170 pixels), the cause was plain, and it was three things on top of each other.
(1) *Too few pixels.* `low` drew 0.4–0.8 of a canvas of 1.5 pixels a CSS pixel: 350 pixels across at the start, and
the governor, chasing sixty frames a second, takes it to 230 within seconds on any device that cannot hold them (what
the owner's phone did was not measured: no phone here). (2) *The resolve did not resolve.* It took every frame at the same weight wherever that frame's sample had
fallen, which adds up to the small frame stretched — held still for a minute it was as soft as in the first second.
(3) *Textures were read for the small frame*, a level coarser than the canvas could show. *Fix:* a phone's canvas has
two pixels a CSS pixel on any tier and its governor aims at thirty frames a second (`?fps=60` for sixty), from 0.7 of
the canvas; a canvas pixel listens to a frame by how near that frame's sample fell to it, with more places for the
sample to fall the smaller the frame; the history is read with a Catmull-Rom filter, so a walk does not blur it a
little every frame; textures take a level bias of log2 of the scale; `low` filters them at four samples of
anisotropy, not two. The same applies on any device whose frame is smaller than its canvas — every guessed tier starts
in the middle of its range. *Rule:* judge the page at the size and scale its visitors get, not at the size the stills
are made; and a resolve that is called "upsampling" must be shown to gain detail on a still view (`?off=taau` against
not, at `?scale=0.5`).

**"Do the puddles mirror the light and the sky?" — asked, and the honest answer was "the sky, and a glint".** The
mirror on wet ground marched the reflected ray in steps that grew by 1.3: fourteen of them on `high` reach ten metres
from a puddle eight metres off, and a lit window across a square needs fifteen — so by night a pool showed a dark sky
and nothing of the house behind it; `medium` and `low`, which is every phone, had no mirror at all. Nobody had put a
pool between the eye and a house in a still, so nothing showed it. *Fix:* the ray is walked along its line on the
screen, in even steps there, not in metres — a window thirty metres beyond a pool is a short way up the screen — 8 /
12 / 18 / 24 steps by tier, on every tier; the crossing is narrowed by halving once the ray is found behind
something; a ray that ran its whole reach and met nothing is given the sky itself (not the share of sky a lane is
allowed); and the rougher wet film beside a pool spreads the ray, so a lamp draws out into a streak. The pools
themselves were wrong too, once the sky showed in them: laid on one wide field of noise, a whole square stood under a
single sheet while the next lay dry — a flood, not puddles. With a finer field laid in they are one to four metres
across, about a fifth of open paving when full, stone tops standing out along their edges. And the rings
rain makes were drawn on the lawns as well — hung over the blades at four tenths of their strength, because the test
against the depth buffer had been softened to keep them whole on cobbles: they are made only where the ground is
stone, earth or water. (The rain map also took everything built as a roof; what sways in the wind — flags, washing,
pot plants, signs — is left out of it now: it shelters nothing.) *Rule:* a reflection is judged with something to reflect in the picture — a pool between the eye and a lit house, at
dusk — on the lowest tier too; and a wet square is looked at by day, from above eye height, where every mistake in
where the water lies is plain.

**A reload the page gives itself came back to the start button.** In a frame or on a phone the page waits for a press
before it fetches anything. The quality button reloads the page, and so does the step down a slow device is given
after ten seconds below its tier — and each reload stood at the start button again, mid-walk. It showed only when the
streaming grew long enough for the step down to fire inside the samples page's frame (on the CPU rasteriser every
device is a slow one). *Fix:* a reload the page makes carries `go=1`, as the safe-mode retry already did. *Rule:* what
the visitor agreed to once is carried through every reload the page makes itself.

**What the giants do to the world was too quiet to see, then too loud in the wrong place** (`lib/62_vfx.js`,
`lib/63_glow.js`, judged in key frames before and after, three rounds). Splashes on the machines' backs were drawn at
half strength even where something stood in front (a floor of `max(f, 0.5)` copied from the rain's own splashes, which
lie on what is drawn): white crowns showed through the barrier of the viaduct. *Fix:* a point on a machine is tested
against the depth of the picture in the vertex shader and dropped when it is behind. A ring decal on the ground read as
a hard grey arc across the frame at the walker's landing; chunks of earth read as black flakes (lit by the sky alone, in
the giant's shadow); steam was a flat smudge; lamp halos in the mist were red balls that took the frame. *Fix:* a
landing is a low skirt of soft puffs (out in a sixth of a second, gone in a second and a half), rings only on open
water and broken by noise; chunks take the colour of the ground they came from, light from below as well as above, a
dust trail each and a steep spread of sizes; steam is a dozen puffs lit as volumes (warm on the sun's side, the sky's
cool in the shade); a glint is a hot point and a whisper of halo. *Rule:* an effect is judged at the distance the film
looks at it, beside the same frame without it, and in motion; and what glows is drawn in HDR well above one — the
bloom only takes what is brighter than about one.

**The feet snapped, the dust blinked, every fault looked the same, the cage came through the deck** (the owner, from
stills of the X cut; `lib/48_mech_gait.js`, `lib/48_mech_run.js`, `lib/62_vfx.js`, `lib/63_glow.js`, `src/26_parts.js`).
Measured at 24 frames a second, a swinging foot turned its sole 25° in one frame halfway through (its pitch was
`s < 0.55 ? 1 : -0.6`), left the ground already rising at several metres a second and darted across in the middle 84 %
of its swing (peak acceleration 10–15 g on a fifty-tonne machine). *Fix:* the pitch rolls over in one eased turn; the
lift and the extra lift for rough ground start and end at rest (a short ramp at each end that leaves the rest of the arc
— and so its clearance — as it was); the carry is eased over the whole swing. Worst sole turn 7° a frame, peak
acceleration down by a third to a half; gym unchanged (a ramp twice as long sent the feet up so high the cylinders ran
out, and a lower duty for the crane left it no moment with all four feet down: neither kept). A footfall's dust lived
only while its foot was down: the impact list was built from the planted feet, so a porter's dust vanished after two
seconds, mid-billow, when the foot lifted, and everything a machine had thrown up vanished when it halted; knee steam
vanished when the foot landed. The slots were handed out by score every frame, so a puff losing its place to a nearer
one blinked out. And every footfall of every machine raised a full skirt, on grass as on dirt. *Fix:* footfalls and
lift-offs are found by the clock time they happened (`M.phaseTime`, by halving the phase) and live out their lives; what
had a slot keeps it while it lives; dust is as loose as the ground (dirt and shore throw it, grass and moss hold it,
stone has little), skirts and columns thinner, every puff gone softly before its footfall is forgotten. Every arc was
the same shape (a trunk, two branches, one length rule), re-jagged at the same 30 a second, with the same flicker, on
every machine. *Fix:* five kinds (crawl, run, ring, leap, snap) on curves, each arc with its own moment, life, rate,
jaggedness, branches and width; each machine a character (hue from cyan-blue to violet-blue, its favourite kind, its
rhythm: pops, stutter or surge). The lift's cage stopped under the deck in a winch box it went through. *Fix:* a hatch cut
right through the deck plate, a headframe over it, the cage put away flush with the deck: the walker steps out of it.
*Rule:* measure motion per frame at the film's rate (a jump in one frame is a snap whatever the curve says); an effect
lives by the clock time of what made it, never by the state of what made it now; a held resource is not taken back
mid-life; variety is designed per instance and per owner, not added as noise.

**A quarter of a film was never drawn, and the tools that drew the rest lived in a scratch folder** (the X cut,
2026-11-27). Four lists of shots were read with `while read g; … done < groups.txt`; the file had no newline after its
last line, so `read` returned false on it and the fourth list never started — found two hours in, when three lists were
done. The render loop, the camera helper for a moving giant, the per-frame foot probe and the site check had all been
written in the session's scratch folder, gone with the session. *Fix:* `scripts/cut.mjs` (it splits the shots into
lists itself, prints them, `--plan` to see them first), `scripts/shot-at.mjs`, `scripts/look.mjs`,
`scripts/site-check.mjs`, `scripts/puff-lab/`, and the foot probe as a gym rule (`footTurn`). *Rule:* a loop over a
file of lists counts what it started against what it was given; a tool written for the job goes into `scripts/` in the
same PR — the next session has the repository, not this machine.

**The airship's cloud: four traps between "a volume" and "a cloud a ship is hidden in"** (Nimbus, 2026-11-28).
- *Additive light drawn at zero.* The bolts were invisible for an hour: three's `AdditiveBlending` is `SrcAlpha, One`,
  and the engine's glows write alpha 0 (light added, nothing covered). *Fix:* the blend the VFX use — `One,
  OneMinusSrcAlpha` (alpha 0 is then a pure add). *Rule:* anything that adds light here copies 62_vfx's blend.
- *A coverage knob that did not cover.* The bank came out as a few smoky puffs whatever the coverage: the
  Perlin-Worley channel lies in 0.45…0.86 and the Worley-cut result had its median at 0.15, so "62 %" filled a fifth.
  *Fix:* read the noise back (`readRenderTargetPixels` on a slice) and remap it to about even odds; coverage c then
  fills about c. *Rule:* measure a noise's percentiles before thresholding it.
- *The ship in front of its own cloud.* In every view the hull read crisply against the bank. Debug views
  (`?clouddbg=2`: what the bank lets through; `4`: its near half) showed why: a ray from below met only ~60 m of cloud
  before the hull (the outline was stretched upward), and a noise gap sat in front of the hull — travelling with it,
  so it would have stayed there for minutes. *Fix:* a wider outline, and a core round the host where holes are filled
  and coverage raised. *Rule:* a volume that must hide something is judged on the transmittance of the rays that end on
  that thing, not on how the cloud looks around it.
- *A reveal needs the shadow, not just the glow.* A flash 70 m behind the hull lit only cloud the eye could not see, and
  the scene-wide flash (`uWx2.w`) lit the hull's near side pale. *Fix:* the reveal flash 40 m behind it, light that
  diffuses ~100 m, the hull's two ellipsoids casting their shadow into the lit cloud, and a dim scene flash for strikes
  inside the cloud. And in stills, a strike that only lives in the last frame of eight is averaged away by the
  temporal resolve: render a strike with `frames=2` and a clock just after it (`?strike=t:kind:rod`).
- *A pose that depends on the weather is a different pose in the gym.* The sway first read `LR.wx.wind`: in the gym the
  stub threw, and `shot-at.mjs` would have put the camera a metre off the deck. *Fix:* the wind on it is the kind's own
  number (`flight.wind`); the gym judges it in a gale (`windTest`).

**A 2019 iMac lost the page's WebGL context, and Chrome then blocked WebGL for the whole site** (2026-11-28, the
owner's screen: "Web page caused context loss and was blocked"). The sky machine's cloud was raymarched at a share of the
picture (half of it on the higher tiers), with no cap: on a 5K display at 2× that is 3.7 million rays of 68 steps, each
with five more toward the light — a frame long enough for the GPU's watchdog to reset it. Chrome blocks WebGL for a site
that does this until the browser is restarted, so the page cannot even retry in safe mode. *Fix:* the cloud has a pixel
budget per tier whatever the screen (0.12–0.5 million rays), fewer steps, no rays when it is out of view, a cheaper tier
after a run of slow frames, and none in safe mode; a desktop picture is at most 4K (8.3 million pixels). *Rule:* every
full-screen pass has an absolute pixel budget, never only a share of the screen; test the largest screen a visitor may
bring (a 5K iMac, a 4K monitor at 2×), not only the CPU renderer's 1280.

**The post pass: a milky picture, lightning that turned the world up, rain like warp speed** (a reviewer's numbers on the
film, 2026-11-28: night frames between luma 38 and 100, a flash taking the median from 50 to 229).
- *A lift added before the display gamma.* The grade's lift (0.004–0.034 linear, after AgX) looked like nothing in the
  code and was 8–40 grey levels on screen: 0.004 linear is 0.08 after the 1/2.2 power. *Fix:* the lift a tenth of that,
  night's coolness put into the mids (the split tone), a soft black point (c²/(c+bp)), grain faded out of the blacks.
  *Rule:* any offset added in linear light is judged in display values; measure p1 of a night frame, not the code.
- *Bloom that adds a veil.* The upsample chain added every level at full weight, so the bloom of a flat field was six
  times the field, and `mix(c, bloom, k)` laid a wide grey glow over everything near anything bright. *Fix:* the levels
  weighted toward the wide ones and summing to one, and bloom *moves* light: what a pixel gave to the blur is taken off it
  (c + (bloom − prefilter(c)) · k), so a uniform field is left alone and only what stands out of its surround spreads.
- *Lightning as a number every pass added.* The flash (uWx2.w) was added undirected to the sky (×2.5), to every air step
  (×6) and to every surface (×5, under roofs too) — a white frame with the cloud darker than the sky. *Fix:* the flash
  has a place (the strongest of the bolt, the deck flash and the sky's own strikes, gathered in `R.gatherFlash` after every
  frame hook has run), surfaces take it by N·L with the sky they see (canopy, the lane's share of sky, a walk over the
  height map of built things toward it), the air by a forward phase, the sky only where the deck is cloud. Its gains are
  a tenth of the old ones: a real flash is a hundred times the night sky; the picture wants about ten. And between two
  strokes the light falls to ~5 %, never a plateau.
- *Rain a frame's exposure long.* Streaks of 0.5–0.9 m at 0.36 alpha are a starburst when the camera looks up. *Fix:* a
  drop travels speed/48 s in a 180° frame (0.3–0.4 m), alpha ~0.16 falling with distance, streaks seen end on faded out,
  lit by the lamps they pass (forward scatter), far rain as sheets on cylinders round the eye; splashes are 2–4 cm crowns.
- *Camera motion blur blurs what the camera follows.* With no per-object velocities a shutter smears a body the camera
  tracks. *Fix:* the blur fades out nearer than ~10 m and a sharp thing in front is not gathered into the blur behind it;
  films only (`?mblur=1` to force), at most 24 px of a 960 px frame, taps capped by a pixel budget.

**The walker flew like a sign on a string: no take-off, no landing, a fan for wings** (an animator's and an art director's
review of the wing shots, 2026-11-28; `lib/48_mech_wings.js`, `lib/48_mech_avatar.js`, `lib/80_player.js`).
- *A cut hid a landing that was never animated.* The camera switched on the frame `P.flying` went false: the legs teleported
  from the trailing pose to both feet planted, the body pitched 40° in a fifth of a second, the speed went from 12 to 3.5 m/s in
  one frame. *Fix:* the flight is one pure function (`M.flight`) that the page and the gym both fly; the gym flies the walker
  through run, launch, climb, glide, banks, dive, flare and landing (`M.flightExercise`) and judges every frame at 24 fps —
  feet against the body, soles, body pitch, wing joints, slip in the run-out, gather, give, legs reached at touchdown.
  *Rule:* if a motion is only ever seen across a cut, it is not there; make the gym watch it.
- *A flare that adds lift is a hover.* `vyT += brake·2.2` held the body a metre up for two seconds while the speed bled to
  the stall. *Fix:* a flare softens the sink (×0.65) and the speed (−7 m/s²) and is damped in slowly; it starts from the time
  to contact, never beats inside it, and the legs reach once and keep reaching.
- *The feet must meet the ground the frame it is met.* `P.y` is where the feet are, the body rides `ride` above it: with the
  legs reaching forward and down, they were 0.3 m short at contact. *Fix:* while reaching, the body rides down to where the
  reaching feet touch (`hang`); touchdown plants them where they are.
- *Flight poses broke the cylinders.* Trailing legs need the ankle folded to 110° and the knee open to 40°; the fit had only
  seen the walk (24° of ankle) and the gym measured a rod out of its barrel only in the walk. *Fix:* the poses are searched
  against the hinge ranges, blended round the hip (a straight blend from trailing to reaching folds the leg up half way), and
  the avatar's lap holds the flight so the cylinders are fitted to both. A knee range of 91° had no anchor pair; 75° had.
- *A cast sheet that overrides one part lies about the rest.* `?wings=beat` put the beat on every row, the walk included: the
  reviewer read a crest standing off the back from the walk tiles. The real fold lay low but drooped down the flanks 0.3–0.6 m.
  *Fix:* the fold was searched numerically (tips 3–8 cm over the back, vanes within 14° of it, the last primary over the tail),
  the gym fails a vane tip more than 0.15 m over the back or 15° off it, and the flight rows hold one pose across their views.
- *The vanes read as tiled paper.* The ceramic recipe draws panel seams at every tile edge, and each `mat()` call moved the
  UV offset, so every segment of a vane started a new tile. *Fix:* a brushed-steel recipe (`vanesteel`, grain along the
  feather), one UV offset per vane, the temper colours in the vertex tint.
- *Soles snapped at 24 fps in the walker's own exercise*, which never measured them: a leap's air pose turned the sole 24° in
  a frame on take-off and back on landing, and a running swing of 0.2 s turned it 26°. *Fix:* the sole eases flat over three
  frames after a landing, a swing's toe angle is capped by its time (48°/s), and the avatar's audit measures `footTurn`.
- *A cut list's numbers can be impossible.* WU-a's camera at 9 m with fov 38 cannot hold the walker and Ridge's head (26 m
  higher, 26 m further): check the geometry before the render (it needs 20 m and a 46° lens, tilted up 11°).
- *Two names, one key.* The avatar's audit already had `flight` (the share of a run in the air); a flight audit flagged with
  `flight: true` sent the walker's audit down the wrong judge. Flags that pick a judge are unique (`flightEx`).

**Nimbus's cloud, second pass: from "smoke" to cloud** (2026-11-28, the owner: "구름은 더 고퀄리티 부피감있는 … 안에 거대한 기계
있다는 느낌도 안 드네").
- *Wisps everywhere read as smoke.* A curl distortion and inverted Worley detail strong enough to make the base wispy, applied
  up the whole height, turned the bank into swirls. *Fix:* wisps only in the bottom tenth, the curl a third as strong above,
  and the coverage-cut density pushed up (`sat(d × 2.2)`, less in a storm) so erosion carves billows out of a solid, not a haze.
- *Narrow columns read as flames.* A weather map at 1/590 m gave towers a few tens of metres across that tapered to spikes.
  *Fix:* a broader map (1/900 m) and a softer top taper. *Rule:* a tower is wider than it is tall above the base layer.
- *A detail that hides what it should show.* Propeller-wash tunnels behind the engine cars sat exactly at the gondola's height
  and opened the storm round it. *Fix:* weaker, shorter, and not in a storm. Judge every density cut by what it uncovers.
- *A ship hidden is not a ship felt.* A storm dense enough to hide the hull also swallowed every reveal. *Fix:* the storm's
  base rises just under the envelope (the gondola town hangs out of it), the reveal flashes walk along the hull 60–120 m
  behind it as seen, and on their frames the hull's own shadow mesh is drawn into a depth map from the flash so its real
  outline casts shafts through the lit cloud.
- *Paint on pillowed cloth.* Once each envelope panel bulged 0.36 m, the hull number's 1 × 2-quad letters cut through the
  pillows and vanished in places. *Fix:* paint and patches subdivided to about half a metre.
- *Rings in clear sky were a NaN.* `remap(base, 1 − scud × 0.55, 1, 0, 0.7)` divides by `scud × 0.55`; with no scud (clear
  weather) it was 0 / 0, and the NaN came out as hollow loops and smoke rings wherever the march met it. *Fix:* only remap
  when `scud > 0.001`. *Rule:* every `remap` whose low edge is a weather number is guarded, and a strange shape in the
  cloud is first checked for NaN (paint `isnan(d)` red) before any noise is retuned.
- *Eroding Worley cells leaves walls.* Wispy (non-inverted) erosion through the whole height ate the cell centres and left
  their borders standing: honeycomb ribs, not billows. *Fix:* puffy (inverted Worley) erosion everywhere, wispy only in
  the bottom 15 %, the curl there only (a third as strong), and the cut steepened after the erosion, not before, so the
  bank is a solid with crisp rounded lobes. Judge from the floor at midday and from flight height.
- *A storm from the side needs dark between strokes.* At night the hull's warm glow and its red beacons lit the cloud
  round it like lamps, so the silhouette never went black between the flashes. *Fix:* glows a few hundredths, the
  storm's march box no wider than 1.25 × its radii and its long steps capped at 25 m (fewer smeared blocks at 450 m).

**The giants' beams cut pale shapes round their own legs** (N1, the owner, 2026-11-29). Ridge's eye beams in mist glowed
behind its front legs, and the legs read as hard flat cut-outs of the glow. *What it was:* a depth map from each eye
(`?beamdbg=2` makes everything in a map cast) showed the legs are mostly *not* in the beams (2–28 % of a map covered): the
camera sees lit air behind the legs that the lamp sees freely. What made them cut-outs was that a leg standing beside a
bright shaft got no light from it at all — black against glowing mist. *Fix:* both — the one or two brightest machine
beams get a 384–512² depth map a frame (75_post `R.beamShadows`: a perspective camera down the beam, the machines skinned
with a material that leaves out a clear radius round the lamp, since the head and hood fill the map otherwise), asked by
the air at every step and by the light pass; and a soft fill from the beam's axis by the air's density for what stands
beside it. *Traps:* the map's field of view must cover the cone's soft edge (acos(0.97·cos cone)), not the cone; and
`readRenderTargetPixels` on a one-channel target returned nonsense in a probe — read an RGBA target when measuring a map.

## A black world on the lower tiers, and no error to say so (2026-11-29)

The beam shadow maps were bound to the light pass on every tier, but drawn (and so set up) only on high and ultra. On medium
and low the light pass sampled a shadow sampler bound to a depth texture that had never been allocated: every draw of that
pass was invalid and the world came out black under a lit sky — with nothing in the console, and every check green, because
the checks ran on the high tier. Set a render target up when it is made (render a clear into it), not when it is first
drawn; and `site-check.mjs` now opens the medium and low tiers too and fails a picture that is not lit.

## The giant's legs "sizzling": the bounce light, not the paint (2026-11-29)

At night, under its own eye lamps, Ridge's legs and body crawled with pale and orange blocks that changed every frame. It was
not the new wear, the moss or aliasing (supersampling only made the blocks smaller): with `?off=gi` they were gone. The
screen-space bounce (`giFS`) gathers last frame's picture along four rays a pixel at half size; a ray that met a lamp's own
lens, or the patch right under a lamp, brought back light tens of times a wall's and splashed it as a block that moved with
the noise. What glows (G-buffer emission) now sends no bounce — its light is the lamp's, already counted — and what a ray
brings back is held to a sunlit wall's. To find a flicker, switch passes off one at a time (`?off=gi`, `ao`, `lamps`,
`beamsh=0`) and compare consecutive frames at 100 %.

## Why faults reached the owner: what we looked at could not show them (2026-11-29)

The giant's sizzling legs, the beam cut-outs, the grainy storm cloud, the sizzling forest and the black lower tiers were all
in previews that had been "checked": key frames, 2 fps contact sheets at 320 px, the high tier. A flicker lives between two
consecutive frames at a pixel's size; a contact sheet samples one frame in twelve at a quarter of the size, so it cannot show
one. An agent's report and its sheets are the same kind of evidence. Since then: `frame-audit.py` reads consecutive frames
at the film's size and marks what goes and comes back; `film-audit.mjs` draws a second of every shot for it; `cut.mjs` will
not join a cut that fails it; `site-check.mjs` opens the medium and low tiers; `references/FILM-QA.md` lists every fault
found, how it showed and what catches it. Look at the evidence at the size and rate the viewer will.

## The audit that cried flicker: motion is not flicker (2026-12-02)

`frame-audit.py` first compared each pixel with itself across three frames. On a flying shot over the forest it reported
440 ‰ — and nothing changed it: wind off, shadows off or at 4096, GI and AO off, motion blur off, 2× supersampling, sub-frames.
The camera moved fine leaves up to four pixels a frame; a pixel saw leaf after leaf, values that jump up and down by chance.
Each 16 px block is now matched in the frames before and after (±10 px) before it is compared: the flight comes to 3 ‰ (the
walker's own wing beat), while the real fault it was built for (the giant's GI blocks) still reads 22 ‰ against 0.2 ‰ fixed.
A check is calibrated on a known fault and a known clean shot before its number is trusted; when nothing moves the number, doubt
the measure.

## A card that loses its context even in safe mode cannot be guessed at from here (2026-12-02)

The owner's 2019 iMac (Radeon Pro 580X, Chrome on Windows through Direct3D 11) lost the WebGL context on the live page in
safe mode too — after the cloud, the likeliest cause, was already off there — and after a few losses Chrome blocked WebGL for
the site ("context loss and was blocked"; only quitting Chrome fully clears it). Nothing about it can be seen from a CPU
render. So the page can now find out on the machine itself: `?diag=1` walks a ladder of ten steps, from nothing optional at a
megapixel up to the high tier, twelve seconds each, writing which lived; a step that loses the context is written down and the
next one opened; the table at the end is what to send. A loss in safe mode now also falls back once more, to `?safe=2`.

## The bank "smeared brown blobs": four causes, none of them the step count (2026-12-02)

- *A Worley fbm lives in a narrow band.* The erosion's thresholds came from `m.g·0.55 + m.b·0.3 + m.a·0.15` (and the
  detail volume likewise): about 0.5 ± 0.13 everywhere, so every edge was eroded by the same amount — a shrink, not a
  carving. *Fix:* stretch it to the full range first (`sat((f − 0.5)·3 + 0.5)`). *Rule:* before tuning an erosion,
  paint its threshold as the colour (`L = vec3(f)`) and look: if it is a flat grey, nothing will be carved.
- *An outline the erosion cannot reach.* `remap(base, 1 − cov, 1, 0, 1)` divides by the coverage; where the outline's
  coverage runs out it is a cliff from 0 to 1 a metre wide, and erosion only moves a cliff. *Fix (film):* a margin of
  fixed depth, `sat((base − (1 − cov)) / 0.24)`. The hull's core (a smooth egg) is lobed by the noise's own cells too.
- *A forward-peaked phase function seen side-on gives nothing.* HG(0.82) at 90° is about 0.01: the sun added almost
  nothing and the sky's light made the bank one flat grey. *Fix (film):* half of each octave isotropic (a thick cloud
  scatters many times), the octaves falling off faster, the scattered light weighted by its in-scatter probability
  (Nubis: thin edges and the base darker), the sky's light weaker in the folds.
- *A fixed dither must be white.* Interleaved gradient noise held still in a film frame (no history to average it) drew a
  diagonal moiré over the whole bank; one light-march jitter per pixel lit whole pixels lighter or darker. *Fix:* a white
  hash for the march's start, the light's jitter changing step by step.
- *A test that did not test.* `trailer.mjs` draws the page as last built; it does not build. Three debug renders
  "proved" the bank unchanged by edits that were never in the page. *Rule:* build before every trailer render
  (`cloud-crops.mjs` and `film-audit.mjs` do), or run a probe that does.
- *A flash lights the thinnest cloud.* In a rod strike the clearing round the hull leaves thin cloud lit hot, and one
  march a pixel speckled it white and black. *Fix:* three marches a pixel on a flash's frames only (film).
- *Two more blurs in WC that are not the cloud:* the lens (the shot focuses on the walker; the sky is at infinity) and
  the camera's motion blur. Judge a cloud with `?off=dof` once, so its own softness is not hidden behind the lens's.

## The first frame of every shot was smeared, and no audit looked there (2026-12-03)

Trap: `C.begin` warmed the TAA history and the shutter's previous camera with `cam(0)` before the shot's first `act` ran. A
shot whose `act` moves something at s = 0 (WP boards the walker on the ship's deck; the camera looks at the walker) then drew
its frame 0 with the blur of a swing that never happened — WP and WA smeared corner to corner, WS lit by a stale flash. It
had been there in every render; contact sheets and the flicker audit sample the middle of a shot, so nothing looked at a cut.
Fix: warm on the shot's first drawn frame, inside `step`, after `act` and `aim`. Guard: `film-audit.mjs` checks each shot's
cut-in with `frame-audit.py --cut` (frame 0→1 change against the median after it; SMEAR above 1.5×).
The same night: three shots cut inside themselves (WU, WR, WL) and WU's cut frame was smeared the same way, and a render that
went on after a stop stepped where it began (4 frames of lead for a history that keeps 0.9 a frame). The engine now treats an
eye leap as a cut, `trailer.mjs` leads by 24 frames, and `--cut` reads every frame pair of a shot for a step.

## WebGPU works here, with one set of flags (2026-12-04)

The owner asked whether a WebGPU page (akella's codevember 24 "nest", three.js WebGPU) could be rendered in this GPU-less
container at all. It can. `node scripts/webgpu-probe.mjs` proves it in a minute: an adapter (google / swiftshader), a
compute pass with correct results, and a canvas the screenshot sees. The traps, in the order they cost time:

- `navigator.gpu` is missing on `about:blank` (not a secure context): probe from a page on localhost.
- Only the full Chromium (`channel: 'chromium'`) with `--enable-unsafe-webgpu --enable-features=Vulkan --use-angle=vulkan
  --use-vulkan=swiftshader --use-webgpu-adapter=swiftshader` gets past the first canvas. Without `--use-angle=vulkan` the
  device is lost there ("A valid external Instance reference no longer exists"), in the headless shell too.
- `--disable-vulkan-surface` renders but never presents: the screenshots came out the page's own grey for an hour of
  rendering. A probe that only checks "no error" passes; read a pixel back, as the probe does.

The nest page then drew its wood here (two frames at 540×960, about four minutes apart at `nice 19` beside a four-browser
film render: not a measure of its speed). The look gap with it is not WebGL 2 against WebGPU: its main page is fragment
work WebGL 2 can do. Measured the same way, its frames have a 2nd-percentile luminance of 0.00, mids of 0.06–0.13 and a
third to a half of the picture under 0.06; our day shots 0.12–0.15, 0.32–0.41 and none: lifted blacks and flat mids, from
front light, mist and fill where it shoots into the sun, and a weak grade (theirs: AgX, contrast 1.5, black crush 0.025,
teal shadows and warm lights, vignette 0.35). What only WebGPU affords is compute: many real lights (its fireflies, ReSTIR over a BVH), GPU-built data, more
draws for the CPU's time.

## The iMac's lost context was one vertex shader Direct3D cannot compile, not its size or its passes (2026-12-05)

The owner's 2019 iMac (Radeon Pro 580X, 5K, Windows through Boot Camp; Chrome draws WebGL with ANGLE on Direct3D 11) lost
the context on the live page at every tier and size — high, medium, low at 3.7 MP, safe mode — and each loss made Chrome
block WebGL for the site until it was restarted. Guesses (the screen's 8.3 million pixels, the medium tier's passes) were
wrong; `chrome://gpu`'s **Log Messages** had the answer: `error X4532: cannot map expression to vs_5_0 instruction set` →
`Error compiling dynamic vertex executable` → `GPU_EXIT_ON_CONTEXT_LOST`. The motes (and the dust, sparks and rain's
`sunAt`) ask the sun's shadow in their *vertex* shader; `shadowTap` sampled the shadow map with `textureLod(…, 0.0)`, which
ANGLE writes as `SampleCmp` — a pixel-stage instruction (the same span drew "gradient instruction used in a loop" warnings in
the pixel shaders). The vertex compiler refuses it and the context is lost at the first draw. Nothing here could see it:
ANGLE on Linux and macOS runs on GL or Metal, where the same GLSL compiles.

*Fix:* every compare on a shadow sampler goes through `textureGrad(…, vec2(0.0), vec2(0.0))`: ANGLE's
`TextureFunctionHLSL.cpp` writes `texture()` (in a pixel shader) and `textureLod` as `SampleCmp`, and only `textureGrad` (and a
vertex shader's `texture()`) as `SampleCmpLevelZero` — legal in both stages, no derivatives, so the pixel shaders' loops lose
their "X3595: gradient instruction used in a loop" too. (A first fix used `texture()` under `SH_VS` in vertex shaders only;
the page then ran on the iMac but drew the night nearly black with light trails, the pixel-stage loops still on `SampleCmp`.) *Guard:* `check.mjs` reads every shader the page made
(`LR.shVS`, `LR.shFS`) and fails any compare on a shadow sampler that is not `textureGrad`, and a derivative in a vertex shader. *Tools:* a
hand-typed `?diag=N` now opens step N as the ladder would (it opened the full page); a loss inside the ladder is written down
at once (it detoured through safe mode, which a blocked Chrome turned into NOGL); the browser's own reason and the screen's
size go in the table and on the trouble card; 2 MP and 3.7 MP steps sit between a megapixel and the screen. *Rule:* when a
Windows machine loses the context, ask for `chrome://gpu`'s Log Messages before guessing — Direct3D names the shader line.

**Film sound from VARCO Sound on the engine's events (2026-12-09).** *Trap:* the realm's ear script failed with "V is not
defined" (the realm's `V` lives inside the bundle) and nobody saw it, because the console listener was attached after the
script was injected — the lift's winch and clank were simply missing. *Fix:* listen first, then inject, and pass
`window.realm.V`. *Traps in the mixer:* Python's `hash()` changes per run (bed offsets moved between mixes; use `zlib.crc32`),
and a near-silent take broke the loop cutter (skip takes under −64 dBFS RMS). *Rule:* every lightning flash in the drawn
frames gets its thunder `d/343` s later (`flashes` in the plan); check sync by reading the brightness jumps against the
audio's rise, not by ear alone.

**WebGPU behind three's API (2026-12-12).** The engine's GLSL goes through a small converter (`lib/09_wgsl.js`: uniforms
into one std140 block, samplers split into texture + sampler, locations on every in/out) and naga (`vendor/naga.wasm`)
to WGSL; a stand-in renderer (`lib/11_webgpu.js`) keeps three's scene graph. *Traps, each found by comparing every render
target with WebGL's (`scripts/webgpu/compare-rts.mjs`):* (1) the stand-in started with `autoClear = true` — the WebGL path
sets it false once at start, so every pass after the light pass wiped its target (a black frame with the right G-buffer);
(2) WebGL clears only inside the scissor and the shadow atlas relies on it (one cascade cleared and redrawn, the others
kept) — a pass's `loadOp: 'clear'` wipes the whole target, so a scissored clear is a draw inside the rectangle; (3) a
debug readback of the first byte of a half-float means nothing (decode the format); (4) a red or red-green target read
back on WebGL as RGBA spreads one value over four channels — multiply back before calling the two different; (5) a
sixteenth-texture limit per stage: two beam-shadow maps became one atlas; (6) a texture the shader declares but never
reaches must not be bound (it can be the pass's own target); (7) chunks shared with fragment shaders read `gl_FragCoord`
— in a compute shader it is a plain variable; (8) an effect that turns itself off on a failure (the froxel air, the GPU
rain) hides its own bug: the rain's storage buffer was bound as `record.buf` of what was already the GPUBuffer, the bind
group threw, the rain switched off on its first frame, and every still looked "fine" (byte-identical with and without the
change being tested — the tell). A failure is now a console error, and `site-check.mjs --webgpu` opens a night-rain page that
fails unless both are still running. *Rule:* nothing new is drawn on WebGPU until the two backends match
(mean difference under 1/255) on day, night rain, snow, medium and low tiers, and scans on.
*Near gravel (2026-12-22):* a view full of pebbles by the lens parts by 6/255 with the same colour and light in every target:
the untiling's hash (`hash22`, `NOTILE`) rounds its last bits differently on the two and lays other stones. With
`off=notile` the same view is under 1/255: compare ground close to the eye that way.


**Shafts and the deeper look on WebGPU (2026-12-12).** The froxel air added nothing to a clear backlit wood: a sun-scale of
four or the sky light at zero changed the median by 0.02. The extra mist under crowns never reached the high woods —
`canopyAt` fades with height above the *valley floor* (`uFog.z`), so the spawn's wood on the ridge had none (a shaft term
scaled by it was byte-identical at 0.03 and 0.12: the tell). Measured from the ground under each cell (`underCrowns`),
a haze lit by the sun alone (the crowns shut the sky out) gives light columns in dark air. That haze also lifted the mids
(median 0.22 → 0.30), so the grade comes with it: black point +0.045, contrast ×1.3, vignette 0.38, colour ×0.92 —
a backlit wood went from p2 0.061 / median 0.222 / 2 % near black to 0.012 / 0.142 / 29 % (nest: 0.00 / 0.06–0.13 /
33–48 %). The same grade at night took a rain night to 88 % black and greyed snow: it is weighted by day and away from
snow. *Rule:* a grade is judged at dawn, dusk, night rain and snow (`look-stats.mjs`), never on one shot; the WebGL/WebGPU
match (compare-rts) is taken with `?look=flat&fxshaft=0&froxel=0`.

**Thousands of lights: one buffer, three passes (2026-12-12).** The fireflies' positions used to be worked out in the
vertex shader of their glow sprites, so nothing else could know where they were. Now a compute pass writes them to a
light list (`LP` position and radius, `LC` colour and strength), and that same storage buffer is bound as the sprites'
instanced attributes — one source, so a glow and the light it casts never drift apart. A cull pass bins the lights into
16 px tiles (up to 31 each, tested against the tile's depth range) and a shade pass lights the G-buffer per pixel into
a half-float image added onto the HDR target after the light pass. At the tarn by night 2048 lights moved the median
from 0.066 to 0.074 and p98 from 0.225 to 0.266 — the grass and bark near each one, not the whole picture. Traps: a
compute shader that calls a chunk's function needs that chunk's `//#include` (the shade pass failed on `nrmUnpack`
until it included `gin`), and the whole pass runs in a try/catch that logs `many lights off:` — a silent fallback
would have looked like "fireflies, but darker" (see trap 8 above).

**Leaves and snow that settle (2026-12-12).** A closed form of time can only say where a leaf *would* be; it cannot
remember that it landed, so the WebGL leaves fall through the land and vanish. Carried from frame to frame in storage
buffers (`lib/77_particles.js`), each one keeps a state — falling, lying on the land, lying on something drawn — and the
same depth test as the GPU rain decides where it comes down. What it learned: (1) a leaf lying on a *drawn* surface must
be re-tested every frame, or it hangs in the air when a machine walks out from under it; (2) on a cut, lay as many on the
land as would be lying there by then (rest ÷ (rest + fall time), three in four for leaves), or every shot opens with a bare
floor that fills up while you watch; (3) the first look was orange confetti — 14 cm cards, twice a dry leaf's albedo, one
colour. A leaf is 5–9 cm, albedo 0.2–0.4 in four colours, darker lying down: then it sinks into the litter on the forest
floor and shows on the road, as leaves do. A footfall throws up what lies within its reach
(`scripts/webgpu/parts-probe.mjs`: 23 lying within 2 m → 0 a frame later, back down in under a second).

**Wet concrete was never reflected (2026-12-12).** The light pass's mirror (`MIRROR_STEPS`) marches only where roughness
is under 0.46, but rain makes concrete and asphalt `rough × mix(0.34, 0.74, porosity²)` — 0.5 to 0.7 on most paving — so
everything but a puddle got the sky's map, and a road in rain reflected the sky behind the trees instead of the trees.
On WebGPU a compute pass (`lib/78_ssr.js`) traces every pixel under roughness 0.9: one GGX microfacet per pixel per
frame (Heitz's visible-normal sampling, so rough surfaces send their rays where the lobe really is), the hit's colour
read from last frame's picture at its reprojected place, a spatial pool that widens with roughness (up to 7 px, weighted
by depth, normal and roughness), and a history clipped to the neighbourhood's mean ± 1.5σ. With it on the mirror is off,
so there is one reflection, not two. What it taught: (1) it changes little under a roof — the depot floor is barely wet
there, by design — so judge it on open paving in rain; (2) a luminance cap on what a rough ray may bring back (24 for a
mirror, 6 for rough) keeps a single lamp in a rough floor from turning into fireflies of its own.


**Light from probes, after the Afterlight pool (2026-12-12).** The screen's bounce (`giFS`) sees only what is on screen
and within about eight metres, so the underside of the depot's roof got nothing from the sunlit floor beyond the
frame. Baked games keep a field of probes for this; here the probes are lit live, by compute (`lib/79_probes.js`):
32 × 6 × 32 round the eye, 2.5 m apart, layers following the land, six directions each, four rays a direction a frame,
88 % of last frame kept. What a ray meets is found without any scene on the GPU: the land's height map for the ground,
and the shadow map read as a height field from the sun for everything else — a point that has *just* slipped under
its surface (by less than the step) has met a sunlit face, whose normal comes from the neighbouring texels. Traps:
(1) "under the shadow map's surface" is everything in shade too — under a crown, every point is under it — so only a
thin layer counts as a hit, or the forest floor glows with its canopy's sunlit top; (2) a face met from behind (a roof
from below) is not lit by the sun, but it is by what came up from the floor: every hit also adds what the probes near
it held last frame, times its albedo, and that second bounce is what lifted the floor in the roof's shade (depot at
15 h: near-black 60 % → 53 % with one bounce, → 50 % with more); (3) the screen's bounce and the probes see the same
sunlit floor where both reach it — the gather keeps the larger of the two per channel instead of adding them.

**A torch's bounce is too small to see here, so it is not drawn (2026-12-13).** After the probes, the next Afterlight
trait tried was the flashlight's bounce: the spot a lamp lights, lighting what is round it. It was built (a compute pass
that sent 36–64 rays a lamp through the walker's torch and the brightest machine beam, left a small light where each
met the depth buffer or the land, and gathered them at half size onto the bounce), measured, and taken out. Read back
from the GPU, each of those lights held about 0.005–0.009 (the torch's 16, a 17° cone, a 0.3 albedo, the ray's share of
the cone, over π): the grass under a van the torch lit from 4 m got a hundredth of what the van's lit side shows, and
even ten times that moved no pixel by more than 4/255 (`scripts/look-stats.mjs --torch`, the depot at 22 h). The
numbers are right: a narrow torch lights a small patch, and the night here is not black — moon and sky fill every
shade above what that patch throws back. Afterlight's spill reads because its rooms are black and its light is wide.
Turning it up until it shows is light with no source. What it left: `scripts/webgpu/live-shot.mjs` (the live walk —
the only page with the walker's own torch — placed and shot) and `--torch` on `look-stats.mjs` (the torch held at
the camera in a still, so on/off pairs are the same frame: live pairs are not — the exposure adapts and the torch
flickers between them).

**A reflection probe for the depot would not pay for itself (2026-12-13).** The third Afterlight trait was a
box-projected reflection probe for the depot's interior: where the screen's reflection (78_ssr) misses, a surface under
the roof reflects the sky's map dimmed by its sky share, not the room. Before building a cube capture (a whole deferred
frame drawn six times from inside the hall), its ceiling was measured: the fallback under the roof was forced up to a
warm 0.15 — brighter than the hall really is anywhere but under its lamps — in the night-rain shots inside (DW, DF on
WebGPU, `film-audit.mjs --shots DW,DF --frames 1`). Even that moved the mean by 2–3/255: the floor is dry, rough
concrete (F0 0.04: a reflection is a few per cent of what it shows) and the metal is a few props. A real probe of a
mostly dark room would give a fraction of it. Measure the ceiling of an effect with a one-line stand-in before
building the machinery for it.

**A retried list kept the black frame its dying try wrote (2026-12-13).** The first WebGPU cut (`cut.mjs --webgpu`,
four pages on SwiftShader at once) lost one page a minute in: `createBuffer failed, size (16) is too large` — sixteen
bytes, so the device was out of memory, not the call wrong. `cut.mjs` drew that list again and `trailer.mjs` skips every
frame already on disk, so RW's `f_00000.jpg`, written black as the device failed, stayed in the film. The cut-in audit
caught it (`SMEAR RW … 4.20×`: its first frame was black, not smeared). → `cut.mjs` now drops, in each shot of a list
that stops, the newest frame the stopped try wrote before it draws again. A frame saved by a page that then dies is not
trusted. On this machine WebGPU draws a 1440×810 frame in about 50 s a page with four pages at once: a 34 s cut took
4 h 40 min.

**Night was pale round every light because the eye opened twice as far (2026-12-13).** The owner, again: "밤에 빛이
비추는곳이 허옇게 떠". The earlier fix (the walker's own lamp, 2026-11) was in the light pass; this one was not. Measured on
four night shots (DV, N1, DW, DS at 960×540, `film-audit.mjs --frames 1`) with one thing off at a time: the moving lamps off
changed the depot shots little, so it was not the lamps; `off=bloom` halved the median — but that switch also turns off the
eye (tAdapt falls back to 1), and with the bloom's share alone at 0 (`?bloommix=0`) the median moved 0.101 → 0.098. The
eye did it: a night frame is dark, so adaptation ran to its cap (`uBlack.y`, 2.0 at night) and doubled every dark tone —
white paint, the van, the air round each lamp went grey-white, and AgX turned the lamp-lit parts, now high in its
shoulder, pale. With the cap at 1 the median halved (DV 0.101 → 0.043) and the haze round the walker's lamp went. → The
night cap is 1.3 (day keeps 2.2), the bloom's night share is halved (0.16 → 0.08), and the walker's torch is warmer
([1, 0.8, 0.56]: near-white light goes paler still in AgX's shoulder). `?adaptmax=` and `?bloommix=` set either from the
address. *Rule:* a switch that turns off a pass may turn off what reads from it (the eye reads the bloom's smallest level):
test one number at a time.
On WebGPU the same night frames were already three times darker (DV median 0.032 against 0.101), so the eye was not it
there: the van and the walker's white paint stood pale in the depot's own lights — a cold-white flood ([0.9, 0.95, 1.0],
power 4) aimed at the van and cold tubes under the slab — and night rain took 13 % of the colour out of everything. `off=lamps`
does not reach them (static lights are `W.light`, not `R.lamps`). → The flood is an old halogen ([1, 0.8, 0.55]); rain
takes colour out by a fifth as much after dark. Two backends can fail the same note for different reasons: measure both.

**The far mountains were pyramids because their noise kept to its grid (2026-12-14).** The range beyond the valley was
`LR.ridge` (ridged value noise, octaves scaled but never turned) at 2 km a cell, on a 64 m mesh. A hillshade of the
height function alone (a few lines of Node: `V.base` sampled to a PGM, lit from one side) showed square blocks along the
axes at every octave: value noise interpolated along x and z keeps its lattice, and a ridged sum sharpens it. No mesh
density or shading fixes that. What fixed it: `LR.range` (each octave turned by a rotation that is not a multiple of 90°,
and damped where the octaves before it are steep — Inigo Quilez's terrain), raised to a power (a clamp made a table-top, a soft knee
a dome: neither), then `LR.erode` (gullies down the fall line of the big shape, after Clay John) on a 32 m ring, and
the same rule at finer octaves in the land shader. Judge a height function from above, lit, before judging it on screen (`scripts/land-map.mjs`),
and read its gullies' direction from the smooth shape (three octaves), not the full one: from the full one, every crease
turns the stripes and they read as worms.

**A peak is judged by the angle it stands at, not its height (2026-12-14).** With the range's power curve, the tallest
peak came out 2 km high 3 km from the valley: 33° over the horizon, a spire that walled off the dawn sky. The range's
height now grows with the distance (`(r / 7000)^1.3`), so no peak stands much past 15° from the middle of the valley.
`node scripts/land-map.mjs <realm> --peaks --win -8192,-8192,16384` prints the highest point and its angle in each ring of
distance: read it after any change to a far shape.

**The dark line on the horizon was the sky table, not the land (2026-12-14).** A thin black band ran across every view at
eye level, from 2 m up or 700 m (on `main` too). It looked like the land's edge, and pushing the land out to 8 km (a
128 m ring, and a far plane of 12 km to reach its corners) did not move it. `scripts/probe-pixel.mjs` (a ray through a pixel
from the shot's camera) found nothing drawn there; colouring every non-sky pixel red showed it was sky; the sky-view table
comes out nearly black in its last degree over the horizon. `skyAt` now reads the table no lower than 1.15° up. Two more
found on the way: the air pass clamped depth at 0.99999, which put everything past ~6 km at 6 km (now 0.999999, the sky's own
threshold), and a horizon line is always worth one shot from high up: what follows the eye shows there from every height.

**The live sky's clouds were a flat layer while the film's were volumes (2026-12-14).** `cloudsVol` (20_sky: cumulus
marched through 1400–2150 m, lit through themselves) ran only in a film render, at full size in the light pass: too
slow live, so the page showed the old painted layer, cut-outs against the new mountains. Now a pass marches it at a third
of the picture (a quarter on medium; 24–44 steps by tier; none on low, `?off=skyc` to compare), starts each ray at a new
place every frame and keeps the frames before, reprojected by direction alone (the sky is at infinity: `uPrevViewProj *
vec4(rd, 0)`), and lays it over the sky pixels of the lit picture, premultiplied so its soft edges filter without a rim.
Two traps: the light pass already reads sixteen textures — WebGPU's limit for one stage — so the clouds could not be one
more texture read there; they are a blend pass after it. And the volume, lit by the moon as the flat layer was, came out
2.5× brighter at night (the flat layer's own shading had kept it dim): measured against the flat layer's sky
percentiles in the same night frame and dimmed after sunset to match.

**A cheaper light for the bank bought a sharper picture, and the still renders hid both (2026-12-14).** The airship's bank
(64_cloud) marched four or five density taps toward the sun at every view step; after cloud-lab's idea its sun light is now
kept in a 96 × 32 × 80 volume over the bank's box (three strengths of the light through it, for the octaves of multiple
scattering, and the open sky above), redone an eighth of its slices a frame, so a view step reads one texel and one near tap.
What that saved went into the picture: high and ultra draw the bank at 0.62 and 0.72 of the frame (was 0.5) with the film's
carving (`CLOUD_SHARP`). Two traps on the way. A still under SwiftShader picks the **medium** tier, where none of that is on:
a render "with the change" looked exactly like the one before until `--q "q=ultra"` was passed (`scripts/page-eval.mjs`
prints what the page chose: `--expr "LR.cloud.mCloud.defines"`). And a still bakes every slice every frame (`LR.RENDER`), so
the live path — a slice a frame, the box moved once a round — is only seen by `scripts/live-frames.mjs`, which draws frames
as the live page does and hands them to `frame-audit.py`.

**A lamp's own shade put its light out, and lit air came back as the milky wash (2026-12-14).** The nearest lamps and fires
now keep a cube of depth maps in one atlas with the beams' maps: one texture, because the lighting pass already reads
WebGPU's sixteen. The first render was darker everywhere, not just behind things. A hanging lamp sits inside its shade, a
caged lamp inside its cage, and both were drawn into their own cubes, so every direction was "behind something". Like the
beams' clear radius, each cube now starts a little way out from its light (0.42 m, 0.08 m for a fire, `W.light({ shadowNear })`
to say otherwise); the lighting pass reads that distance from the fraction of the slot number it is handed. Then the same
lights in the air, at a lamp beam's gain, filled the whole hall with white in mist. A beam lights a cone, but a fire lights a
sphere, so at the same gain it brings ten times the air. The air now takes a tenth of that gain, and starts a metre from the
flame, where the halo sprite's glow ends.

**Weathering colours are linear albedo, and a big shell is one panel (2026-12-15).** The machines' weather (70_render,
after the kit's wear: tone and roughness breakup, a darker panel foot, washed-down streaks, dust on tops, mud up the legs,
threads of rain) went wrong twice on the first close sheet. Dust written as (0.46, 0.41, 0.34) looks right as a colour
picker reads it but is sRGB thinking: as linear albedo it is a pale clay, and it painted the crane's toes beige over their
rust. Dust is about 0.27 linear, earth about 0.11. And streaks laid only under a panel's top edge never showed on the
crane's casing: one panel wraps the whole side, so its top edge is a metre up the curve; runs now also start anywhere on a
standing face and stop a metre or two down. Judge it on the close sheet (`render.mjs --cast <kind> --close`) beside the
same sheet from main, in clear and in rain — the stills from afar barely move.

**Indoors, the sky comes through the sides, and a fire lights its ceiling (2026-12-15).** The light pass knew only the
top-down height of built things, so a roof closed every direction: the floor of the open-sided depot at noon had the
same sixth of the sky in its middle as beside the open side. The rain map is now four channels (70_render `bakeTopo`):
the top, the lowest face turned down more than a metre off the ground (a second camera looking up; the looking-up camera
mirrors x, so the join reads it at 1 − u), the distance to the nearest wall, and the wall's top. Walls come from
`W.solids` (long thin boxes), not the render: seen from straight above or below an upright face has no area. A ray
walked out from under the roof strides as far as the nearest wall, so it cannot step over one. A fourth ray, a little
downward, says whether a side is open to the ground outside: without it the side of a beam just under the slab found its
7° ray shut at once and got no light from the sunlit yard. And what the rays find shut is the room itself, lit by the same
light: an enclosure of albedo 0.35 open by a fraction f holds 1 / (1 − 0.35 (1 − f)) of what comes in — without that the
middle of the hall went darker than main, though its light now had a side. Lamps' floor bounce:
a lamp's pool, as a cosine disc on its floor, has an intensity of about 2ρ times the lamp's, and the room's second
bounce adds a third again — with concrete at ρ ≈ 0.3 that is near 1, which is the default. Turned up past that it
would be light with no source (the torch lesson above); at 0.45 it showed nowhere. The floor under each light is read
once with `P.groundAt(x, z, y)` (the deck or slab under it, not the one above). Judge both on the depot's four stills
beside the same frames from main, with the clock fixed (`t=10` in the shot: a fire flickers by the page's clock, so two
renders without it are not the same frame); `?dbg=11` shows the sky's share: blue in the open, yellow-green under a roof).

**A camera's traits, and the one that looked cheap (2026-12-15).** Motion blur used to know only the camera: the frame
was reprojected through last frame's view, so a machine walking past a still camera stayed sharp and the ground behind
a panning one smeared into it. Each machine is now drawn a second time into a half-float velocity buffer (75_post
`R.velocity`) with this frame's bones and last frame's (`M.bonePrevTex`, copied in `M.update` only when the clock moves —
a film's sub-frames share an instant and must keep the frame before), tested against the G-buffer's depth by hand; a
16-pixel tile pass keeps the fastest motion near each pixel, and the gather weighs samples by which of the two is in
front (McGuire's reconstruction), so a leg blurs over the ground and the ground does not blur into the leg. The lens's
ring halo (the ghosts' wide circle round the middle) drew a full orange ring round the depot's campfire at 0.5: it reads
as a game's flare, not glass, and is off (`?halo=k` to try). The ghosts themselves went too: the depot's fire stands
near the middle of the frame, so its mirrored ghost landed on top of it as a pale green column twice the fire's width —
the milky wash FEEDBACK forbids, found only by rendering the same still with `?ghost=0`, `?halation=0` and `?off=lens`
beside it (`?ghost=k` to try). The blur by each machine's own motion also calms the audit: shot G flickered 23.3 ‰ on main and
14.7 ‰ here, T 18.2 ‰ and 14.4 ‰ (needles against the sky and the ground behind the legs; both were there before). Lateral colour at 0.018 fringed four pixels at the corners
of a 960-wide frame; 0.008 is about one. And a comment inside a shader is inside a JS template string: a backtick in it
ends the string, and the page dies with "Unexpected token ';'". Shot T takes longer than ten minutes on a CPU: a run cut
by `timeout` ends with "Target page, context or browser has been closed", which is not a crash.


## The ground underfoot: four things that only showed up close or wet (2026-12-15)

**A dark polygon round the walker was the cloud bank's shadow.** It stayed with `?off=grass` and with the splat flattened,
and went only with `?off=cloud`: the bank's ground shadow marched four samples along the sun's ray, so its edge was the
bank's own polygons, crisp on the ground. Eight samples spread sideways across an 18 m disc (64_cloud `keep`) make it a
soft shade. Switch off one system at a time before tuning anything (`off=shadow` renders all black: a debug oddity, not
the answer).

**Relief needs the high tier to test.** `render.mjs` and `look.mjs` pick the tier the machine earns, and on SwiftShader
that is not high: the first relief renders were byte-for-byte the same as main. Pass `q=high`.

**Prints are bent in after the weather.** `applyWeather` lays snow with its own smooth normal, so a print bent in before
it vanished under snow. The hollow is a surface gradient from screen derivatives (Mikkelsen) applied after the weather;
its first shape had a flat floor and a narrow wall that read as a white ring laid on the snow — the bowl is wide and soft now.
A fresh print in the rain pools only in its bottom with a flat normal: a mirror over the tread ridges glinted white pixel by pixel.

**Wet asphalt beat into rows of chevrons, and it was not the rain.** Ripples, the water line and SSR were each switched
off and the rows stayed; zeroing `wet` alone removed them, and a flat land normal removed them too. The cause was the
"fine grain underfoot" normal: `uNoise` read at 26 per metre is a 4 cm tile, and a few metres off its period beats
against the pixel grid; dry and rough it hid, wet and at roughness 0.1 the sky's glint drew it out. Each octave now fades
with what a pixel spans (`pxFoot`, 05_glsl); the ripples and the water line do the same. Geometric specular AA
(`specAA`, Tokuyoshi) is on the land too, though it was not the cause. A helper with `dFdx` belongs in a fragment-only
chunk (`C.gout`): in `C.frame` the vertex shaders fail to compile.

**Offsets alone do not hide a tile with a direction.** The two-copy no-tile kept each copy's grain, so asphalt_02's cracks
stood in parallel rows from above, on high as on medium (where it was off). Hex-tile bombing (three copies at the corners
of a triangle grid, each turned and moved, joined by height, the copy's normal turned back by the transpose) fixes it; a
layer with a direction (cobbles in rows, rock in beds) keeps its turn (`spin: 0`, the default for cobble and rock — the
valley's cobble is asphalt, so it sets `spin: 1`). And in a realm's `src`, a line holds several `P(...)` calls: a `//`
comment after the first one comments out the rest, and the page dies on "unknown material".
WebGPU's translator (naga) refused the first hex read: `B[i].xy = ...` (a swizzle written into an array element) is
"Can't lookup field on this type". The read is three calls to one function that adds into running sums instead; the
weights still come out as (nearness³ × 2^(9h))², normalised. `site-check.mjs --webgpu` caught it; the WebGL checks did not.

**A darker night took the cranes' beams with it (2026-12-15).** Brought up to main (with AAA 5's camera), the night eye
limit of 1.3 dimmed the whole misty night by a third, and check.mjs failed: Crane 1's lamps changed the picture by 0.54,
under its 0.6. Taking the ×0.7 off the lamp air moved it to 0.56 only — what the beam adds in that still is mostly the
light it lays on the ground and the machine, not the air. The crane's searchlight went from 90 to 130 instead (0.67):
at an eye of 1.3 that is still below what main showed (90 at 2.0), so the night stays night and lit ground does not go
cream. When the eye's limit moves, re-run check.mjs before judging any lamp by eye.

**The grass that remembers (WebGPU, 2026-12-15).** `lib/53_grassbend.js` keeps a 256 × 256 field (0.25 m cells, 64 m,
set 12 m ahead of the eye) in two rgba16f storage images, read and written in turn; when the field moves by whole cells
the compute reads the old one at the shifted cell, so what was pressed stays where it was on the land. The grass,
flowers and ferns read it in their vertex shaders through two uniforms every ground-cover layer shares (`GB.U`); on
WebGL 2 the field is a 1 × 1 texture with `uBendRect.w = 0`, so nothing changes there. Three things learned:
a presser the size of the walker's foot (0.75 m) at 3 m in tall grass does not show in a still from eye height — the
blades in front hide it; test with `scripts/webgpu/grassbend-probe.mjs --r 2.5` first, and read the field back
(`debugMean` now returns each channel's max too) before judging by eye: a wind-blown meadow differs everywhere between
two frames, so a picture diff proves nothing. Pressed flat with one lean, the grass read as a smooth carpet; each blade
now takes the push turned by up to ±35°, its own lean where nothing pushed it, and its own share of the flatness.
And two WebGPU pages in parallel on SwiftShader (a render and a probe) can kill each other's browser with no error:
run them one at a time.

**WebGPU by default, and the way back (2026-12-15).** The page now starts on WebGPU on a desktop browser that has it
(`LR.wantWebGPU`). What WebGPU-specific can go wrong on a visitor's machine is reopened on WebGL 2 once
(`LR.toWebGL`, remembered for the tab in `sessionStorage` and written into the address as `?gpu=webgl`): a device that will
not start (in place, before anything is drawn), a shader that will not translate, a validation error or an uncaught error in
the first 20 s, and a lost device. Two traps on the way. A software WebGPU adapter (`adapter.info.isFallbackAdapter`;
SwiftShader here) is slower than WebGL's own software path, so it is not chosen by default — which also means this
container's WebGPU never takes the default path by itself: `site-check.mjs --webgpu` and `default-probe.mjs` make the adapter
say it is not one with an init script. And a phone, or a page in a frame, waits on a start button unless `?go=1`: a probe
with a phone's user agent timed out on it, and the fallback reload carries `go=1` so a visitor is not asked twice. The
scripts are untouched by the change: a headless Chromium without `--enable-unsafe-webgpu` has no `navigator.gpu`, and stills
(`?render=1`) stay on WebGL 2 unless they ask.

**Water that rings (WebGPU, 2026-12-16).** `lib/56_ripples.js` keeps a 384 × 384 field (0.125 m cells, 48 m) of the
water's height, speed and slope, and steps the wave equation in compute up to three times a frame. Four things learned.
A foot pressed into the field as a held dent, or as a kick of speed each frame, drains the pond: its mean level sank
a little every frame and never came back. The foot now moves the surface by the change in what it displaces (this
frame's dent less the last), each presser keyed by name with its last state, and one that is gone gives its volume
back — so the field's mean returns to zero after any wading, and a wake is what is left. A plain wave equation on
cells gives one smooth bump that spreads and fades; a little stiffness (a biharmonic term) makes it a train of rings,
which is what water does at this scale. A field set a fixed way ahead of the eye (like the grass's) held no water in
most views — the tarn and the brook are seen from far off and above; it is centred where the view ray meets the ground
(6–22 m out). And a puddle is not where it seems: on the ford's dirt after rain the light and dark mottling is the
wet sheen of the soil, and the real pools are a few patches between; four probes dropped a foot on wet earth and
"found" no rings. `?ripdbg=1` paints the slope red and standing water green (and `ripples-probe.mjs --at px,py`
puts the foot on the land under a pixel); in a real pool the rings at the tarn's gain (3.6) were lost in the plain sky
it mirrors, so puddles take the water's full gain (RIP_GAIN / 0.35), where a foot shows as a rim of sky and a glint. `scripts/webgpu/ripples-probe.mjs` drops, walks or hovers a presser and
reads the field back; `scripts/wet-steps.mjs` lists when the realm's machines put a foot in water.

**A lattice on the yard (2026-12-16).** Seen from above, the edge of every trodden patch — the freight yard, the brook's
bank, the crayfish's path — was a regular lattice of green and brown blotches about 1.2 m apart, with grass on or off
and with the footprints off. The ground's own hexagon tiling (`NOTILE`) was not it: the edge was ragged by the small
noise tile read at `xz * 0.83` and `xz * 0.21` — the tile repeats every 1 / scale metres, so 1.2 m and 4.8 m, nearly
four to one and both square to the world, and the sum repeated too. *Fix:* three reads, each turned its own way, at
scales in no simple ratio (`70_render`), and the two finer reads of `landWarp` turned the same way. *Rule:* a tileable
noise that decides where something is (a mask, an edge, a threshold) is never read on its own at a scale finer than the
thing is wide, nor with another at a near-whole ratio, both square to the world: turn each read and pick scales that
share no ratio. Find such a lattice by switching things off one at a time from above (`?off=grass`, `?off=prints`,
`?off=notile`) before reaching for the textures.

## The ground is never bare: debris, and moss where the grass thins (2026-12-16)

**A scan's id can clash with a material the engine already has.** The first moss layer was named `moss`, and
`LR.mat.photo('moss', …)` replaced the recipe every log, rock, wall and prop already used for their moss — they all
turned orange. Ground layers take a name of their own (`groundmoss`); grep `M.id.<name>` before naming one.

**A scan's colour is not its look on the land.** forest_leaves_02 is a moss bed in autumn light, mean linear
(0.30, 0.18, 0.055): laid as it is, it read as orange rust. The bake multiplies in linear space (`pow(diff, 2.2) * tint`),
so the tint that brings it to olive is a small, blue-heavy one ([0.18, 0.34, 0.38]); judge it beside the turf at 100 %.

**The fault in thin grass was not missing debris.** Where the grass layer thins, the land's turf "colour law" (the grass
tint over the scan's normalised detail) showed as flat pale-green smears, from above and from the eye. Moss over the
whole thin band (`L_MOSS` in landFS, by `grassy` and two noise scales) fixed what pebbles could not.

**Debris is judged at 100 %, not on a sheet.** At sheet scale the first rounds looked unchanged; a crop showed pale,
smooth "seeds": pebbles four times brighter than the dirt round them. Darkening, sinking and shading them moved the
pixel by a few levels only; the lighting was not the cause. `?dbg=1` (the G-buffer's albedo) showed it: mud_forest is
very dark — linear mean (0.039, 0.018, 0.005), median luminance 0.013 — and the pebbles' 0.06–0.1 was what anyone would
pick for "a grey stone". Measure the scan a piece lies on (`diff.jpg` to the 2.2 power) and set the piece from that:
a little lighter than the earth and mixed toward its colour, twigs, cones and leaves likewise. Then the shape: flatter,
angular (plane cuts on the lump), sunk to under half their height, the lower half earthy. Leaves on litter add nothing (the scan already has them): debris goes
where the ground is bare — dirt, paths, paving, the shore.

**Fixed frames make the judgement.** `examples/<realm>/look-set.json` lists the frames a look step is judged on;
`scripts/stills.mjs` draws them (`--find dirt` lists spots of a ground kind; pass `--q q=high`, SwiftShader picks medium),
`scripts/sheet.py` lays before beside after, with `--crop` for 100 %.

## A spruce wood read as bare rails: sprays lying flat are edge-on from eye height (2026-12-17)

The second step of the AAA round (trees), judged on `examples/iron-valley/look-trees.json` (`node scripts/stills.mjs
examples/iron-valley --set examples/iron-valley/look-trees.json`; `--find trees` lists where each species stands).

- **What it looked like.** At eye height in the spruce stands, long brown limbs ran straight across the picture with little
  on them, and a spruce in front of the sky was a see-through fringe. Spruce and pine are two thirds of the wood, so this was
  most of what one sees walking.
- **Why.** A conifer bough (`leaf.mode: 'fan'`) hangs a spray to each side along its length. They lay flat, facing up, so
  from eye height every one was seen edge-on, and the leaf shader lets a card seen edge-on go (`alpha *= smoothstep(0.05, 0.3,
  |V·n|)`, which is right: a card edge-on is a smear). What stayed was the bough itself.
- **The fix.** Each side spray is turned about its own length, outer edge down (`leaf.arch`, radians, 0.9 for the spruce,
  each spray 0.6–1.25 × that): a bough is a ridge of needles from the side as well as from below. And the boughs were
  15–20 cm thick (`rad: 0.3` of the trunk) where a spruce's are a few centimetres: `rad: 0.17`, `taper: 0.9`.
- **Variety** costs draw calls, not triangles: spruce, pine and birch grow three seeded variants each (14 of the 16 the
  flora allows), so a stand no longer repeats every other tree.
- **The trap, generally:** a card's look is judged from where the walker stands, not from the angle it was designed at.
  Before blaming a texture or the light, turn the camera to eye height and ask which way the cards face.

**Shade: measure the ratio, then find which term carries it (Look 3, 2026-12-17).** On a clear afternoon the yard's sunlit
ground stood about 10:1 (linear) to the shade beside it; a clear sky gives about 4–8:1. Doubling the sky's fill (`?fill=2`)
lifted that shade by only 40 %: the sky term is one part of the shade, beside the screen-space bounce and the floor, and
the measurement is what showed it (`stills.mjs --q fill=k`, then mean pixels in a fixed box on the same frame). The fill is
doubled only under a clear sun: under cloud, in rain and mist, and at night more fill is the milky veil the owner keeps out.
Two things were missing on medium, an ordinary Mac's tier, and each is small: the sky share (`skyShare`) had one reach,
2.4 m, which steps over a container or crate a point stands beside (now 0.8 m as well), and contact shadows were off (now
four steps). `?dbg=4` (the AO) and `?dbg=11` (the sky share) show what each term gives before you judge the picture.
Solid blobs under crowns are the shadow casters (each tree's lighter LOD), not the shadow blur: a sun-sized blur
(`?pcss=0.6` against 1.4) left them the same.

**Rain: switch one layer off at a time before changing any (Look 4, 2026-12-17).** Rain is six layers drawn by three
files: near streaks and splashes and the far sheets (`60_fx.js`, ids `rain`, `splash`, `rainfar`), drops and crowns on the
machines (`62_vfx.js`, `ironrain`), and the shafts under the storm bank (`64_cloud.js`). `?off=<id>` hides one (`?off=cloud`
the bank and its shafts), and `examples/iron-valley/look-rain.json` holds eight fixed frames to judge them on. What
it found: the white brush strokes in the sky looking up were the bank's shafts, drawn under the eye as if seen from
afar (now only past 90–260 m and under some 10° of elevation); the white Vs on the turtle's back were its crowns,
4–13 cm when a drop's crown is 2–5 (now 1.5–5, and fainter as a pixel outgrows them); the dashes in a grid under a
belly were the drips, a pixel wide far off and as bright as near. The grey over far land in rain is the rain weather's
fog (`25_weather.js` `fog: 0.0085`), not a rain layer: `?off=rainfar` left it as it was.
WebGPU stills under SwiftShader drop the device on the third frame or so (`Instance dropped`): judge the rain on the
WebGL stills and check WebGPU with `site-check.mjs --webgpu`.

**A sound came from the wrong side because the walker's body was the listener (2026-12-21).** Sides were taken from the
body's yaw while the camera orbits it, the sources of one kind were summed into one pan (a brook on both sides became one
in the middle), and a call kept the pan it began with. Now the listener is `cam.matrixWorld` and every voice is placed
again each frame. Two more traps: an HRTF panner barely separates sound under 300 Hz, so a giant's step had 2 dB between
the ears — a light stereo lean after the panner makes it 10; and the echo has to be fed from after the panner, or it pulls
every sound back to the middle. `fetch()` cannot read files beside a page opened from a folder: the samples come by
XMLHttpRequest.

## Faults a player met and no check could: nothing drove the page live (2026-12-21)

Every check looked at the machines, the frames or the page's load; none pressed a key. `scripts/play-check.mjs` does, on a
clock it holds and steps. What the faults had in common:

- **An object kept is an object that can be replaced.** The key handler kept `P.keys`; the film gives its hand a new one:
  after one film the keyboard wrote into the old object and the walk was dead. Read shared state when it is needed.
- **A mode that ends must put back everything it can have changed.** A film skipped on a deck left the walker riding; wings
  folded in the air left the view changed. `P.grounded()` is the one place that puts a walker on its feet.
- **A held key repeats; a page that loses the focus never hears the key come up.** A shortcut acts on a fresh press only,
  never with Ctrl or ⌘ down, and `P.release()` lets everything go on blur, on a hidden page and under the menu.
- **A solid without a height is a wall to the sky.** A pier's box stopped whoever walked the deck above it. A solid now ends
  under the floor over it (`lidOf`), or says `{ top }` or `{ base }`; `{ y0, y1 }` still means its top can be stood on.
- **A film keeps the rules it was shot with.** The walker's new footing is off while `P.cineHand` or `LR.RENDER` is set
  (`filmed()`), so shots and stills stay as they were.

## Leaves that were sheets, and crowns that went cream (2026-12-22)

- A spray card painted with leaves until it is full is a sheet of paper with a ragged edge, whatever the lighting does. The broadleaf
  cells were at nearly full cover: `twigs` 6, `leafStep` 0.075 and `leafFill` 0.6 leave air between the leaves, `leafTurn` 0.6 draws some
  turned away (narrower) and each in its own light, `tilt` 0.8 stops the cards lying in one plane. More, smaller cards came second.
- Crowns against the sun turned cream though the back light through leaves was green: it was the leaf's own specular at a grazing angle,
  uncoloured, added on every card of a crown. A crown far off is leaves in each other's shade: its shine now fades with distance and
  against the sun (`75_post`, the direct light). Turning layers off one at a time (`scripts/what-draws.mjs`) ruled out five others first;
  the white seen through a crown at dusk was only the sky round the sun.
- Snow by the card's slope whitened whole sprays into paper cut-outs. It is broken up by a noise fixed on the card.
- What fades near the lens goes leaf by leaf (the leaf's id), not by screen noise: a stippled spray is worse than a near one.
  A conifer's spray is one photograph and its ids are patches of it: that one goes whole, or needles hang in the air in pieces.
- One use key, several owners: what stands beside the walker asks first (`P.useFirst`), then what carries it. On Ridge's deck the key
  climbed down instead of waking the relay.
- An option of a script that shares `render.mjs` must not be called `--out`: that makes a folder of its value.
- `gl.finish()` returns at once in Chrome: a pass is timed by reading one pixel back (`scripts/pass-cost.mjs`).
- `Math.hypot` in code that runs every frame was 0.28 MB of garbage a frame: `LR.hyp`.
- Joining lines after a `//` comment swallows code, and nothing complains: the beam shadows' camera kept three's default lens for weeks, and
  a line of the grass's colour never ran. Comments inside a line are `/* */`.
- Five browsers at once make a page time out (`site-check --webgpu`: not up after 90 s): two or three, and a red result is run again alone
  before it is believed.
- A stone is judged against what it lies on: one colour for mud and for gravel makes holes of the pebbles on the shore. What lies on the
  ground takes the ground's lightness (`54_debris.js`: `shore`).
- White foam all along a bank makes a slab of the water. Scraps, torn by a noise that moves with the current; at the edge itself the water
  is only a wet bank. Plants ask `LR.water.levelAt`, or ferns stand on the bed of the brook.
- A trunk built of a ring every metre and a half cannot flare: whatever the numbers say, its foot is a cylinder. The foot has rings of its own.

## A gesture that has to touch something, wet that shows, and faces that are plates (2026-12-22)

- *A hand that must land on a thing starts from the touching pose.* Correcting the body toward the terminal while the reach went on threw it at
  19.8 m/s²; now the pose at the touch is solved first (neck and head for the terminal's height, the body for the last centimetres) and
  the correction is eased in with the reach. The land under the feet is not flat, so the height is part of the solution: without it the
  contacts missed by 12–14 cm on a slope. The gym judges it: within 12 mm at the touch, 4 cm back after it.
- *A place to stand is asked for, not assumed*: one terminal had a rock before it. Terminals are given in pairs and `P.roomAt` picks.
- *Under a grey sky wet is dark, not bright.* A sheen all over changes nothing the eye can name. What reads as rain is the difference: dark
  runs with a dry wall between them, a film in patches, threads. Beads are finer than a pixel beyond a couple of metres, and must fade out by the pixel's size.
- *A wall stands under its own top edge*: the map of what is above a point has the wall itself in it, so a standing face asks for
  the sky a step out from its face.
- *'No edge' is not one number.* `LR.EDGE_NONE` is 300 m, and the kit divides by `edgeK` (up to 2.2): 136 on the Ridge. A test for `> 290` took every
  drum and joint there for a 136 m plate and gave it one coat of primer. Real panels are under 100.
- *A check that dies with "browser has been closed" was stopped from outside*: here by the time limit put round it while two more browsers ran. Read the log's last good line before the stack.
- *A lawn in the rain is not a mirror.* The bare ground's wet gloss lay under the grass too, and at a low angle threw the grey sky back: the
  turf between the blades looked like frost on every tier, and like snow on the low one, where the blades are few. Turf keeps its roughness.
- *A tiling noise laid square on a floor is a row of lanes.* The film of water at half a metre a tile put evenly spaced dark stripes down the
  bridge's deck; the flicker audit saw nothing (they stand still), a crop at 250 % with the contrast raised did. Turn it, push it about with a
  wider field, and look at a wide flat floor as well as at the wall it was made for. The same on a low wall: runs with ruler edges are strips of paper.
- *A flicker number is read against the build before it.* The rainy shot E1 fails the audit in every build (10.6 ‰ before, lightning and drops):
  what matters is whether it rose, and whether the marks are in new places.

## Snow on needles, and keys that move (2026-12-22)

- *Snow painted on a card is paper; snow that closes its gaps is snow.* Every needle white to its tip was a cut-out. The mask comes
  from how covered the card is round there (its own coverage four mips down) and is worked out **before** the alpha test, so the
  heap fills the spaces between needles; the tips stay green. It ends round before the cell does, or it ends in a ruled line.
- *Derivatives stay out of branches.* `dFdx` inside an `if` is refused or undefined in WGSL: take them at the top of the shader.
- *A key is known by what it does.* `LR.set.code()` turns the pressed key into its action at the one place keys are read; a swap,
  never a list, so no action is ever left without a key. The key that sets it is swallowed on the way up too: Space would press the
  focused button again.
- *Large type is a layout, not a scale.* Notices placed under a block by a pixel number go over it as soon as its words wrap:
  the number follows `--ts`, and `play-check` looks at the glass at 1.4.

## Something to lose, somebody's words (2026-12-22)

- *A machine that sees you must be able to do something about it.* `J.danger`: five seconds in its sight, near, and it lets its current go. Said
  before it happens (lenses, crackle, red line), ended by breaking its sight, never to one that rides, flies, touches a relay or was
  answered; a setting turns it off. Never a death, never progress lost: a lamp and a charge, which a relay awake gives back at once.
- *Words are found, not told.* A keeper's log in dated days, so the relays may wake in any order; eight tapes found by their ticking,
  whose places settle themselves (`V.tapeSpots`: dry, level, clear, off the machines' ways) before the plants grow round them.
- *A generated radio take may have a voice in it.* The owner's rule keeps generated voices out of the repository: ask for warble and morse.
- *The scoring stills are WebGL.* The live desktop page has the deep look by day: score what a visitor sees (SCORECARD.md).

## The shore, the far country, the sky and what steel mirrors (2026-12-22)

- *A shore is a band, not a line.* The water's own sheet goes on under the banks, so its shader draws the wet ground too: how high the bank
  stands over the water, with a frayed reach of 5–22 cm, darkens what is already in the picture. Foam joined up along the edge is a chalk line round a pond: crumbs or nothing.
- *Past thirty metres a scan is its mean.* The grain that makes ground ground has melted by then, and a bank is brown dough. The middle
  distance needs its own, larger litter (half a metre to four), in tone and in the normal.
- *A power curve on a ridge makes witches' hats.* Raised to 2.3 the summits bend up; above the shoulder the curve runs on straight and ridged noise breaks it into arêtes.
- *A noise that lives between 0.65 and 0.95 shapes nothing.* The clouds were the coverage map's outline, cut out, because their shape noise was nearly
  a constant. Look at a field's real range before building on it, and spread it. An overcast is the other case: one deck, evenly lit from inside.
- *What a flank mirrors in a valley is wood, and a belly mirrors ground.* The environment map holds sky only, and `abs(R.y)` even turned the ground
  into sky: every hull wore a rim of blue. A horizon of dark wood to seventeen degrees and earth below it (`75_post`, `land`) took the plastic off the machines.
- *An effect made at night must be looked at at noon.* The fault's arcs lit a hull blue from end to end in full sun. A light of the machine's own is scaled by `LR.sky.night`.
- *A window on a wall is a sticker until it has a frame, a sill and a bar.* Those are also what tells how big the thing is.
- *A scan that arrives late comes up through the dither that already ends its range* (`47_models`, `d.born`): nothing pops.

## Two writers of one line on the glass (2026-12-23)

`86_journey.js` wrote "is charging · get out of its sight" on the glass and `88_hud.js`, later in the same frame, wrote "is watching you"
over it: the play test saw the red class and passed, the player never saw the words. *Rule:* one file writes each element; the other
hands it a value (`LR.journey.warn`). A test of a message reads its text, not its class.

## The eye was open all day (2026-12-23)

The first try at lifting the shade keyed it on how far the eye had opened (`tAdapt.r`). By day that value sits at its ceiling in nearly
every frame, sunlit or not, so every picture went pale (a shore from 20 % near black to 0). *Rule:* a clamped number says nothing past its
clamp; key on what it was before the clamp (`need`), and measure it over sunlit and shaded views first (`scripts/shade-need.mjs`).

## Flat covers on a round shell (2026-12-23)

The Turtle's scutes were flat boxes set on its dome, and the dome's own height came from another formula than the one that drew it: some
plates floated at their corners, some sank, and their dark undersides read as loose triangles. *Rule:* a plate on a curved skin is made
from that skin (`k.scute(fn, …)` in `lib/48_mech_kit_fit.js`), and one function says where the skin is, for whatever sits on it.

## The ground had no repeats, the floors did (2026-12-23)

Only the land was laid as patches; a deck or a hall floor wider than its three-metre scan showed the same crack every three metres, worst
in the wet. A scan without rows is marked `nt: 1` (`LR.mat.photo`) and is laid as turned patches on every built surface; on a wall the
patches are moved, not turned, because stains run down. Turning a copy turns its normal back again.

## The walker's back (2026-12-23)

- *Large stains hide edges.* The feathers' paint was chipped in patches a hand wide over nearly half of each vane; folded, the wing read as
  camouflage, and the edges that make it a wing could not be told from the edges of the stains. Wear smaller than the part it is on, seldom,
  and a bright rubbed line where one part lies on the next.
- *A fix pushed to a branch after another branch was cut from it is in neither `main` nor the other's pull request.* PR #50's last two commits
  were left out when #51 was merged, and the open #50 looked like a leftover. Before calling a pull request done by another one, ask
  `git merge-base --is-ancestor <its head> origin/main`.
- *A picture taken for one thing shows another.* A still of the wings in flight had no walker in it: a birch crown stood between the eye and
  the body, and every check of the camera (walls, ground, water) passed, because leaves are nothing to them. Leaves in a cone about the body
  now thin out from behind (`seethru` in `lib/05_glsl.js`), not in the first view, from above, in a film or in a shadow (`?off=seethru`).

## What the eye and the glass got wrong in play (2026-12-23)

Stills from a set camera had passed every one of these; a reviewer who walked about in the third person met them all in ten minutes.

- **A body that moves by itself needs its own velocity in the temporal pass.** Its history was looked for where the *land* behind it had been,
  so a leg in swing was half ground. `R.velocity` existed for the film shutter only; live it now draws the walker (and on high and ultra every
  machine within 90 m) and `taaFS` takes the motion of the nearest-depth neighbour.
- **A constant in a clamp is a share of the light.** The history's slack of 0.004 is nothing at noon and the whole picture at night: the place
  before a jump hung in the new one for half a second. Live it scales with what is there. `P.place` and any leap of the eye over 8 m drop
  the history (`R.histValid = false`).
- **`P.orb.yaw` is measured from the body's heading, not from north.** Setting it to `P.yaw` put the eye anywhere.
- **What thins out for the eye must include the trunk** (`seeThrough` in the bark's shader and in scanned trees), and against the lens the
  cone is all the lens: a trunk half a metre away covers the frame whatever is cut out round the body.
- **A photographed material has the recipe's defaults** (`M.defaults`, `pud: 0`): the deck could not hold water until `pud` was given to it.
  Over 1 it holds more than land does.
- **Snow by the card's own normal misses needles that stand on end.** From a stride of trees away it is the crown that faces up.

## A machine that leaves its round (2026-12-23)

Every machine walked a closed way planned before the walk began, so none could answer to anything but with its head. `48_mech_search.js` lays
a detour when it is wanted. What made it work the first time, and what did not:

- **Do not blend two walks.** The detour keeps the round's own footfalls for four cycles at each end, and its phase counts on from the round's:
  at both changes the pose is the same number for number (gym `--search`: under a millimetre). A blend would slide the planted feet.
- **Plan in the open, measure before walking.** Bends no tighter than the round's own (Dubins), clear of trunks, walls, low decks, slopes, water
  and the other machines at the times they will be there; then the whole of it is posed against the gym's numbers. A way that fails is
  not walked: the machine only looks. In the wooded page 11 of 16 calls bring a Crane, there in 30 to 50 seconds.
- **Coming home late is a place in a file.** What the detour took sets the unit's clock back; how long it stands is stretched until the clock
  it comes home with fits between the others on that way.
- **Count it as the player meets it.** "11 of 16 calls bring a Crane" was the planner asked for a named Crane, 34 m from it. A reviewer called eight
  times and none came: the nearest machine answered, often a Turtle, and one failed plan ended it. Now a case calls from eight places over the valley.
  One bend out and one home is stopped by any trunk; a search over short arcs (hybrid A*, `roam`) goes between them. Looking four times as far found
  nothing more: the turning circle was the limit, then where the Crane is on its 15-minute round, so the call stands and is tried again.
- **Not every kind can.** Porters walk three in a file over rough banks: thrown about at 5 m/s² where 2.4 is allowed. The Crayfish's brook has
  no way out. The limits stayed; `spec.search` is on the Cranes only.
- **Rods are cut to the round.** `M.fit` sizes each cylinder for the angles the round asks; one that searches gets five degrees more, not two.
- `play-check`'s clock runs at most a tenth of a second a step, as the page's does: stepped by half a second, "it is never home".
- Three faults of the check itself, each seen only when every case ran in order: footfalls paired by number (a detour and the round count
  apart: two prints 4.8 m from each other read as a slide), so a print is now followed from coming down to lifting; a walker put at a fixed offset
  from the body, in reach only when the head pointed that way; `--only` with no case of that name said OK. Run the whole part before saying a case passes.

## The flicker audit flagged leaves that did not flicker (2026-12-23)

Shot T failed at 10.67 ‰, on `main` as on the branch, all of it leaves against a bright sky. Two things were tried on the picture before the
audit itself was doubted. What to do first next time: **give the measuring tool something whose answer is known.** One still, slid across the frame
by 1 or 3 pixels a frame, cannot flicker, and scored 140 and 165 ‰: each block was matched to whole pixels of a half-size frame, so an odd speed
lined up in one frame and missed by a pixel in the next, and every hard edge went up and came back. The match is now refined to a quarter pixel;
no limit was changed. `scripts/frame-audit-test.py <still>` holds both ends: slides score under 1 ‰, and a real flicker put into a slide is found
at the score it has in a still. Scores from before this date read high wherever the camera moved, and so do the ceilings in `audit-known.json`:
measure those shots again when they are next drawn, and lower them.

- Filling what the history lost with the mean of the nine pixels round it (`taafill`, tried and dropped) moved the old score from 18.0 to 16.7 ‰.
- `--q` replaced the trailer's own default (`q=high`), so two audits were drawn at medium and compared with high. A setting passed now keeps the tier.

An hour is a height of the sun, not a number on a clock: "dawn looks like noon" was the menu asking for 06:12 in midsummer, sunrise being 04:20
(2026-12-23). Work out the sun's height for the realm's latitude and season (`LR.sky.sunDir(tod, season)[1]`) before touching the light.

A black shape in a bright sky (Nimbus's hull, 2026-12-23) was two things: a pure metal has no diffuse light, only what it mirrors, and what it mirrors
downward was the dark wood of the valley floor, at 280 m up inside a white cloud. Give a hull paint, and let what hangs high mirror and take light from
the cloud and the land under it. More light alone changed nothing: look at the paint, the occlusion and the normals apart (`dbg=1`, `5`, `2`) first.

The planner's budget of milliseconds a frame is a share of the frame (`thinkSearch`): fixed at 2.5 ms, a page at ten frames a second found the way after
the time to leave was past, and a called machine stayed silent.

Far trees on WebGPU (2026-12-23): their atlas had one level, the rest zeros. The target is built with its mips held back until every tree is baked, and
the stand-in read `generateMipmaps` when it made the texture. In the same place a `clearBufferfv` after `clear()` went to the next target, and on WebGL three
multiplied the surround's colour by its alpha of 0, so far trees were a tenth darker. No console said a word, and the three views compared until then had no
far trees in them. Compare a wide view too (`compare-rts` from the air), and `scripts/webgpu/atlas-mips.mjs`. It went from 3.1 to 0.36 steps of 255.

A straight line along the shore (2026-12-23): the film at the water's edge was told by how far the eye looks through the water, and along a shore that is
two centimetres; and the scum began at the line itself. *Rule:* a water's edge is told by depth straight down, and nothing pale starts at depth 0.
The wet band was a smear because it was drawn from the half-size copy of the picture. *Rule:* what only dims or tints a surface is **blended over** it
(`colour − keep × copy`, alpha `1 − keep`), never replaced by a small copy of it.
Comparing the renderers in snow: `off=gpuparts` as well (WebGPU's flakes are simulated, other flakes in other places); near ground `off=notile`: without it the ford
read 12.7, with it 0.16.

Dots in rows on the Crane's foot (2026-12-23) looked like a shadow map shading itself, and a wider bias changed nothing. Drawn one part at a time (`--q dbg=6` the
sun's shadow, `dbg=2` the normals) the shadow was clean and the normals stood in rows: the fine grain of every plate and wall was one tile of noise a hand wide.
*Rule:* before a fix, draw the part it is about by itself. *Rule:* a grain laid within reach of the eye is two tiles, turned, at sizes that do not divide each other.

A part of the walker that was never drawn (2026-12-23): the tin on its back was hidden by giving its bone no size while nothing is carried, in the function that
poses the body. The same function gives the rest pose the part is *built* in, so it was built into one point and stayed there. The play test asked the pose, and passed;
the picture showed an empty back. *Rule:* hide a part where the bones are written (`48_mech_run`), not in the pose. *Rule:* a test of something seen measures
what is drawn (here: how tall its corners are once they are skinned), and one picture is looked at all the same.
A source with one brace missing let the page open and never be ready: each script then waited out its seven minutes. `build.mjs` parses every source now, and
stops with the file and the line.

## A stride has to read from behind (2026-12-23)

The gym said the walker's run was sound, and from the side it was; the player only ever sees it from behind, where it was two pale sticks that grew and shrank.
Three things made it a run, and none of them is speed: the foot goes further *behind* the hip and is kicked up there with its sole hanging; the hips drop and turn with
the legs while the head stays level; the eye stands 0.8 m to the side, not on the spine. *Rule:* judge a body from where it is looked at (`scripts/stride.mjs` draws
both views without a render; the gym now fails a run whose foot is not lifted behind).
A knee over-folded only as the run set off: the body had come down on the other leg *after* the swinging foot's height was chosen. *Rule:* a bound
between two parts is applied after both have been placed.

## Leaves that hung on nothing, twice over, and a rock with no back (2026-12-23)
A tuft floated in the open sky above a birch, and the first cause found was real but not the one in the picture. The *far* tree mesh dropped every limb past
the first level and kept its leaves: `scripts/loose-leaves.mjs` found 57–59 % of a birch's far cards and three quarters of a spruce's more than half their own
length from any wood. A limb that carries leaves is now always drawn (three sides, end to end). The tuft stayed. It was on a *near* tree: a leaf card is bent
in the middle, the fade of a card seen edge-on asked each half for its own normal, and the lower half, with the twig on it, went while the upper stayed. The
card's one normal is now carried in the vertex; the leaves go one at a time by their id and the twig last. *Rules:* measure, then look at the same pixels
again before calling a fault fixed; a fade is decided for the whole thing that fades; a level of detail may drop what holds nothing up, never what does.

A photographed rock *face* is a sheet. Two of them back to back stood on the lookout as a crag with daylight through it. *Rule:* a scan that stands free is a
closed one: count its open edges before it is placed (a face belongs against a slope).

A dither made to be averaged by the eye (interleaved gradient noise) combs anything it steers *along a ray*: the reflections in wet paving came out in diagonal
bands on WebGL. *Rule:* a march's start and its lobe take white noise; ordered noise is for coverage.

## Six switches are one switch (2026-12-23)
Every relay did the same, so which to go to next was no question, and after the end one went out every five minutes to be counted. Each now gives something
of its own (`relay.boon`), told as it wakes and kept in the menu. *Rule:* a thing to reach has to change what the player can do or knows; if two change
the same thing, they are one thing in two places.

## A time read inside a callback (2026-12-24)
A shot's `act(s)` handed `P.touch` a callback that wrote down `s`: the second the touch *began*, not the one it lit the lamp, so the camera's move
started a second in and jumped. *Rule:* a callback reads the clock from the state (`st.s`), never from the argument of the frame that made it.

## What rides is all of it (2026-12-24)
On a deck that moves, the walker's feet and its point were carried and its body's own eased height was not: put aboard fifty metres up, the body
climbed after its feet for two seconds and came through the deck (the take-off began with a one-frame jump of three metres). And a landing was
caught 0.6 m over a deck and set down in one frame. *Rule:* whatever keeps a place of its own between frames is moved with the platform; a catch
is no wider than the fall of one frame. Print the body's height over its floor, frame by frame: it is one number and it says so at once.

## Two maps that end in different places leave a band (2026-12-24)
The ground's painted layers were read only on the mesh's fine rings (to 256 m) though the maps reach 320, and the far wood's paint came in from
300 to 380 m: between them the land was bare turf, a lime band under a dark red wood, seen only from the air. Two guesses were wrong (the meadow's
colour) before the layers' weights were printed at the spot: litter 0.75, and still green. *Rule:* a layer fades by where its own data ends, not by the
mesh's rings, and what takes over is whole before that. When a colour is wrong, print the weights there first, then read who multiplies them by 0.

## Before mending a step in the light, look for the line that means it (2026-12-24)
The searchlight's mist fell a tenth for the frames a fault's arc was lit. It was taken for an arc pushing a lamp out of its place, "mended", pushed and
told to the owner before a frame was drawn; the picture did not change. It is `63_glow.js`: a machine's own lamps stutter while its fault crackles
(`l.power *= st`), as meant. *Rule:* log the value that changes (each lamp's power, frame by frame) before naming a cause, and call nothing mended until
the same frames, drawn again, differ.

## Two storms' clocks, one sky (2026-12-24)
The airship's lightning and the valley's bolts each kept under three flashes a second; together, when their clocks met, five (267 windows in two hours of heavy
rain). `lib/64_cloud.js` now leaves out a strike within a second of a bolt. *Rule:* what is limited for the viewer is limited over everything that does
it at once, and counted there: play-check "a storm never flashes more than three times in a second".

## A black slab that was a wet bank (2026-12-24)
A black, hard-edged slab lay over the land by the ford and by the start. The pond's sheet was the first suspect: it did hang (300 m² over ground that was never
under it, streams up to 2 m in the air), was cut back to its own pool, and the slab was still there. The water's shader paints the wet bank where land stands in front
of the water near its level, and it did so for *any* land in front of a pool, a hillside 59 m nearer too. *Rule:* hide the mesh; if the fault goes with it, trace the
fault's own pixel to what the eye should see there before blaming the geometry. A shader that shades what is in front of its mesh must ask how far below its level that lies.

## Water knows its bed (2026-12-24)
A pond was a disc at a level and a stream a ribbon at its centre's height: on sloping land both hang. *Rule:* fill a pond from its middle over the ground below its
level; lay each row of a stream under its lower bank; count what still hangs (`LR.water`: metres of sheet over ground lower than its edge) in numbers, not by eye.

## Steep ground is read from the side (2026-12-24)
Layers laid from above stretch on a bank steeper than one in one. The ground turns its coordinates to the side there (`gSx`, `lib/70_render.js`), the seam ragged by noise.

## A new verb is flown by hand before it is counted (2026-12-24)
The test's bot flew every line both ways; the first try with a player's keys was in the crag beside the mast two seconds in, the camera pressed into the walker's back.
*Rule:* `play-shots.mjs` with plain keys, no steering by code, and look at the pictures: a bot proves it can be done, not that it reads.

## Ten additive cards are ten times as bright (2026-12-24)
Two more tongues and fuller shapes turned the campfire's heart into a white hole. *Rule:* the gain of an additive sprite is set for all that overlap, at the brightest place.

## A check that passed on yesterday's frames (2026-12-24)
The flicker audit gave three shots exactly the figures of the last pull request: `trailer.mjs` goes on where a folder was left, so the audit had read frames of the build
before. It clears each shot's folder now. *Rule:* a check draws what it judges; a figure identical to the last one to two places is a reason to look at the files' times.

## Every beam ended where the sky began (2026-12-24)
A lamp in night mist lit the trees yellow and left the sky beside them dark blue. The air pass lays the lamps' light on sky pixels too, but the sky's cloud layer is
drawn over the lit sky afterwards and covered it (the lightning had failed the same way). `LR.chunk.lampair` (`litAir`: lamps, fires, the searchlight) is now read by both, times the
cloud's cover. With it the whole sky went pale and brown to an eye standing in the beam: off the lens the light is now weaker and deeper in the lamp's own colour, by how
far the eye stands inside the cone; a beam seen from the side is as it was. Porter 1's head at 11 m, 23:00 in mist: near black 0.06 → 0.11, median 0.134 as before.
*Rule:* what is laid over the sky afterwards covers every light that was in front of it: list them all, not the one that was reported.

## A menu a pad could open and not use (2026-12-24)
Start opened it; nothing in it answered a pad. The check asked only that the walk stood still under it. *Rule:* for each way of playing (keys, pad, thumb), a check goes
through the whole of every screen that way and changes something there.

## A standing loop that is not a whole number of breaths jumps (2026-12-24)
A second move gave the turtle at its post a loop of 119 s on a breath of 20 s: its shell jumped 160 mm where the loop closed (`gym.mjs` found it). `u.loop` is now rounded
up to whole breaths. *Rule:* anything that repeats is built from whole periods of everything that swings inside it.

## Noise drawn out one way is wood (2026-12-25)
The ninth reviewer took the machines' plates for painted timber and their lenses for sawn logs. The wear ran in long streaks along each plate (grain), and the glass had rings
about its middle (a log end). *Rule:* run-down stains fall with gravity and start at something; scuffs go every way; a chip is a share of its plate, not of the noise; a lens is
fluted or plain, never ringed.

## A rounded box's normal slides noise laid in the world (2026-12-25)
Rust on a flat plate came out in stripes a metre long. The noise was read along the normal, and a softened box's normal turns by a degree or two across a face: far from the
origin that is metres of slide. Painted plates now take the face's own normal from the derivatives of its position. *Rule:* a world-space read is offset only by what is constant over the face.

## A way levelled over a brook buries it (2026-12-25)
The machines' ways are pressed level into the land after the streams are cut, so the brook ran dry where a way crossed. `L.recarve` cuts the beds again after the ways and before the
feet are planned; `scripts/water-rows.mjs` prints, row by row, where a stream carries water. The gym then failed on two crossings (footfalls on a bank too steep for the ball joint): the
banks were laid back and those two kinds may look further for a footing (`adjust`), the limits untouched.

## A photograph stretched over a card five times its size (2026-12-25)
Near spruce were fused paddles: one scanned twig, about 25 cm long, filled a card more than a metre wide. The same twig is now stamped at its own size, one a side at each joint. The first
try laid many small twigs on the card: right at one metre, but lace at fifteen, and the wood looked like oak. *Rule:* judge a leaf card alone first (`scripts/leaf-cards.mjs`, half
a minute, with its coverage), then at one metre and at fifteen. The spruce hangs right at 0.19 covered; at 0.28 and over it was lace.

## Low plants laid flat under snow are stamps in it (2026-12-25)
Winter lays the ferns down, and snow lay on them as well: grey fern shapes printed on a white field. Under snow most are now gone and one in six stands up out of it, brown.

## A leaf turned over is not a leaf in the dark (2026-12-25)
Hand-built grass and ivy were half black: a back face flipped its normal away from the light. Leaves flagged FOLIAGE are lit as the clump they are in, whichever side is seen, and let some light through.

## A check that asks near one of a flock is asked near them all (2026-12-25)
"Sixty metres from the Kite the wake fills nothing" failed one run and passed the next: the five fly in line, and the place sixty metres beside the first was ten from another.
The game was right. The place is now sixty metres over all of them. *Rule:* a check that passes the second time has not passed: have it say what it saw, then find out.

## A machine that goes where it is led (2026-12-25)
`48_mech_follow.js` steps as it goes, and the gym found what no eye did. A state that is on or off (gathering, resting, frightened) read straight into the body's height moved it four centimetres in
one frame: 8 m/s². Every such state now goes through a damped value of its own. Feet turned over with the body folded through their hips until they were drawn in while it rolls over its edge. And a line
laid beside a way, on the inner side, runs backwards in a bend tighter than its distance: the machine stood there turning until the point it goes for was five metres on instead of two.
The page reads the engine's files by name and the gym read them in a list of its own: a hook round `M.cmd` worked in the gym and was overwritten in the page, where the test passed on the wrong
machine and only the picture showed nobody there. The gym's list is in the page's order now.
*Rule:* a walk that is not planned is audited like one that is, over the realm's own land, and from more than one hour of the round.

## A machine that lies on its back is not audited as one that walks (2026-12-25)
The whole-realm check failed on the fifth Woodlouse, "a knee 3 cm under the ground, no foot down": in the page it was lying where the walker finds it, and the audit of the planned walk measured that pose.
The gym had passed, for it never loads the task. *Rule:* a unit with two walks is judged on both, each by its own rules, and in the page as well as in Node (`check.mjs` sets the led state aside, then runs `M.auditFollow`).

## Fallen things lie on two heights, not one (2026-12-25)
Logs were set down by the height under their middle and a random yaw, and stood out of a slope into the air. What is longer than 1.2 m now reads the land under both ends and leans with it (`MD.scatter`).

## A file of small machines makes a still camera tremble (2026-12-25)
The fifth's film failed the step audit in five shots of seven: 41 steps, up to 2.47×. Every footfall is carried to the camera; thirty legs of a tonne or two, a few metres from a lens that moves
60 cm in seven seconds, sum to a jitter of 0.3–0.4 px up and down, five times a second. It has no weight in it, as one giant's step has. Not an exception in `audit-known.json`: the shot says `shake: 0`
(`lib/89_cine.js`), and the same frames drawn again have no step. *Rule:* a shot with a camera that hardly moves and small machines near it is drawn with `shake: 0`; keep the shake for a giant's step.
Test twenty frames of such a shot with `frame-audit.py --cut` before the long render: this one cost it five shots drawn twice.
