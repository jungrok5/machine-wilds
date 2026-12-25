#!/usr/bin/env node
// score-loop · score.mjs — the paperwork of scoring a piece of work, mending its weakest side and scoring it again (README.md beside this).
// No dependencies; copy the folder into any repository.
//   node score.mjs init   <score.json>                                       a sheet to fill in: the scale, the categories, how to look
//   node score.mjs brief  <score.json> --build <id> --dir <path> --out <dir>   prints the reviewer's brief (never the earlier scores, never the goal)
//   node score.mjs record <score.json> <round.json> [--maker <name>] [--date YYYY-MM-DD]   checks a round and adds it; refuses one without evidence
//   node score.mjs next   <score.json>                                       what to work on, and whether the loop has stopped rising
//   node score.mjs table  <score.json> [round]                               a round as a markdown table
import { readFileSync, writeFileSync, existsSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

export const FLAT = 0.2, NOISE = 1;      // means of three rounds this close: level.  One category moves this much between two reviewers of like builds: no news by itself
const say = (v) => (v === undefined || v === null ? '' : String(v).trim());
// a mean is cut, never rounded up: 9.46 is not 9.5
export const mean = (S, r) => { const c = S.categories.map((k) => r.scores[k.id] && r.scores[k.id].v).filter((v) => typeof v === 'number'); return c.length ? Math.floor((c.reduce((a, b) => a + b, 0) / c.length) * 100 + 1e-6) / 100 : null; };

export const START = { name: 'the piece', goal: 9.5, reference: { 10: 'a shipped piece of the first rank: name one', 5: 'solid independent work', 3: 'a tech demo' }, hidden: 'where earlier scores lie',
  look: ['the command that makes a still, and how long it takes', 'the command that makes consecutive frames as a user sees them'], cover: ['the start', 'the middle', 'the end'], taste: ['what the owner chose on purpose'],
  categories: [{ id: 'look', name: 'Look', ten: 'what 10 looks like, in words one can check', from: 'stills at full size' }, { id: 'sound', name: 'Sound', ten: 'every sound from where it is made', from: 'listening', cap: 9, capWhy: 'nobody has listened here' }], rounds: [] };

export const faultsOf = (S) => { const bad = [], ids = new Set(); if (!say(S.name)) bad.push('no name'); for (const k of ['10', '5', '3']) if (!say(S.reference && S.reference[k])) bad.push(`the scale has no ${k}`); if (!(S.categories || []).length) bad.push('no categories');
  for (const c of S.categories || []) { if (!say(c.id) || ids.has(c.id)) bad.push(`category id missing or twice: ${c.id}`); ids.add(c.id); for (const k of ['name', 'ten', 'from']) if (!say(c[k])) bad.push(`${c.id}: no "${k}"`); if (c.cap !== undefined && !say(c.capWhy)) bad.push(`${c.id}: capped without a reason`); } if (!Array.isArray(S.rounds)) bad.push('no list of rounds'); return bad; };

export const check = (S, r, maker) => { const bad = [], ids = new Set(S.categories.map((c) => c.id));
  if (!say(r.build)) bad.push('no build named'); if (!say(r.scorer)) bad.push('no scorer named'); else if (maker && say(r.scorer).toLowerCase() === maker.toLowerCase()) bad.push('the scorer is the maker');
  for (const id of Object.keys(r.scores || {})) if (!ids.has(id)) bad.push(`no such category: ${id}`);
  for (const c of S.categories) { const q = (r.scores || {})[c.id]; if (!q) { bad.push(`${c.id}: not scored (give "v": null and "why" if it was not judged)`); continue; } if (!say(q.why)) bad.push(`${c.id}: no reason why it is not 10`); if (q.v === null) continue;
    if (typeof q.v !== 'number' || q.v < 0 || q.v > 10) { bad.push(`${c.id}: ${q.v} is no score`); continue; } if (!say(q.evidence)) bad.push(`${c.id}: no evidence`); if (c.cap !== undefined && q.v > c.cap) bad.push(`${c.id}: ${q.v} is over its cap of ${c.cap} (${c.capWhy})`); }
  (r.faults || []).forEach((f, i) => { for (const k of ['what', 'where', 'evidence']) if (!say(f[k])) bad.push(`fault ${i + 1}: no "${k}"`); if (!ids.has(f.category)) bad.push(`fault ${i + 1}: category ${f.category}?`); }); if (!(r.faults || []).length) bad.push('no faults named: look again'); return bad; };

export const next = (S) => { const R = S.rounds, out = []; if (!R.length) return ['no round yet: write a brief first']; const r = R[R.length - 1], was = R[R.length - 2], m = R.map((q) => mean(S, q)), by = S.categories.filter((c) => r.scores[c.id] && typeof r.scores[c.id].v === 'number').sort((a, b) => r.scores[a.id].v - r.scores[b.id].v);
  out.push(`round ${R.length}: mean ${m[m.length - 1].toFixed(2)}${S.goal ? ` · goal ${S.goal}${m[m.length - 1] >= S.goal ? ', reached' : ''}` : ''} · all rounds ${m.map((v) => v.toFixed(2)).join(' ')}`); const un = S.categories.filter((c) => !by.includes(c)); if (un.length) out.push(`not judged: ${un.map((c) => c.name).join(', ')}`);
  out.push('lowest first:'); for (const c of by) { const q = r.scores[c.id], w = was && was.scores[c.id] && was.scores[c.id].v, d = typeof w === 'number' ? q.v - w : null; out.push(`  ${q.v.toFixed(1)}${q.p ? 'p' : ' '} ${c.name}${d ? ` (${d > 0 ? '+' : ''}${d.toFixed(1)}${Math.abs(d) <= NOISE ? ', may be another eye' : ''})` : ''} · ${q.why}`); }
  if ((r.faults || []).length) { out.push('its faults, the lowest categories first:'); const at = new Map(by.map((c, i) => [c.id, i])); r.faults.map((f, i) => ({ f, i })).sort((a, b) => (at.get(a.f.category) ?? 99) - (at.get(b.f.category) ?? 99) || a.i - b.i).forEach(({ f }) => out.push(`  [${f.category}] ${f.what} · ${f.where}`)); }
  const l = m.slice(-3); if (l.length === 3 && Math.max(...l) - Math.min(...l) <= FLAT + 1e-9) out.push(`LEVEL: the last three rounds lie within ${FLAT}. Mending the faults named holds the level and does not raise it: ask the reviewer what a full point in the two lowest would take, and make that.`);
  return out; };

export const table = (S, n) => { const r = S.rounds[n - 1]; if (!r) throw new Error('no round ' + n); return [`### ${r.date || ''} · round ${n} (${r.build}), by ${r.scorer}`, '', '| category | score | why not 10 |', '|---|---|---|', ...S.categories.map((c) => { const q = r.scores[c.id] || {}; return `| ${c.name} | ${typeof q.v === 'number' ? q.v.toFixed(1) + (q.p ? ' p' : '') : 'not judged'} | ${say(q.why)} |`; }), `| **mean** | **${mean(S, r).toFixed(2)}** | |`].join('\n'); };

export const brief = (S, o) => { const list = (a) => (a || []).map((s) => '- ' + s).join('\n') || '- (nothing noted)', v = { name: S.name, reference10: S.reference[10], reference5: S.reference[5], reference3: S.reference[3], build: o.build, dir: o.dir, out: o.out, hidden: S.hidden || 'ask before you open anything that looks like one', look: list(S.look), cover: list(S.cover), taste: list(S.taste),
    categories: S.categories.map((c) => `- ${c.id} · ${c.name}: 10 is "${c.ten}"; judged from ${c.from}${c.cap !== undefined ? `; at most ${c.cap}: ${c.capWhy}` : ''}`).join('\n') };
  const at = (s) => s.replace(/\{\{(build|dir|out)\}\}/g, (_, k) => v[k]); return readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'BRIEF.md'), 'utf8').replace(/\{\{(\w+)\}\}/g, (all, k) => { if (v[k] === undefined) throw new Error('the brief asks for ' + k); return at(v[k]); }); };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (k) => { const i = a.indexOf('--' + k); return i > -1 ? a[i + 1] : undefined; }, [cmd, file, extra] = a, stop = (...l) => { for (const q of l) console.error(q); process.exit(1); };
  const CMDS = ['init', 'brief', 'record', 'next', 'table']; if (!CMDS.includes(cmd) || !file) stop(...readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 8).map((l) => l.slice(3)));
  if (cmd === 'init') { if (existsSync(file)) stop(file + ' is there already'); writeFileSync(file, JSON.stringify(START, null, 1) + '\n'); console.log(file + ' · fill in the scale, the categories, how to look'); process.exit(0); }
  const S = JSON.parse(readFileSync(file, 'utf8')), wrong = faultsOf(S); if (wrong.length) stop('the sheet itself:', ...wrong.map((q) => '  ' + q));
  if (cmd === 'brief') { for (const k of ['build', 'dir', 'out']) if (!opt(k)) stop('--' + k + ' is missing'); console.log(brief(S, { build: opt('build'), dir: opt('dir'), out: opt('out') })); }
  if (cmd === 'next') console.log(next(S).join('\n'));
  if (cmd === 'table') console.log(table(S, +extra || S.rounds.length));
  if (cmd === 'record') { const r = JSON.parse(readFileSync(extra, 'utf8')), bad = check(S, r, opt('maker')); if (bad.length) stop('not recorded:', ...bad.map((q) => '  ' + q)); r.date = opt('date') || r.date || new Date().toISOString().slice(0, 10); S.rounds.push(r); writeFileSync(file, JSON.stringify(S, null, 1) + '\n'); console.log(next(S).join('\n')); }
}
