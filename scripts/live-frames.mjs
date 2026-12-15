#!/usr/bin/env node
// machine-wilds · live-frames.mjs — consecutive frames as the live page draws them (not a still or a film): the passes that
// spread their work over frames live (the cloud bank's light cache, a slice a frame; temporal histories) only run then, so a
// flicker they make can only be seen here.  Frames go to <out>/f_00000.jpg … for scripts/frame-audit.py.
//   node scripts/live-frames.mjs <realm-dir> --shot "cam=0,0,180,30,150;tod=14" [--frames 24] [--warm 40] [--out <dir>] [--q "q=ultra"] [--size 1280x720]
// The clock steps 1/60 s a frame; --warm frames are drawn first (and dropped) so the histories have settled.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { open, parseShot } from './render.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const o = parseShot(opt('shot', 'cam=0,0,0,0')), N = +opt('frames', 24), warm = +opt('warm', 40), out = resolve(opt('out', 'out/live'));
mkdirSync(out, { recursive: true });
const { browser, page } = await open();
try {
  await page.evaluate(([o, warm]) => { const LR = window.realm.LR; LR.RENDER = false; window.realm.shot(Object.assign({}, o, { frames: warm })); }, [o, warm]);
  for (let i = 0; i < N; i++) {
    const url = await page.evaluate(() => { window.realm.shot({ frames: 1, keep: 1 }); return window.realm.canvas.toDataURL('image/jpeg', 0.95); });
    writeFileSync(join(out, 'f_' + String(i).padStart(5, '0') + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  }
  console.log(out, N, 'frames');
} finally { await browser.close(); }
