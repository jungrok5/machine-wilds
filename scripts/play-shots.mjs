// machine-wilds · play-shots.mjs — pictures of the live game at chosen moments: a player's keys on a held clock, drawn only where asked
// (render.mjs draws a still or a film; what the player's own body, eye and HUD do in play is only seen here).
//   node scripts/play-shots.mjs <realm-dir> --do "LR.journey.reset(); P.place(3, 4, 90)" --keys "0:KeyR 0.1:-KeyR" --at 0.4,0.9,1.5 --out <dir>
//     [--size 960x540] [--q "q=medium&tod=14&wx=clear"] [--view third] [--probe "P.act && P.act.k"]
// --do runs once on foot at the start (LR and P are there), then a second goes by; --keys: seconds:code, a minus lets go; --probe: a value printed
// at each picture.  Writes <out>/p_<seconds>.jpg with the HUD in it.  Build first.
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { mkdirSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { pathToFileURL } from 'node:url'; import { clock } from './held-clock.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; }, [w, h] = opt('size', '960x540').split('x').map(Number), out = resolve(opt('out', join(args[0], 'out', 'play-shots'))); mkdirSync(out, { recursive: true });
const require = createRequire(import.meta.url); let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(join(execSync('npm root -g').toString().trim(), 'playwright'))); }
const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: w, height: h } }); let bad = 0;
p.on('pageerror', (e) => { bad = 1; console.log('error', String(e.stack || e).slice(0, 400)); });
try {
  await p.addInitScript(clock); await p.goto(pathToFileURL(resolve(args[0], 'index.html')).href + '?go=1&gpu=webgl&sound=0&warm=0&tour=0&dpr=1&' + opt('q', 'q=medium&tod=14&wx=clear'), { timeout: 200000 });
  await p.waitForFunction(() => window.READY === true || !!window.FAILED, null, { timeout: 200000 });
  await p.evaluate(async ([view, act]) => { await window.__hold(); const LR = window.LR = window.realm.LR, P = window.P = LR.player; window.draw = LR.render.draw; LR.render.draw = () => {}; P.enabled = true; P.setView(view); new Function('LR', 'P', act)(LR, P); step(1); }, [opt('view', 'third'), opt('do', '')]);
  const keys = opt('keys', '').split(/\s+/).filter(Boolean).map((k) => { const [t, c] = k.split(':'); return { t: +t, code: c.replace('-', ''), down: c[0] !== '-' }; }), at = opt('at', '0').split(',').map(Number); let t = 0;
  for (const s of at) { const v = await p.evaluate(([t, s, keys, probe]) => { const dt = 1 / 30; while (t < s - 1e-6) { for (const k of keys) if (k.t >= t - 1e-6 && k.t < t + dt - 1e-6) document.body.dispatchEvent(new KeyboardEvent(k.down ? 'keydown' : 'keyup', { code: k.code, bubbles: true })); LR.render.draw = s - t < dt * 3.5 ? draw : () => {}; step(dt, dt); t += dt; } LR.render.draw = () => {}; return [t, probe ? JSON.stringify(new Function('LR', 'P', `return (${probe})`)(LR, P)) : '']; }, [t, s, keys, opt('probe', '')]);
    t = v[0]; await p.screenshot({ path: join(out, `p_${s.toFixed(2)}.jpg`), type: 'jpeg', quality: 90, timeout: 180000 }); console.log(s.toFixed(2), v[1]); }
} finally { await b.close(); }
process.exit(bad);
