# The owner's feedback, kept

Every note the owner has given on this work, as a standing rule with the reason it was given. **Read this before any
change** (CLAUDE.md says so). When the owner gives a new note, add it here in the same PR that acts on it — as a rule
(what to do, what not to do) with its date and the words it came from, not as a log of what was done. The trap behind it,
if there was one, also goes in `references/LESSONS.md`; a rule a machine can check goes in `scripts/gym.mjs` or
`scripts/check.mjs` as well. Nothing the owner says is left in a chat that ends.

## How to work

- **Replies in Korean; everything on screen, in the repository and in commits in English.** The page, the HUD, the
  title card, machine and place names, README, comments. (2026-11, "한글로된것들 영어로바꿔주고"; a Korean subtitle was
  once put back to English: "부제영어그대로둬 왜 한글로바꾼거야".)
- **A PR of this repository is merged by whoever made it, once every check has passed** (check, gym, site on both renderers, sound, play, the
  flicker audit of what changed) and GitHub calls it `clean`: a merge commit through the API, never a push to `main`, never auto-merge. A
  check that fails or cannot be explained: no merge, fix it or ask. Other repositories still wait for the owner's word (2026-12-22: "앞으로도 점검 통과하면
  알아서 머지해"; before that, only on the owner's word for each PR: "작업한거 다머지").
  Always finish with a PR; never push to `main`.
- **Before a full film render, ask the owner and wait for a yes** (2026-11-28, "전체랜더전에 컨펌받아"): show the cut
  first — the shot list with lengths and a key-frame sheet (or short low-resolution previews) — say how long the render
  will take, then wait. Key frames, tests and previews need no yes; the long render does.
- **A film is made last**, when nothing that shows will change any more (2026-12-25: "개선을 계속할거면 영상만드는건 멈추는게 맞지않나? 다시 영상찍어야하는데"). When
  more work on the picture is coming, stop the render or do not start it; say which of the two it is. An older film is not filmed again for small changes.
- **A session ends with everything handed on** (2026-12-25: "머지할거 머지하고 세션에 남아있는 교훈이나 도구 있음 다음새샨 쓸수 있게 정리해줘"): what passes is
  merged, the scratch folder is read for tools worth keeping (made general, tried, listed in `SKILL.md`), traps go into `LESSONS.md`, and `references/NEXT.md` is rewritten.
- **Do not wait idle on a render**: a render runs in the background while the rest is done ("렌더링 기다리는동안
  나머지하면 되잖아"). Long jobs: check the scripts that start them (a list read with `while read` drops its last line
  when the file has no newline at the end — that cost two hours once; `scripts/cut.mjs` splits its lists itself).
