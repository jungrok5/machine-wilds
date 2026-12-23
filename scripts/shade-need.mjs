#!/usr/bin/env node
// How much more light each view asks for than the eye may open (lib/75_post.js adaptFS `need`): a frame that is shade all over
// reads 60 and more, a sunlit one 10-42. `uBlack.w` (lib/25_weather.js, `shadeat`) sits between the two.
//   node scripts/shade-need.mjs <realm-dir> --size 480x270 --no-build --q "q=medium" --shot "cam=…;tod=11;wx=clear" [--shot …]
// Prints [how far the eye is open, how much of the shade grade is on, the need] for each.
import { open, parseShot } from './render.mjs';

const args = process.argv.slice(2), shots = args.map((a, i) => (args[i - 1] === '--shot' ? a : null)).filter(Boolean);
const { browser, page } = await open();
try {
  for (const s of shots) {
    const r = await page.evaluate((o) => {
      const LR = window.realm.LR, R = LR.render; window.realm.shot(Object.assign({}, o, { frames: 3 }));
      const px = new Uint16Array(4), h = (x) => { const e = (x >> 10) & 31, m = x & 1023; return e ? 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24; };
      LR.gpu.renderer.readRenderTargetPixels(R.frame & 1 ? R.adaptA : R.adaptB, 0, 0, 1, 1, px); return [...px].slice(0, 3).map((v) => +h(v).toFixed(2));
    }, parseShot(s));
    console.log(s, JSON.stringify(r));
  }
} finally { await browser.close(); }
