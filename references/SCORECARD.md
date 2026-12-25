# The scorecard: how far from an AAA game

The owner asked for the page to be scored against an AAA open-world game and improved until it reaches 9.5 (2026-12-21,
FEEDBACK.md). This is the sheet. The rules that keep it honest:

- **A score needs evidence**: a still, a clip, a check's number or a line of code. No evidence, no score: write "not judged".
- **The scorer is not the maker.** Whoever changed a thing does not score it; a reviewer who sees only the build, the stills
  and this sheet does, and is told to look for what is wrong.
- **10 is a shipped open-world game of the first rank** (Horizon Forbidden West, Death Stranding 2), not "good for a browser".
  5 is a solid independent game; 3 a tech demo.
- **The total is the mean of the categories, and the lowest one is worked on next.** A total is never rounded up to reach a goal.
- What cannot be measured here (a real graphics card, real ears, a real phone, people playing) is listed at the end and caps
  the category it belongs to at 9 until somebody has measured it.

| | category | what 10 looks like | judged from |
|---|---|---|---|
| 1 | Land and ground | no tile, no seam, no floating or sunk thing at eye level, anywhere on the walk | stills at eye height, day and rain |
| 2 | Plants | trees and undergrowth read as photographed at every distance; move with weight | stills near, middle, far |
| 3 | Light, air, weather | hours and weather each a place of their own; night readable, nothing milky | sheet of views by state |
| 4 | Machines: build | detail holds at arm's length; every part has a job | close stills |
| 5 | Machines: motion | weight, contact, recovery; no slide, no pop | gym, clips |
| 6 | The walker | reads as a character; answers at once on foot and in the air | clips, play-check |
| 7 | Sound | every sound from where it is made; mixed; music fits | sound-check, listening |
| 8 | Things to do | a goal, choices on the way, discovery, an end, a reason to return | playing it through |
| 9 | Glass and comfort | everything explained when needed; settings; pad, touch, keys | stills at sizes, play-check |
| 10 | Steadiness | no fault in an hour's play; loads fast; holds its frame rate | checks, measured load, a real card |

The method and its tool are in `tools/score-loop/` (made to be copied into other repositories); the scale, the categories, how to look and every
round's numbers are in `references/score.json`. A new round: `node tools/score-loop/score.mjs brief …`, then `record`, then its story here.

## Scores

### 2026-12-22 · baseline (the build of PR #46 with the first journey), scored by an independent reviewer

| category | score | why not 10 |
|---|---|---|
| Land and ground | 5.5 | middle distance is bare brown mounds; pebbles read as holes; a slab ends in a hard line |
| Plants | 4.5 | broadleaf crowns are torn sheets with holes; the shrub at the lens is crumpled paper; trunks meet the soil in a clean cut |
| Light, air, weather | 5.0 | backlit trees go cream; dusk and night near black; rain changes surfaces little |
| Machines: build | 6.0 | up close: bare planes, one rust, blobs for brush |
| Machines: motion | 6.5 (provisional) | contact proven by the gym; weight and character not judged without clips |
| The walker | 5.5 | small, plain, unreadable at dusk; no gesture at a relay |
| Sound | 6.0 (provisional) | placement measured, nobody has listened; few takes of some kinds |
| Things to do | 3.5 | six identical presses, no obstacle, no consequence, no reward |
| Glass and comfort | 6.0 | a red alarm that means nothing; lines overlap on a phone; no remapping, no text size |
| Steadiness | 5.5 | never measured on a real card; 5.1 M triangles in some views; no hour-long run |
| **mean** | **5.4** | |

The reviewer's word on the goal: 9.5 is not credible for this kind of work. Sound and steadiness are capped at 9 until people have listened
and a real card has been measured; things to do, land, plants and machines at 9 and over take authored content of another scale.

### 2026-12-22 · second score (the quest branch before its last fixes), by the same kind of reviewer, who had not seen the changes made

