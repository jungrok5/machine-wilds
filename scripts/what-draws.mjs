// machine-wilds · what-draws.mjs — which layer of the renderer makes a fault: one shot, then the same shot with one layer switched
// off at a time (LR.off), in one page, side by side with its name.  The picture whose fault is gone names the layer.
//   node scripts/what-draws.mjs <realm-dir> --shot "cam=…;tod=…;wx=…" --off shafts,bloom,gi,lens [--crop x,y,w,h (0..1)] [--size 800x450] [--sheet out/what.jpg]
// Build first.  LR.off is read by a layer each frame or when the page opens: one of the second kind shows no change here (use --q "off=…").
import { writeFileSync, mkdirSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!args.includes('--size')) process.argv.push('--size', '800x450');
const { open, parseShot, shoot } = await import('./render.mjs'), { browser, page } = await open();
const st = Object.assign({ frames: 8 }, parseShot(opt('shot', ''))), out = resolve(opt('sheet', join(args[0], 'out', 'what.jpg'))), crop = opt('crop', '0,0,1,1').split(',').map(Number), pics = [];
for (const k of ['', ...opt('off', 'shafts,bloom,gi,lens,taa').split(',')]) { await page.evaluate((k) => k && window.realm.LR.off.add(k), k); pics.push([k ? 'without ' + k : 'as it is', (await shoot(page, st, 'image/jpeg')).url]); await page.evaluate((k) => k && window.realm.LR.off.delete(k), k); console.log(pics[pics.length - 1][0]); }
const url = await page.evaluate(async ([pics, [cx, cy, cw, ch]]) => { const ims = []; for (const [n, u] of pics) { const i = new Image(); i.src = u; await i.decode(); ims.push([n, i]); } const W = 520, H = Math.round((W * ims[0][1].height * ch) / (ims[0][1].width * cw)), c = document.createElement('canvas'), n = Math.min(3, ims.length); c.width = W * n; c.height = (H + 20) * Math.ceil(ims.length / n); const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.font = '14px sans-serif';
  ims.forEach(([t, i], k) => { const x = (k % n) * W, y = Math.floor(k / n) * (H + 20); g.drawImage(i, i.width * cx, i.height * cy, i.width * cw, i.height * ch, x, y + 20, W, H); g.fillStyle = '#fff'; g.fillText(t, x + 6, y + 15); }); return c.toDataURL('image/jpeg', 0.9); }, [pics, crop]);
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); console.log(out); await browser.close();
