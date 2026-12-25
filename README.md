# machine-wilds

A Claude Code skill and the engine behind it. Give it a place and it builds a 3D world you can walk through in the
browser: a ruined, overgrown landscape where giant walking machines keep their rounds in the mist. The machines are
put together from code, part by part, and their feet land on the real height and slope of the ground.

[![machine-wilds: the relay station against the low sun with the walker at its feet](docs/og.jpg)](https://wilds.num2323.com/)

[![Play in the browser](https://img.shields.io/badge/%E2%96%B6%20Play-in%20the%20browser-d8c38a)](https://wilds.num2323.com/)
[![Watch the film](https://img.shields.io/badge/Film-2%20min%2047%20s-2b2f36)](https://wilds.num2323.com/?film=1)

- Walk the worked example in the browser: https://wilds.num2323.com/
- The same valley playing its own film (2 min 47 s, dawn to night): https://wilds.num2323.com/?film=1

A personal project by [Jeongrok Oh](https://jungrok5.github.io/resume/), an MMO server architect. Two habits from
server work run through it: every machine's state is recomputed from the clock, and nothing is rendered until
automated checks on the bodies pass.

## How it works

### Machines

Each leg is a planar chain of segments solved in closed form. Every powered joint has a
two-part hydraulic cylinder, and a search places its two anchors so the rod stays at least 15 % inside the barrel over
the joint's whole range of motion. Fittings (pipes, hoses, rivets, hatches, ladders, rails) are laid on afterwards, and
each kind has an age that puts rust streaks, grime and moss where water would run. Over that, every part but a lens
weathers in the machine's own space: its tone and roughness vary across a stride and across a palm, each panel darkens
toward its foot, streaks of washed-down dirt hang on its standing faces, dust lies on what faces up (mud in the rain),
mud is thrown up the legs to a sixth of the ride height, and in rain water runs down in threads. Paint stays matte.

### Pose as a function of time

Given the world clock `t`, the gait computes where every foot is, from
the machine's closed way and the phase of each leg, with no state carried between frames. The page, a still, a frame
of the film and the Node checks all get the same pose for the same `t`, so film frames can be drawn in any order and a
stopped render picks up where it left off. The walker's own two-legged machine is the exception: it follows the keys,
so it steps from state.

### Footfalls on real ground

Each foot reads the height and slope where it will land; a planted foot is
fixed in the world (measured slip 0.00 mm against a 4 mm limit); the body's height and lean come from the feet that
carry it, and steps shorten on a grade.

### Checks before rendering

`scripts/gym.mjs` runs the same gait code in Node, without a
browser, and judges every machine over a whole lap against 27 limits: slip, reach, joints folding past their stops,
the cylinders' stroke, clearance under the belly, determinism (the same `t` twice must agree to 1e-9), a breathing
idle, and anticipation and recovery around each big move. Every kind must also cross a test course with a 14° ramp, a
1.2 m drop, a 12° side slope, a ditch and a mound. A kind that fails is fixed in its own numbers or in the line of its
way, never by loosening a limit.

### Renderer

A deferred WebGL 2 renderer on three.js r170, forked from the `scanned-realm` skill. Surfaces, models
and leaf atlases are Poly Haven CC0 scans, fetched when a realm is built (not committed) and reduced to levels of
detail with meshoptimizer at load. Machine lamps are marched through the fog as beams with halos. One shadow atlas holds the two brightest beams'
maps and a cube for each of the nearest lamps and fires, so a fire throws a pillar's shadow on the floor and through the smoke. The weather
runs through clear, rain, snow, mist and haze, and the hour through a full day.

On a desktop browser that has WebGPU the page draws with it; phones and tablets, and any browser where WebGPU fails
to start or stops, draw the same page on WebGL 2 (`?gpu=webgl` asks for it, `?gpu=webgpu` insists on WebGPU). The engine's GLSL is
translated to WGSL in the page by [naga](https://github.com/gfx-rs/wgpu/tree/trunk/naga) (built to WebAssembly in
`tools/naga-wasm`), behind a stand-in for three's renderer (`lib/11_webgpu.js`); on the same frame the two backends
differ by less than 1/255 on average. On WebGPU two things run as compute shaders that WebGL 2 cannot: the air is a
froxel volume (a grid of cells along the view, lit by the sun's shadow, the clouds' shadow and the sky, carried from
frame to frame) with mist banks drifting through it from 12 m out, and the rain near the eye is up to 64k simulated
drops, each stopped where it meets the land, a roof or anything in the depth buffer, leaving a splash there. On summer
nights by the water and in the woods, about two thousand fireflies are each a real light: a compute pass moves them and
writes a light list, another sorts the lights into 16-pixel tiles, and a third lights the G-buffer with the few that
reach each tile (`lib/76_lights.js`), so grass, bark and water glow round each one. Autumn leaves and snowflakes are
carried from frame to frame the same way (`lib/77_particles.js`): each one comes down on whatever it meets — the land,
a roof, a machine's back — and lies there, falls again if that surface walks away, and is thrown up when a foot lands
near it. The grass remembers what went through it (`lib/53_grassbend.js`): a compute pass keeps a 64 m field of how far
the grass leans and how flat it was pressed, pushed each frame by every machine's feet, the walker's feet and body and
the downdraft of its wings. Blades part ahead of a foot and lie flat under it; let go, they spring halfway back at once
and rise the rest of the way over several seconds, so a giant's path through a meadow stays written behind it.
The water answers the same way (`lib/56_ripples.js`): a compute pass solves the wave equation on a 48 m field laid
where the view meets the ground, with a little stiffness so a disturbance leaves as a train of rings, not one bump. A
foot that goes into the tarn or the brook pushes the surface down by as much as it displaces and gives it back as it
lifts, so a wading giant drags a wake and the pond keeps its level; a footfall in a puddle after rain, the walker
wading, and its wings' downdraft over water ring it too. The tarn, the brook and the puddles read the field's slope in
their normals.
Wet ground reflects what is on screen through a compute pass (`lib/78_ssr.js`): each pixel samples one microfacet of
its own roughness, marches the reflected ray through the depth buffer, and takes the colour it meets from the last
frame; neighbours of like depth, normal and roughness then share their hits and the result is carried from frame to
frame, so wet concrete gets a blurred reflection and a puddle a sharp one (the WebGL mirror reaches only the smooth
ones).
Light that has met the land once comes from probes (`lib/79_probes.js`): a grid of 32 × 6 × 32 laid over the ground
round the eye, 2.5 m apart, each keeping six directions of light (an ambient cube, as the probe fields of baked
games do). Every frame each direction sends a few rays that stop on the ground or on anything the sun sees (read
from the shadow map as a height field) and bring back that face's colour in the sun, plus what the probes near it
held last frame, so light goes round more than once: a sunlit floor warms the underside of a roof, and the roof the
floor in its shade. The screen's own bounce stays where it sees; the probes fill what it cannot.

Under a roof the sky comes in only through the open sides. The map of built things seen from above also keeps, for each
column of the world, the underside of what is overhead (drawn from below) and how far the nearest wall is, so the
light pass walks a few rays out sideways from a point under a roof (eight directions, three heights): a wall, the roof's
own underside as the ray climbs, or the next house stops it, and what gets out under the eaves brings the sky's light
from that side, and the sunlit ground's to a ceiling or a wall facing the opening. Every lamp and fire also lights
its floor, and that pool lights back up: a broad, unshadowed glow on the ceiling over a fire and the beams round it
(`?off=skycone`, `?off=lbounce` to compare).

The camera meters like one. Exposure reads an 8 × 8 grid of a small bloom level, weighted to the middle, and leaves out
what lies far from the rest in log light (a lamp in a corner, a black sky), so one bright thing no longer darkens the
frame; the eye closes fast when it gets brighter and opens slowly in the dark. The lens adds a faint red–blue fringe toward
the corners and film's red halation where a hot light meets dark ground (`?off=lens`; the low tier has none; ghosts of
the brightest lights are there to try with `?ghost=0.05`). In films the shutter blurs what moves by its own motion: every
machine is drawn once more into a velocity buffer from where its bones were the frame before, so a woodlouse's legs blur
along their stride while the ground under them stays sharp (`?mblur=1` live, `?off=mvel` for the camera's blur alone).

Underfoot the ground has depth and memory. Within 20 m (high and ultra) the eye's ray is walked eight steps down into the
strongest layer's height, so the stones of a track and the clods of bare earth stand out of the ground and slide as you pass
(`?off=landpom`). The walker's feet press prints into soil, litter and snow: a ring of the last 64 steps, each an oval
bowl with a tread, deeper in mud and snow, holding a little water in the rain and filling back in over two minutes
(`?off=prints`). Every tier but low lays each scan as turned hexagons — three copies per point, each turned and moved
at random, joined along whichever stands taller — so a road's cracks run every way instead of in rows two metres apart
(`?off=notile`). The edges between road, litter and turf wander round clods instead of following the 0.5 m paint grid,
and the finest grain, rain ripples and the water line fade with what a pixel spans, so wet asphalt no longer beats into
rows of chevrons.

The ground is never bare. Where it is dirt, path, paving or shore, the land lays what would lie there — pebbles sunk to
half their height, stones mossy in the wood, twigs, a few fallen leaves, cones, chips of concrete and brick — as
instanced meshes in a world-fixed grid, two draw calls and one into the near shadow (`lib/54_debris.js`; low draws only
the stones and twigs; `?off=debris`, `?debris=0.5` for half as many). Each is coloured from the scan it lies on, so a pebble on forest mud is dark with that mud, and snow
buries all but the stones. Where the grass thins, moss (a second leaf-litter scan, tinted olive) takes the band that used to
show as flat green smears (`?off=groundmoss`).

### A film the page plays

`lib/89_cine.js` plays a list of shots with free cameras while the walker's machine
is driven by keys. `?film=1` plays it live; `examples/iron-valley/trailer.mjs` steps the same shots to draw frames
(3,857 for the example) and joins them with sound synthesized from the machines' footfalls. On a machine with no GPU,
timing one quality setting at a time showed the shadow maps were half of each frame: at half their resolution a frame
went from 8.7 s to 4.1 s with no difference visible at 960 × 540.

## How a realm is made

1. **Input**: one line about a place, what it was, why it was left, and the hour.
2. **Brief**: the rise and fall of the land and where the ruins stand; for each kind of machine its job, size, weight, legs, gait numbers, set piece and lamps; the ways the machines walk.
3. **Numbers first**: `gym.mjs` walks every machine over the test course and along its way on the real land, without a browser, and reports in numbers.
4. **Parts and world**: joints and cylinders, fittings, a body, head and lamps written new for each kind; ruins and forest from scanned surfaces and models; footprints pressed into the ground.
5. **Look**: a cast sheet per kind (four sides, walk, idle, set piece), close sheets, the page check (`check.mjs`), stills.
6. **Output**: one walkable page (scans read from `assets/` or from Poly Haven's server), with the sheets, map and stills.

## The example world (`examples/iron-valley`)

A pass where a maintenance yard was left forty years ago. The land is 640 m across, from −3 m at the brook to 47 m
on the north ridge, with a broken viaduct, a hall, pylons, a container yard. Nineteen machines of eight kinds: two long-necked watchers, three
six-legged carriers, a relay station 73 m tall that weighs 5,200 t and walks the rim, five flying kites, two turtles,
a crayfish, four woodlice and the one they lost, and the walker's own body. Sources are in `examples/iron-valley/src/`, the design in its
`BRIEF.md`.

Each picture opens the live page at that spot and hour.

<table>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-22,58,0&amp;eye=third&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/third-mist.jpg" alt="A small two-legged machine on a foggy viaduct at night, its head lamp lighting the barrier ahead"></a><br><b>Plover, from behind</b> · <sub>third person · mist</sub><br>The walker&#x27;s own body: two legs, 1.9 m, 0.3 t. Its lamp (B) lights the fog.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-22,46,0&amp;eye=top&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/top-mist.jpg" alt="The viaduct seen from above, a beam thrown forward onto the barrier"></a><br><b>The viaduct from above</b> · <sub>top view · mist</sub><br>Top view. The wheel or + and − change the height.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-147,118,90&amp;eye=third&amp;tod=13&amp;wx=clear&amp;tour=0"><img src="media/third-day.jpg" alt="A white two-legged machine walking beside a cracked forest road at midday"></a><br><b>Plover on the forest road</b> · <sub>third person · clear</sub><br>Feet land on the real ground height; a planted foot does not slide.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-23.2,44.4,21&amp;t=160&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/edge-mist.jpg" alt="Beyond the broken end of the viaduct a crane machine raises its neck and sweeps the valley with a searchlight"></a><br><b>At the end of the viaduct</b> · <sub>mist · 20:24</sub><br>The crane stops 26 m ahead, raises its head and looks round (the set piece called survey: anticipation, peak, recovery).</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=45.8,14.8,-88&amp;t=192&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/crane-mist.jpg" alt="A four-legged crane among firs in evening fog, its searchlight cutting a beam"></a><br><b>The crane&#x27;s searchlight</b> · <sub>crane · 25 m · 86 t</sub><br>One searchlight (an 8° cone) at the end of a long neck, seen as a beam in the fog.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-18.6,-87.4,-90&amp;t=20.5&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/porter-eyes.jpg" alt="A six-legged carrier walks toward the camera on a dark forest road, two amber eyes in the fog"></a><br><b>The porter&#x27;s two eyes</b> · <sub>porter · 6 legs · 38 t</sub><br>A rusty steel cargo frame and a tripod gait. Each foot is set to the height and slope where it lands.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-22.4,47.8,-164&amp;t=46&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/kites-mist.jpg" alt="Five machine birds flying over the trees in night fog, each dropping a beam of light"></a><br><b>Five kites</b> · <sub>kite · 9.4 m span · flies</sub><br>The wings are powered bones. A kite slows as it climbs, banks before it turns, beats a few times and glides.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-151,120.6,-131&amp;t=974&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/ridge-forest.jpg" alt="A huge eight-legged machine passing beyond a dark forest, lit windows in the building on its back"></a><br><b>The relay station passes</b> · <sub>ridge · 73 m · 5,200 t</sub><br>One stride takes 15 s. The ground shakes at every footfall and the footprints stay pressed in.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-265.8,68.2,147&amp;t=976&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/ridge-eyes.jpg" alt="Two eyes of a giant machine coming head-on through fog, throwing two beams"></a><br><b>The relay station&#x27;s eyes</b> · <sub>two eyes, 33 m up</sub><br>Every kind has its own lamp colour and count, so they can be told apart by their lights alone.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=9,122.4,88&amp;tod=22.5&amp;wx=mist&amp;tour=0"><img src="media/hall-fire.jpg" alt="A campfire inside a half-collapsed concrete hall with a generator, fuel drums and crates"></a><br><b>The fire in the hall</b> · <sub>mist · 22:30</sub><br>The one warm light in the cold fog.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-64,34.8,-63&amp;t=88.6&amp;tod=6.5&amp;wx=mist&amp;tour=0"><img src="media/dawn-floor.jpg" alt="In the dawn mist a long white leg streaked with rust passes, raising dust"></a><br><b>Dawn, under the legs</b> · <sub>mist · 06:30</sub><br>White ceramic casing with rust streaks and grime; a drum and a hydraulic cylinder at every joint.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-23,43.9,-35&amp;t=128.8&amp;tod=13&amp;wx=clear&amp;tour=0"><img src="media/edge-day.jpg" alt="A white crane passes the end of the viaduct at the height of its back"></a><br><b>A back at eye level</b> · <sub>clear · 13:00</sub><br>The viaduct deck is 22 m up, the height of the crane&#x27;s back.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-100,127,80&amp;tod=13&amp;wx=clear&amp;tour=0"><img src="media/road-day.jpg" alt="A covered car beside a cracked asphalt road in a spruce forest with ferns"></a><br><b>The old road</b> · <sub>scans · Poly Haven CC0</sub><br>Asphalt, concrete, forest floor, ferns and the covered car are all scans.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=115,-116.8,146&amp;t=162&amp;tod=15&amp;wx=clear&amp;tour=0"><img src="media/yard-kneel.jpg" alt="A six-legged carrier with yellow-cased legs kneels on a slope while the small walker looks up"></a><br><b>The porter kneels in the yard</b> · <sub>porter · 38 t · kneel</sub><br>The set piece kneel: it rises a little, the cargo bed drops 1.7 m, it waits, then stands back up past its own height.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=112,108,-30&amp;t=20&amp;tod=18.8&amp;wx=clear&amp;tour=0"><img src="media/jara-tarn.jpg" alt="A four-legged machine with a mossy domed shell stands by a marsh, two amber eyes lit"></a><br><b>The turtle by the tarn</b> · <sub>turtle · 150 t · a dome of plate</sub><br>A shell as wide as a house. One stands by the tarn, one walks the east floor. Set piece: pull the neck in and settle.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-72.8,-36.5,-55&amp;t=60&amp;tod=20.4&amp;wx=mist&amp;tour=0"><img src="media/gajae-mist.jpg" alt="An eight-legged plated machine by a brook in night fog, its red eyes turning the fog red"></a><br><b>The crayfish in the brook</b> · <sub>crayfish · 64 t</sub><br>The valley&#x27;s monster: two claws, feelers, a jointed tail and tail fan, red eyes on stalks. Set piece: rear up.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-84.9,52.3,-28&amp;t=60&amp;tod=15&amp;wx=clear&amp;tour=0"><img src="media/gong-file.jpg" alt="Three small six-legged machines with arched rusty plates walk in a line on a spruce forest floor"></a><br><b>Woodlice in file</b> · <sub>woodlice · 1.6 t · four in file</sub><br>Four machines the size of a person walk 5 m apart, stop together and curl up together.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?film=1"><img src="media/dawn-relic.jpg" alt="Beyond a dawn-lit forest a giant machine carrying a building and a mast walks along a distant ridge"></a><br><b>The relay station on the far rim</b> · <sub>film · dawn</sub><br>The film&#x27;s first shot: the hour runs from 5 to 9 in the morning while the relay station walks the rim.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=-22,30,0&amp;eye=third&amp;t=168&amp;tod=15.1&amp;wx=rain&amp;tour=0"><img src="media/rain-crane.jpg" alt="A small two-legged machine in the rain before a giant crane&#x27;s legs and the viaduct piers"></a><br><b>Where the walker landed, before the crane</b> · <sub>rain · the leap from the viaduct</sub><br>Over the barrier and 15 m down. Rain, wet ground, ripples.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?film=1"><img src="media/kite-chase.jpg" alt="Looking down past a flying machine bird at the broken viaduct and a four-legged machine below"></a><br><b>In the film, following a kite</b> · <sub>free camera · light mist 08:30</sub><br>A shot from the film the page plays (?film=1): 28 shots from dawn to night, live. Esc hands over to walking.</td></tr>
<tr><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=20,-222.5,-62&amp;t=150&amp;tod=18.2&amp;wx=haze&amp;tour=0"><img src="media/under-relic.jpg" alt="Backlit in haze, giant legs in cream casing and yellow housings pass close, raising dust"></a><br><b>Under the relay station&#x27;s legs</b> · <sub>casing legs · deck 28 m overhead</sub><br>The walkable land reaches the rim road, so you can walk in among its legs as it goes. Plated casing, joint housings, foot pads.</td><td width="50%" valign="top"><a href="https://wilds.num2323.com/?at=60,-226,-82&amp;t=150&amp;tod=18.2&amp;wx=haze&amp;tour=0"><img src="media/relic-haze.jpg" alt="In sunlit haze a giant machine with two lit eyes walks down a forest road trailing long shadows"></a><br><b>The relay station against the sun</b> · <sub>haze · 18:12</sub><br>The haze weather: far things fade to pale silhouettes, near things keep their colour.</td></tr>
</table>

## Checks you can see

Every kind is turned in a studio before it goes into the world, and every gait is drawn over a cut through the real
land. A kind that does not pass is fixed in its numbers or its way. Each sheet links to the source it checks.

<table>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/cast-crane.jpg" alt="Cast sheet of the crane from four sides beside an orange 1.75 m figure"></a><br><b>Crane</b> · <sub>66 bones · 72k / 20k / 8k triangles</sub><br>Front, back, both sides and three-quarter; walk on both sides; idle; the set piece at anticipation, peak and recovery.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/cast-porter.jpg" alt="Cast sheet of the six-legged porter, steel cargo frame and container, two amber eyes"></a><br><b>Porter</b> · <sub>78 bones · 84k / 22k / 9k triangles</sub><br>Insect legs (slew ring, arm, thigh, shin) with a hydraulic cylinder at every joint.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/cast-ridge.jpg" alt="Cast sheet of the eight-legged relay station: concrete building, mast, cased legs, landing pad"></a><br><b>Relay station</b> · <sub>103 bones · 127k / 36k / 13k triangles</sub><br>66 × 73 × 33 m. The orange dot at its feet is a 1.75 m person.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/cast-jara.jpg" alt="Cast sheet of the turtle: bolted domed shell, rusted rim, four legs, blunt head"></a><br><b>Turtle</b> · <sub>53 bones · 18.2 × 7.1 × 14.6 m</sub><br>The shell is a loft over the top half with three rows of plate on it. The settling move at anticipation, peak and recovery.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/cast-gajae.jpg" alt="Cast sheet of the crayfish: red plates, two claws, feelers, jointed tail, eight legs"></a><br><b>Crayfish</b> · <sub>89 bones · 99k / 25k / 11k triangles</sub><br>Claws, feelers and tail are bones that follow the body late. The rearing move.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/cast-gong.jpg" alt="Cast sheet of the woodlouse: seven arched plates, six legs, an orange 1.75 m figure"></a><br><b>Woodlouse</b> · <sub>65 bones · 4.2 × 1.7 × 2.8 m</sub><br>A kind the size of a person. The test course shrinks its drop and ditch to its size.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/lib/48_mech_kit_fit.js"><img src="media/close-crane.jpg" alt="Close sheet of the crane: panelled white casing, rails, hatch, ladder, tanks and pipes"></a><br><b>Crane at arm’s length</b> · <sub>--cast --close</sub><br>The hydraulic pack under the belly with a hose to each hip; rails, ladders, inspection hatches, rust streaks.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/lib/48_mech_kit_fit.js"><img src="media/close-porter.jpg" alt="Close sheet of the porter: lattice legs, rivets, cylinder tie rods and valves"></a><br><b>Porter at arm’s length</b> · <sub>tie rods · valve blocks · lacing · rivets</sub><br>Every cylinder has tie rods, a valve block, steel pipe and hoses; the legs carry conduit and junction boxes.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/lib/48_mech_kit_fit.js"><img src="media/close-ridge.jpg" alt="Close sheet of the relay station: windows, ladders, deck pipes, riveted legs, ringed eyes"></a><br><b>Relay station, deck and legs</b> · <sub>mains · accumulators · stacks · galleries</sub><br>Mains on both sides of the deck, an accumulator at each hip, ladders and walkways on the building.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/lib/48_mech_avatar.js"><img src="media/cast-plover.jpg" alt="Cast sheet of the two-legged plover: white body, bird legs, lamp head, four walking moments"></a><br><b>Plover (the walker&#x27;s body)</b> · <sub>walk · run · turn · back · hop</sub><br>Walk and run at each quarter, turning on the spot, stepping back, a hop at crouch, air and landing.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/lib/48_mech_fly.js"><img src="media/cast-kite.jpg" alt="Cast sheet of the flying kite: keel body, two-part wings with feather plates, fan tail"></a><br><b>Kite</b> · <sub>9 bones · flies: bank, beat, glide</sub><br>All sides, four moments of a wingbeat, the glide from below, the bank in a turn. Checked on height, bank, load and wing angle.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/26_parts.js"><img src="media/close-kite.jpg" alt="Close sheet of the kite: white back casing, rusty feather plates, two-part wings"></a><br><b>Kite from above and below</b> · <sub>weathered blades, one pale leading edge</sub><br>The feathers are weathered steel; only the back and leading edge are white ceramic. Drives and push rods at the wing roots.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/scripts/gym.mjs"><img src="media/gym-course.jpg" alt="Side drawing of a machine skeleton walking over a ramp, a drop, a side slope, a ditch and a mound"></a><br><b>The test course</b> · <sub>gym.mjs --course</sub><br>Ramp, drop, side slope, ditch, mound. Planted feet blue, lifted feet red, cylinders orange; every leg its own length.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/examples/iron-valley/src/10_land.js"><img src="media/map.jpg" alt="Relief map of the valley with contours, three machine ways and footfall dots"></a><br><b>The land and the ways</b> · <sub>gym.mjs --map</sub><br>Slopes steeper than 30° in red; each dot is one footfall.</td></tr>
</table>

## The starter: Lantern Quarry

`starter/` takes a different topic all the way through: a quarry cut in terraces and flooded. It designs its own lamp
warden with two-segment, backward-kneed legs, one walking the rim and one standing in the water, and its own walker's
body.

<table>
<tr><td width="50%" valign="top"><a href="starter/"><img src="media/quarry.jpg" alt="A four-legged machine standing in a flooded quarry at dawn, its lamp on the water"></a><br><b>The lamp warden in the water</b> · <sub>warden · 14 t</sub><br>It stands, breathes, and lowers its lamp to the water and back (the set piece dip).</td><td width="50%" valign="top"><a href="starter/"><img src="media/starter-third.jpg" alt="A small two-legged machine with a mast lamp walking at a forest edge in late afternoon"></a><br><b>Linkboy with its lamp</b> · <sub>the starter&#x27;s own walker&#x27;s body</sub><br>Two-segment legs with backward knees, designed for the quarry rather than borrowed from the example.</td></tr>
<tr><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/starter/src/10_realm.js"><img src="media/cast-linkboy.jpg" alt="Cast sheet of Linkboy: toolbox body, steel legs, caged lamp on a mast"></a><br><b>Linkboy</b> · <sub>cast sheet</sub><br>The starter designs its own walker’s body too.</td><td width="50%" valign="top"><a href="https://github.com/jungrok5/machine-wilds/blob/main/starter/src/10_realm.js"><img src="media/cast-warden.jpg" alt="Cast sheet of the lamp warden: pump body, short mast, caged lamp"></a><br><b>Lamp warden</b> · <sub>cast sheet</sub><br>A fourth kind of body, designed for the quarry.</td></tr>
</table>

## Quick start

Requirements: Node 18+ with Playwright's Chromium, `curl` and ffmpeg. `gym.mjs` needs Node alone. The page needs
WebGPU (on a desktop browser that has it) or WebGL 2, and a real GPU.

```bash
cp -r starter my-realm                              # the starter: a flooded quarry and two wardens
node scripts/gym.mjs my-realm --course --sheet      # the machine on the test course, no browser (out/gym-course.png)
node scripts/gym.mjs my-realm --map --sheet         # on its own way, on the realm's land (out/map.png)
node scripts/fetch-assets.mjs my-realm              # the scans: 30 MB from Poly Haven, CC0
node scripts/build.mjs my-realm                     # writes my-realm/index.html
node scripts/render.mjs my-realm --cast             # each kind turned in a studio (out/cast-<kind>.jpg)
node scripts/check.mjs my-realm                     # must print "check OK"
cd my-realm && python3 -m http.server 8000          # walk it at http://localhost:8000/
```

The example works the same way with `examples/iron-valley` (101 MB of scans). Without the scans a realm still builds
and walks with `?scan=0`, on surfaces baked from code. `SKILL.md` has the whole workflow, from a topic to a finished
realm; `references/` holds the notes behind each step.

How it is judged and improved is a tool of its own, made to be copied into other repositories: `tools/score-loop/` (an
independent reviewer scores it against a named work, the weakest side is mended, and it is scored again).

Controls: W A S D or the arrows to walk, the mouse to look, Shift to run, Space to hop, V to switch the camera
(first person, behind, above), the wheel or + and − to zoom, B for the lamp, N for the scout camera (the walker's own
wide lens: carried, grainy, torn when its fault crackles), Tab for the menu (a map of what has been found, to zoom, move and set one mark on, the hour, the weather,
quality, sound and every key). On a phone, two thumbs and the ☰ button; a gamepad works too, and the HUD then shows its
buttons. The HUD is laid out like a console game's: the walker's machine and the hour top left, a compass with the giants
(red while one is watching you), the named places and anything you can use, and the buttons that matter bottom right.
Walk up to something you can use and a marker shows it from afar, then a prompt with its key: when Ridge, the biggest,
stops on the rim and lets its cage down, R takes you up to its deck to walk the bow while it walks on, and R again takes
you down. `1` to `4` set the hour, `5` to `8` the weather, `T` cycles both, `M` toggles sound, `P` shows numbers,
`H` hides the HUD.

## Limits

The stills and films here were rendered on a machine with no GPU, so frame rates on real GPUs have not been measured;
what is kept in hand is what can be counted (draw calls, triangles, passes; `references/PERF.md`). A beam's shadow map
holds only the machines, so a beam can leak past a tree; a lamp or fire past the nearest eight (four on medium) has none. The machines walk fixed ways and do not avoid each other at
run time; the ways are spaced by the offline checks.

## Where it comes from

Made in [motion-skills](https://github.com/jungrok5/motion-skills) from three of its skills:
[`scanned-realm`](https://github.com/jungrok5/motion-skills/tree/main/scanned-realm) for the engine and the scans,
[`walking-colossus`](https://github.com/jungrok5/motion-skills/tree/main/walking-colossus) for the stateless gait, and
[`machine-build-reel`](https://github.com/jungrok5/motion-skills/tree/main/machine-build-reel) for machines as
mechanisms and their checks. It moved here with its history. Scans from <https://polyhaven.com> (CC0).
[AnyMachine](https://github.com/apekshik/anymachine) (MIT) is a reference: `machine-build-reel` follows its method of
building a machine as a parts list and checking it by script, and its shelled machines prompted the example's shelled
kinds. [The Golden Line](https://github.com/StarKnightt/golden-line) (MIT) is a reference for drawing a film frame by
frame from the running page, and [cloud-lab](https://github.com/lovisdotio/cloud-lab) for how its clouds are shaped and lit
(ideas only; it has no licence). No code, design or asset of any of them is used, and none of any game's. `references/SOURCE.md` has the details.

## Licence

- Code: [PolyForm Noncommercial 1.0.0](LICENSE.md). Use it, change it and share it for personal and other
  noncommercial purposes. Commercial use (paid courses, client work, products) needs a licence from the owner.
- Films, stills and other pictures: © 2026 jungrok5, all rights reserved ([MEDIA-LICENSE.md](MEDIA-LICENSE.md)).
  Watch and share the original posts; no re-uploads, edits, or use in lectures, courses or ads without permission.
- Parts by others keep their own licences: three.js and meshoptimizer (MIT, in `vendor/`), the Poly Haven scans (CC0,
  not committed). See [CREDITS.md](CREDITS.md).
