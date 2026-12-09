// Machine Wilds · where a film's sounds are: every shot of a cut stepped without drawing while an ear (scripts/sound/ear.js,
// the engine's own listener, kept out of the game: the owner, 2026-11-28, "사운드는 계속 별로다") reads the world from the
// camera — each foot of each machine as it comes down (the same clock time as its dust), their pumps, valves and calls,
// the faults' crackle, the strikes (heard later by their distance), the walker's feet, landings and wings, the lift — with
// its distance from the camera and its side; and, frame by frame, the loops (a giant near, the air past a flight, the
// winch, the sky machine's drone) and the weather.  scripts/score.py lays sounds on these (references/SOUND.md).
//   node scripts/sound-events.mjs <realm> --ranges <cut.json> --name youtube      → <realm>/out/<name>/sound-events.json
// Needs the built page (scripts/build.mjs) and the scans.  Nothing it writes is committed.
import { createRequire } from 'node:module'; import { pathToFileURL, fileURLToPath } from 'node:url'; import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'; import { join, resolve, dirname } from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const realm = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.'), name = opt('name', 'youtube'), rangesFile = opt('ranges'), here = dirname(fileURLToPath(import.meta.url));
if (!rangesFile) { console.error('usage: node scripts/sound-events.mjs <realm> --ranges <cut.json> [--name youtube]'); process.exit(1); }
const R2 = JSON.parse(readFileSync(resolve(rangesFile), 'utf8')), FPS = 24, PRE = 2.5, out = join(realm, 'out', name); mkdirSync(out, { recursive: true });
const ear = readFileSync(join(here, 'sound/ear.js'), 'utf8'), own = readFileSync(join(here, 'sound', realm.split('/').pop() + '-ear.js'), 'utf8').replace("LR.on('built', () => {", '(() => {').replace(/\}\);\s*$/, '})();');
const browser = await chromium.launch({ args: ['--allow-file-access-from-files', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] }), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(pathToFileURL(join(realm, 'index.html')).href + '?render=1&w=640&h=360&frames=2&hud=0&torch=1&q=low', { waitUntil: 'commit', timeout: 0 });
for (const t0 = Date.now(); ;) { const s = await page.evaluate(() => [window.READY === true, window.FAILED || null]); if (s[1]) throw new Error(s[1]); if (s[0]) break; if (Date.now() - t0 > 400000) throw new Error('never ready'); await new Promise((r) => setTimeout(r, 1000)); }
const INFO = await page.evaluate(() => window.realm.cine.info()), ORDER = Object.keys(R2), RANGE = Object.assign({}, INFO.range, R2);
await page.evaluate(() => { window.realm.filmStart(24); window.realm.LR.player.stopTour(); window.realm.LR.wx.set({ auto: false }); });
// the ear and the realm's own (the lift, the hall's roof) run in the page's scope: LR, THREE and V are the bundle's
page.on('console', (m) => { if (/realm ear/.test(m.text())) console.log(m.text()); });
await page.addScriptTag({ content: `{ const LR = window.realm.LR;\n${ear}\n}\n{ const LR = window.realm.LR, V = window.realm.V || {};      /* (the realm's V is the bundle's own: without it the hall's roof is left out, the lift is not) */\ntry { ${own} } catch (e) { console.log('realm ear: ' + e.message); } }` });
const shots = [];
for (const n of ORDER) { const t0 = Date.now();
  const r = await page.evaluate(([n, FPS, RG, PRE]) => { const LR = window.realm.LR, C = window.realm.cine, ear = LR.ear; ear.record(); C.begin(n, false); const [r0, r1] = RG;
    for (let k = 0; k < r1; k++) { const c0 = C.time(); C.tick(false); const tt = (k - r0) / FPS; ear.after(tt, (C.time() - c0) * FPS, tt >= -PRE - 0.05, -PRE); }
    const s = ear.stop(); return { frames: s.frames, events: s.events.map((e) => { const o = Object.assign({}, e); if (o.env) { o.envLen = o.env.length; o.envPeak = +Math.max(...o.env).toFixed(3); delete o.env; } return o; }) }; }, [n, FPS, RANGE[n], PRE]);
  const len = (RANGE[n][1] - RANGE[n][0]) / FPS, kinds = r.events.reduce((a, e) => ((a[e.kind] = (a[e.kind] || 0) + 1), a), {}), loops = {};
  for (const f of r.frames) for (const l of f.loops || []) loops[l.kind] = (loops[l.kind] || 0) + 1;
  shots.push({ name: n, len, frames: r.frames, events: r.events });
  console.log(`${n.padEnd(6)} ${len.toFixed(1).padStart(5)} s  ${JSON.stringify(kinds)}  loops ${JSON.stringify(loops)}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
let T = 0; for (const s of shots) { s.at = +T.toFixed(4); T += s.len; }
writeFileSync(join(out, 'sound-events.json'), JSON.stringify({ fps: FPS, len: T, shots }));
console.log(join(out, 'sound-events.json'), `${T.toFixed(1)} s`); await browser.close();