| category | was | now | why not 10 |
|---|---|---|---|
| Land and ground | 5.5 | 5.5 | unchanged: pebbles read as holes, a slab ends in a hard line, bare mounds |
| Plants | 4.5 | 5.5 | crowns have single leaves now; snow lies on them in flat cards; trunks meet the soil in a clean cut |
| Light, air, weather | 5.0 | 5.5 | the cream forest is gone, night is lighter (mean 13.9 → 19.5 of 255); the foreground at night still near black, rain unchanged |
| Machines: build | 6.0 | 6.2 | the Turtle's head has a brow, pipes, rivets; bodies are still large plain planes |
| Machines: motion | 6.5 (provisional) | 6.5 (provisional) | no clip judged |
| The walker | 5.5 | 5.5 | crude body, no gesture at a relay |
| Sound | 6.0 (provisional) | 6.0 (provisional) | nobody has listened |
| Things to do | 3.5 | 5.0 | tasks differ, a call, an end; two were mostly waiting, the call had no use |
| Glass and comfort | 6.0 | 6.5 | no remapping, no text size |
| Steadiness | 5.5 | 5.5 | no real card, no hour-long run; views got heavier |
| **mean** | **5.4** | **5.7** | |

Fixed after it, not scored again: the tarn charged itself with nobody there and stayed charged after starting over; waiting out the
yard's relay was no hiding (walls count now); the call had no use (it brings the Crane); nothing said that a relay awake lengthens the wings' charge; a
pad could not call; a conifer's spray hung alone in the sky by the lens.

Then, from the same list (also not scored again): the "pebbles that read as holes" were stones as dark as mud lying on pale gravel; the
"pale slab with a hard line" was the brook, rimmed with a half-metre band of white foam and grown over with ferns; trunks have roots that
spread and a birch is dark at the foot; the spruce before the yard's relay is gone.

### 2026-12-22 · third score (walker-wakes, PR #50), by the same kind of reviewer, who fixed its scores before reading the earlier ones

| category | was | now | why not 10 |
|---|---|---|---|
| Land and ground | 5.5 | 5.0 | far peaks are flat white pyramids; the water meets gravel in a hard edge; bare mounds in the middle distance; the tread repeats on the wet road |
| Plants | 5.5 | 5.2 | near conifers are bare poles hung with flat cards, snow on them a smear |
| Light, air, weather | 5.5 | 5.5 | the ground at night is black, night clouds are hard-edged blobs, the haze flat beige |
| Machines: build | 6.2 | 5.2 | plain shells, smeared texture, big cube bolts, windows painted on, bushes as balls |
| Machines: motion | 6.5 (provisional) | 6.5 (provisional) | no clip judged |
| The walker | 5.5 | 5.5 | the touch reads now; the body is still a plain box on sticks |
| Sound | 6.0 (provisional) | 6.3 (provisional) | nobody has listened; two calls for every machine that walks |
| Things to do | 5.0 | 4.8 | six switches and eight photographs: nothing to lose, nobody's story, no reason to come back |
| Glass and comfort | 6.5 | 6.2 | no remapping, no text size, the goal line lost over bright leaves, the relay's prompt twice |
| Steadiness | 5.5 | 5.5 | no real card, no hour-long run |
| **mean** | **5.7** | **5.6** | |

The same build within a tenth: another reviewer's scale, not a step back. What it called a fault of WebGPU (light 68 against 102 on WebGL)
is the deep look, on by design there by day (`LR.look`): **scoring stills are taken with it on** (`--q "lookblack=0.045&lookcon=1.3"`),
since it is what a desktop visitor sees.

### 2026-12-23 · fourth score (PR #51), by a reviewer of the same kind, scores fixed before reading the earlier ones

| category | was | now | why not 10 |
|---|---|---|---|
| Land and ground | 5.0 | 6.0 | the hall floor and the wet deck repeat like a waffle; the barriers carry the same chips |
| Plants | 5.2 | 6.3 | near conifers are flat sprays on bare branches; snow on them lies in worms |
| Light, air, weather | 5.5 | 6.0 | shade by day crushed to black (59 % of a Porter under the trees); clouds with hard edges |
| Machines: build | 5.2 | 6.3 | the Turtle's back is smeared, cube bolts, a loose triangle under a plate |
| Machines: motion | 6.5 (provisional) | 6.8 | no clip shows a full stride or a recovery |
| The walker | 5.5 | 6.0 | from behind a dark box on two sticks; folded wings smear at a run |
| Sound | 6.3 (provisional) | 6.3 (provisional) | nobody has listened; the tapes have no voice |
| Things to do | 4.8 | 5.0 | walk and press R; one threat, and it costs little; no reason to come back |
| Glass and comfort | 6.2 | 6.4 | the danger warning never showed; words over the open menu |
| Steadiness | 5.5 | 6.0 | no real card, no hour-long run |
| **mean** | **5.6** | **6.1** | |

