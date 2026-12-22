// machine-wilds · same-picture.mjs — do two builds of a realm draw the same pictures?  For a change that is meant to be seen by no
// one (speed, memory): each shot as a still, then the eye turned and walked live from there, frame by frame, the way the page
// runs between two shadow updates.  Both builds are stepped by the same clock, so what differs is the change.
//   node scripts/same-picture.mjs <realm before> <realm after> [--shots "cam=…;tod=…|…"] [--frames 8] [--size 640x360] [--q "…"] [--webgpu] [--out dir]
// Prints for every picture the mean difference (of 255), the share of pixels off by more than 8 and by more than 32, and writes
// before / after / difference × 8 side by side for the ones that fail.  Fails over 1 ‰ of pixels off by more than 32.
import { spawn } from 'node:child_process'; import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; }, one = opt('one', ''), DEF = 'cam=-57,38,-38,8;tod=14;wx=clear|cam=9,122.4,88,6;tod=18.6;wx=clear|cam=61,-7,205,8;tod=22;wx=rain';
const [w, h] = opt('size', '640x360').split('x').map(Number), out = resolve(opt('out', 'out/same')), steps = 5;
if (one) {   // (one build: every picture as raw RGBA in one file)
  if (!args.includes('--size')) process.argv.push('--size', w + 'x' + h);
  const { open, parseShot } = await import('./render.mjs'), { browser, page } = await open(), all = [];
  const get = (o, live, turn) => page.evaluate(async ([o, live, turn]) => { const LR = window.realm.LR, c = window.realm.canvas; LR.RENDER = !live; if (turn) { const cam = LR.cam; cam.rotation.y -= turn; cam.position.x += 0.07; } window.realm.shot(o); const u = c.toDataURL('image/png'), im = new Image(); im.src = u; await im.decode();
    const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, k.width, k.height).data; let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768)); return btoa(s); }, [o, live, turn]);
  for (const s of opt('shots', DEF).split('|')) { const o = parseShot(s); all.push(await get(Object.assign({ frames: +opt('frames', 8) }, o), false, 0)); await get(Object.assign({}, o, { frames: 6 }), true, 0); for (let i = 0; i < steps; i++) all.push(await get({ frames: 1, keep: 1 }, true, [0.02, 0.05, 0.12, 0.3, 0.02][i])); }
  writeFileSync(one, Buffer.concat(all.map((b) => Buffer.from(b, 'base64')))); await browser.close(); process.exit(0);
}
mkdirSync(out, { recursive: true }); const pass = args.slice(2).filter((a, i, l) => a !== '--out' && l[i - 1] !== '--out'), me = fileURLToPath(import.meta.url);
const kids = []; process.on('exit', () => { for (const p of kids) if (p.exitCode === null) p.kill(); }); for (const g of ['SIGINT', 'SIGTERM']) process.on(g, () => { for (const p of kids) p.kill(g); process.exit(1); });      /* (stopped, it does not leave its browsers behind) */
const run = (d, f) => new Promise((ok, no) => { const p = spawn('node', [me, resolve(d), resolve(d), ...pass, '--one', f], { stdio: ['ignore', 'inherit', 'inherit'] }); kids.push(p); p.on('exit', (c) => (c ? no(new Error(d + ' did not draw')) : ok())); });
const fa = join(out, 'before.bin'), fb = join(out, 'after.bin'); if (args.includes('--again')) await run(args[1], fb); else await Promise.all([run(args[0], fa), run(args[1], fb)]);      /* (--again: the first build's pictures are kept from the last run) */
const A = readFileSync(fa), Bf = readFileSync(fb), n = w * h, sz = n * 4, names = opt('shots', DEF).split('|').flatMap((s) => [s + ' · still', ...Array.from({ length: steps }, (_, i) => s + ' · live, turning ' + (i + 1))]); let bad = 0;
if (A.length !== Bf.length) { console.log('FAIL the two drew different numbers of pictures'); process.exit(1); }
names.forEach((name, k) => { let sum = 0, o8 = 0, o32 = 0; const a = A.subarray(k * sz, (k + 1) * sz), b = Bf.subarray(k * sz, (k + 1) * sz); for (let i = 0; i < sz; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; if (d > 8) o8++; if (d > 32) o32++; }
  const fail = o32 / n > 0.001; if (fail) bad++; console.log(`${fail ? 'FAIL' : 'ok  '} mean ${(sum / n).toFixed(3)} · over 8: ${((1000 * o8) / n).toFixed(2)} ‰ · over 32: ${((1000 * o32) / n).toFixed(2)} ‰   ${name}`);
  if (fail || args.includes('--all')) { const p = Buffer.alloc(w * 3 * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const i = (y * w + x) * 4 + c, r = (y * w * 3 + x) * 3 + c; p[r] = a[i]; p[r + w * 3] = b[i]; p[r + w * 6] = Math.min(255, Math.abs(a[i] - b[i]) * 8); } writeFileSync(join(out, k + '.ppm'), Buffer.concat([Buffer.from(`P6\n${w * 3} ${h}\n255\n`), p])); } });
console.log(bad ? `same-picture: ${bad} of ${names.length} differ → ${out}` : `same-picture OK (${names.length})`); process.exit(bad ? 1 : 0);