- **A long job is looked at every 25 minutes or sooner, or the machine is stopped under it** (2026-12-24, "길게 렌더링할땐 주기적으로
  체크해야될꺼야 아니면 컨테이너 중지될꺼야 … 스킬만들때도 이점 알아두게 기록해"). A cloud session that goes quiet has its machine stopped: files
  stay, processes die (seen that day: it was stopped within a quarter of an hour of waiting for an answer; with a background command
  being waited for it ran on). So: (1) the job must go on where it stopped — a frame drawn is a file kept; (2) run it through
  `bash scripts/keep.sh <log> 25 <frames-folder> -- <command>` as a background command and run that again each time it ends,
  until it prints DONE: it says how far the job is and starts it again if it is gone; (3) set an hourly scheduled check of the session
  as well, which wakes it even if the machine was stopped, and delete it when the job is done; (4) look at the frames at each check, not
  only at the count; (5) commit and push before a long wait.
- **Make, judge, improve on your own** ("만들고 평가하고 스스로개선해"): render key frames, look at them beside the
  previous version, fix what is weak, and only then show the owner. Show a short MP4 when effects or motion change
  ("이펙트 확인할 영상줘").
- **Spend the tokens a job needs** to get it right ("토큰 더 써"); bring in a specialist agent for a specialist job (an
  effects pass, a sound pass), but judge its result yourself.
- **A film's frames are reviewed by specialists before the owner sees them** (2026-11-28, "프레임은 각 영역
  전문가한테 리뷰시켜봐 손 많이 봐야겠는데"): a cinematographer, a VFX / lighting artist, an animator and an art
  director each look at the previews and key frames; their findings are fixed (or answered) before the cut is shown.
- **Use the tools the owner has connected** — Varco 3D for props and textures, Blender (`pip install bpy`) to finish them —
  with Poly Haven first and generation only for what it lacks ("폴리헤븐에있으면 그거쓰고 없으면 만들면되지"). Do not
  argue against using them.
- **X posts are read through the mirror** (`api.fxtwitter.com/2/thread/<id>`, the clip from `video.twimg.com`), as
  motion-skills' CONTRIBUTING.md says; do not give up on an X link ("미러사이트로 접근해").
- **Varco 3D has 100,000 points a month, refilled monthly: use it freely where it helps** (2026-11-28, "필요하면
  마음껏써"). Varco 3D has no sound tool (text, image, mesh, remesh, PBR, rig, animate only); **VARCO Sound** (a separate
  connector, added later) does.
- **No sound for now** (2026-11-28, after hearing the engine's own sound on the X cut: "사운드는 계속 별로다 만들지말고"):
  films are silent; do not make or add sound (engine, ElevenLabs or any other) until the owner asks for it again.
- **The live page's sound is made anew, from samples, each where its picture is** (2026-12-21, "사운드도 사실 싹다
  새로만들어야해 전혀 엉뚱한곳에서소리나고 … 바르코는 실컷써도됨" — this lifts "no sound for now" for the page). A sound with a
  place is placed from the **camera**, every frame, and follows what makes it; no sound from the body's facing, none merged
  into one middle. `scripts/sound/sound-check.mjs` measures it and must print `sound-check OK` after any change to
  `lib/85_audio.js`, `lib/87_ear.js` or `sounds/`. VARCO may be used freely.
- **A film's sound is made with VARCO Sound: music and every missing effect** (2026-12-09, "바르코 사운드로 배경음악 이나
  기타 빠진 효과음들 싹넣어줘" — this lifts "no sound for now" for that). Recorded-style effects and two music tracks from
  VARCO Sound, laid by `scripts/score.py` on the events the engine's ear gives (`scripts/sound-events.mjs`: every foot,
  call, fault, strike, wing and the lift, on its frame, by its distance); not the engine's synthesized voices, which the
  owner turned down. The library and the music stay out of the repository (`out/sound/varco/`); the plan is
  `<realm>/<name>-sound.json` (references/SOUND.md).
- **ElevenLabs only after the owner says yes for that request** (CLAUDE.md). For the YouTube film the owner chose the
  **engine's own sound** (footfalls, wings, machines, weather, drawn by `trailer.mjs --sound`), not ElevenLabs (2026-11-28).
- **A file too big to send goes to a GitHub release** of the repository (an MP4 is never committed); give the owner
  the release link (2026-11-28, "용량때문에 내가 받을수없게되면 릴리즈에 올려줘").

## One name

- **The project, the world and the film are all "Machine Wilds"** (2026-11-28, "machine wilds인데 왜 아이언밸리야
  통일해"): the page title, the loading screen, the HUD, the title card, README, the films and posts. "Iron Valley" is
  not used on screen or in public copy; the example's folder is renamed to match once the work in flight is merged.

## The look of the world

- **The ground never shows its tile** (2026-12-15, "바닥이 너무 퀄리티가 낮네 타일이 보이는건가"): from any height, on
  any tier an ordinary Mac gets — no scan's stone, crack or leaf repeating in rows. Look from above (`eye=top`) at medium
  as well as from the eye; the wet look is checked too (a pattern can hide until rain lowers the roughness).
- **Effects at AAA console-game quality**, the way an Unreal or console game draws them — not photographs of real
  electricity (Tesla coils read as hair: "털 같아보이는데 / 게임 vfx가 정확하지").
- **Faults (arcs):** thin, crisp, bright blue-white — bluer and thinner than a first try ("더 푸른빛에 더 얄상하고
  또렷하게", "더 얇게는?"); crawling over the machine's own body at random places, not shooting out of it from one spot
  ("특정위치에 케릭터 밖으로 튀는 느낌"); on every machine, not only the walker ("다른기기들도 넣자"); and **never one
  pattern**: different kinds, shapes, moments and rhythms per arc and a character per machine ("너무 단조롭네 … 다
  비슷한 패턴이라 심심"). None across the lens in first person.
- **Dust:** a high-end look (a lit, billowing volume, not flat sprites: "훨씬 더 고급기술"), but **only where a foot
  would really raise it** — loose earth, a heavy foot — and never more than the moment asks ("너무 과해 … 이 정도
  발생할것 같지 않은 순간에도"). It never pops or changes in steps between frames ("프레임이 뚝뚝 끊어지듯").
- **Light:** no milky haze in front of the walker from its own lamp ("캐릭터 앞에 후레시 … 뿌옇게"); a lamp beam is
  judged on a PC screen at play, not only in a still. **At night, what a light falls on is never pale or milky**
  (2026-12-13, "전반적으로 밤에 빛이 비추는곳이 허옇게 떠 전에도 그랬는데 수정했다던데 안됐움"): the dark stays dark round a
  lamp, a lit surface keeps the lamp's colour, and the eye does not open so far at night that every dark tone doubles.
  Judged by the numbers of a night frame (median, p2) beside the same frame before, not by a contact sheet.
- **WebGPU, for what only it can draw** (2026-12-12, "webgpu로 옮기고 webgpu전용효과 넣어서 퀄리티 올려야지 그것때문에
  옮기려는건데"): the engine runs on WebGPU (its GLSL translated to WGSL by naga; `lib/09_wgsl.js`, `lib/11_webgpu.js`),
  WebGL 2 stays the fallback, and the move is judged by what WebGPU adds — compute effects WebGL cannot do as cheaply
  (the mist as a froxel volume: `lib/74_froxel.js`). The two backends draw the same picture before anything is added
  (`scripts/webgpu/compare-rts.mjs`); an added effect keeps the near view clear (no haze in front of the walker).
- **The page opens on WebGPU** (2026-12-15, "지금 페이지열면 기본이 webgpu지?" — it was not; the owner chose WebGPU by default
  on desktop): a desktop browser that has WebGPU draws with it without being asked; phones and tablets stay on WebGL 2, and
  a WebGPU that fails — will not start, a software adapter, a shader or validation error in the first seconds, the device
  lost — reopens the page on WebGL 2 once, not on an error card (`LR.wantWebGPU`, `LR.toWebGL`; checked by
  `scripts/webgpu/default-probe.mjs` and the `default` case of `site-check.mjs --webgpu`).
- **Reach the references' look on WebGPU** (2026-12-12, "wengpu쓰는 레퍼런스 내가 몇개 줬던고 걔들처럼 끌아올릴수있나
  이제"): the references are akella's codevember 24 *nest* (backlit shafts, true blacks, a strong grade), *The Abduction*
  (x.com/javpixel_art: night rain, few strong lights, wet ground) and *The Golden Line*. On WebGPU the look is measured
  against nest's numbers with `scripts/look-stats.mjs` (a backlit wood: 2nd-percentile luminance near 0, median 0.06–0.13,
  a third or more near black), shafts come from the froxel air under the crowns, and the deeper grade is for day and dusk
  only — night and snow keep their own floor. Next: many real lights (fireflies, lamps, sparks) from compute, GPU
  particles, wet-ground reflections.
- **Toward a photoreal, Unreal-grade AAA look, step by step** (2026-12-13, "네가보기에 실사풍 언리얼 aaa 처럼 만들려면 뭘 더하면
  되겠어?" then "응 순차적으로 다 해보자"): six steps, in this order, each its own PR judged on stills beside the same frame
  before — (1) the far land worn like real mountains (crests, gullies, rock faces; no smooth cones or noise-grid blocks)
  and volumetric sky clouds; (2) shadows for every near light and in the air it lights; (3) machine materials weathered
  (edge wear, chipped paint, roughness breakup, grime, rain streaks); (4) indirect light from glowing surfaces and the sky
  indoors; (5) a physical camera (exposure, grade, lens, motion blur per object); (6) near detail (grass blades as
  geometry up close, parallax ground, footprints, puddles). The ordinary-Mac budget still holds: every step has a cheaper
  tier.
- **The AAA open-world look, second round** (2026-12-16, "어때 언리얼로 만든 aaa 오픈월드 게임 느낌나?" then "응 땅 잔해부터
  순차적으로 다 ㄱㄱ"): four steps, in this order, each its own PR judged on the fixed stills of
  `examples/<realm>/look-set.json` beside the same frames before (`scripts/stills.mjs`, `scripts/sheet.py`) — (1) the
  ground is never bare: pebbles, stones, twigs, leaves, cones and chips where the ground would hold them (`lib/54_debris.js`),
  and no flat green smear where the grass thins (moss there); (2) trees: crowns in layers that let light through, trunks
  that are not all the same; (3) soft shadows and light in shade (contact shadows, light bounced into the shade);
  (4) rain with streaks of many lengths and weights that never washes the frame milky.
- **Clouds are high-quality volumes** (2026-11-28, "구름은 더 고퀄리티 부피감 있는 그런 구름 있지 않나"): billowing,
  lit shapes with a silver lining and dark bellies, the way a console game draws them — never a flat or smeary layer.
- **Clouds after cloud-lab, in our own code** (2026-12-14, "https://github.com/lovisdotio/cloud-lab 구름은 이거 어때보여?" then
  "그래" to doing it first): a cloud step before AAA step 2. Its ideas, not its code (it has no licence): Perlin-Worley
  shapes eroded wispy at the base and billowy at the top, several phase lobes with octaves of multiple scattering, and the
  sun's light through the bank kept in a cached volume so the view march spends its steps on shape. The sky's far cumulus
  and the airship's bank both; the low tier keeps the old cheap path.
- **The sky machine must read as a giant inside its cloud** (2026-11-28, "안에 거대한 기계 있다는 느낌도 안 드네"):
  its shape shows through the cloud (a silhouette when lightning flashes behind it, lights glowing through, parts hanging
  out of the base, a glimpse where the cloud thins), with something small nearby to give it scale.
- **The page runs on an ordinary Mac** (2026-11-28, a 2019 iMac 5K lost its WebGL context and Chrome blocked the site):
  every full-screen pass has a pixel budget, whatever the screen; a slow GPU gets a cheaper tier, never a lost context.
- **Everything is old: nothing shines** (2026-11-29, on the walker's steel wings: "낡은 기계니까 광택은 잃었을것같아 페인트가
  벗겨지고 녹이슬엇을거잖아"): paint gone matte and chipped to dull steel, rust in the chips and running from the rivets — the
  wings and the walker included. A new material starts matte and worn, never mirror or chrome.
- **Look at frames up close, frame by frame, at the film's resolution** (2026-11-29, "프레임 주변같이 찍어서봐 … 다리도
  자글자글한무언가있어 / 구름도 프레임단위로"): grain, blocks, flicker and cut-outs (a lamp's beam with no shadow, a cloud at
  half resolution) are found at 100 % crop over consecutive frames, not on a contact sheet.
- **A fault the owner has found never comes back** (2026-11-29, "그동안 나왔던 문제점은 다음에는 발생하지않도록 해줘 /
  프레임을 보면서도 이렇게 이상한것들을 못찾는 이유는 뭔지 개선하고 다음부터는 새세션이나 컴팩트후에도 그렇지않도록"): every
  fault goes into `references/FILM-QA.md` (how it showed, the cause, what catches it, the fix) and, where a machine can see
  it, into a check (`frame-audit.py`, `site-check.mjs`, gym or check). Nothing goes to the owner before
  `node scripts/film-audit.mjs <realm>` (or `cut.mjs`, which audits every shot) passes and the FILM-QA pass is done. The
  reason faults were missed: frames were judged on contact sheets (2 a second, 320 px) and on the high tier only — a flicker
  lives between two frames at a pixel's size, and a broken lower tier only shows on that tier.
- **Films look sharp**: the soft look of a CPU render is the engine's to fix (render size, sharpening, no haze), not an
  excuse ("영상은 좀 뿌옇다").

## Motion

- **Giants move in films** — standing machines in a trailer read as dead ("왜 가만히 있어? 움직이고 있음 더 좋겠어").
- **Feet never snap**: no jump in a foot's angle or speed between two frames ("발 부분이 전반적으로 뚝뚝 움직여
  휙휙"). `gym.mjs` fails a foot that turns more than 15° in one frame at 24 fps (`footTurn`).
- **The giants notice the walker**: a slow glance while walking, a moment of being seen ("걷다가 쓰윽 본다던지").

## Play

- **It plays like a game**: a console-style HUD, keyboard shortcuts, and a prompt when something can be used, shown as
  one comes near ("가까이가면 인터렉션할수 있다는거 알려주고"). Touch gets the same.
- **Interactions with the giants**: the biggest one lets down a lift (or a ladder) the walker rides up ("엘레베이터나
  사다리가 내려와서 내가 올라타거나"). What carries the walker has to fit what it passes through: the cage comes up
  through a real hatch and stops flush with the deck ("구멍이 … 엘베가 딱 거기에 맞아야").
- **Controls like a mobile MMO, on the ground and in the air** (2026-12-05, from a phone: "비행조작이 있는 모바일 mmo처럼
  조작방식을 바꿔죠 … 땅에서도 다니고 하늘로도 다니는", "캐릭터도 둘러보고 싶은데 일반적인 mmo 게임처럼", "내 정면도 보고 …
  아래에서도 보고 위에서도보고", "카메라 시점 변경하는 버튼 넣어주고", "자유롭게 비행을 다니고 싶은데 어떻게 해야되는지 모르겠네"):
  behind and above, the camera circles the body freely (its front, from below, from above); the stick moves where the camera
  looks and the body turns to it; JUMP, and JUMP again in the air, takes off; flying goes where the camera looks (look up to
  climb, down to dive), ▲ beats, ▼ dives, FOLD drops; a VIEW button and a LAMP button on the screen. The body's lamp follows
  the camera up and down, not only round ("위아래는 조명이 안따라오네").
- **A cut has a reason**: a shot never ends on the walker bumping a wall before the next scene ("벽에 부딪히고
  다음씬넘어가는건 뭐야 의도가머야").

## Asked for next (2026-11-28)

- **A giant machine in the sky**, a balloon-like airship inside a cloud: faint through the haze in clear weather; in a
  storm the lightning around it lights it up from inside the cloud, so you feel something huge is in there ("오~ 안에
  뭔가 있네 거대한게"). The walker can fly to it and board it.
- **Wings for the walker**: they snap open ("촤락") on a double tap of Space (the owner's choice, 2026-11-28; a pad's A twice, touch the jump button twice) and it flies freely. They
  must read as **real mechanical feathers** — every vane swaying naturally in the wind, rising and falling as it
  glides, and a true wingbeat when it is steered or climbs; build them with the utmost care (code, Blender, Varco —
  whatever makes the feathers best). The wings' skeleton, numbers and ways stay code (gym and check read them).
- **A film for YouTube, not X**: no time limit — as long as it takes for the project to show at its best ("시간
  고려하지말고 충분히 이 프로젝트가 잘나오도록").

## Films for social media

- **Silent MP4, high quality, 2:00–2:20 for X** (X's limit is 2:20 and 512 MB; the same file goes to Threads and
  Facebook): `node scripts/cut.mjs <realm> --ranges <cut.json>`. Phone-watchable first ("휴대폰에서 볼만하면됨").
- **The title card only at the end**, not at the start ("타이틀카드 끝에도 나오잖아 처음은 빼자"); the owner's
  address on every frame (people repost others' work as their own): **`github.com/jungrok5`, the account alone, never a
  repository** (2026-12-24, "앞으로 영상에 박히는 주소는 레포는 뺀 깃헙 jungrok5 까지만"; this line still said "the repository's address"
  and THE FIFTH was first made with it, 2026-12-25; `trailer.mjs` now stops on any other address); © and no-reuse line on the card (MEDIA-LICENSE.md).
- **Show the range of what was made**: morning mist to night, weathers, far giants passing, a camera that flies with a
  bird and comes down to the walker, like a game's trailer ("영화연출 트레일러 영상들처럼 게임소개하듯").
- **No composition twice; everything made, once, at its best** (2026-12-05, on the 3:26 YouTube cut: "비슷한 구성을 두번
  반복해서 늘린것 같아보여. 비슷한구도와 그런게 너무 많아", then "만들어진것들을 최대한 다양하게 잘 보여주도록 구성해줘"). A
  film is written as a scenario first (`examples/<realm>/SCENARIO.md`): every machine kind, place, weather and light,
  camera and engine feature the realm has gets one shot that shows it best, and a kind of shot is used once — one golden
  hour, one boarding of a giant by lift and one landing on a deck, one low shot through grass, one walker-beside-a-machine.
  The clock in the film only runs forward (a second golden hour after dusk read as the day played twice). Show the owner the
  shot list with stills (an artifact) before the long render; long is fine for YouTube when nothing repeats.
- **Three kinds of film for a game** (2027-01-01; sent by the owner through another session, and confirmed here: "내가 전달한거야"):
  upright 1080×1920, 20–35 s, three of them — the strongest moment / the hands on it / what the code does, one thing a film; wide 1920×1080, 45–60 s, one
  ("The fifth"); wide, 3–5 min, one ("The long day"). In all of them something large moves within the first second; no loading, menu, title or empty
  background to open on; they are understood without sound. An upright film is filmed upright, never cut out of a wide one; nothing that
  matters stands in its lowest fifth or its right 15 % (a phone app's buttons), so its address is small at the top left.
  Where each goes (2027-01-03, sent by the owner's other session): the 45–60 s film, the same file, to X, Threads, Facebook and LinkedIn; the 3–5 min one to
  YouTube and the site; the upright three to YouTube Shorts only. This replaces the 2:00–2:20 length above for new films; Machine Wilds' own films, posted or
  scheduled, fit the rule and are not made again.
- **Post copy**: one text for every platform; current, not dated ("3d 세계라니 … 구닥다리"): research what is posted on
  X now, here and abroad, before writing; "made with AI" is the hook, not a technical breakdown.

## The repository's page and README

- **The page is the game, full screen** — the share link; README carries the words and pictures (sheets, rigs, stills)
  ("페이지에는 플레이되는 페이지만 전체화면으로"). A button to the owner's GitHub on the page.
- **No AI tone**: short, plain, technical terms are fine, no padding or explaining the obvious ("쓸데없는 설명 장황한
  설명은 빼줘"); run the owner's de-AI-tone skill (motion-skills / ai-design) over new copy.
- **Words that mislead are out**: "assets", not "scans", for what is downloaded ("애셋이라고 하는게맞지"); no "CC0" on
  the page where it reads as the page's own licence ("오해할만한데"); "made with AI", not "made by hand" ("직접만든이
  아니고 AI로 만든").
- **Its sources are listed** (Poly Haven; AnyMachine as a reference; the motion-skills skills it grew from).

- **The site lives at `wilds.num2323.com`** (2026-11-28, "클라우드플레어에 num2323.com 도메인 하위로 해당 페이지 연결해주고
  웹애널리틱스도 켜줘"): the same pattern as the owner's other sites — a DNS-only CNAME to `jungrok5.github.io` on Cloudflare,
  `docs/CNAME`, and Cloudflare Web Analytics (a beacon in the `--cdn` build). Links in README and posts use this address.
- **No development tool that costs a player speed in the public page** (2027-01-01; sent by the owner's other session, quoting the owner: "일반 유저들이 플레이할 때 성능 손해가 생기는
  개발용 기능에 한해서야. 방문자 통계나 릴리즈에도 있어도 괜찮은 것은 두도록 해"): no log of play written as one plays, no frame read back from the card. What sleeps until it is asked for may
  stay: the profiler (`?prof=1`), the `?diag=` ladder; so may Cloudflare Web Analytics (the last two also asked and answered here: "응 둘 다 남겨둬"). Looked at that day: nothing to take out.

## The portfolio

- The résumé entry is written for a game developer: what was built and how, its limits, how it was optimised, the
  result, and the AI-driven way it was made — with silent GIFs or MP4s like the other projects ("기술적으로 무엇을
  어떻게 구현했고 어떤한계점이있고 최적화를 어떻게했거 결과는 …").
- The page is scored against an AAA open-world game on `references/SCORECARD.md` and its lowest category is worked on until the
  total is 9.5; a score needs evidence and is not given by whoever made the change; what cannot be measured is said, not
  assumed (2026-12-21: "완전 AAA게임이 될수 있게 점수매겨서 9.5가 될때까지 개선해봐").
- The way this is done (an independent score, mending the weakest, scoring again) is kept as a tool other repositories can take:
  `tools/score-loop/`, with the method in its README. A change to how rounds are run goes in there in the same PR (2026-12-25: "지금 채점하고
  스스로평가하고 개선하는 방식을 다른 레포도 참고할수 있게 도구화하고 방법이 이 레포에 적혀있나?").

## Speed

- **Speed comes first, and the eye says what may be saved, not the pixel** (2027-01-03; sent by the owner's other session, quoting the owner: "브라우저에서 플레이하는데 성능이 나쁘면 인상이 뱔로야 …
  눈으로 봤을때 차이를 얼마나 느끼냐에따라 최적화를 해 타협하지말라는건 성능을 낼수 있을때 의미가 있지 타협안하면서 성능도 안나오면 의미가 없어"). In this order:
  1. The goal: sixty frames a second on the owner's phone and computer at the heaviest moment; failing that, thirty that do not waver. Read the 95th percentile and the longest frame, not the mean.
  2. First the savings that leave the picture as it is, compared pixel for pixel (`scripts/same-picture.mjs`) on WebGL 2 and WebGPU.
  3. Short of the goal: savings the eye does not find. Before and after side by side, at real size, moving, seen by somebody who did not make the change and is not told which is new; kept if they cannot tell.
  4. Still short: the two pictures and the milliseconds go to the owner, who chooses.
  The eye always finds: an outline, trembling and glitter, stepped edges, things that pop in or out, a main effect gone. The page's own scale governor stays; a new work is made without one that moves while one plays.
  (Before this, 2026-12-22: "현존하는 모든 최적화 기법으로 최적화도 해줘 보이는것엔 영향없게 퀄리티는 유지하면서. webgl이 걸리적거리면 버려" — every step pixel for pixel. WebGL 2 may still be dropped if it stands in the way; so far it has not.)