The reviewer's own ceiling at this scope: about 7 for the total; 9.5 "is not credible here".

Fixed after it, not scored again: the danger warning shows, with a bar (the glass wrote over it every frame); a discharge is a stroke
from the machine to the walker, whose knees give; a frame that is all shade by day opens the eye wider and lets go of some of its blacks
(a Porter under the trees: 59 % under 16/255 → 36 %; the owner's rule keeps a third or more near black; a sunlit shore is as it was); no line for a Kite that only looks down; words wait
under the menu; a marker's words never lie over other words; the key list steps back after 25 s.

Second batch after it, not scored either. *Things to do:* two discharges within a minute shut the walker down and it starts again beside the
last relay it can; with three relays awake a call made while a machine watches is thrown and the machine looks there; three relays (yard,
viaduct, tarn) come up slowly and hum, and the nearest machine looks over; after the end a relay goes out every five minutes and keeping
them awake is counted. *Machines: build:* the Turtle's shell is 27 plates rolled to its dome, bolted, dented, one gone. *Land:* decks,
roads and hall floors are laid as turned patches (no crack every three metres); the barriers no longer all show the same chips.
*Plants:* snow dusts the needles between its loaves and the loaves end in needles.

### 2026-12-23 · fifth score (PR #52), by a reviewer of the same kind, scores fixed before reading the earlier ones

Lower than the fourth. The reviewer found no sign that the build got worse: this one played it more, in the third person, among the trees
and on a phone's screen, and that is where it is weakest.

| category | was | now | why not 10 |
|---|---|---|---|
| Land and ground | 6.0 | 5.8 | from the air: bare orange earth and bright moss strips; the wet deck was hatched, with no puddles |
| Plants | 6.3 | 5.7 | crowns at 60–90 m are blobs; green pines among white trees in snow; saplings in even dots, no canopy |
| Light, air, weather | 6.0 | 6.2 | 06:48 looks like noon; a drop's splash was a printed V; Nimbus' deck is murky at the end |
| Machines: build | 6.3 | 6.3 | a leg at two metres is a flat box with four bolts |
| Machines: motion | 6.8 | 6.3 | rounds and a turned head: nothing reacts with its whole body; swinging legs ghost |
| The walker | 6.0 | 4.9 | a trunk or a branch covers it; wings and legs see-through at a run; it starts again seen from the side |
| Sound | 6.3 (provisional) | 5.5 (provisional) | read as code, nobody has listened; six pieces of music, one sample for each kind of foot |
| Things to do | 5.0 | 4.9 | one verb and one threat; machines never leave their round |
| Glass and comfort | 6.4 | 5.1 | no map; the compass is a row of the same marks; on a phone a line runs off the glass |
| Steadiness | 6.0 | 5.4 (provisional) | no real card, no real line |
| **mean** | **6.1** | **5.6** | |

Fixed after it, not scored again. *The walker:* cells, lamps and a counterweight on its back; leaves and trunks between the eye and it thin
out; its body and every near machine's say where they were a frame ago, so nothing that walks trails itself; after a shutdown the eye is
behind it. *Glass:* a map in the menu with only what has been found; the compass has a shape for each kind, never one over another, and names
what is ahead; a field of view setting; the phone's lines wrap and wait for each other. *Weather:* puddles on the deck, a crown for a
drop; a jump in place shows no trace of the last one. *Plants:* the pines carry snow like their neighbours.

Second batch after it, not scored either. *Things to do, machines' motion:* a Crane leaves its round: called, it comes and stands by the
walker; a call thrown past it is gone to; a walker it had half its current gathered for and lost is looked for where it last was. The way is laid
on the spot and measured by the gym's numbers before it is walked.
*Light:* the menu's dawn was 06:12, the sun 17° up on a midsummer morning at 47° north, when its dusk has the sun on the horizon; dawn is 04:42 now,
the sun 3° up and red behind the trees, and the cycle passes through 04:48.

### 2026-12-23 · sixth score (PR #54), by an independent reviewer, scores fixed before reading the earlier ones

The reviewer's own word: most of the rise is a different reviewer, not a better build; the change that can be pointed to is about +0.3.
WebGL 2 on a CPU only: the WebGPU page a desktop gets was not seen.

| category | was | now | why not 10 |
|---|---|---|---|
| Land and ground | 5.8 | 6.6 | flat brown floor and lime banks from the air; rain leaves road and deck matte; a straight-cut waterline at the ford |
| Plants | 5.7 | 6.9 | crowns from above are dark blobs; neon seedlings everywhere; ferns out of asphalt |
| Light, air, weather | 6.2 | 7.5 | rain is one flat blue-grey; 07:00 reads as mid-morning |
| Machines: build | 6.3 | 7.0 | the Crane's openings and a lamp half sunk in its skin; stippled shadow on the foot |
| Machines: motion | 6.3 | 7.2 | only the two Cranes can leave a round; dust is pale solid balls |
| The walker | 4.9 | 6.3 | legs hardly read as a stride from behind; a trunk can still hide half the view |
| Sound | 5.5 | 6.5 (provisional) | code only; one sample a kind |
| Things to do | 4.9 | 5.8 | mostly "walk to the marker, press R"; in 8 calls no Crane came, and it was not said why |
| Glass and comfort | 5.1 | 7.2 | map boulders look like "Place you know"; no zoom, no marker of one's own |
| Steadiness | 5.4 | 6.5 (provisional) | no fault in about 15 loads; no frame rate measured |
| **mean** | **5.6** | **6.75** | |

Fixed after it, not scored: *the call*: every Crane in earshot is asked, the call stands four minutes and follows the walker, the way is found in
and out between the trees, and it is said when none can come: from eight places over the valley five or more bring one (it was two by the same count).
*Dawn:* see above. *The valley from the air:* past the reach of blades and ferns the undergrowth is painted on the ground, meadows are darker.
*Nimbus:* its hull is painted plate, lit from below by the land and the cloud. *Dust* comes apart into wisps and takes the wood's shade.
*The map:* boulders are lumps of rock, it zooms and moves, and it takes one mark of the walker's own. *Rain:* paving carries a film of water
that mirrors what stands on it. *Far trees on WebGPU* have their smaller pictures (see LESSONS). *Trunks:* the eye comes in past one
that would fill the view (6.0 % of places, 2.8 % now); sprays near it thin out sooner. *The Crane:* its marks lie on the shell's curve, its small eyes stand
proud. *Ferns* keep off whole paving and gravel, the broad leaves are a wood's green. *The ford:* a film over the stones, then water,
and the wet band is as sharp as the dry one. *Crowns from above:* a far
crown has a light top and a dark inside. *The brook* is a wood's green-brown, not a pool's blue. *The dots on the Crane's foot* were no
shadow but the fine grain on plates and walls, one small tile in rows: two of it now, turned. That is the ten. Found by comparing, not explained: in
snow the sprays nearest the lens are 2–5 steps of 255 darker on WebGPU (mean over the picture 0.8).
Second batch after it, not scored either. *Things to do:* a verb that is not "walk there and press R". The foreman's grease tin is carried on the back, on foot (no
wings with it), to seven machines that have gone dry and squeal: both sides of each, low on a leg, while it stands, under its eyes. Done, it knows the walker and never
discharges again, so the three Porters seen to make the yard's relay an easy one, and a Crane is best seen to by calling it. A discharge drops the tin.

