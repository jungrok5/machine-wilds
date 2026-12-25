#!/usr/bin/env node
// The leaf cards a species is hung with, as painted (the photographed pieces stamped in), on grey, and how much of each card is covered: judge a spray
// here in half a minute, not in a wood.  A conifer's card over about 0.28 covered (a > 0.4) is lace or cloth on the tree at fifteen metres; the spruce hangs right at 0.19.
//   node scripts/leaf-cards.mjs <realm-dir> <species,…> <out.jpg>      (the page as last built)
import { open } from './render.mjs'; import { writeFileSync } from 'node:fs';
const names = (process.argv[3] || 'spruce').split(','), out = process.argv[4] || 'leaf-cards.jpg', { browser, page } = await open();
try {
  const r = await page.evaluate((names) => { const LR = window.realm.LR, A = LR.flora.atlas, C = A.CELL, cells = [], cover = {};
    for (const n of names) for (const c of LR.flora.defs[n].cells) cells.push([n, c]);
    const cv = document.createElement('canvas'); cv.width = C * cells.length; cv.height = C; const x = cv.getContext('2d'), im = x.createImageData(cv.width, C);
    cells.forEach(([n, c], k) => { const cx = (c % A.COLS) * C, cy = Math.floor(c / A.COLS) * C; let q = 0; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const s = ((cy + C - 1 - j) * A.W + cx + i) * 4, d = (j * cv.width + k * C + i) * 4, a = A.rawA[s + 3] / 255; q += a > 0.4 ? 1 : 0; for (let e = 0; e < 3; e++) im.data[d + e] = Math.min(255, A.rawA[s + e] * 1.5) * a + 150 * (1 - a); im.data[d + 3] = 255; } cover[n + ' ' + k] = +(q / C / C).toFixed(3); });
    x.putImageData(im, 0, 0); return { cell: C, cover, url: cv.toDataURL('image/jpeg', 0.9) }; }, names);
  writeFileSync(out, Buffer.from(r.url.split(',')[1], 'base64')); console.log(JSON.stringify({ cell: r.cell, cover: r.cover }), out);
} finally { await browser.close(); }
