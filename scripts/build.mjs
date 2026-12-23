// machine-wilds · build.mjs — put three.js, the engine (lib/*.js) and a realm's sources (src/*.js) into one html file
// that reads its scans (assets/manifest.json, written by fetch-assets.mjs) from the assets/ folder beside it.
//   node <skill>/scripts/build.mjs [project-dir] [--cdn] [--out file.html]      → <project-dir>/index.html
// Every source is a plain script; they are joined in name order inside one module, so a later file sees the earlier ones.
// The page has no imports; its only requests are the scans.  Serve the folder (python3 -m http.server) — a browser
// will not read textures from file:// — or build with --cdn: then the page reads the same files from Poly Haven's
// server and index.html alone can be hosted (it must then show where the scans come from; the HUD's credit line does).
import { readFileSync, writeFileSync, readdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url)), skill = resolve(here, '..');
export function build(projectDir, { quiet = false, cdn = false, out: outFile = null } = {}) {
  const proj = resolve(projectDir || '.');
  const srcDir = join(proj, 'src');
  if (!existsSync(srcDir)) throw new Error(`no src/ in ${proj} — a realm is a folder with src/*.js (start one with new-realm.mjs)`);
  const js = (d) => readdirSync(d).filter((f) => f.endsWith('.js')).sort().map((f) => join(d, f));
  const skip = (process.env.LR_SKIP || '').split(',').filter(Boolean);   // LR_SKIP=85_audio leaves sources out while they are being written
  const files = [...js(join(skill, 'lib')), ...js(srcDir)].filter((f) => !skip.some((k) => basename(f).includes(k)));
  // three.js: one ES module that ends in export{a as B,…}; → an object, inside its own scope
  let three = readFileSync(join(skill, 'vendor', 'three.module.min.js'), 'utf8');
  const banner = (three.match(/^\/\*\*[\s\S]*?\*\//) || [''])[0];
  const m = three.match(/export\s*\{([^}]*)\}\s*;?\s*$/);
  if (!m) throw new Error('vendor/three.module.min.js: no trailing export list');
  const pairs = m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => { const [a, b] = s.split(/\s+as\s+/); return `${b || a}:${a}`; });
  three = `${banner}\nconst THREE=(()=>{${three.slice(0, m.index).replace(banner, '')}\nreturn{${pairs.join(',')}};})();`;
  // (a source that does not parse stops here, by its name and line: in the page it is one error in the console, and whatever waits for READY waits minutes)
  for (const f of files) try { new Script(`(async()=>{${readFileSync(f, 'utf8')}\n})`, { filename: f }); } catch (e) { throw new Error(`${basename(f)} does not parse: ${String(e.stack).split('\n').map((l) => l.slice(0, 200)).slice(0, 1).concat(e.message).join(' ')}`); }
  const parts = files.map((f) => `\n// ── ${f.startsWith(skill + '/lib') ? 'lib/' : 'src/'}${basename(f)} ──\n${readFileSync(f, 'utf8')}`);
  // meshoptimizer's simplifier (MIT, vendor/LICENSE-meshoptimizer.md): one self-contained script with its wasm inside — it makes the
  // lighter levels of detail of scanned objects when the page loads.  Its trailing export line is dropped.
  const mo = join(skill, 'vendor', 'meshopt_simplifier.js'), meshopt = existsSync(mo) ? readFileSync(mo, 'utf8').replace(/\nexport\s*\{\s*MeshoptSimplifier\s*\};?\s*$/, '\n') : '';
  // naga (the wgpu project's shader translator, MIT/Apache-2.0, built from tools/naga-wasm): the engine's GLSL → WGSL for WebGPU
  // (the site, built --cdn, keeps it in a file beside the page, fetched only by a page asked to draw with WebGPU: 920 KB the
  // WebGL visitor never loads; a page opened from disk cannot fetch beside itself, so a local build carries it inside)
  const nw = join(skill, 'vendor', 'naga.wasm'), naga = !existsSync(nw) ? 'const NAGA_WASM=null;' : cdn ? 'const NAGA_WASM="naga.wasm";' : `const NAGA_WASM=${JSON.stringify(readFileSync(nw).toString('base64'))};`;
  const body = three + '\n' + meshopt + '\n' + naga + '\n' + parts.join('\n');
  if (/<\/script/i.test(body)) throw new Error('a source contains "</script" — split the string');
  let shell = readFileSync(existsSync(join(proj, 'shell.html')) ? join(proj, 'shell.html') : join(skill, 'lib', 'shell.html'), 'utf8');
  const meta = existsSync(join(proj, 'realm.json')) ? JSON.parse(readFileSync(join(proj, 'realm.json'), 'utf8')) : {};
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  shell = shell.replace(/__TITLE__/g, esc(meta.title || basename(proj))).replace(/__SUB__/g, esc(meta.subtitle || '')).replace(/__LANG__/g, meta.lang || 'en').replace(/__BG__/g, meta.bg || '#0b0d10');
  // what a link to the page shows where it is shared: a description, and the picture and address if realm.json gives them
  const desc = meta.description || meta.subtitle || '';
  const head = [desc && `<meta name="description" content="${esc(desc)}">`, `<meta property="og:type" content="website">`, `<meta property="og:title" content="${esc(meta.title || basename(proj))}">`,
    desc && `<meta property="og:description" content="${esc(desc)}">`, meta.url && `<meta property="og:url" content="${esc(meta.url)}">`, meta.image && `<meta property="og:image" content="${esc(meta.image)}">`,
    `<meta name="twitter:card" content="${meta.image ? 'summary_large_image' : 'summary'}">`].filter(Boolean).join('\n');
  shell = shell.replace('__HEAD__', () => head);
  // the site (built --cdn) counts its visits with Cloudflare Web Analytics when realm.json names the site's token: no cookies,
  // nothing personal; a local build sends nothing
  if (cdn && meta.analytics) shell = shell.replace('</body>', () => `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${esc(meta.analytics)}"}'></script>\n</body>`);
  const assets = existsSync(join(proj, 'assets', 'manifest.json')) ? JSON.parse(readFileSync(join(proj, 'assets', 'manifest.json'), 'utf8')) : null;   // written by fetch-assets.mjs
  // the page reads its scans from assets/ beside it; with --cdn it reads the same files from Poly Haven's server instead
  if (assets) { assets.cdn = !!cdn; for (const t of Object.values(assets.textures || {})) { if (cdn) t.files = t.urls; delete t.urls; } for (const m of Object.values(assets.models || {})) { if (cdn) m.file = m.url; else delete m.inc; delete m.url; if (m.alpha) { if (m.alpha.diff) m.diff = cdn ? m.alpha.diff.url : m.alpha.diff.file; m.alpha = cdn ? m.alpha.url : m.alpha.file; } if (m.alphaBy) for (const k in m.alphaBy) m.alphaBy[k] = cdn ? m.alphaBy[k].url : m.alphaBy[k].file; else delete m.alphaBy; delete m.tris; }
    for (const a of Object.values(assets.atlases || {})) { if (cdn) a.files = a.urls; delete a.urls; }
    for (const s of Object.values(assets.sounds || {})) { if (cdn) s.file = s.url; delete s.url; } }
  const html = shell.replace('/*__REALM__*/', () => `const REALM_META=${JSON.stringify(meta)};\nconst REALM_ASSETS=${JSON.stringify(assets)};\n` + body);
  const out = outFile ? resolve(outFile) : join(proj, 'index.html');
  writeFileSync(out, html);
  if (cdn && existsSync(nw)) copyFileSync(nw, join(dirname(out), 'naga.wasm'));
  if (!quiet) console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB  (${files.length} sources)`);
  return out;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const av = process.argv.slice(2), oi = av.indexOf('--out');
  try { build(av[0] && !av[0].startsWith('--') ? av[0] : '.', { cdn: av.includes('--cdn'), out: oi > -1 ? av[oi + 1] : null }); } catch (e) { console.error('build failed:', e.message); process.exit(1); }
}