### 2026-12-23 · seventh score (PR #57), by an independent reviewer, scores fixed before reading the earlier ones

Seen on a CPU, WebGL 2 only; stills on `high`, live play on `medium` and `low`. "p" = provisional.

| category | score | why not 10 |
|---|---|---|
| Land and ground | 6.2 | the rock at the first relay was a hollow, paper-thin shell |
| Plants | 6.8 | good within 10 m; beyond, crowns are blobs and tufts hang free of any branch |
| Light, air, weather | 7.6 | combed reflections in wet paving, sepia mist, cotton clouds |
| Machines: build | 6.5 | at 2–5 m the joint ends look like sawn logs; bolts and wear do not read |
| Machines: motion | 7.3 | only the Cranes leave their round |
| The walker | 6.3 | from behind, a stiff trunk on short, narrow strides |
| Sound | 6.8 p | read in code only |
| Things to do | 6.0 | the spine is marker, R, next marker |
| Glass and comfort | 7.2 | the menu is one long scroll; one prompt misled |
| Steadiness | 6.5 p | scans arrive after play begins |
| **mean** | **6.7** | level with the sixth (6.75) |

All ten of its faults were answered after it, not yet judged again: closed crags; a prompt that says a dry machine is walking; white noise in WebGL's
mirror march; bare steel caps on the joints; the depot's spruce moved off its relay; a run that reads from behind; six relays that each give something
different, and an end that names what is left; leaves that hang on their limbs near and far; the scans round the start loaded first; a faint spray in rain.

