// machine-wilds · film-audit.mjs — before a preview or a film goes to the owner: a second of every shot drawn at the film's
// size and audited for flicker (scripts/frame-audit.py, references/FILM-QA.md).  What a contact sheet cannot show.
//   node scripts/film-audit.mjs <realm-dir> [--shots N1,WS] [--frames 24] [--size 1440x810] [--groups 2] [--name audit] [--q q=medium] [--webgpu]
// For each shot (all of the realm's film order if --shots is not given) it draws --frames frames in a row from the middle of
// the shot, --groups browsers at once, then audits them; out/<name>/audit/<shot>-flicker.jpg marks what flickers, with
// 100 % crops; then each shot's first 5 frames into out/<name>-cut/, checked for a smeared cut-in.  Exits 1 if any shot fails.  It builds the page first; nothing it writes is committed (out/ is ignored).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), skill = resolve(here, '..');
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d; };
const realm = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.'), N = +opt('frames', 24), size = opt('size', '1440x810'), groups = +opt('groups', 2), name = opt('name', 'audit');
const pass = [].concat(opt('q') ? ['--q', opt('q')] : [], args.includes('--webgpu') ? ['--webgpu'] : []);      // the tier and the backend, handed to trailer.mjs
const run = (cmd, a, o = {}) => { const r = spawnSync(cmd, a, { stdio: 'inherit', cwd: o.cwd || skill }); if (r.status) { console.error(`${cmd} ${a.join(' ')} failed`); process.exit(1); } };
run('node', [join(skill, 'scripts/build.mjs'), realm]);
// the shots and their lengths, from the page (trailer.mjs --dry writes them)
const dry = spawnSync('node', ['trailer.mjs', '.', '--dry', '--out', name], { cwd: realm, encoding: 'utf8', maxBuffer: 64 << 20 });
if (dry.status) { process.stderr.write(dry.stderr || ''); process.exit(1); }
const cut = JSON.parse(readFileSync(join(realm, 'out', name, 'cut.json'), 'utf8'));
const want = opt('shots') ? opt('shots').split(',') : cut.order;
const ranges = {}; for (const n of want) { const r = cut.range[n]; if (!r) { console.error('no shot ' + n); process.exit(1); } const len = r[1] - r[0], a = r[0] + Math.max(0, Math.floor((len - N) / 2)); ranges[n] = [a, Math.min(r[1], a + N)]; }
// trailer.mjs goes on where a folder was left: with an earlier build's frames still in it, those were what was audited, and passed (2026-12-24).  Every audit draws its own
for (const n of want) for (const d of [name, name + '-cut']) rmSync(join(realm, 'out', d, n), { recursive: true, force: true });
mkdirSync(join(realm, 'out', name), { recursive: true }); const rel = join('out', name + '-ranges.json'); writeFileSync(join(realm, rel), JSON.stringify(ranges));
const lists = Array.from({ length: groups }, () => []); want.forEach((n, i) => lists[i % groups].push(n));
await Promise.all(lists.filter((l) => l.length).map((l) => new Promise((done) => { const p = spawn('node', ['trailer.mjs', '.', '--ranges', rel, '--out', name, '--size', size, '--only', l.join(','), ...pass], { cwd: realm, stdio: 'ignore' }); p.on('close', done); })));
const r = spawnSync('python3', [join(skill, 'scripts/frame-audit.py'), ...want.map((n) => join(realm, 'out', name, n)), '--out', join(realm, 'out', name, 'audit')], { stdio: 'inherit' });
// and every shot's cut-in: its first 5 frames, the first of which must follow on from the next (frame-audit.py --cut; a smeared
// first frame is one frame — the middle of a shot never shows it, and a person sees it as a jolt at every cut)
const cn = name + '-cut', cr = {}; for (const n of want) cr[n] = [cut.range[n][0], Math.min(cut.range[n][1], cut.range[n][0] + 5)];
const crel = join('out', cn + '-ranges.json'); mkdirSync(join(realm, 'out', cn), { recursive: true }); writeFileSync(join(realm, crel), JSON.stringify(cr));
await Promise.all(lists.filter((l) => l.length).map((l) => new Promise((done) => { const p = spawn('node', ['trailer.mjs', '.', '--ranges', crel, '--out', cn, '--size', size, '--only', l.join(','), ...pass], { cwd: realm, stdio: 'ignore' }); p.on('close', done); })));
const rc = spawnSync('python3', [join(skill, 'scripts/frame-audit.py'), '--cut', ...want.map((n) => join(realm, 'out', cn, n))], { stdio: 'inherit' });
process.exit(r.status || rc.status ? 1 : 0);
