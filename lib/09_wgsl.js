// machine-wilds · 09_wgsl — the engine's GLSL ES 3.00 shaders, made readable for WebGPU.  Every program the engine has is
// written once, in GLSL; on WebGPU each pair (vertex + fragment, as three.js assembles it) is run through a small C
// preprocessor and rewritten into Vulkan-style GLSL 4.50 — loose uniforms gathered into one std140 block, each combined
// sampler split into a texture and a sampler, a location on every in and out (the vertex shader's outs decide the
// fragment shader's ins) — which naga (vendor/naga, compiled to WebAssembly) turns into WGSL.  What it returns also says
// where each uniform sits in the block, so the renderer can fill it.  Pure functions: the build's tests run it in node.
(() => {
  const E = typeof LR !== 'undefined' ? LR : (globalThis.LR = globalThis.LR || {});      // the engine's LR in the page; a fresh one in node

  // ── a C preprocessor, as much of one as GLSL needs ──────────────────────────────────
  const ID = /[A-Za-z_]\w*/y;
  const preprocess = (src, predefined = {}) => {
    const defs = new Map(Object.entries(predefined).map(([k, v]) => [k, { body: String(v) }]));
    const lines = src.replace(/\\\r?\n/g, ' ').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split('\n');
    const out = [], stack = [];                       // stack of { live, taken, parentLive }
    const live = () => stack.every((s) => s.live);
    const expand = (text, guard = new Set()) => {
      let r = '', i = 0;
      while (i < text.length) {
        const c = text[i];
        if (/[A-Za-z_]/.test(c) && (i === 0 || !/[\w.]/.test(text[i - 1]) || text[i - 1] === '.' && false)) {
          ID.lastIndex = i; const name = ID.exec(text)[0]; i += name.length;
          const d = defs.get(name);
          if (!d || guard.has(name)) { r += name; continue; }
          if (d.params) {
            let j = i; while (/\s/.test(text[j] || '')) j++;
            if (text[j] !== '(') { r += name; continue; }
            let depth = 0, k = j, args = [], cur = '';
            for (; k < text.length; k++) {
              const ch = text[k];
              if (ch === '(') { if (depth++ > 0) cur += ch; continue; }
              if (ch === ')') { if (--depth === 0) break; cur += ch; continue; }
              if (ch === ',' && depth === 1) { args.push(cur); cur = ''; continue; }
              cur += ch;
            }
            args.push(cur); i = k + 1;
            if (d.params.length === 0 && args.length === 1 && args[0].trim() === '') args = [];
            const ea = args.map((a) => expand(a.trim(), guard));
            let body = d.body.replace(/[A-Za-z_]\w*/g, (w) => { const p = d.params.indexOf(w); return p >= 0 ? ea[p] : w; });
            const g2 = new Set(guard); g2.add(name); r += expand(body, g2);
          } else { const g2 = new Set(guard); g2.add(name); r += expand(d.body, g2); }
          continue;
        }
        if (/[0-9.]/.test(c)) { let j = i; while (j < text.length && /[\w.]/.test(text[j])) j++; r += text.slice(i, j); i = j; continue; }
        if (c === '/' && text[i + 1] === '/') { r += text.slice(i); break; }
        r += c; i++;
      }
      return r;
    };
    const evalIf = (expr) => {
      expr = expr.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (m, a, b) => (defs.has(a || b) ? ' 1 ' : ' 0 '));
      expr = expand(expr).replace(/\/\/.*$/, '').replace(/[A-Za-z_]\w*/g, '0').replace(/(\d+(\.\d+)?)[uUfF]\b/g, '$1');
      // eslint-disable-next-line no-new-func
      try { return !!Function(`return (${expr || 0});`)(); } catch (e) { throw new Error('#if ' + expr); }
    };
    for (const raw0 of lines) {
      const raw = raw0.replace(/\/\/.*$/, '');
      const m = raw.match(/^\s*#\s*(\w+)\s*(.*)$/);
      if (m) {
        const [, dir, rest] = m;
        if (dir === 'ifdef' || dir === 'ifndef') { const on = defs.has(rest.trim().split(/\s/)[0]) === (dir === 'ifdef'); stack.push({ live: live() && on, taken: on, outer: live() }); out.push(''); continue; }
        if (dir === 'if') { const on = live() ? evalIf(rest) : false; stack.push({ live: live() && on, taken: on, outer: live() }); out.push(''); continue; }
        if (dir === 'elif') { const s = stack[stack.length - 1]; if (s.taken || !s.outer) s.live = false; else { s.live = evalIf(rest); s.taken = s.live; } out.push(''); continue; }
        if (dir === 'else') { const s = stack[stack.length - 1]; s.live = s.outer && !s.taken; s.taken = true; out.push(''); continue; }
        if (dir === 'endif') { stack.pop(); out.push(''); continue; }
        if (!live()) { out.push(''); continue; }
        if (dir === 'define') {
          const dm = rest.match(/^(\w+)(\(([^)]*)\))?\s*(.*)$/);
          const params = dm[2] !== undefined ? dm[3].split(',').map((s) => s.trim()).filter(Boolean) : null;
          defs.set(dm[1], { params, body: dm[4].replace(/\/\/.*$/, '').trim() }); out.push(''); continue;
        }
        if (dir === 'undef') { defs.delete(rest.trim()); out.push(''); continue; }
        if (dir === 'version' || dir === 'extension' || dir === 'pragma') { out.push(''); continue; }
        out.push(''); continue;
      }
      out.push(live() ? expand(raw.replace(/\/\/.*$/, '')) : '');
    }
    return out.join('\n');
  };

  // ── splitting the top level into statements ─────────────────────────────────────────
  // returns [{ text, start, end, top }] — top: a declaration at brace depth 0 that ends in ';'
  const topStatements = (s) => {
    const res = []; let depth = 0, start = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '/' && s[i + 1] === '/') { const j = s.indexOf('\n', i); i = j < 0 ? s.length : j; continue; }
      if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) { res.push({ start, end: i + 1, top: false }); start = i + 1; } }
      else if (c === ';' && depth === 0) { res.push({ start, end: i + 1, top: true }); start = i + 1; }
    }
    if (start < s.length) res.push({ start, end: s.length, top: false });
    for (const r of res) r.text = s.slice(r.start, r.end);
    return res;
  };

  const SAMP = {
    sampler2D: ['texture2D', 'sampler', 'f32', '2d'], sampler2DShadow: ['texture2D', 'samplerShadow', 'depth', '2d'],
    sampler2DArray: ['texture2DArray', 'sampler', 'f32', '2d-array'], sampler3D: ['texture3D', 'sampler', 'f32', '3d'],
    samplerCube: ['textureCube', 'sampler', 'f32', 'cube'], isampler2D: ['itexture2D', 'sampler', 'sint', '2d'], usampler2D: ['utexture2D', 'sampler', 'uint', '2d'],
  };
  const STD140 = { float: [4, 4], int: [4, 4], uint: [4, 4], bool: [4, 4], vec2: [8, 8], ivec2: [8, 8], vec3: [16, 12], ivec3: [16, 12], vec4: [16, 16], ivec4: [16, 16], mat3: [16, 48], mat4: [16, 64], mat2: [16, 32] };

  // lay a list of { type, name, count } out by std140: offset of each, the block's size
  const layout140 = (members) => {
    let off = 0;
    for (const m of members) {
      const [al, sz] = STD140[m.type] || [16, 16];
      if (m.count) { const stride = Math.max(16, Math.ceil(sz / 16) * 16); off = Math.ceil(off / 16) * 16; m.offset = off; m.stride = stride; off += stride * m.count; off = Math.ceil(off / 16) * 16; }
      else { off = Math.ceil(off / al) * al; m.offset = off; off += sz; }
    }
    return Math.max(16, Math.ceil(off / 16) * 16);
  };

  // one shader stage → Vulkan GLSL.  io: for a fragment shader, the vertex stage's outs (name → location)
  const toVk = (src, stage, io = null, bindBase = 1, sharedBlock = null) => {
    let s = preprocess(src);
    s = s.replace(/\bprecision\s+\w+\s+\w+\s*;/g, '').replace(/\b(highp|mediump|lowp)\s+/g, '');
    const block = sharedBlock || [], tex = [], ins = [], outs = [];
    let b = bindBase;
    // a compute shader's storage images: layout(rgba16f) uniform writeonly image3D uOut; → a binding of their own
    const images = [];
    if (stage === 'comp') s = s.replace(/layout\s*\(\s*(rgba16f|rgba32f|r32f|rgba8|rg16f|r16f)\s*\)\s*uniform\s+((?:readonly|writeonly)\s+)?(image2D|image3D)\s+(\w+)\s*;/g, (m0, fmt, acc, ty, n) => {
      images.push({ name: n, fmt, dim: ty === 'image3D' ? '3d' : '2d', access: acc && /readonly/.test(acc) ? 'read-only' : acc && /writeonly/.test(acc) ? 'write-only' : 'read-write', binding: b });
      return `layout(set=0, binding=${b++}, ${fmt}) uniform ${acc || ''}${ty} ${n};`; });
    // and its storage buffers: layout(std430) buffer Drops { vec4 drop[]; }; → bound; the uniform named as the block holds a
    // buffer attribute (an InstancedBufferAttribute the draws read as vertices too)
    const buffers = [];
    if (stage === 'comp') s = s.replace(/layout\s*\(\s*std430\s*\)\s*((?:readonly|writeonly)\s+)?buffer\s+(\w+)\s*\{/g, (m0, acc, n) => {
      buffers.push({ name: n, binding: b, readonly: !!(acc && /readonly/.test(acc)) });
      return `layout(set=0, binding=${b++}, std430) ${acc || ''}buffer ${n} {`; });
    const parts = topStatements(s);
    let blockAt = -1, text = '';
    const declRe = /^(\s*)(?:layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*)?((?:flat|smooth|centroid)\s+)?(in|out|uniform)\s+(\w+)\s+([^;]+);\s*$/;
    for (const p of parts) {
      const m = p.top && p.text.match(declRe);
      if (!m) { text += p.text; continue; }
      const [, lead, loc, interp, q, type, namesRaw] = m;
      const names = namesRaw.split(',').map((x) => x.trim()).filter(Boolean);
      if (q === 'uniform') {
        if (SAMP[type]) {
          for (const n of names) { const [tt, st, sampleType, dim] = SAMP[type]; tex.push({ name: n, type, binding: b, sampleType, dim, compare: type === 'sampler2DShadow' });
            text += `${lead}layout(set=0, binding=${b}) uniform ${tt} ${n}_t; layout(set=0, binding=${b + 1}) uniform ${st} ${n}_s;`; b += 2; }
        } else {
          for (const n of names) { const am = n.match(/^(\w+)\s*(?:\[\s*(\d+)\s*\])?$/); if (!block.find((x) => x.name === am[1])) block.push({ type, name: am[1], count: am[2] ? +am[2] : 0 }); }
          if (blockAt < 0) { blockAt = text.length; }
          text += lead;
        }
        continue;
      }
      for (const n of names) {
        const am = n.match(/^(\w+)\s*(\[\s*\d+\s*\])?$/);
        const isInt = /^(int|uint|ivec|uvec)/.test(type);
        const flat = interp && /flat/.test(interp) || isInt ? 'flat ' : '';
        if (q === 'out' && stage === 'frag') { outs.push({ name: am[1], type, location: loc !== undefined ? +loc : outs.length }); text += `${lead}layout(location=${outs[outs.length - 1].location}) out ${type} ${n};`; continue; }
        if (q === 'out') { const l = outs.length; outs.push({ name: am[1], type, location: l, flat: !!flat }); text += `${lead}layout(location=${l}) ${flat}out ${type} ${n};`; continue; }
        if (stage === 'vert') { const l = ins.length; ins.push({ name: am[1], type, location: l }); text += `${lead}layout(location=${l}) in ${type} ${n};`; continue; }
        // a fragment input: the vertex shader's location; one the vertex shader does not write is a constant zero
        const v = io && io.get(am[1]);
        if (!v) { text += `${lead}const ${type} ${am[1]} = ${type}(0);`; continue; }
        ins.push({ name: am[1], type, location: v.location }); text += `${lead}layout(location=${v.location}) ${v.flat ? 'flat ' : ''}in ${type} ${n};`;
      }
    }
    // combined samplers: uses of a sampler uniform → sampler2D(t, s); a user function that takes one gets the pair
    for (const t of tex) text = text.replace(new RegExp(`\\b${t.name}\\b(?!_[ts]\\b)`, 'g'), `${t.type}(${t.name}_t, ${t.name}_s)`);
    const fnSamp = new Set();                       // functions that take a sampler: its parameter becomes a texture and a sampler
    const COMB = { texture2D: 'sampler2D', texture2DArray: 'sampler2DArray', texture3D: 'sampler3D' };
    const sigRe = /\b(\w+)\s+(\w+)\s*\(([^()]*\b(?:sampler2D|sampler2DShadow|sampler2DArray|sampler3D)\b[^()]*)\)\s*\{/g;
    let mm, built = '', last = 0;
    while ((mm = sigRe.exec(text))) {
      const [all, ret, fname, params] = mm; let d = 1, j = mm.index + all.length;
      for (; j < text.length && d > 0; j++) { if (text[j] === '{') d++; else if (text[j] === '}') d--; }
      let body = text.slice(mm.index + all.length, j - 1);
      const np = params.split(',').map((p) => {
        const pm = p.trim().match(/^(?:in\s+)?(sampler2D|sampler2DShadow|sampler2DArray|sampler3D)\s+(\w+)$/); if (!pm) return p;
        const [tt, st] = SAMP[pm[1]];
        body = body.replace(new RegExp(`\\b${pm[2]}\\b`, 'g'), `${pm[1]}(${pm[2]}_t, ${pm[2]}_s)`);
        return ` ${tt} ${pm[2]}_t, ${st} ${pm[2]}_s`;
      });
      fnSamp.add(fname);
      built += text.slice(last, mm.index) + `${ret} ${fname}(${np.join(',')}) {` + body + '}'; last = j; sigRe.lastIndex = j;
    }
    text = built + text.slice(last);
    if (fnSamp.size) {
      // calls: a combined argument in a sampler position becomes the pair
      text = text.replace(/\b(sampler2D|sampler2DShadow|sampler2DArray|sampler3D)\((\w+)_t, \2_s\)(?=\s*[,)])/g, (m, t, n, off, str) => {
        let d = 0, k = off - 1; for (; k >= 0; k--) { if (str[k] === ')') d++; else if (str[k] === '(') { if (d === 0) break; d--; } }
        const fm = str.slice(Math.max(0, k - 64), k).match(/(\w+)\s*$/);
        return fm && fnSamp.has(fm[1]) ? `${n}_t, ${n}_s` : m;
      });
    }
    // a vertex or compute shader cannot pick a mip level by screen derivatives: texture() there is level 0
    if (stage === 'vert' || stage === 'comp') {
      let r = '', i = 0; const re = /\btexture\s*\(/g; let m2;
      while ((m2 = re.exec(text))) {
        let d = 1, j = m2.index + m2[0].length;
        for (; j < text.length && d > 0; j++) { if (text[j] === '(') d++; else if (text[j] === ')') d--; }
        r += text.slice(i, m2.index) + 'textureLod(' + text.slice(m2.index + m2[0].length, j - 1) + ', 0.0)'; i = j; re.lastIndex = j;
      }
      text = r + text.slice(i);
    }
    // naga reads `a[i] += x` on an array as the array plus x: spell compound assignments to an element out
    text = text.replace(/(\b\w+\[[^\[\]]+\](?:\.[xyzwrgba]+)?)\s*([-+*\/])=\s*([^;]+);/g, '$1 = $1 $2 ($3);');
    // shared chunks that read the pixel's place (dither seeds) compile in a compute shader too: there it is a variable the
    // shader may set (froxels set it to the cell)
    if (stage === 'comp' && /\bgl_FragCoord\b/.test(text)) text = text.replace(/\bgl_FragCoord\b/g, 'wg_FragCoord');
    if (stage === 'comp' && /\bwg_FragCoord\b/.test(text)) text = 'vec4 wg_FragCoord = vec4(0.0);\n' + text;
    text = text.replace(/\bgl_InstanceID\b/g, 'int(gl_InstanceIndex)').replace(/\bgl_VertexID\b/g, 'int(gl_VertexIndex)');
    // the vertex stage ends as WebGL's would, then: y turned over (every target keeps WebGL's rows, bottom row first, so
    // texture coordinates, gl_FragCoord and viewports mean what they did; only the last copy to the canvas turns it back)
    // and depth from WebGL's −1…1 to WebGPU's 0…1
    if (stage === 'vert') text = text.replace(/\bvoid\s+main\s*\(\s*(?:void)?\s*\)/, 'void wg_main()') +
      '\nvoid main(){ wg_main(); gl_Position.y = -gl_Position.y; gl_Position.z = (gl_Position.z + gl_Position.w) * 0.5; }\n';
    let code = '#version 450\n' + text;
    return { code, block, tex, ins, outs, images, buffers, blockAt, nextBinding: b };
  };

  // a compute shader → Vulkan GLSL: its uniforms in a block at binding 0, its samplers as pairs, its storage images bound
  const compToVk = (cs) => {
    const block = [], c = toVk(cs, 'comp', null, 1, block), size = layout140(block);
    const decl = block.length ? 'layout(set=0, binding=0, std140) uniform UBlock { ' + block.map((m) => `${m.type} ${m.name}${m.count ? `[${m.count}]` : ''};`).join(' ') + ' };\n' : '';
    const code = block.length ? c.code.replace('#version 450\n', '#version 450\n' + decl) : c.code;
    const tex = c.tex.map((t) => ({ ...t, vert: false, frag: false, comp: true }));
    return { comp: code, block, blockSize: size, tex, images: c.images, buffers: c.buffers };
  };

  // a vertex + fragment pair → both in Vulkan GLSL, one uniform block shared by the two
  const pairToVk = (vs, fs) => {
    const block = [];
    const v = toVk(vs, 'vert', null, 1, block);
    const io = new Map(v.outs.map((o) => [o.name, o]));
    const f = toVk(fs, 'frag', io, v.nextBinding, block);
    // the two stages share binding numbers: a texture both use keeps the vertex stage's
    for (const t of f.tex) { const vt = v.tex.find((x) => x.name === t.name); if (vt) { f.code = f.code.replace(`binding=${t.binding}) uniform`, `binding=${vt.binding}) uniform`).replace(`binding=${t.binding + 1}) uniform`, `binding=${vt.binding + 1}) uniform`); t.binding = vt.binding; } }
    const size = layout140(block);
    const decl = block.length ? 'layout(set=0, binding=0, std140) uniform UBlock { ' + block.map((m) => `${m.type} ${m.name}${m.count ? `[${m.count}]` : ''};`).join(' ') + ' };\n' : '';
    const place = (r) => (r.blockAt >= 0 || block.length ? r.code.replace('#version 450\n', '#version 450\n' + decl) : r.code);
    // which stages read each texture (a binding is visible only there: each stage has its own limit of sixteen)
    const used = (code, n) => new RegExp(`\\b${n}_t\\b`).test(code.replace(/layout\(set=0[^;]*;/g, ''));
    const tex = [...v.tex, ...f.tex.filter((t) => !v.tex.find((x) => x.name === t.name))].map((t) => ({ ...t, vert: used(v.code, t.name), frag: used(f.code, t.name) }));
    return { vert: place(v), frag: place(f), block, blockSize: size, tex, attribs: v.ins, targets: f.outs };
  };

  E.wgsl = { preprocess, toVk, pairToVk, compToVk, layout140 };
  if (typeof module !== 'undefined') module.exports = E.wgsl;
})();