### 2026-12-24 · eighth score (PR #58), by an independent reviewer, scores fixed before reading the earlier ones

Seen on a CPU; stills on `high` in WebGL 2, a few on WebGPU, live play on `medium` and `low`. "p" = provisional.

| category | score | why not 10 |
|---|---|---|
| Land and ground | 6.2 | a black hard-edged slab by the ford; a steep bank smeared down its face; a boulder blurred at a metre |
| Plants | 6.8 | birch bark is painted dashes, bare white sticks in the crown; a frond through a trunk |
| Light, air, weather | 6.6 | dusk is mud red, rain by day flat and murky (the seventh gave 7.6: partly another eye) |
| Machines: build | 6.4 | at three metres striped blur, lenses flat white discs, claws cones |
| Machines: motion | 7.6 | a swinging leg shows see-through combs; fixed rounds and one move each |
| The walker | 6.6 | the torso is still from behind; walk and run share one cadence; landing dust is grey cut-outs |
| Sound | 6.6 p | read in code only; no voice for any log or tape |
| Things to do | 6.0 | nearly one verb: walk to the marker, press R |
| Glass and comfort | 7.3 | labels lie over one another; the menu is one long scroll |
| Steadiness | 7.0 p | no real card; scans still arriving during play |
| **mean** | **6.7** | level with the seventh |

What was done about it, not yet judged again. *Land:* the slab was the water's wet-bank shading over land in front of a hidden pool; ponds and streams keep to
their beds; steep banks are read from the side and are tufts and earth. *Plants:* birch bark drawn anew (hair-thin pores in runs, frayed scars, no brighter than
a stone), thin limbs brown. *Light:* a low sun keeps some green and blue, the sky fills the shade, rain by day opens the eye under trees; the campfire has limbs,
embers and tongues. *Machines:* a lens is a glass near by, round parts have more sides, hulls chip and scuff within ten metres. The see-through leg was the still
mode's history, not the game's: judge motion with `scripts/live-frames.mjs`. *Things to do:* the current of an awake relay is flown through lights to the next, five
lines and a best time for each. *Glass:* labels give way to the nearer one; the lamp key says what it did; with a wall behind it the eye goes over the head.
Open: claws are cones, a fixed round for most machines, no voice on logs and tapes, one long menu, crowns fill the flying view.

### 2026-12-25 · ninth score (main at e095adc), by an independent reviewer, scores fixed before reading the earlier ones

Seen on a CPU: stills on `high` in WebGL 2, a few on WebGPU, live play on `medium`. "p" = provisional.

