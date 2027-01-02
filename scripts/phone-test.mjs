// machine-wilds · phone-test.mjs — a private test page that is simply played: it writes how each frame went on that very device into its own
// database, and nobody has to read numbers off a screen.  The public page carries none of this.
//   node scripts/phone-test.mjs [realm] [--out dir]     build it: dir/index.html (the menu), dir/game.html (the game + the recorder), dir/p (the scans, packed)
//   node scripts/phone-test.mjs --read runs.json …      a table of the plays that were written down
// It is published as a private Claude artifact that declares a database (references/PERF.md "Measured by playing").
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build } from './build.mjs';
const here = dirname(fileURLToPath(import.meta.url)), av = process.argv.slice(2), opt = (k, d) => { const i = av.indexOf('--' + k); return i > -1 ? av[i + 1] : d; };
if (av[0] === '--read') {
  const all = []; for (const f of av.slice(1)) { const t = readFileSync(f, 'utf8'); const add = (o) => { if (Array.isArray(o)) o.forEach(add); else if (o && o.rows && o.way) all.push(o); else if (o && typeof o === 'object') for (const v of Object.values(o)) if (v && typeof v === 'object') add(v); }; try { add(JSON.parse(t)); } catch (e) { for (const l of t.split('\n')) try { add(JSON.parse(l)); } catch (x) { /* not a record */ } } }
  const K = ['s', 'n', 'ms', 'p50', 'p95', 'max', 'work', 'work95', 'w', 'h', 'scale', 'calls', 'Mtris', 'x', 'z', 'up', 'tod', 'wx', 'tour', 'tier'];
  for (const d of all.sort((a, b) => (a.at < b.at ? -1 : 1))) {
    const R = d.rows.map((r) => Object.fromEntries(r.split(' ').map((v, i) => [K[i], isFinite(+v) ? +v : v]))), avg = (L, k) => { const n = L.reduce((a, r) => a + r.n, 0); return n ? L.reduce((a, r) => a + r.n * r[k], 0) / n : 0; }, part = (a, b) => R.filter((r) => r.s > a && r.s <= b), line = (t, L) => L.length && console.log(`  ${t.padEnd(12)} ${(1000 / avg(L, 'ms')).toFixed(1).padStart(5)} fps · ms: half ${avg(L, 'p50').toFixed(1)}, 95 % ${avg(L, 'p95').toFixed(1)}, longest ${Math.max(...L.map((r) => r.max))} · own work ${avg(L, 'work').toFixed(1)} (95 % ${avg(L, 'work95').toFixed(1)}) · ${L.at(-1).w}×${L.at(-1).h} (${L.at(-1).scale}) · ${avg(L, 'calls').toFixed(0)} calls · ${avg(L, 'Mtris').toFixed(2)} M`);
    console.log(`\n${d.at} ${d.way} · ${d.dev ? `${d.dev.webgpu ? 'WebGPU' : 'WebGL 2'} · ${d.dev.tier} · ${d.dev.gpu} · screen ${d.dev.screen.join(' ')} · ${d.dev.ua}` : 'never got ready'} · last note: ${d.why}`);
    if (d.load) console.log(`  the scans came in ${d.came ? `${d.came[0]} s, ${d.came[1]} MB` : "?"}; the world opened ${d.load.s} s later`);
    line('first 10 s', part(0, 10)); line('10–60 s', part(10, 60)); line('1–2 min', part(60, 120)); line('after 2 min', part(120, 1e9));
    const bad = R.filter((r) => r.s > 10).sort((a, b) => b.p95 - a.p95).slice(0, 5); for (const r of bad) console.log(`    slowest: ${r.s} s, 95 % ${r.p95} ms, longest ${r.max}, at ${r.x},${r.z} (${r.up} up), ${r.tod} h ${r.wx}, ${r.calls} calls, ${r.Mtris} M, scale ${r.scale}`);
    for (const c of d.costs || []) if (c.cpu) { const M = c.clock && Object.keys(c.ms).length ? c.ms : c.cpu, S = Object.values(M).reduce((a, x) => a + x, 0); console.log(`  ${M === c.ms ? 'graphics chip' : 'page side only'} ${S.toFixed(1)} ms of a ${c.frame} ms frame (${c.why}) at ${c.at} s, ${c.x},${c.z} (${c.up} up), ${c.tod} h, ${c.size.join(' ')}: ${Object.entries(M).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`); }
    for (const e of d.errs || []) console.log('  error: ' + e); }
  if (!all.length) console.log('no plays in there'); process.exit(0);
}
const realm = resolve(av[0] && !av[0].startsWith('--') ? av[0] : 'examples/iron-valley'), out = resolve(opt('out', join(realm, 'out', 'phone-test')));
if (existsSync(out)) { if (readdirSync(out).length && !existsSync(join(out, 'game.html'))) throw new Error(`${out} holds something else: give an empty folder`); rmSync(out, { recursive: true }); } mkdirSync(out, { recursive: true });
const game = join(out, 'game.html'); build(realm, { out: game, quiet: true });
const html = readFileSync(game, 'utf8'), id = createHash('sha1').update(html).digest('hex').slice(0, 8), at = html.indexOf('<script type="module">'); if (at < 0) throw new Error('no module in the page');
// the game's code waits in the page as text until the recorder has the scans (probe.js starts it)
writeFileSync(game, html.slice(0, at) + `<script>\n${readFileSync(join(here, 'phone-test', 'probe.js'), 'utf8')}</script>\n` + html.slice(at).replace('<script type="module">', '<script type="text/plain" id="game-code">'));
// the scans and the sounds in packs of about six megabytes: the menu reads them once and hands them to every way of drawing.  (Three
// hundred files at a private address would come again with each way tried.)  Left out: models only a computer is sent (--all keeps them).
// (each pack begins with a line of its own: one that began with a picture was taken for a picture with a wrong name)
const HEAD = Buffer.from('machine-wilds 1\n'), packs = [[HEAD]], index = {}; let size = HEAD.length; mkdirSync(join(out, 'p'));
const take = (d, p) => { for (const f of readdirSync(d).sort()) { const q = join(d, f), st = statSync(q); if (st.isDirectory()) { if (av.includes('--all') || f !== 'fir_sapling') take(q, p + f + '/'); } else if (/\.(jpg|png|webp|bin|gltf|glb|mp3|ogg|wav)$/.test(f)) { if (size > HEAD.length && size + st.size > 6e6) { packs.push([HEAD]); size = HEAD.length; } index[p + f] = [packs.length - 1, size, st.size]; packs.at(-1).push(readFileSync(q)); size += st.size; } } };
for (const d of ['assets', 'models']) if (existsSync(join(realm, d))) take(join(realm, d), d + '/');
packs.forEach((l, i) => writeFileSync(join(out, 'p', String(i).padStart(2, '0') + '.bin'), Buffer.concat(l)));
writeFileSync(join(out, 'index.html'), readFileSync(join(here, 'phone-test', 'shell.html'), 'utf8').replace('<script>', () => `<script>window.BUILD='${id}';window.PACKS=${JSON.stringify({ sizes: packs.map((l) => l.reduce((a, x) => a + x.length, 0)), index })}</script>\n<script>`));
const files = []; const walk = (d, p = '') => { for (const f of readdirSync(d)) { const q = join(d, f); if (statSync(q).isDirectory()) walk(q, p + f + '/'); else files.push([p + f, statSync(q).size]); } }; walk(out);
console.log(`${out}: build ${id}, ${files.length} files, ${(files.reduce((a, f) => a + f[1], 0) / 1e6).toFixed(1)} MB`);