| category | score | why not 10 |
|---|---|---|
| Land and ground | 6.0 | the brook breaks off and is milky mint; litter of one leaf size, grass islands cut hard; the ruins bare of growth |
| Plants | 6.5 | near spruce is fused flat paddles, limbs fork in polygons; far crowns are blobs |
| Light, air, weather | 7.5 | mist and rain grey; ferns printed on the snow; rain rings scribbled over ferns on WebGPU |
| Machines: build | 5.5 | metal reads as painted timber, lenses as sawn logs; relay masts crude |
| Machines: motion | 7.0 p | planted and weighty, but no foot leaves a mark, and its dust is a blue-grey puff sliding off |
| The walker | 6.5 p | runs on the spot against a wall; a hard landing is barely taken in the knees |
| Sound | 7.0 p | read from the log, not heard |
| Things to do | 6.5 p | one short valley, one verb, thin stakes |
| Glass and comfort | 7.0 p | tiny type; a compass with some fifteen marks without names |
| Steadiness | 6.5 p | no frame rate measured, no hour of play, no real card |
| **mean** | **6.6** | level with the last three |

What was done about it, not yet judged again. *Machines:* streaks along a plate gone (stains run down, scuffs every way, chips a share of the plate), fluted lenses, masts rebuilt as
lattice with a stencilled name; each foot's print, ball and toes, stays where it always steps; dust is brown and hangs over the foot. *Land:* the brook runs whole and clear brown; soil,
moss, ferns and young trees on the viaduct and the hall, ivy on its posts; new and crushed leaves with dark mould between; grass thins to its edge. *Plants:* spruce hung from many small
twigs. *Weather:* most ferns gone under snow; raindrop crowns only on stone, earth and water. *Walker:* stands still at a wall, sinks deeper in a landing. *Glass:* no type under
12 px but on the thumb buttons, the camera's own frame and the numbers panel; the compass shows the nearest three of a kind, all of them named.
Open: canal-straight banks at the brook, polygon forks and far crowns, grey rain and mist, one verb. Four scores in a row lie between 6.6 and 6.75: fixing faults holds the
level; what would lift it is authored content (places, encounters, a story), as this reviewer also says.

### 2026-12-25 · tenth score (main at a4a11f3), by an independent reviewer, scores fixed before reading the earlier ones

Seen on a CPU, `high` in WebGL 2, one still on WebGPU; stopped early, so "p" is wide.

| category | score | why not 10 |
|---|---|---|
| Land and ground | 6.0 | a faceted cliff at the tarn's outflow (95, 35), logs hanging in air, white puddle outlines |
| Plants | 6.5 | birch feet a black stencil, near spruce coarse under snow, crowns lollipops from the air |
| Light, air, weather | 6.5 | a shaded wood at nine is crushed, snow a flat sheet, the brook in rain a grey slab |
| Machines: build | 7.0 | first rate at 10 m; at 3 m saw-tooth paint edges, blank plates |
| Machines: motion | 7.5 p | planted, no pop; no full stride seen |
| The walker | 7.0 p | reads as a character; a landing sparks before it bends |
| Sound | 6.5 p | not heard: short beds, single tracks, tapes are text only |
| Things to do | 6.5 p | varied, but one small valley with thin stakes |
| Glass and comfort | 7.5 p | a GitHub button and a scan counter sit in play |
| Steadiness | 6.5 p | no page error; no frame rate measured |
| **mean** | **6.75** | the fifth in a row between 6.6 and 6.75 |

It looked at the build before this one. Since then, not judged: *the fifth*, a first piece of authored content. One of the shelf's file lies on its back in the wood; it is turned over, follows the lamp and only
the lamp, hides from a heavy step or a shock, and is led home on foot to the last place in the file (`lib/86_lead.js`, `lib/48_mech_follow.js`); a child's tape tells of it. The Woodlouse's shell is built
again as lapped plates. Fallen logs lie along the slope they are on.
Looked into: WebGPU at "half the brightness" is its own deeper grade (`look`, asked for in 2026-12-12), not a fault; but that frame's median is 0.025 where the note says 0.06–0.13, so by day under trees it goes too far.
Open, in the reviewer's order: the outflow's cliff, shaded woods by day, plates at arm's length, snow without drifts, puddle edges and the brook in rain, birch feet, the wood from the air, the landing. What
would lift the score rather than hold it: three staged encounters with a consequence, places composed by hand (the lookout has no view), voices for the tapes.
