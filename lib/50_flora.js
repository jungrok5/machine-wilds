// machine-wilds · 50_flora — trees and bushes.  A species is a set of numbers (LR.flora.species); from them the page
// grows a branch skeleton per seeded variant, wraps it in bark tubes, hangs leaf cards on the twigs (the leaf sprays
// are painted in code into an atlas, with a twig layer that stays when the leaves fall), and makes three levels of
// detail: the full tree, a lighter one, and a billboard baked from the tree itself (colour + normal, summer and bare).
// Every frame each planted tree is tested against the view and handed to the level its distance asks for; neighbouring
// levels cross-dissolve.  Season, snow, rain and wind arrive as the shared weather uniforms.
{
  const T = THREE, U = LR.U, TAU = Math.PI * 2;
  const F = (LR.flora = { defs: {}, order: [], inst: [], farInst: [], variants: [], stats: {}, built: false });

  // ── species ─────────────────────────────────────────────────────────────────────────────────────────────────────
  // LR.flora.species(name, def) — see 51_flora_species.js for the stock ones and every field in use.
  F.defaults = {
    kind: 'broadleaf', variants: 2, seed: 1, height: [9, 12], bark: 'bark', evergreen: false,
    trunk: { len: 0.5, radius: 0.4, taper: 0.7, lean: 0.06, gnarl: 0.25, flare: 0.8, segs: 9 },
    levels: [{ count: [6, 7], from: 0.4, to: 1, angle: [45, 75], len: [0.8, 1.1], rad: 0.55, up: 0.2, gnarl: 0.5, taper: 0.8 }],
    crown: { r: 0.5, ry: 0.4, cy: 0.65 },
    leaf: { spray: 'ovate', size: [0.8, 1.2], perTwig: 5, from: 0.3, droop: 0.25, mode: 'tip', trans: 0.75, snow: 0.6,
      summer: ['#3f6a22', '#55802a', '#2f5519'], autumn: ['#c9a227', '#b8651c', '#8f3a1a'], twig: '#4a3f33' },
    wind: { trunk: 0.5, branch: 1, flutter: 1 }, collide: true, lod1: { keep: 0.5, grow: 1.45, levels: 1 },
  };
  F.species = (name, def) => {
    const D = F.defaults, d = Object.assign({}, D, def, { name });
    d.trunk = Object.assign({}, D.trunk, def.trunk); d.crown = Object.assign({}, D.crown, def.crown); d.leaf = Object.assign({}, D.leaf, def.leaf);
    d.wind = Object.assign({}, D.wind, def.wind); d.lod1 = Object.assign({}, D.lod1, def.lod1); d.levels = def.levels || D.levels;
    if (!(name in F.defs)) F.order.push(name); F.defs[name] = d; return d;
  };
  // one plant.  o: { scale, yaw, variant, hero }
  F.plant = (name, x, z, o = {}) => {
    const d = F.defs[name]; if (!d) throw new Error('unknown species "' + name + '" (have: ' + F.order.join(', ') + ')');
    const k = F.inst.length, h = LR.hash2(Math.round(x * 31) + k * 7, Math.round(z * 17) - k * 3);
    const i = { sp: name, x, z, y: o.y !== undefined ? o.y : LR.land.h(x, z) - 0.06, scale: o.scale || 1, yaw: o.yaw !== undefined ? o.yaw : h * TAU, variant: o.variant !== undefined ? o.variant % d.variants : Math.floor(LR.hash2(k * 13 + 5, Math.round(x * 7)) * d.variants), hero: !!o.hero, seed: LR.hash2(Math.round(z * 29) + 11, k * 5 + 1) };
    F.inst.push(i); return i;
  };
  const pick = (list, r) => { let tot = 0; for (const s of list) tot += s[1]; let v = r() * tot; for (const s of list) { v -= s[1]; if (v <= 0) return s[0]; } return list[list.length - 1][0]; };
  const okGround = (x, z, maxSlope = 0.3) => { const n = LR.land.normal(x, z, 1.2); if (1 - n[1] > maxSlope) return false; if (LR.land.h(x, z) < LR.land.waterY + 0.25) return false; return true; };
  // LR.flora.scatter({ species:[[name, weight],…] | (x,z)=>[[name, weight],…], density:(x,z)=>0..1, area:[x0,z0,x1,z1], spacing, seed, avoid:(x,z)=>bool, scale:[lo,hi], hero })
  // species as a function of the place: a wood grows in stands (a dark run of spruce, a lighter one of birch), not tree by tree
  F.scatter = (o) => {
    const r = LR.rng(o.seed || 7), sp = o.spacing || 7, [x0, z0, x1, z1] = o.area, sc = o.scale || [0.8, 1.25]; let n = 0;
    for (let z = z0; z < z1; z += sp) for (let x = x0; x < x1; x += sp) {
      const px = x + r() * sp * 0.9, pz = z + r() * sp * 0.9, u = r(), su = r(), yaw = r() * TAU, name = pick(typeof o.species === 'function' ? o.species(px, pz) : o.species, r), vv = r();
      const dn = o.density ? o.density(px, pz) : 1; if (u >= dn) continue;
      if (o.avoid && o.avoid(px, pz)) continue; if (!okGround(px, pz, o.maxSlope)) continue;
      F.plant(name, px, pz, { scale: LR.lerp(sc[0], sc[1], su), yaw, variant: Math.floor(vv * 8), hero: o.hero }); n++;
    }
    return n;
  };
  // far country: billboards only.  { density:(x,z)=>0..1, inner, outer, spacing, species:[[name, weight],…], seed, scale }
  F.far = (o) => {
    const r = LR.rng(o.seed || 23), sp = o.spacing || 14, R = o.outer, sc = o.scale || [1.0, 1.6]; let n = 0;
    const list0 = o.species || F.order.filter((s) => F.defs[s].kind !== 'bush').map((s) => [s, 1]);
    for (let z = -R; z < R; z += sp) for (let x = -R; x < R; x += sp) {
      const px = x + r() * sp, pz = z + r() * sp, u = r(), su = r(), name = pick(typeof list0 === 'function' ? list0(px, pz) : list0, r), vv = r(), sd = r(), fl = r();
      const d = Math.max(Math.abs(px), Math.abs(pz)), dr = LR.hyp(px, pz); if ((o.square ? d : dr) < o.inner || dr > R) continue;
      const dn = o.density ? o.density(px, pz) : 1; if (u >= dn) continue; if (!okGround(px, pz, 0.45)) continue;
      F.farInst.push({ sp: name, x: px, z: pz, y: LR.land.h(px, pz) - 0.3, scale: LR.lerp(sc[0], sc[1], su), variant: Math.floor(vv * 8), seed: sd, flip: fl < 0.5 ? -1 : 1 }); n++;
    }
    return n;
  };

  // ── small vector kit (plain arrays) ─────────────────────────────────────────────────────────────────────────────
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const vlen = (a) => LR.hyp(a[0], a[1], a[2]), norm = (a) => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const perp = (a) => norm(Math.abs(a[1]) < 0.9 ? cross(a, [0, 1, 0]) : cross(a, [1, 0, 0]));
  const hex = (c) => LR.rgb(c);
  const val = (v, r) => (Array.isArray(v) ? r.range(v[0], v[1]) : v);

  // ── the leaf atlas: sprays painted by a small software rasteriser, so every channel is exact ─────────────────────
  // A: rgb albedo (gamma 2), a coverage of leaves + twigs · B: r twig coverage, g leaf id, b leaf mask, a snow clumps
  const SHAPES = {
    ovate: (u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.85) * Math.sqrt(Math.max(0, 1 - Math.pow(u, 5))),
    oak: (u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 1.25)), 0.75) * (0.58 + 0.42 * Math.pow(Math.abs(Math.cos(u * Math.PI * 3.6 + 0.4)), 0.8)),
    birch: (u) => Math.pow(Math.min(1, u * 3.4), 0.8) * Math.pow(Math.max(0, 1 - u), 0.6) * 1.55 * (1 + 0.07 * Math.sin(u * 70)),
    lance: (u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.9)), 1.3),
  };
  const paintAtlas = (species, CELL) => {
    const COLS = 4, ROWS = 4, W = COLS * CELL, H = ROWS * CELL, A = new Float32Array(W * H * 4), B = new Float32Array(W * H * 4);
    let cx0 = 0, cy0 = 0;                                                        // current cell origin in pixels
    const px = (v) => v * CELL;
    const over = (i, c, cov) => { const a0 = A[i + 3], ao = cov + a0 * (1 - cov); if (ao < 1e-5) return; const k0 = (a0 * (1 - cov)) / ao, k1 = cov / ao; A[i] = A[i] * k0 + c[0] * k1; A[i + 1] = A[i + 1] * k0 + c[1] * k1; A[i + 2] = A[i + 2] * k0 + c[2] * k1; A[i + 3] = ao; };
    // a tapered line; kind 0 twig, 1 needle (counts as leaf)
    const line = (x0, y0, x1, y1, w0, w1, col, kind, id) => {
      x0 = px(x0); y0 = px(y0); x1 = px(x1); y1 = px(y1); w0 = Math.max(px(w0) * 0.5, 0.35); w1 = Math.max(px(w1) * 0.5, 0.3);
      const m = Math.max(w0, w1) + 1.5, ax = Math.max(1, Math.floor(Math.min(x0, x1) - m)), bx = Math.min(CELL - 2, Math.ceil(Math.max(x0, x1) + m)), ay = Math.max(1, Math.floor(Math.min(y0, y1) - m)), by = Math.min(CELL - 2, Math.ceil(Math.max(y0, y1) + m));
      const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6;
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        const t = LR.sat(((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / l2), d = LR.hyp(x + 0.5 - x0 - dx * t, y + 0.5 - y0 - dy * t), hw = w0 + (w1 - w0) * t;
        const cov = LR.sat(0.5 - (d - hw)); if (cov <= 0) continue; const i = ((cy0 + y) * W + cx0 + x) * 4;
        over(i, col, cov);
        if (kind === 0) { B[i] = Math.max(B[i], cov); B[i + 2] *= 1 - cov; } else { B[i + 2] = B[i + 2] + (1 - B[i + 2]) * cov; if (cov > 0.4) B[i + 1] = id; }
      }
    };
    // a leaf: base point, direction, length, half-width, outline
    const leaf = (bx_, by_, ang, len, wid, shape, col, id) => {
      const X = px(bx_), Y = px(by_), Lp = px(len), Wp = px(wid), c = Math.cos(ang), s = Math.sin(ang), m = Math.max(Lp, Wp) + 2;
      const mx = X + c * Lp * 0.5, my = Y + s * Lp * 0.5, ax = Math.max(1, Math.floor(mx - m * 0.75)), bx = Math.min(CELL - 2, Math.ceil(mx + m * 0.75)), ay = Math.max(1, Math.floor(my - m * 0.75)), by = Math.min(CELL - 2, Math.ceil(my + m * 0.75));
      const f = SHAPES[shape] || SHAPES.ovate;
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        const dx = x + 0.5 - X, dy = y + 0.5 - Y, u = (dx * c + dy * s) / Lp, v = (-dx * s + dy * c) / Wp; if (u < -0.03 || u > 1.03) continue;
        const w = f(LR.sat(u)), sd = (Math.abs(v) - w) * Wp, cov = LR.sat(0.5 - sd) * LR.sat((u + 0.01) * Lp + 0.5) * LR.sat((1.01 - u) * Lp + 0.5); if (cov <= 0) continue;
        const mid = 1 - LR.sat(Math.abs(v) / Math.max(w, 1e-3)), rib = LR.sm(1.6 / Wp + 0.05, 0, Math.abs(v)), sv = Math.pow(Math.abs(Math.sin((u * 7.5 - Math.abs(v) * 1.6) * Math.PI)), 8) * 0.12 * (1 - rib);
        const sh = (0.8 + 0.22 * Math.sqrt(mid)) * (v > 0 ? 1 : 0.88) * (0.84 + 0.2 * u) * (1 + rib * 0.22 + sv);
        const i = ((cy0 + y) * W + cx0 + x) * 4; over(i, [col[0] * sh, col[1] * sh, col[2] * sh], cov); B[i + 2] = B[i + 2] + (1 - B[i + 2]) * cov; if (cov > 0.4) B[i + 1] = id;
      }
    };
    // a photographed piece (LR.atlas.part): its base at (bx, by), pointing along ang, `len` long (cell units), its colour times tint.
    // mode 0: all of it is one leaf (id).  mode 1: a whole spray — what is brown is twig, what is green is leaf, in patches that fall together
    const smp = [0, 0, 0, 0];
    const stamp = (P, bx_, by_, ang, len, tint, id, mode, cut, wid) => {
      const X = px(bx_), Y = px(by_), Lp = px(len), Wp = cut ? px(wid) * 2.1 : Lp * (P.w / P.h), c = Math.cos(ang), s = Math.sin(ang), lod = Math.log2(Math.max(1, P.h / Lp)), hw = Wp / 2, pw = CELL / 14;
      const xs = [X - s * -hw, X + s * -hw, X + c * Lp - s * -hw, X + c * Lp + s * -hw], ys = [Y + c * -hw, Y - c * -hw, Y + s * Lp + c * -hw, Y + s * Lp - c * -hw];
      const ax = Math.max(1, Math.floor(Math.min(...xs) - 1)), bx = Math.min(CELL - 2, Math.ceil(Math.max(...xs) + 1)), ay = Math.max(1, Math.floor(Math.min(...ys) - 1)), by = Math.min(CELL - 2, Math.ceil(Math.max(...ys) + 1));
      if (mode === 0) { const off = Math.max(1, Math.round(CELL * 0.007)), ox = off, oy = -off * 2;                // the shade it throws on the leaves already there
        for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { const tx = x + ox, ty = y + oy; if (tx < 1 || ty < 1 || tx > CELL - 2 || ty > CELL - 2) continue;
          const dx = x + 0.5 - X, dy = y + 0.5 - Y, t = (dx * c + dy * s) / Lp, u = 0.5 + (-dx * s + dy * c) / Wp; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          let cv; if (cut) { const v = (u - 0.5) * 2.1; cv = LR.sat(0.5 - (Math.abs(v) - cut(t)) * (Wp / 2.1)); } else { LR.atlas.sample(P, u, t, lod + 1, smp); cv = Math.min(1, smp[3]); }
          if (cv > 0.05) { const j = ((cy0 + ty) * W + cx0 + tx) * 4, k = 1 - 0.42 * cv; A[j] *= k; A[j + 1] *= k; A[j + 2] *= k; } } }
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        const dx = x + 0.5 - X, dy = y + 0.5 - Y, t = (dx * c + dy * s) / Lp, u = 0.5 + (-dx * s + dy * c) / Wp; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        let cov, r0, g0, b0;
        if (cut) {                                                                // the photograph's blade (its stalk left out) seen through a generated outline
          const v = (u - 0.5) * 2.1, w = cut(t), sd = (Math.abs(v) - w) * (Wp / 2.1); cov = LR.sat(0.5 - sd) * LR.sat(t * Lp + 0.5) * LR.sat((1 - t) * Lp + 0.5); if (cov <= 0) continue;
          LR.atlas.sample(P, 0.5 + (u - 0.5) * 0.92, 0.16 + 0.8 * t, lod, smp);
          if (smp[3] > 0.3) { const k = 1 / smp[3]; r0 = smp[0] * k; g0 = smp[1] * k; b0 = smp[2] * k; } else { r0 = P.mean[0]; g0 = P.mean[1]; b0 = P.mean[2]; }
        } else { LR.atlas.sample(P, u, t, lod, smp); cov = Math.min(1, smp[3]); if (cov < 0.02) continue; const k = 1 / smp[3]; r0 = smp[0] * k; g0 = smp[1] * k; b0 = smp[2] * k; }
        const col = [r0 * r0 * tint[0], g0 * g0 * tint[1], b0 * b0 * tint[2]], i = ((cy0 + y) * W + cx0 + x) * 4;
        over(i, col, cov);
        if (mode === 1 && r0 > g0 * 1.02) { B[i] = Math.max(B[i], cov); B[i + 2] *= 1 - cov; }
        else { B[i + 2] = B[i + 2] + (1 - B[i + 2]) * cov; if (cov > 0.4) B[i + 1] = mode === 1 ? (((Math.floor(x / pw) * 73856093) ^ (Math.floor(y / pw) * 19349663)) >>> 0) % 997 / 997 : id; }
      }
    };
    // species.leaf.scan = { atlas: key, parts: [[u0, v0, u1, v1, turn], …], kind: 'leaves' | 'spray', size, own (0..1: how much of the photograph's own
    // hue is kept against the species' palette), gain } — used when that atlas is loaded (LR.atlas.load), else the painted spray
    const scanOf = (L) => { const sc = L.scan; if (!sc || !LR.atlas || !LR.atlas.has(sc.atlas)) return null; if (!sc._p) sc._p = sc.parts.map((q) => LR.atlas.part(sc.atlas, q)); return sc; };
    const tintFor = (P, c, own, g) => [0, 1, 2].map((k) => (own + ((1 - own) * c[k]) / Math.max(2e-3, P.mean[k] * P.mean[k])) * g);
    const leafCol = (pal, r) => { const a = pal[r.int(pal.length)], b = pal[r.int(pal.length)], t = r(), k = r.range(0.8, 1.12); return [LR.lerp(a[0], b[0], t) * k, LR.lerp(a[1], b[1], t) * k, LR.lerp(a[2], b[2], t) * k]; };
    const sprayBroad = (L, r) => {                                               // a leafy branchlet: an axis, side twigs, twiglets, small leaves all along
      const SC = scanOf(L), pal = L.summer.map(hex), tw = hex(L.twig), sh = L.spray, ll = (L.leafLen || 0.078) * (SC ? SC.size || 1.15 : 1), la = L.leafAspect || 0.3, fill = (L.leafFill === undefined ? 0.92 : L.leafFill) * (SC ? SC.fill || 0.72 : 1), leaves = [];
      const inside = (x, y) => x > 0.035 && x < 0.965 && y > 0.03 && y < 0.97;
      const twig = (x0, y0, ang, len, w0, depth, tone) => {
        const n = Math.max(2, Math.round(len / (L.leafStep || 0.042))); let x = x0, y = y0, a = ang; const bend = r.range(-0.3, 0.3); tone = tone || r.range(0.62, 1.28);
        for (let i = 0; i < n; i++) { const nx = x + Math.cos(a) * len / n, ny = y + Math.sin(a) * len / n; if (!inside(nx, ny)) break; line(x, y, nx, ny, w0 * (1 - i / n * 0.7), w0 * (1 - (i + 1) / n * 0.7), tw, 0, 0);
          for (const sd of [-1, 1]) if (r() < fill) leaves.push([x + (nx - x) * r(), y + (ny - y) * r(), a + sd * r.range(0.5, 1.15), ll * r.range(0.75, 1.2), tone * (0.8 + 0.3 * i / n)]);
          if (depth > 0 && i > 0 && r() < 0.5) twig(nx, ny, a + (r() < 0.5 ? -1 : 1) * r.range(0.6, 1.0), len * r.range(0.3, 0.45), w0 * 0.6, depth - 1, tone * r.range(0.85, 1.15));
          x = nx; y = ny; a += bend * 0.3 + r.range(-0.15, 0.15); }
        leaves.push([x, y, a + r.range(-0.3, 0.3), ll * r.range(0.9, 1.25), tone * 1.1]);
      };
      let x = 0.5, y = 0.03, a = Math.PI / 2 + r.range(-0.1, 0.1); const n = L.twigs || 9, mainLen = 0.68;
      for (let i = 0; i < n; i++) {
        const nx = x + Math.cos(a) * mainLen / n, ny = y + Math.sin(a) * mainLen / n, k = 1 - 0.42 * i / n; line(x, y, nx, ny, 0.017 * (1 - i / n * 0.6), 0.017 * (1 - (i + 1) / n * 0.6), tw, 0, 0);
        if (i > 0) { const sd = i % 2 ? 1 : -1; twig(nx, ny, a + sd * r.range(0.6, 1.0), r.range(0.26, 0.4) * k, 0.009, 1); if (r() < 0.7) twig(x + (nx - x) * 0.5, y + (ny - y) * 0.5, a - sd * r.range(0.65, 1.05), r.range(0.22, 0.36) * k, 0.008, 1); }
        x = nx; y = ny; a += r.range(-0.14, 0.14);
      }
      twig(x, y, a, 0.24, 0.01, 1); twig(x, y, a + r.range(0.5, 0.8), 0.18, 0.008, 0); twig(x, y, a - r.range(0.5, 0.8), 0.18, 0.008, 0);
      leaves.sort((p, q) => p[1] - q[1]);                                        // low ones first so the upper overlap them
      for (const l of leaves) { let len = Math.min(l[3], 0.3); for (let k = 0; k < 4 && !inside(l[0] + Math.cos(l[2]) * len, l[1] + Math.sin(l[2]) * len); k++) { l[2] = Math.atan2(0.5 - l[1], 0.5 - l[0]) + r.range(-0.8, 0.8); len *= 0.85; }
        const c = leafCol(pal, r), tn = l[4] || 1; c[0] *= tn; c[1] *= tn; c[2] *= tn; if (r() < 0.05) { c[0] *= 1.5; c[1] *= 1.15; }
        if (SC) { const P = SC._p[r.int(SC._p.length)]; stamp(P, l[0], l[1], l[2], len, tintFor(P, c, SC.own === undefined ? 0.35 : SC.own, SC.gain || 1), r(), 0, SC.cut ? SHAPES[SC.cut] : null, len * la); }
        else leaf(l[0], l[1], l[2], len, len * la * (L.leafTurn ? 1 - L.leafTurn * r() : 1), sh, L.leafTurn ? c.map((q) => q * r.range(0.62, 1.3)) : c, r()); }      /* leafTurn: leaves seen turned away from the eye are narrower, and each takes the light its own way */
    };
    const sprayNeedle = (L, r) => {                                              // a flat spruce branchlet: herringbone twigs, needles all along
      const pal = L.summer.map(hex), tw = hex(L.twig), nl = L.leafLen || 0.034, nw = L.needleWidth || 0.0065;
      const needles = (x0, y0, x1, y1, id, k) => { const len = LR.hyp(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), n = Math.max(2, Math.round(len / 0.011)); const c = leafCol(pal, r);
        for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const t = (i + r()) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, na = a + sd * r.range(0.75, 1.2), l = nl * k * r.range(0.8, 1.15); const sh = r.range(0.75, 1.15); line(x, y, x + Math.cos(na) * l, y + Math.sin(na) * l, nw, nw * 0.5, [c[0] * sh, c[1] * sh, c[2] * sh], 1, id); } };
      const x0 = 0.5, y0 = 0.02, y1 = 0.96, bend = r.range(-0.04, 0.04), steps = 12, segs = [];
      for (let i = 0; i < steps; i++) { const t0 = i / steps, t1 = (i + 1) / steps, xa = x0 + bend * Math.sin(t0 * 3), xb = x0 + bend * Math.sin(t1 * 3), ya = y0 + (y1 - y0) * t0, yb = y0 + (y1 - y0) * t1; line(xa, ya, xb, yb, 0.016 * (1 - t0 * 0.7), 0.016 * (1 - t1 * 0.7), tw, 0, 0); segs.push([xa, ya, xb, yb, t0]);
        if (i > 0) for (const sd of [-1, 1]) { const l = (0.43 * (1 - t0) + 0.07) * r.range(0.85, 1.1), a = Math.PI / 2 - sd * r.range(0.8, 1.02), ex = LR.clamp(xa + Math.cos(a) * l, 0.04, 0.96), ey = Math.min(0.96, ya + Math.sin(a) * l); line(xa, ya, ex, ey, 0.009, 0.004, tw, 0, 0); segs.push([xa, ya, ex, ey, t0]);
          if (l > 0.2) { const mx = (xa + ex) / 2, my = (ya + ey) / 2, a2 = a + sd * 0.55, l2 = l * 0.42; const fx = LR.clamp(mx + Math.cos(a2) * l2, 0.04, 0.96), fy = Math.min(0.96, my + Math.sin(a2) * l2); line(mx, my, fx, fy, 0.006, 0.003, tw, 0, 0); segs.push([mx, my, fx, fy, t0]); } } }
      for (const s of segs) needles(s[0], s[1], s[2], s[3], r(), 1 - 0.25 * s[4]);
    };
    const sprayPine = (L, r) => {                                                // long needles in tufts at the twig ends
      const SC = scanOf(L), pal = L.summer.map(hex), tw = hex(L.twig), nl = L.leafLen || 0.3;
      const tuft = (x, y, a) => { if (SC) { for (const d of [-0.62, 0.62, 0]) { const P = SC._p[r.int(SC._p.length)], c = leafCol(pal, r), aa = a + d * r.range(0.8, 1.2), len = Math.min(nl * (SC.size || 1.9) * (d ? r.range(0.72, 0.9) : 1), Math.max(0.1, (0.95 - y) / Math.max(0.3, Math.sin(aa)))); stamp(P, x, y, aa, len, tintFor(P, c, SC.own === undefined ? 0.5 : SC.own, SC.gain || 1), r(), 1); } return; } const c = leafCol(pal, r), id = r(), n = 46; for (let i = 0; i < n; i++) { const na = a + r.range(-1.35, 1.35), l = nl * r.range(0.6, 1.1) * (1 - 0.3 * Math.abs(na - a) / 1.35), sh = r.range(0.7, 1.2); const ex = LR.clamp(x + Math.cos(na) * l, 0.03, 0.97), ey = LR.clamp(y + Math.sin(na) * l, 0.03, 0.97); line(x, y, ex, ey, 0.0075, 0.004, [c[0] * sh, c[1] * sh, c[2] * sh], 1, id); } };
      let x = 0.5, y = 0.03, a = Math.PI / 2 + r.range(-0.1, 0.1); const ends = [];
      for (let i = 0; i < 3; i++) { const nx = x + Math.cos(a) * 0.14, ny = y + Math.sin(a) * 0.14; line(x, y, nx, ny, 0.022 - i * 0.004, 0.018 - i * 0.004, tw, 0, 0); const sd = i % 2 ? 1 : -1, ba = a + sd * r.range(0.6, 0.95), bl = r.range(0.16, 0.24), bx = nx + Math.cos(ba) * bl, by = ny + Math.sin(ba) * bl; line(nx, ny, bx, by, 0.012, 0.008, tw, 0, 0); ends.push([bx, by, ba]); x = nx; y = ny; a += r.range(-0.2, 0.2); }
      ends.push([x, y, a]); if (SC) ends.sort((p, q) => p[1] - q[1]); for (const e of ends) tuft(e[0], e[1], SC ? LR.lerp(e[2], Math.PI / 2, 0.35) : e[2]);
    };
    // kind 'bough': the photographed twig at its own size, many of them on a branchlet drawn here.  One twig stretched over a card a metre long had needles as
    // broad as a finger ("fused paddles"); at SC.size (a share of the card) its needles are a needle's width
    const sprayBough = (L, r, SC) => {
      const pal = L.summer.map(hex), tw = hex(L.twig), sz = SC.size || 0.44, T0 = [], y0 = 0.02, y1 = 0.62, n = SC.pairs || 4, bend = r.range(-0.05, 0.05), ax = (t) => 0.5 + bend * Math.sin(t * 3);
      const put = (x, y, a, l, tone) => { l = Math.min(l, a > 0 && a < Math.PI ? (0.985 - y) / Math.max(0.2, Math.sin(a)) : l, (Math.cos(a) > 0 ? 0.985 - x : x - 0.015) / Math.max(0.12, Math.abs(Math.cos(a)))); if (l > 0.05) T0.push([x, y, a, l, tone]); };
      for (let i = 0; i < 12; i++) { const t0 = i / 12, t1 = (i + 1) / 12; line(ax(t0), y0 + (y1 - y0) * t0, ax(t1), y0 + (y1 - y0) * t1, 0.013 * (1 - t0 * 0.6), 0.013 * (1 - t1 * 0.6), tw, 0, 0); }
      // one twig a side at each joint, long at the foot and short at the tip, each carrying its own side twigs: more laid on them made lace of the card, and a wood of it at fifteen metres was oak
      for (let i = 0; i < n; i++) for (const sd of [-1, 1]) { const t = LR.sat((i + 0.45 + 0.25 * sd + r.range(-0.14, 0.14)) / n); put(ax(t), y0 + (y1 - y0) * t, Math.PI / 2 - sd * r.range(0.62, 0.98), sz * (1.12 - 0.5 * t) * r.range(0.84, 1.1), r.range(0.78, 1.18)); }
      put(ax(1), y1 - 0.03, Math.PI / 2 + r.range(-0.1, 0.1), sz * 0.86, 1.1); T0.sort((p, q) => p[4] - q[4]);      // the shaded ones lie under the bright
      for (const q of T0) { const P = SC._p[r.int(SC._p.length)], c = leafCol(pal, r).map((v) => v * q[4]); stamp(P, q[0], q[1], q[2], q[3], tintFor(P, c, (SC.own === undefined ? 0.5 : SC.own) * q[4], SC.gain || 1), r(), 1); }
    };
    const sprayScan = (L, r, SC, k) => {                                         // a whole photographed spray (a conifer twig, a compound leaf) fills the cell
      const P = SC._p[k % SC._p.length], pal = L.summer.map(hex), m = [0, 1, 2].map((q) => pal.reduce((a, c) => a + c[q], 0) / pal.length), len = Math.min(0.93, 0.92 * (P.h / P.w));
      stamp(P, 0.5, 0.03, Math.PI / 2 + r.range(-0.03, 0.03), len, tintFor(P, m, SC.own === undefined ? 0.5 : SC.own, SC.gain || 1), 0, 1);
    };
    let cell = 0;
    for (const sp of species) {
      sp.cells = [];
      for (let k = 0; k < 2; k++) {
        if (cell >= COLS * ROWS) throw new Error('flora: the leaf atlas holds ' + (COLS * ROWS / 2) + ' species');
        cx0 = (cell % COLS) * CELL; cy0 = Math.floor(cell / COLS) * CELL; const r = LR.rng('spray' + sp.name + k + sp.seed);
        const scn = scanOf(sp.leaf); if (scn && scn.kind === 'spray') sprayScan(sp.leaf, r, scn, k); else if (scn && scn.kind === 'bough') sprayBough(sp.leaf, r, scn); else (sp.leaf.spray === 'needle' ? sprayNeedle : sp.leaf.spray === 'pine' ? sprayPine : sprayBroad)(sp.leaf, r);
        // snow clumps; fill what nothing covered with the cell's mean colour so edges do not darken
        let sr = 0, sg = 0, sb = 0, sw = 0;
        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const i = ((cy0 + y) * W + cx0 + x) * 4; B[i + 3] = LR.sm(0.42, 0.6, LR.fbm(x / CELL * 5 + cell * 3.7, y / CELL * 5 + 1.3, 3)); if (B[i + 2] > 0.5) { sr += A[i]; sg += A[i + 1]; sb += A[i + 2]; sw++; } }
        if (sw) { sr /= sw; sg /= sw; sb /= sw; }
        for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const i = ((cy0 + y) * W + cx0 + x) * 4, a = A[i + 3]; if (a < 0.999) { const k2 = a; A[i] = A[i] * k2 + sr * (1 - k2); A[i + 1] = A[i + 1] * k2 + sg * (1 - k2); A[i + 2] = A[i + 2] * k2 + sb * (1 - k2); } }
        sp.cells.push(cell); cell++;
      }
    }
    const a8 = new Uint8Array(W * H * 4), b8 = new Uint8Array(W * H * 4);
    for (let i = 0; i < W * H * 4; i += 4) { a8[i] = Math.round(Math.sqrt(LR.sat(A[i])) * 255); a8[i + 1] = Math.round(Math.sqrt(LR.sat(A[i + 1])) * 255); a8[i + 2] = Math.round(Math.sqrt(LR.sat(A[i + 2])) * 255); a8[i + 3] = Math.round(LR.sat(A[i + 3]) * 255); b8[i] = Math.round(LR.sat(B[i]) * 255); b8[i + 1] = Math.round(LR.sat(B[i + 1]) * 255); b8[i + 2] = Math.round(LR.sat(B[i + 2]) * 255); b8[i + 3] = Math.round(LR.sat(B[i + 3]) * 255); }
    // mip chains that keep coverage: a thinner level is scaled until as much of each cell passes the alpha test as at full size
    const chain = (d0, ch) => {
      const mips = [{ data: d0, width: W, height: H }]; let w = W, h = H, src = d0, cs = CELL;
      const cover = (d, w_, x0, y0, n, s) => { let c = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[((y0 + y) * w_ + x0 + x) * 4 + ch] * s > 127) c++; return c / (n * n); };
      const base = []; for (let c = 0; c < COLS * ROWS; c++) base.push(cover(d0, W, (c % COLS) * CELL, Math.floor(c / COLS) * CELL, CELL, 1));
      while (w > 1 || h > 1) {
        const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), d = new Uint8Array(nw * nh * 4);
        for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 4; c++) { const x2 = Math.min(w - 1, x * 2 + 1), y2 = Math.min(h - 1, y * 2 + 1); d[(y * nw + x) * 4 + c] = (src[(y * 2 * w + x * 2) * 4 + c] + src[(y * 2 * w + x2) * 4 + c] + src[(y2 * w + x * 2) * 4 + c] + src[(y2 * w + x2) * 4 + c] + 2) >> 2; }
        cs >>= 1;
        if (cs >= 4) for (let c = 0; c < COLS * ROWS; c++) { const x0 = (c % COLS) * cs, y0 = Math.floor(c / COLS) * cs; if (base[c] < 0.004) continue; let lo = 1, hi = 6; for (let it = 0; it < 9; it++) { const m = (lo + hi) / 2; if (cover(d, nw, x0, y0, cs, m) < base[c]) lo = m; else hi = m; }
          const s = (lo + hi) / 2; for (let y = 0; y < cs; y++) for (let x = 0; x < cs; x++) { const i = ((y0 + y) * nw + x0 + x) * 4 + ch; d[i] = Math.min(255, Math.round(d[i] * s)); } }
        mips.push({ data: d, width: nw, height: nh }); src = d; w = nw; h = nh;
      }
      return mips;
    };
    const mk = (mips) => { const t = new T.DataTexture(mips[0].data, W, H, T.RGBAFormat, T.UnsignedByteType); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.anisotropy = Math.min(4, LR.gpu.maxAniso); t.needsUpdate = true; return t; };
    return { A: mk(chain(a8, 3)), B: mk(chain(b8, 0)), COLS, ROWS, CELL, W, H, rawA: a8, rawB: b8 };
  };
  const cellRect = (at, c) => { const m = 1.5 / at.W, x = (c % at.COLS) / at.COLS, y = Math.floor(c / at.COLS) / at.ROWS; return [x + m, y + m * at.W / at.H, x + 1 / at.COLS - m, y + 1 / at.ROWS - m * at.W / at.H]; };

  // ── growing a tree: a skeleton of tapering branches, and where the leaf cards hang ───────────────────────────────
  const sampleAt = (b, t) => { const n = b.pts.length - 1, f = LR.sat(t) * n, i = Math.min(n - 1, Math.floor(f)), u = f - i, p0 = b.pts[i], p1 = b.pts[i + 1]; return { p: [p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u, p0[2] + (p1[2] - p0[2]) * u], d: norm(sub(p1, p0)), r: b.rads[i] + (b.rads[i + 1] - b.rads[i]) * u, bw: b.bw0 + (b.bw1 - b.bw0) * LR.sat(t) }; };
  const growTree = (def, seed) => {
    const r = LR.rng(seed), H = r.range(def.height[0], def.height[1]), Hm = (def.height[0] + def.height[1]) / 2, tr = def.trunk, lv = def.levels, L = def.leaf;
    const tree = { H, branches: [], cards: [], def }, cc = [0, def.crown.cy * H, 0], cr = [def.crown.r * H, def.crown.ry * H];
    const inCrown = (p) => LR.hyp(p[0] / cr[0], (p[1] - cc[1]) / cr[1], p[2] / cr[0]);
    const clumpLevel = def.clumpLevel !== undefined ? def.clumpLevel : Math.max(1, lv.length - 1); let clumpN = 0;
    // a leaf card on branch b at t.  Most face outward from the crown and hang along its surface (so the crown is dense
    // from the side), the rest lie flat (so it is dense from below).
    const cardAt = (b, t, o = {}) => {
      const s0 = sampleAt(b, t), d = s0.d, a = perp(d), bb = cross(d, a), az = r() * TAU, side = add(mul(a, Math.cos(az)), mul(bb, Math.sin(az)));
      const tilt = L.tilt === undefined ? 0.4 : L.tilt, jit = () => [r.gauss() * tilt, r.gauss() * tilt * 0.6, r.gauss() * tilt];
      let s, n;
      if (o.dir) { s = o.dir; n = o.n || cross(cross(s, [0, 1, 0]), s); if (vlen(n) < 1e-3) n = perp(s); n = norm(add(norm(n), jit())); }
      else if (r() < (L.outward === undefined ? 0.6 : L.outward)) {
        const q = sub(s0.p, cc); n = norm(add(norm([q[0], q[1] * 0.6 + 0.15 * cr[1], q[2]]), jit()));
        s = add(add(mul(d, 0.45), mul(side, 0.55)), [0, -(0.35 + L.droop), 0]);
      } else {
        s = norm(add(add(mul(d, L.forward === undefined ? 0.55 : L.forward), mul(side, L.spread === undefined ? 0.8 : L.spread)), [0, -L.droop, 0]));
        n = cross(cross(s, [0, 1, 0]), s); if (vlen(n) < 1e-3) n = perp(s); n = norm(add(norm(n), jit())); if (n[1] < 0) n = mul(n, -1);
      }
      s = sub(s, mul(n, dot(s, n))); if (vlen(s) < 1e-3) s = perp(n); s = norm(s); n = norm(sub(n, mul(s, dot(n, s))));
      b.leafy = 1; tree.cards.push({ p: sub(s0.p, mul(s, 0.05)), s, n, size: r.range(L.size[0], L.size[1]) * (o.k || 1), cell: r.int(2), rnd: r(), phase: b.phase, bw: Math.max(s0.bw, 0.55), clump: b.clump, upright: o.upright });
    };
    const grow = (level, o, dir, len, rad0, phase, bw0, tParent, clumpIn) => {
      const Ld = level === 0 ? tr : lv[level - 1], segs = Ld.segs || [9, 6, 4, 3, 3][level], pts = [o.slice()], rads = [rad0]; let p = o.slice(), d = dir.slice(), w = [0, 0, 0];
      const gn = Ld.gnarl || 0, taper = Ld.taper === undefined ? 0.8 : Ld.taper;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs; w = [w[0] * 0.55 + r.gauss() * 1.3, w[1] * 0.55 + r.gauss() * 1.3, w[2] * 0.55 + r.gauss() * 1.3];
        const up = typeof Ld.up === 'function' ? Ld.up(t) : Ld.up || 0;
        d = norm([d[0] + w[0] * gn * 0.3, d[1] + w[1] * gn * 0.22 + up * 0.36 + (level === 0 ? 0.25 : 0), d[2] + w[2] * gn * 0.3]);
        p = add(p, mul(d, len / segs)); pts.push(p.slice()); rads.push(Math.max(0.006, rad0 * (1 - taper * Math.pow(t, Ld.tpow || 1))));
      }
      const bw1 = level === 0 ? 0 : Math.min(1, bw0 + [0, 0.55, 0.3, 0.25, 0.2][level]);
      const b = { level, pts, rads, phase, bw0, bw1, len, tParent, clump: level <= clumpLevel ? clumpN++ : clumpIn }; tree.branches.push(b);
      // children
      if (level < lv.length) {
        const C = lv[level], list = [];
        if (C.whorl) { const span = len * (C.to - C.from), nW = Math.max(2, Math.floor(span / C.whorl.step)); let az0 = r() * TAU; for (let wi = 0; wi < nW; wi++) { const t = C.from + (C.to - C.from) * (wi + 0.5) / nW, per = Math.round(val(C.whorl.per, r)); az0 += 0.9; for (let k = 0; k < per; k++) list.push([t + r.range(-0.3, 0.3) / nW * (C.to - C.from), az0 + (k / per) * TAU + r.range(-0.25, 0.25)]); } }
        else { const n = Math.max(1, Math.round(val(C.count, r))); let az = r() * TAU; for (let k = 0; k < n; k++) { az += 2.39996 + r.range(-0.45, 0.45); list.push([C.from + (C.to - C.from) * (k + r.range(0.15, 0.85)) / n, az]); } }
        for (const [t, az] of list) {
          const s0 = sampleAt(b, t), a = perp(s0.d), bb = cross(s0.d, a), tn = LR.sat((t - C.from) / Math.max(1e-3, C.to - C.from));
          let ang = (typeof C.angle === 'function' ? C.angle(tn) : val(C.angle, r)) * Math.PI / 180; if (C.topAngle !== undefined) ang *= LR.lerp(1, C.topAngle, tn * tn);
          let cd = norm(add(mul(s0.d, Math.cos(ang)), mul(add(mul(a, Math.cos(az)), mul(bb, Math.sin(az))), Math.sin(ang))));
          if (C.minY !== undefined && cd[1] < C.minY) { cd[1] = C.minY; cd = norm(cd); }
          let clen = C.lenAbs ? C.lenAbs(tn, H) * r.range(0.85, 1.12) : len * val(C.len, r) * (C.lenByT ? C.lenByT(tn) : 1);
          if (!C.lenAbs && !C.free) { const e = inCrown(add(s0.p, mul(cd, clen))); if (e > 1) clen *= Math.max(0.4, 1 / e); }
          grow(level + 1, s0.p, cd, clen, Math.max(0.008, Math.min(s0.r * 0.92, s0.r * val(C.rad, r) + 0.004)), level === 0 ? r() : phase, s0.bw, t, b.clump);
        }
      }
      // leaves on the last level (and on earlier ones that ask for them)
      if (level > 0) {
        const C = lv[level - 1], last = level === lv.length, n = C.leaves !== undefined ? C.leaves : last ? L.perTwig : 0;
        if (n > 0 && L.mode === 'fan') {                                      // conifer bough: sprays to both sides all along, curtains hanging under it, one at the tip
          const step = L.step || 0.55, cnt = Math.max(1, Math.round(len / step)), k = LR.lerp(1, 0.62, tParent || 0);
          for (let i = 0; i < cnt; i++) { const t = (i + 0.6) / (cnt + 0.3), s0 = sampleAt(b, t), h = norm(cross(s0.d, [0, 1, 0])), out = norm([s0.d[0], 0, s0.d[2]]);
            // (sprays lying flat along the bough are edge-on from eye height and the edge fade lets them go: a wood of spruce
            // read as bare limbs strung across the picture.  Each spray is turned about its own length, outer edge down,
            // so a bough is a ridge of needles from the side as well as from below.)
            for (const sd of [-1, 1]) { const dir = norm(add(add(mul(s0.d, 0.62), mul(h, sd * 0.72)), [0, -L.droop, 0])), up = norm(cross(cross(dir, [0, 1, 0]), dir)), a = (L.arch || 0) * r.range(0.6, 1.25);
              cardAt(b, t, { dir, n: norm(add(mul(up[1] < 0 ? mul(up, -1) : up, Math.cos(a)), mul(h, sd * Math.sin(a)))), k }); }
            if (L.hang !== 0) cardAt(b, t, { dir: norm(add([0, -1, 0], mul(out, 0.3 + 0.3 * r()))), n: i & 1 ? h : out, k: k * (L.hang || 0.9) }); }
          cardAt(b, 1, { dir: norm(add(sampleAt(b, 1).d, [0, -L.droop * 0.5, 0])), k });
          // the bare inside of a bough: dead twigs, thin and thick on the lower ones, and a limb with knuckles (a smooth tube from trunk
          // to needles was a wire strung across the wood).  Near trees only; a throw of its own, so no spray moves for it
          if (level === 1) { const rd = LR.rng('dead' + tree.branches.length + '.' + Math.round(b.pts[0][1] * 100)), low = LR.sat(1.25 - 1.6 * (tParent || 0)), m = Math.round((6 + len * 3) * low);
            for (let i = 0; i < m; i++) { const t = 0.04 + 0.66 * (i + rd()) / m, s0 = sampleAt(b, t), h = norm(cross(s0.d, [0, 1, 0])), sd = rd() < 0.5 ? -1 : 1, lt = (0.25 + 0.6 * rd()) * (1 - 0.35 * t), r0 = Math.min(s0.r * 0.6, 0.008 + 0.005 * rd());
              const d0 = norm(add(add(mul(s0.d, 0.35 + 0.5 * rd()), mul(h, sd * (0.5 + 0.5 * rd()))), [0, -0.75 + 0.75 * rd(), 0])), d1 = norm(add(d0, [(rd() - 0.5) * 0.7, -0.15 - 0.4 * rd(), (rd() - 0.5) * 0.7])), p1 = add(s0.p, mul(d0, lt * 0.55));
              tree.branches.push({ level: 3, dead: 1, pts: [s0.p, p1, add(p1, mul(d1, lt * 0.45))], rads: [r0, r0 * 0.7, 0.002], phase, bw0: s0.bw, bw1: s0.bw, len: lt, tParent: t, clump: b.clump }); }
            const P2 = [b.pts[0]], R2 = [b.rads[0]]; for (let i = 1; i < b.pts.length; i++) { const p0 = b.pts[i - 1], p1 = b.pts[i]; for (const q of [0.34, 0.68]) { const j = 0.022 * len / 3; P2.push([0, 1, 2].map((c2) => LR.lerp(p0[c2], p1[c2], q) + (rd() - 0.5) * 2 * j)); R2.push(LR.lerp(b.rads[i - 1], b.rads[i], q) * (0.88 + 0.3 * rd())); } P2.push(p1); R2.push(b.rads[i]); } b.pts = P2; b.rads = R2; }
        } else if (n > 0) { const from = L.from; for (let i = 0; i < n; i++) cardAt(b, from + (1 - from) * (i + r.range(0.2, 0.9)) / n); }
      }
      return b;
    };
    const la = r() * TAU, lean = tr.lean * r.range(0.4, 1.3);
    if (def.kind === 'bush') {                                                  // no trunk: stems straight from the ground
      const n = Math.round(val(def.stems || [6, 8], r)); for (let k = 0; k < n; k++) { const az = (k / n) * TAU + r.range(-0.3, 0.3), ang = r.range(0.2, 0.85); grow(1, [Math.cos(az) * 0.12, -0.05, Math.sin(az) * 0.12], norm([Math.cos(az) * Math.sin(ang), Math.cos(ang), Math.sin(az) * Math.sin(ang)]), H * r.range(0.7, 1.05), tr.radius * r.range(0.7, 1.1), r(), 0.1, 0); }
    } else {
      const trunk = grow(0, [0, -0.35, 0], norm([Math.cos(la) * lean, 1, Math.sin(la) * lean]), H * tr.len, tr.radius * (H / Hm), 0, 0, 0);
      if (def.kind === 'conifer') { const top = sampleAt(trunk, 1); for (let k = 0; k < 4; k++) { const az = (k / 4) * TAU; tree.cards.push({ p: sub(top.p, [0, L.size[0] * 0.55, 0]), s: norm([Math.cos(az) * 0.22, 1, Math.sin(az) * 0.22]), n: [Math.cos(az + 1.57), 0, Math.sin(az + 1.57)], size: L.size[0] * 0.85, cell: k & 1, rnd: r(), phase: 0.5, bw: 0.5, upright: true }); } }
    }
    // the crown as it turned out, and each clump of it: centre and reach, for volume shading
    const ctr = (k) => add(k.p, mul(k.s, k.size * 0.5));
    let c = [0, 0, 0]; for (const k of tree.cards) c = add(c, ctr(k)); const nC = Math.max(1, tree.cards.length); c = mul(c, 1 / nC);
    let rx = 0.5, ry = 0.5; for (const k of tree.cards) { const q = sub(ctr(k), c); rx = Math.max(rx, LR.hyp(q[0], q[2])); ry = Math.max(ry, Math.abs(q[1])); }
    tree.cc = c; tree.cr = [rx, ry];
    const cl = {}; for (const k of tree.cards) { const g = cl[k.clump] || (cl[k.clump] = { c: [0, 0, 0], n: 0, r: 0.3 }); g.c = add(g.c, ctr(k)); g.n++; }
    for (const id in cl) cl[id].c = mul(cl[id].c, 1 / cl[id].n);
    for (const k of tree.cards) { const g = cl[k.clump]; g.r = Math.max(g.r, vlen(sub(ctr(k), g.c))); }
    const cw = def.clumpShade === undefined ? 0.6 : def.clumpShade;
    for (const k of tree.cards) {
      const q = sub(add(k.p, mul(k.s, k.size * 0.55)), c), e = [q[0] / rx, q[1] / ry, q[2] / rx], dd = LR.sat(vlen(e)), g = cl[k.clump], gq = sub(ctr(k), g.c), gd = LR.sat(vlen(gq) / g.r);
      const crownP = def.kind === 'conifer' ? norm([q[0] / rx * 1.1, 0.55, q[2] / rx * 1.1]) : norm([e[0], e[1] + 0.3, e[2]]);
      k.puff = norm(add(add(mul(crownP, 1 - cw * 0.5), mul(norm(gq), cw * gd)), [0, 0.12, 0]));
      k.ao = LR.lerp(0.4, 1, LR.sm(0.25, 0.97, dd)) * LR.lerp(0.82, 1, LR.sm(-0.7, 0.3, e[1])) * LR.lerp(1 - cw * 0.42, 1, LR.sm(0.15, 0.9, gd));     // deep in the crown, under it, inside a clump: darker
    }
    return tree;
  };

  // ── tree → vertex buffers.  vertex: position f32x3 · normal i8x4 (xyz, ao) · uv f32x2 · aux u8x4 (phase, branch, flutter, rnd) · meta u8x4 (0 wood | 1 leaf, bark layer) ──
  class TBuf {
    constructor() { this.n = 0; this.ni = 0; this.cap(2048, 4096); this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9]; }
    cap(nv, ni) { const g = (C, n, o) => { const a = new C(n); if (o) a.set(o); return a; }; this.P = g(Float32Array, nv * 3, this.P); this.N = g(Int8Array, nv * 4, this.N); this.UV = g(Float32Array, nv * 2, this.UV); this.X = g(Uint8Array, nv * 4, this.X); this.M = g(Uint8Array, nv * 4, this.M); this.I = g(Uint32Array, ni, this.I); this.cv = nv; this.ci = ni; }
    v(p, n, ao, u, v, a0, a1, a2, a3, kind, layer, m2 = 0, m3 = 0) { if (this.n + 1 > this.cv) this.cap(this.cv * 2, this.ci); const i = this.n++; this.P[i * 3] = p[0]; this.P[i * 3 + 1] = p[1]; this.P[i * 3 + 2] = p[2]; this.N[i * 4] = Math.round(n[0] * 127); this.N[i * 4 + 1] = Math.round(n[1] * 127); this.N[i * 4 + 2] = Math.round(n[2] * 127); this.N[i * 4 + 3] = Math.round(LR.sat(ao) * 127); this.UV[i * 2] = u; this.UV[i * 2 + 1] = v; this.X[i * 4] = Math.round(LR.sat(a0) * 255); this.X[i * 4 + 1] = Math.round(LR.sat(a1) * 255); this.X[i * 4 + 2] = Math.round(LR.sat(a2) * 255); this.X[i * 4 + 3] = Math.round(LR.sat(a3) * 255); this.M[i * 4] = kind; this.M[i * 4 + 1] = layer; this.M[i * 4 + 2] = m2; this.M[i * 4 + 3] = m3; for (let k = 0; k < 3; k++) { if (p[k] < this.min[k]) this.min[k] = p[k]; if (p[k] > this.max[k]) this.max[k] = p[k]; } return i; }
    tri(a, b, c) { if (this.ni + 3 > this.ci) this.cap(this.cv, this.ci * 2); this.I[this.ni++] = a; this.I[this.ni++] = b; this.I[this.ni++] = c; }
    attrs() { return { position: new T.BufferAttribute(this.P.slice(0, this.n * 3), 3), normal: new T.BufferAttribute(this.N.slice(0, this.n * 4), 4, true), uv: new T.BufferAttribute(this.UV.slice(0, this.n * 2), 2), aux: new T.BufferAttribute(this.X.slice(0, this.n * 4), 4, true), meta: new T.BufferAttribute(this.M.slice(0, this.n * 4), 4, false), index: new T.BufferAttribute(this.n > 65535 ? this.I.slice(0, this.ni) : new Uint16Array(this.I.subarray(0, this.ni)), 1) }; }
  }
  // a trunk is a ring every metre or two: its foot gets rings of its own, or there is nowhere for the roots to spread
  const FOOT = [0.02, 0.1, 0.22, 0.42, 0.75], footed = (b, lod) => { const P = b.pts, y0 = P[0][1], y1 = P[1][1], pts = [P[0]], rads = [b.rads[0]]; for (const h of lod ? [0.1, 0.42] : FOOT) { const y = h; if (y <= y0 + 0.02 || y >= y1 - 0.1) continue; const t = (y - y0) / (y1 - y0); pts.push([0, 1, 2].map((k) => P[0][k] + (P[1][k] - P[0][k]) * t)); rads.push(b.rads[0] + (b.rads[1] - b.rads[0]) * t); }
    return Object.assign({}, b, { pts: pts.concat(P.slice(1)), rads: rads.concat(Array.from(b.rads).slice(1)), foot: pts.length }); };
  const tube = (buf, b, sides, rings, layer, tile, flare, aoA, aoB, seed, thin = 0) => {
    const n = b.pts.length, idx = []; if (b.foot) { for (let i = 0; i < b.foot; i++) idx.push(i); const m = Math.max(1, rings - 1); for (let i = 1; i <= m; i++) { const k = b.foot - 1 + Math.round((i / m) * (n - b.foot)); if (k > idx[idx.length - 1]) idx.push(k); } rings = idx.length; } else for (let i = 0; i < rings; i++) idx.push(Math.round((i / (rings - 1)) * (n - 1)));
    const base = buf.n, rep = Math.max(1, Math.round((TAU * b.rads[0]) / tile)); let px = null, len = 0;
    for (let j = 0; j < rings; j++) {
      const i = idx[j], p = b.pts[i], q = b.pts[Math.min(i + 1, n - 1)], pr = b.pts[Math.max(i - 1, 0)], tz = norm(sub(q, pr));
      if (j > 0) len += vlen(sub(p, b.pts[idx[j - 1]]));
      let x = px ? sub(px, mul(tz, dot(px, tz))) : perp(tz); x = norm(x); px = x; const y = cross(tz, x), t = j / (rings - 1);
      let rr = b.rads[i]; const fl = flare > 0 ? flare * Math.exp(-Math.max(0, p[1] + 0.2) / 0.55) : 0, root = b.foot ? Math.exp(-Math.max(0, p[1]) / 0.2) : 0;      // (root: three or four roots, each its own size, running out into the ground)
      for (let k = 0; k <= sides; k++) { const a = (k / sides) * TAU, c = Math.cos(a), s = Math.sin(a), nn = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s], ak = (k % sides) / sides * TAU, lobe = 0.5 + 0.32 * Math.sin(ak * 3 + seed * 5) + 0.18 * Math.sin(ak * 2 + seed * 13); const rk = rr * (1 + fl * (0.75 + 0.45 * Math.sin(ak * 4 + seed * 9))) + Math.min(rr, 0.34) * root * (0.25 + 1.9 * lobe * lobe);
        buf.v([p[0] + nn[0] * rk, p[1] + nn[1] * rk, p[2] + nn[2] * rk], fl > 0.05 ? norm([nn[0], nn[1] + fl * 0.5 + root * 0.45, nn[2]]) : nn, LR.lerp(aoA, aoB, t) * (b.level === 0 ? LR.lerp(0.72, 1, LR.sm(0, 1.1, p[1])) : 1), (k / sides) * rep, len / tile, b.phase, b.bw0 + (b.bw1 - b.bw0) * t, 0, thin ? 1 - LR.sm(thin * 0.35, thin, rr) : 0, 0, layer); }
    }
    for (let j = 0; j < rings - 1; j++) for (let k = 0; k < sides; k++) { const a = base + j * (sides + 1) + k, bq = a + 1, c = a + sides + 1, d = c + 1; buf.tri(a, c, bq); buf.tri(bq, c, d); }
  };
  const card = (buf, k, rect, grow, bent, shapeN) => {
    const L = k.size * grow, hw = L * 0.5, s = k.s, n = k.n, w = cross(n, s), base = buf.n, [u0, v0, u1, v1] = rect, um = (u0 + u1) / 2;
    const p0 = sub(k.p, mul(s, (grow - 1) * k.size * 0.35));
    const nf = dot(n, k.puff) < 0 ? mul(n, -1) : n, nn = norm(add(mul(k.puff, 0.9), mul(nf, 0.14))), row = (t, lift) => add(add(p0, mul(s, L * t)), mul(n, lift));
    const rows = bent ? [[0, 0], [0.5, L * 0.09], [1, k.upright ? 0 : -L * 0.06]] : [[0, 0], [1, 0]];
    // the way the whole card faces (either side of it: the upper half of the directions, folded onto a square), for the fade of one seen edge-on
    const e = 127.5 * (n[1] < 0 ? -1 : 1) / (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2])), e0 = Math.round(127.5 + n[0] * e), e1 = Math.round(127.5 + n[2] * e);
    for (const [t, lift] of rows) { const c = row(t, lift), nl = norm(add(nn, mul(w, -0.12))), nr = norm(add(nn, mul(w, 0.12)));
      buf.v(sub(c, mul(w, hw)), nl, k.ao, u0, v0 + (v1 - v0) * t, k.phase, k.bw, t, k.rnd, 1, 0, e0, e1); buf.v(add(c, mul(w, hw)), nr, k.ao, u1, v0 + (v1 - v0) * t, k.phase, k.bw, t, k.rnd, 1, 0, e0, e1); }
    for (let j = 0; j < rows.length - 1; j++) { const a = base + j * 2; buf.tri(a, a + 1, a + 2); buf.tri(a + 1, a + 3, a + 2); }
  };
  // which limbs a mesh draws, and which leaf cards it keeps (scripts/loose-leaves.mjs asks the same two)
  // A limb that carries leaves is never left out: the far mesh without them had three leaf cards in five hanging on nothing against the sky
  F.draws = (def, b, lod) => lod === 0 || !!b.leafy || (b.level <= def.lod1.levels && !(b.level >= 1 && b.rads[0] < (def.lod1.minRad || 0.035)));
  F.kept = (tree, lod) => { const step = lod === 0 ? 1 : Math.max(1, Math.round(1 / tree.def.lod1.keep)); return step === 1 ? tree.cards : tree.cards.filter((_, i) => i % step === 0); };
  const meshTree = (tree, at, lod) => {
    const def = tree.def, buf = new TBuf(), layer = LR.mat.L(def.bark), tile = LR.mat.tile(def.bark), sd = tree.H;
    const sides = lod === 0 ? [10, 7, 5, 3, 3] : [6, 4, 3, 3, 3];
    for (const b of tree.branches) {
      if (!F.draws(def, b, lod)) continue;
      // (a thin one far off: three sides from end to end, and never so thin that it falls between the pixels)
      if (lod === 1 && b.level >= 1 && (b.level > def.lod1.levels || b.rads[0] < (def.lod1.minRad || 0.035))) { const m = b.pts.length >> 1, e = b.pts.length - 1, bend = b.level === 1 && b.len > 2; tube(buf, Object.assign({}, b, { pts: bend ? [b.pts[0], b.pts[m], b.pts[e]] : [b.pts[0], b.pts[e]], rads: (bend ? [b.rads[0], b.rads[m], b.rads[e]] : [b.rads[0], b.rads[e]]).map((q) => Math.max(q, 0.014)) }), 3, bend ? 3 : 2, layer, tile, 0, 0.85, 0.62, sd); continue; }
      const rings = lod === 0 ? b.pts.length : Math.max(2, Math.ceil(b.pts.length * 0.5) + (b.level === 0 ? 1 : 0));
      tube(buf, b.level === 0 && def.kind !== 'bush' && b.pts.length > 1 ? footed(b, lod) : b, sides[b.level] + (b.level === 0 && lod === 0 && def.kind !== 'bush' ? 2 : 0), rings, layer, tile, b.level === 0 ? def.trunk.flare : 0, b.level === 0 ? 1 : 0.85, b.level === 0 ? 0.8 : b.level === 1 ? 0.7 : 0.62, sd, def.thin || 0);
    }
    buf.woodTris = buf.ni / 3;
    const grow = lod === 0 ? 1 : def.lod1.grow;
    for (const k of F.kept(tree, lod)) { card(buf, k, cellRect(at, def.cells[k.cell]), grow, lod === 0); }
    return buf;
  };

  // ── shaders ─────────────────────────────────────────────────────────────────────────────────────────────────────
  LR.chunk.treewind = `
// uTree: height, trunk flex, branch flex, flutter
vec3 treeWind(vec3 wp, vec3 lp, vec3 n, vec4 aux, vec4 iPos, vec4 iRot){
  float st = uWind.z, g = gustAt(iPos.xz, uTime), h01 = sat(lp.y / uTree.x);
  float sway = (0.012 + 0.07 * st) * (g * 1.5 + 0.3 * sin(uTime * 1.25 + iRot.z * 40.0));
  wp.xz += uWind.xy * sway * h01 * h01 * uTree.x * iPos.w * uTree.y;
  float ph = aux.x * TAU + iRot.z * 20.0;
  float bob = sin(uTime * (1.5 + aux.x * 0.9) + ph + wp.x * 0.21) * (0.02 + 0.11 * st) * (0.5 + g) * aux.y * uTree.z;
  wp.y += bob * 0.7; wp.xz += uWind.xy * bob * 0.8;
  // (a leaf's flutter, 2–4 times a second: at 5.5–10.5 it turned within a frame or two of a 24 fps film and a whole forest
  // seen from the air sizzled)
  float fl = sin(uTime * (2.2 + aux.w * 2.0) + ph * 3.0 + wp.x * 2.1 + wp.z * 1.7) * aux.z * (0.008 + 0.045 * st) * (0.4 + g) * uTree.w;
  return wp + n * fl;
}`;
  LR.chunk.lodfade = `
// two levels of detail share one noise, so where one lets a pixel go the other takes it
bool lodGone(float f, float n){ return f >= 0.0 ? n >= f : n < 1.0 + f; }
// (a film drawn frame by frame holds the dither still: a camera on the move gets no history to average it, and a crown passing
// between two levels of detail flipped between them every frame — the forest from the air sizzled)
float treeNoise(){ return ign(gl_FragCoord.xy + (uWind.w > 0.5 ? 0.0 : mod(uFrame, 16.0)) * vec2(2.17, 5.31)); }`;
  LR.chunk.leafseason = `
// what the season does to a leaf pixel.  returns coverage; outputs whether a leaf is still there
float leafAlpha(vec4 A, vec4 B, float seasonI, float rnd, float evergreen, out float present){
  float key = fract(B.g * 9.7 + rnd * 3.1);
  float drop = evergreen > 0.5 ? 0.0 : smoothstep(0.42, 0.80, seasonI);
  present = step(drop + 1e-3, key);
  return mix(B.r, A.a, present);
}`;
  const treeVS = `//#include head
//#include frame
//#include wind
in vec3 position; in vec4 normal; in vec2 uv; in vec4 aux; in vec4 meta; in vec4 iPos; in vec4 iRot;
uniform mat4 projectionMatrix, viewMatrix; uniform vec4 uTree;
out vec3 vWorld; out vec3 vN; out vec2 vUv; out vec4 vAux; flat out vec4 vMeta; flat out vec4 vInst; out float vFoot;
//#include treewind
void main(){
  vec3 lp = position * iPos.w; float c = iRot.x, s = iRot.y;
  vec3 wp = iPos.xyz + vec3(c * lp.x + s * lp.z, lp.y, -s * lp.x + c * lp.z);
  vec3 n = vec3(c * normal.x + s * normal.z, normal.y, -s * normal.x + c * normal.z);
  wp = treeWind(wp, position, n, aux, iPos, iRot);
  vWorld = wp; vN = n; vUv = uv; vAux = vec4(normal.w, aux.w, aux.z, aux.y); vMeta = meta; vInst = iRot; vFoot = lp.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
  const treeFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include seethru
//#include mats
//#include weather
#ifdef BAKE
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
#else
//#include gout
#endif
//#include lodfade
//#include leafseason
in vec3 vWorld; in vec3 vN; in vec2 vUv; in vec4 vAux; flat in vec4 vMeta; flat in vec4 vInst;
in float vFoot; uniform sampler2D uLeafA, uLeafB; uniform vec4 uMatP[32]; uniform vec3 uTwig; uniform vec4 uFoot; uniform vec3 uAut[3]; uniform vec4 uLeafP;   // evergreen, translucency, snow hold, leaf gloss
void main(){
  float n0 = treeNoise(), n1 = fract(n0 * 7.31 + 0.413);
#ifndef BAKE
  if (lodGone(vInst.w, n0)) discard;
  if (seeThrough(vWorld)) discard;
#endif
  vec3 Ng = normalize(vN); vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  vec3 qx = dFdx(vWorld), qy = dFdy(vWorld), gn = normalize(cross(qx, qy));
  mat3 tbn = cotFrame(Ng, vWorld, vUv);
  vec3 albedo, N; float rough, ao, trans = 0.0, snow = 0.0, leafy = 0.0;
  if (vMeta.x < 0.5) {
    float layer = floor(vMeta.y + 0.5); vec4 a = textureGrad(uMatA, vec3(vUv, layer), dx * LODK, dy * LODK), b = textureGrad(uMatB, vec3(vUv, layer), dx * LODK, dy * LODK);
    albedo = a.rgb * a.rgb; N = normalize(tbn * nrmDec(b.xy)); rough = b.z; ao = b.w * vAux.x;
    if (vAux.y > 0.004) { albedo = mix(albedo, uTwig * (0.8 + 1.2 * a.a), vAux.y); rough = mix(rough, 0.8, vAux.y); }      // (a limb no thicker than a wrist has its young bark: species' thin)
    // the foot of a trunk is not its middle: old bark, dark and split (uFoot: its colour, how high), and earth and moss creep up from the ground
    if (vFoot < uFoot.w * 1.6 + 0.8) { vec4 fnz = texture(uNoise, vec2(vUv.x * 0.9 + vInst.z * 7.0, vFoot * 0.55)), fz = texture(uNoise, vec2(vUv.x * 3.1, vFoot * 0.8 + vInst.z * 3.0));
      if (uFoot.w > 0.0) { float k = smoothstep(uFoot.w * 1.5, uFoot.w * 0.15, vFoot + (fnz.r - 0.5) * uFoot.w * 1.6); vec4 cz = texture(uNoise, vec2(vUv.x * 5.3 + fz.r * 0.35, vFoot * 0.42 + vInst.z));
        float m = smoothstep(0.75 - 0.7 * k, 1.0 - 0.6 * k, fz.r * 0.45 + fnz.a * 0.25 + cz.r * 0.3) * smoothstep(0.0, 0.2, k), split = smoothstep(0.38, 0.62, cz.g * 0.65 + fz.b * 0.35);
        albedo = mix(albedo, uFoot.rgb * mix(0.35, 1.5, split) * (0.8 + 0.4 * fz.g), m); ao *= 1.0 - 0.45 * m * (1.0 - split); rough = mix(rough, 0.92, k); }
      float g = smoothstep(0.5, 0.04, vFoot + (fnz.g - 0.5) * 0.5); albedo = mix(albedo, mix(vec3(0.045, 0.034, 0.022), vec3(0.034, 0.05, 0.014), smoothstep(0.4, 0.6, fnz.b)) * (0.6 + 0.8 * fz.g), g * 0.75); }
#ifndef BAKE
    vec4 P = uMatP[int(layer)]; snow = applyWeather(albedo, N, rough, ao, a.a, vWorld, Ng, P.x, 0.0, P.z);
#endif
  } else {
    vec4 A = textureGrad(uLeafA, vUv, dx * LEAF_BIAS, dy * LEAF_BIAS), B = textureGrad(uLeafB, vUv, dx * LEAF_BIAS, dy * LEAF_BIAS);   // sharper than the screen asks for: leaves stay grains, the temporal resolve averages them
    float sI = sat(uWx.w + (vInst.z - 0.5) * 0.16), present;
    float alpha = leafAlpha(A, B, sI, vAux.y, uLeafP.x, present);
#ifdef BAKE
    if (alpha < 0.5) discard;
#else
    { float nd = length(uCamPos - vWorld); float nr = uSee.w > 0.01 ? 3.6 : 1.8; if (nd < nr && fract((uLeafP.x < 0.5 ? B.g * 17.3 : 0.0) + vAux.y * 7.7) > smoothstep(0.35, nr, nd)) discard; }      // (a spray against the lens is a green wall: it goes leaf by leaf as the eye comes into it; a conifer's, whose ids are patches, goes whole)
    float sm_ = 0.0, top = 0.0, den = 0.0, dust = 0.0;
    if (uWx.z > 0.01) {                                                             // (the snow first: it bridges the gaps between needles, so it says where the card is solid)
      den = textureLod(uLeafA, vUv, 4.0).a; float clot = texture(uNoise, vUv * 3.1 + vInst.xy).r * 0.62 + texture(uNoise, vUv * 11.0 + vInst.yx).g * 0.38;
      vec2 ce = fract(vUv * LEAF_CELLS); ce = min(ce, 1.0 - ce);      // (a loaf ends round, before the card does)
      float bed = den * 0.75 - 0.5 * (1.0 - smoothstep(0.0, 0.09, min(ce.x, ce.y))) + clot * 0.62 + B.a * 0.10 + n1 * 0.05 + (A.a - 0.5) * 0.22 * smoothstep(16.0, 5.0, distance(uCamPos, vWorld)), fk = smoothstep(10.0, 30.0, distance(uCamPos, vWorld)), lie = max(smoothstep(0.18, 0.7, gn.y), fk * 0.72 * smoothstep(-0.05, 0.5, Ng.y)), edge = mix(1.02,      /* (fk: a stride of trees off, what faces up is the crown, not the card: a pine's needles stand on end and it was green in a white wood) */ 0.66, uWx.z * uLeafP.z * (0.55 + 0.45 * lie));
      sm_ = lie * smoothstep(edge, edge + 0.11, bed) * smoothstep(0.02, 0.2, uWx.z) * smoothstep(mix(0.42, 0.2, fk), mix(0.6, 0.38, fk), den); top = smoothstep(edge, edge + 0.3, bed);
      // (near, the loaf's edge is the needles', and what lies between the loaves is a dusting on every needle that faces up: a white rope on dark green was all one saw at arm's length)
      dust = (1.0 - sm_) * uLeafP.z * smoothstep(0.05, 0.4, uWx.z) * smoothstep(-0.15, 0.5, gn.y) * smoothstep(0.32, 0.7, clot + den * 0.3) * smoothstep(30.0, 12.0, distance(uCamPos, vWorld));
      alpha = max(alpha, smoothstep(0.25, 0.75, sm_)); }
    // a card seen edge-on is a smear: its leaves go one at a time as it turns, its twig last.  (Asked of each of its two halves, bent as they are, the lower half went and the
    // upper stayed: a tuft with a straight cut across it, a metre off its twig in the open sky)
    vec2 fo = vMeta.zw / 127.5 - 1.0; vec3 fn = vec3(fo.x, 1.0 - abs(fo.x) - abs(fo.y), fo.y); fn = normalize(vec3(vInst.x * fn.x + vInst.y * fn.z, fn.y, -vInst.y * fn.x + vInst.x * fn.z));
    vec3 toE = normalize(uCamPos - vWorld); float half_ = abs(dot(toE, gn)), on = min(smoothstep(0.03, 0.3, abs(dot(toE, fn))), smoothstep(0.02, 0.16, half_)), lk = fract(B.g * 13.7 + vAux.y * 5.3) * 0.9 + 0.05;
    alpha = mix(min(alpha, B.r), alpha, smoothstep(lk - 0.05, lk + 0.05, on)) * smoothstep(0.0, 0.08, half_);
    { float mip = 0.5 * log2(max(dot(dx, dx), dot(dy, dy)) * LEAF_PX * LEAF_PX + 1e-8);                  // far cards: a hashed cut-out — a crown thins into a lace of leaves, it does not close into blobs
      // (the cut-out's noise is the leaf's own, fixed on it: a noise new every frame relied on the history to average it, and a
      // camera flying over the forest gets no history — the whole canopy sizzled)
      float nh = ign(floor(vUv * 384.0) + vInst.xy * 37.0);
      if (alpha < 0.5 + (nh - 0.5) * mix(LEAF_HASH, LEAF_LACE, smoothstep(0.6, 2.6, mip))) discard; }
#endif
    leafy = sat(B.b * present * 1.6);
    vec3 leaf = A.rgb * A.rgb;
    if (uLeafP.x < 0.5) {                                                           // the turn: each leaf in its own time, toward its own colour
      float k2 = fract(B.g * 5.3 + vAux.y * 7.9), k3 = fract(B.g * 3.1 + vInst.z * 5.7 + vAux.y * 0.6);
      float turn = smoothstep(0.17, 0.46, sI + (k2 - 0.5) * 0.2);
      vec3 aut = k3 < 0.4 ? uAut[0] : k3 < 0.75 ? uAut[1] : uAut[2];
      float lum = dot(leaf, vec3(0.3, 0.6, 0.1));
      leaf = mix(leaf, aut * clamp(lum / 0.10, 0.45, 1.9), turn);
      leaf = mix(leaf, vec3(0.085, 0.052, 0.026) * clamp(lum / 0.10, 0.5, 1.6), smoothstep(0.52, 0.8, sI + (k2 - 0.5) * 0.2));
    }
    float vr = 0.84 + 0.3 * vInst.z; leaf *= vec3(vr * (1.0 + (fract(vInst.z * 7.7) - 0.5) * 0.3), vr, vr * 0.9);
    vec4 mz = texture(uNoise, vWorld.xz * 0.31 + vWorld.y * 0.23), mz2 = texture(uNoise, vWorld.xz * 0.073 + vWorld.y * 0.051 + 0.37);
    float mot = mz.r * 0.6 + mz2.g * 0.4; leaf *= 0.62 + 0.76 * mot;                    // light and dark through the crown, whatever the cards do
    albedo = mix(uTwig, leaf, leafy);
    vec3 tilt = (hash33(vec3(B.g * 91.0, vAux.y * 37.0, 3.0)) - 0.5) * 0.4 * leafy;
    N = normalize(Ng + tilt + (vec3(mz.g, mz.b, mz.a) - 0.5) * 0.5 * leafy); rough = mix(0.86, max(uLeafP.w, 0.62), leafy); ao = vAux.x * mix(0.85, 1.0, vAux.z) * (0.72 + 0.28 * smoothstep(0.25, 0.65, mot));
    trans = uLeafP.y * leafy * 0.7;                                                 // (a backlit crown at full translucency washed out to white)
#ifndef BAKE
    albedo *= mix(1.0, 0.72, uWx.x); rough = mix(rough, rough * 0.5, uWx.x * leafy);
    if (uWx.z > 0.01) {                                                             // snow lies on whatever faces up: needle sprays, bare twigs
      // it lies where there is something to lie on: along the spray's spine and where the needles are close (how covered the card is
      // round here: its own coverage, four mips down), in loaves with a round top and a blue underside, the needles' tips green out of
      // them.  Every needle white in one tone was a sheet of paper cut to shape, and at arm's length that is all one saw
      albedo = mix(albedo, vec3(0.60, 0.66, 0.74), dust * (0.35 + 0.4 * B.a)); trans *= 1.0 - 0.5 * dust;
      if (sm_ > 0.0) { const float E = 0.004; vec2 g = vec2(textureLod(uLeafA, vUv + vec2(E, 0.0), 3.0).a - textureLod(uLeafA, vUv - vec2(E, 0.0), 3.0).a, textureLod(uLeafA, vUv + vec2(0.0, E), 3.0).a - textureLod(uLeafA, vUv - vec2(0.0, E), 3.0).a) + (vec2(texture(uNoise, vUv * 11.0 + vInst.yx + vec2(0.03, 0.0)).g, texture(uNoise, vUv * 11.0 + vInst.yx + vec2(0.0, 0.03)).g) - texture(uNoise, vUv * 11.0 + vInst.yx).g) * 1.2;
        float dt = dx.x * dy.y - dx.y * dy.x; vec3 Tu = (qx * dy.y - qy * dx.y) * sign(dt), Tv = (qy * dx.x - qx * dy.x) * sign(dt); Tu /= max(length(Tu), 1e-9); Tv /= max(length(Tv), 1e-9);
        vec3 Ns = normalize(mix(gn, vec3(0.0, 1.0, 0.0), 0.45) - (Tu * g.x + Tv * g.y) * 1.1);
        albedo = mix(albedo, mix(vec3(0.50, 0.57, 0.68), vec3(0.80, 0.84, 0.89), top), sm_); N = normalize(mix(N, Ns, sm_)); rough = mix(rough, 0.72, sm_); trans *= 1.0 - 0.85 * sm_; ao *= mix(1.0, mix(0.7, 1.0, top), sm_); }
      snow = sm_;
    }
#endif
  }
#ifdef BAKE
  o0 = vec4(sqrt(sat(albedo * ao)), 1.0); o1 = vec4(N * 0.5 + 0.5, leafy);
#else
  writeG(albedo, ao, N, rough, 0.0, trans, 0.0, snow);
#endif
}`;
  const treeShadowFS = `//#include head
//#include hash
//#include frame
//#include leafseason
in vec2 vUv; in vec4 vAux; flat in vec4 vMeta; flat in vec4 vInst; in vec3 vWorld; in vec3 vN;
uniform sampler2D uLeafA, uLeafB; uniform vec4 uLeafP; out vec4 o;
void main(){
  // (while no leaf falls — an evergreen, or any tree before autumn is well on — the leaf's own cut-out is all there is to ask:
  // one map, not two, and a crown's shadow is mostly leaves lying over leaves)
  bool falls = uLeafP.x < 0.5 && uWx.w > 0.34; vec4 A = texture(uLeafA, vUv, -1.0); float alpha = A.a;
  if (falls) { vec4 B = texture(uLeafB, vUv, -1.0); float present; alpha = leafAlpha(A, B, sat(uWx.w + (vInst.z - 0.5) * 0.16), vAux.y, uLeafP.x, present); }
  if (vMeta.x > 0.5 && alpha < 0.42) discard;
  ${LR.SHADOW_OUT}
}`;
  // billboards: one quad per far tree, colour and normal baked from the tree itself
  const impVS = `//#include head
//#include frame
//#include wind
in vec3 position; in vec4 iPos; in vec4 iRot;                                     // iRot: variant, seed, fade, flip
uniform mat4 projectionMatrix, viewMatrix; uniform vec4 uImpDim[16]; uniform vec4 uImpGrid;   // half width, height, evergreen, bottom · cols, rows
out vec2 vUvS; out vec2 vUvW; out vec3 vRight; out vec3 vTo; out vec3 vWorld; flat out vec4 vInst; flat out float vEver; out float vUp;
void main(){
  int vi = int(iRot.x + 0.5); vec4 dim = uImpDim[vi];
  vec3 to = vec3(uCamPos.x - iPos.x, 0.0, uCamPos.z - iPos.z); to = normalize(to); vec3 right = vec3(to.z, 0.0, -to.x);
  float fx = position.x * iRot.w, h = dim.w + position.y * (dim.y - dim.w);
  vec3 wp = iPos.xyz + (right * fx * dim.x + vec3(0.0, h, 0.0)) * iPos.w;
  float g = gustAt(iPos.xz, uTime); wp.xz += uWind.xy * (0.012 + 0.07 * uWind.z) * (g * 1.5 + 0.3 * sin(uTime * 1.25 + iRot.y * 40.0)) * position.y * position.y * dim.y * iPos.w * 0.5;
  float col = mod(float(vi), uImpGrid.x), rowp = floor(float(vi) / uImpGrid.x);
  vec2 q = vec2(position.x * 0.5 + 0.5, position.y); q = q * (1.0 - 5.0 / 256.0) + 2.5 / 256.0;
  vUvS = vec2((col + q.x) / uImpGrid.x, (rowp * 2.0 + q.y) / uImpGrid.y); vUvW = vec2(vUvS.x, vUvS.y + 1.0 / uImpGrid.y);
  vRight = right * iRot.w; vTo = to; vWorld = wp; vInst = iRot; vEver = dim.z; vUp = position.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
  const impFS = `//#include head
//#include hash
//#include pack
//#include frame
//#include gout
//#include lodfade
in vec2 vUvS; in vec2 vUvW; in vec3 vRight; in vec3 vTo; in vec3 vWorld; flat in vec4 vInst; flat in float vEver; in float vUp;
uniform sampler2D uImpA, uImpB;
void main(){
  float n0 = treeNoise(), n1 = fract(n0 * 7.31 + 0.413);
  if (lodGone(vInst.z, n0)) discard;
  vec4 sA = texture(uImpA, vUvS), sB = texture(uImpB, vUvS), wA = texture(uImpA, vUvW), wB = texture(uImpB, vUvW);
  float sI = sat(uWx.w + (vInst.y - 0.5) * 0.16);
  vec2 cl = floor(vUvS * vec2(2048.0, 1024.0) / 3.0); float k = hash12(cl + vInst.y * 91.0), k2 = hash12(cl * 1.7 + 3.0), k3 = fract(k2 * 5.3 + vInst.y * 5.7);
  float gone = vEver > 0.5 ? 0.0 : step(k, smoothstep(0.42, 0.80, sI));
  float leafy = sB.a * (1.0 - gone);
  vec4 A = sA, Bn = sB;
  if (gone > 0.5 && sB.a > 0.5) { A = wA; Bn = wB; leafy = 0.0; }
  if (A.a < mix(0.38, 0.6, n1)) discard;
  vec3 albedo = A.rgb * A.rgb;
  if (vEver < 0.5 && leafy > 0.3) {
    float turn = smoothstep(0.14, 0.46, sI + (k2 - 0.5) * 0.26); vec3 aut = k3 < 0.4 ? vec3(0.50, 0.33, 0.035) : k3 < 0.75 ? vec3(0.44, 0.13, 0.02) : vec3(0.27, 0.045, 0.015);
    float lum = dot(albedo, vec3(0.3, 0.6, 0.1)); albedo = mix(albedo, aut * clamp(lum / 0.07, 0.4, 1.9), turn);
    albedo = mix(albedo, vec3(0.085, 0.052, 0.026) * clamp(lum / 0.07, 0.5, 1.6), smoothstep(0.52, 0.8, sI + (k2 - 0.5) * 0.2));
  }
  float vr = 0.84 + 0.3 * vInst.y; albedo *= mix(vec3(1.0), vec3(vr * (1.0 + (fract(vInst.y * 7.7) - 0.5) * 0.3), vr, vr * 0.9), leafy);
  vec3 nb = Bn.rgb * 2.0 - 1.0; vec3 N = normalize(vRight * nb.x + vec3(0.0, nb.y, 0.0) + vTo * nb.z);
  // a wood seen from afar is darker than its trees one by one (the crowns shade each other), dull, and lets little light through:
  // full albedo, a glossy card and strong translucency made a carpet of near-white specks against a low sun
  // …and a crown is not one tone: its top and what turns up see the whole sky, its skirts and its inside see the next crown. Told apart, a wood from above is
  // trees; all alike it was dark lumps
  float seen = sat(smoothstep(0.30, 0.98, vUp) * 0.65 + sat(nb.y * 0.7 + 0.15) * 0.45);
  albedo *= mix(1.0, mix(0.46, 0.98, seen), leafy); float open = mix(1.0, mix(0.35, 1.0, seen), leafy); float rough = mix(0.9, 0.8, leafy), trans = 0.3 * leafy, snow = 0.0;
  albedo *= mix(1.0, 0.72, uWx.x);
  if (uWx.z > 0.01) { float nz = hash12(floor(vUvS * vec2(2048.0, 1024.0) / 2.0)); float sm_ = uWx.z * smoothstep(0.55 - uWx.z * 0.5, 0.95 - uWx.z * 0.45, nb.y * 0.6 + 0.4 + (nz - 0.5) * 0.35) * (vEver > 0.5 ? 1.0 : 0.8);
    albedo = mix(albedo, vec3(0.82, 0.86, 0.92), sm_); N = normalize(mix(N, vec3(0.0, 1.0, 0.0), sm_ * 0.5)); trans *= 1.0 - sm_; rough = mix(rough, 0.72, sm_); snow = sm_; }
  writeG(albedo, open, N, rough, 0.0, trans, 0.0, snow);
}`;

  // ── build ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const FRAME = () => LR.render.FRAME;
  F.build = () => {
    if (F.built) return F; F.built = true;
    const G = LR.gpu, tier = G.tier, W = LR.world, r = G.renderer, gl = G.gl, t0 = performance.now();
    const used = F.order.filter((n) => F.inst.some((i) => i.sp === n) || F.farInst.some((i) => i.sp === n)).map((n) => F.defs[n]);
    if (!used.length) return F;
    const at = (F.atlas = paintAtlas(used, LR.qn('leafpx', tier.name === 'low' ? 256 : tier.name === 'medium' ? 512 : tier.name === 'high' ? 768 : 1024)));
    const leafU = { uLeafA: { value: at.A }, uLeafB: { value: at.B } };
    // variants
    const V = (F.variants = []);
    for (const def of used) { def.vars = []; for (let k = 0; k < def.variants; k++) {
      const tree = growTree(def, LR.strHash(def.name + ':' + def.seed + ':' + k)), b0 = meshTree(tree, at, 0), b1 = meshTree(tree, at, 1);
      const R = Math.max(Math.abs(b0.min[0]), Math.abs(b0.max[0]), Math.abs(b0.min[2]), Math.abs(b0.max[2])) * 1.02;
      const v = { def, k, tree, idx: V.length, b: [b0, b1], R, top: b0.max[1] * 1.01, bottom: Math.min(0, b0.min[1]), tris: [b0.ni / 3, b1.ni / 3], trunkR: tree.branches.length && def.kind !== 'bush' ? tree.branches[0].rads[0] * (1 + def.trunk.flare * 0.5) : 0 };
      V.push(v); def.vars.push(v);
    } }
    if (V.length > 16) throw new Error('flora: at most 16 tree variants in use (have ' + V.length + ')');
    const mkU = (v, own) => Object.assign(own || LR.uni(FRAME() + ' uSee uMatA uMatB uTopo uTopoRect'), leafU, {
      uMatP: { value: LR.mat.params }, uTree: { value: new T.Vector4(v.top, v.def.wind.trunk, v.def.wind.branch, v.def.wind.flutter) }, uTwig: { value: new T.Vector3(...hex(v.def.leaf.twig)) }, uFoot: { value: new T.Vector4(...(v.def.trunk && v.def.trunk.foot || [0, 0, 0, 0])) },
      uAut: { value: v.def.leaf.autumn.map((c) => new T.Vector3(...hex(c))) }, uLeafP: { value: new T.Vector4(v.def.evergreen ? 1 : 0, v.def.leaf.trans, v.def.leaf.snow, v.def.leaf.gloss || 0.6) } });
    const defsG = { SNOW_LAYER: LR.mat.L('snow'), LEAF_BIAS: LR.qn('leafbias', 0.5).toFixed(3), LEAF_HASH: LR.qn('leafhash', 0.06).toFixed(3), LEAF_LACE: LR.qn('leaflace', 0.7).toFixed(3), LEAF_PX: at.A.image.width.toFixed(1), LEAF_CELLS: `vec2(${at.COLS}.0, ${at.ROWS}.0)` };
    const geo = (buf, max) => { const g = new T.InstancedBufferGeometry(), a = buf.attrs(); for (const k of ['position', 'normal', 'uv', 'aux', 'meta']) g.setAttribute(k, a[k]); g.setIndex(a.index);
      const ib = new T.InstancedInterleavedBuffer(new Float32Array(Math.max(1, max) * 8), 8, 1); ib.setUsage(T.DynamicDrawUsage); g.setAttribute('iPos', new T.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iRot', new T.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = 0; g.userData.ib = ib; g.userData.attrs = a; return g; };
    const twin = (g0, max) => { const g = new T.InstancedBufferGeometry(), a = g0.userData.attrs; for (const k of ['position', 'normal', 'uv', 'aux', 'meta']) g.setAttribute(k, a[k]); g.setIndex(a.index); const ib = new T.InstancedInterleavedBuffer(new Float32Array(Math.max(1, max) * 8), 8, 1); ib.setUsage(T.DynamicDrawUsage); g.setAttribute('iPos', new T.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iRot', new T.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = 0; g.userData.ib = ib; return g; };
    // instances per variant
    for (const i of F.inst) { const d = F.defs[i.sp]; i.v = d.vars[i.variant % d.vars.length]; (i.v.list = i.v.list || []).push(i); }
    for (const v of V) {
      const n = (v.list || []).length; v.count = n;
      v.mat = LR.material({ vertexShader: treeVS, fragmentShader: treeFS, defines: defsG, side: T.DoubleSide, uniforms: mkU(v) });
      v.smat = LR.material({ vertexShader: treeVS, fragmentShader: treeShadowFS, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2.0, polygonOffsetUnits: 3, uniforms: Object.assign(LR.uni(FRAME()), leafU, { uTree: v.mat.uniforms.uTree, uLeafP: v.mat.uniforms.uLeafP }) });
      v.g = [geo(v.b[0], n), geo(v.b[1], n)]; v.sh = Array.from({ length: LR.render.shadow.n + 1 }, () => twin(v.g[1], n));
      v.mesh = v.g.map((g, l) => { const m = new T.Mesh(g, v.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.name = 'tree:' + v.def.name + v.k + ':' + l; W.scene.add(m); return m; });
      // the shadow: a mesh a cascade and one for the lamps' cubes (70_render SH.sets), each with its own list of copies
      v.smesh = v.sh.map((g, i) => { const m = new T.Mesh(g, v.smat); m.name = 'tree:' + v.def.name + v.k; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.userData.set = true; m.layers.set(i + 1); W.shadowScene.add(m); return m; }); v.sel = []; v.scount = [0, 0, 0];
    }
    LR.render.shadow.sets.push({ fill: (i, test) => { const nC = LR.render.shadow.n, L = LR.U.uSunDir.value; for (const v of F.variants) { const near = v.near || (v.near = []); near.length = 0; const upTo = v.scount[i >= nC ? 2 : nC === 3 ? i : i === 0 ? 0 : 2], g = v.sh[i], ib = g.userData.ib, a = ib.array; let k = 0;
      for (let q = 0; q < upTo; q++) { const t = v.sel[q][1]; if (!test(t.x, t.cy, t.z, t.rad * 1.15 + 0.5)) continue; t.sz = t.x * L.x + t.y * L.y + t.z * L.z; near.push(t); }
      if (i < nC) near.sort(NEARL);      /* (what stands nearer the sun first: the leaves behind it are turned away before they are looked up) */
      for (const t of near) { const o = k++ * 8; a[o] = t.x; a[o + 1] = t.y; a[o + 2] = t.z; a[o + 3] = t.scale; a[o + 4] = t.c; a[o + 5] = t.s; a[o + 6] = t.seed; a[o + 7] = 1; }
      g.instanceCount = k; v.smesh[i].visible = k > 0; if (k) { ib.clearUpdateRanges(); ib.addUpdateRange(0, k * 8); ib.needsUpdate = true; } } } });
    // the billboard atlas: each variant seen from the side, in leaf and bare
    const IC = 8, IRW = 2 * Math.ceil(V.length / IC), CP = 256, impRT = LR.rt(IC * CP, IRW * CP, { count: 2, depth: true, mips: true, min: T.LinearMipmapLinearFilter, filter: T.LinearFilter });
    for (const t of impRT.textures) t.anisotropy = 2;
    r.setRenderTarget(impRT); r.setClearColor(new T.Color(0.3, 0.33, 0.2), 0); r.clear(true, true, false); gl.clearBufferfv(gl.COLOR, 0, new Float32Array([0.3, 0.33, 0.2, 0])); gl.clearBufferfv(gl.COLOR, 1, new Float32Array([0.5, 0.82, 0.78, 0]));      // (both by hand: three multiplies a clear colour by its alpha, so on WebGL the leaves' empty surround was black and every far tree a tenth darker than on WebGPU)
    for (const t of impRT.textures) t.generateMipmaps = false;
    const bcam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 200), bscene = new T.Scene();
    for (const v of V) for (let st = 0; st < 2; st++) {
      const own = { uTime: { value: 0 }, uFrame: { value: 0 }, uRes: U.uRes, uCamPos: { value: new T.Vector3(0, 0, 100) }, uNearFar: U.uNearFar, uViewProj: U.uViewProj, uInvViewProj: U.uInvViewProj, uPrevViewProj: U.uPrevViewProj, uView: U.uView, uProj: U.uProj, uInvProj: U.uInvProj,
        uWx: { value: new T.Vector4(0, 0, 0, st) }, uWx2: { value: new T.Vector4() }, uWind: { value: new T.Vector4(1, 0, 0, 0) }, uNoise: U.uNoise, uMatA: U.uMatA, uMatB: U.uMatB, uTopo: U.uTopo, uTopoRect: U.uTopoRect };
      const bm = LR.material({ vertexShader: treeVS, fragmentShader: treeFS, defines: Object.assign({ BAKE: 1 }, defsG), side: T.DoubleSide, uniforms: mkU(v, own) }); bm.uniforms.uTree.value = new T.Vector4(v.top, 0, 0, 0);
      const g = geo(v.b[0], 1), ia = g.userData.ib.array; ia.set([0, 0, 0, 1, 1, 0, 0.5, 1]); g.userData.ib.needsUpdate = true; g.instanceCount = 1;
      const m = new T.Mesh(g, bm); m.frustumCulled = false; bscene.add(m);
      bcam.left = -v.R; bcam.right = v.R; bcam.bottom = v.bottom; bcam.top = v.top; bcam.updateProjectionMatrix(); bcam.position.set(0, 0, 100); bcam.lookAt(0, 0, 0); bcam.updateMatrixWorld();
      const cx = (v.idx % IC) * CP, cy = (Math.floor(v.idx / IC) * 2 + st) * CP;
      impRT.viewport.set(cx + 2, cy + 2, CP - 4, CP - 4); impRT.scissor.set(cx, cy, CP, CP); impRT.scissorTest = true;
      const last = v.idx === V.length - 1 && st === 1; if (last) for (const t of impRT.textures) t.generateMipmaps = true;
      r.setRenderTarget(impRT); r.render(bscene, bcam); bscene.remove(m); LR.settle(() => { g.dispose(); bm.dispose(); });
    }
    r.setRenderTarget(null); impRT.scissorTest = false; r.setClearColor(0x000000, 1);
    F.impRT = impRT;
    const dims = []; for (let i = 0; i < 16; i++) { const v = V[i]; dims.push(v ? new T.Vector4(v.R, v.top, v.def.evergreen ? 1 : 0, v.bottom) : new T.Vector4(1, 1, 0, 0)); }
    const impMat = LR.material({ vertexShader: impVS, fragmentShader: impFS, side: T.DoubleSide, uniforms: Object.assign(LR.uni(FRAME()), { uImpA: { value: impRT.textures[0] }, uImpB: { value: impRT.textures[1] }, uImpDim: { value: dims }, uImpGrid: { value: new T.Vector4(IC, IRW, 0, 0) } }) });
    const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex(new T.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1)); return g; };
    // near trees that have gone to billboards (changes every frame)
    const gi = quad(), ibI = new T.InstancedInterleavedBuffer(new Float32Array(Math.max(1, F.inst.length) * 8), 8, 1); ibI.setUsage(T.DynamicDrawUsage); gi.setAttribute('iPos', new T.InterleavedBufferAttribute(ibI, 4, 0)); gi.setAttribute('iRot', new T.InterleavedBufferAttribute(ibI, 4, 4)); gi.instanceCount = 0;
    F.impMesh = new T.Mesh(gi, impMat); F.impMesh.frustumCulled = false; F.impMesh.matrixAutoUpdate = false; F.impMesh.visible = false; F.impMesh.renderOrder = 6; W.scene.add(F.impMesh); F.impIB = ibI;
    // the far country (never changes)
    if (F.farInst.length) { const gf = quad(), a = new Float32Array(F.farInst.length * 8); let k = 0; for (const i of F.farInst) { const d = F.defs[i.sp], v = d.vars[i.variant % d.vars.length]; a.set([i.x, i.y, i.z, i.scale, v.idx, i.seed, 1, i.flip], k * 8); k++; }
      const ib = new T.InstancedInterleavedBuffer(a, 8, 1); gf.setAttribute('iPos', new T.InterleavedBufferAttribute(ib, 4, 0)); gf.setAttribute('iRot', new T.InterleavedBufferAttribute(ib, 4, 4)); gf.instanceCount = F.farInst.length;
      const m = new T.Mesh(gf, impMat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = 'trees:far'; m.renderOrder = 6; W.scene.add(m); F.farMesh = m; }
    // what the walker bumps into
    F.trunks = [];
    for (const i of F.inst) { const d = F.defs[i.sp]; i.rad = Math.max(i.v.R, i.v.top * 0.5) * i.scale; i.cy = i.y + i.v.top * 0.5 * i.scale; i.c = Math.cos(i.yaw); i.s = Math.sin(i.yaw);
      if (d.collide && i.v.trunkR > 0.05) { const tr = i.v.trunkR * i.scale * 0.85 + 0.1; W.solidCircle(i.x, i.z, tr, i.y > LR.land.h(i.x, i.z) + 2 ? { tree: true, base: i.y } : { tree: true });      /* (one on a deck is no wall under it) */ F.trunks.push({ x: i.x, z: i.z, r: tr, crown: i.v.R * i.scale, sp: i.sp }); } }
    F.stats = { species: used.length, variants: V.length, planted: F.inst.length, far: F.farInst.length, buildMs: Math.round(performance.now() - t0), tris: V.map((v) => v.def.name + v.k + ' ' + v.tris.join('/')) };
    LR.on('frame', F.update, 30);
    return F;
  };

  // ── every frame: who is in view, and at which level ─────────────────────────────────────────────────────────────
  const fr = new T.Frustum(), pm = new T.Matrix4(), sph = new T.Sphere(), lastS = new T.Vector3(1e9, 0, 0); let sFrame = -99;
  const NEARL = (a, b) => b.sz - a.sz, NEARE = (a, b) => a.dz - b.dz, lastN = new T.Vector3(1e9, 0, 0); let nearest = null;
  F.update = (time, dt, cam) => {
    const V = F.variants, tier = LR.gpu.tier, filmK = LR.RENDER && LR.render.film ? 2.2 : 1, near = tier.treeNear * filmK, mid = tier.treeMid * filmK,      /* (a film: full trees farther out, the change of level far off and small) */ band0 = near * 0.22, band1 = 14;
    cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pm);
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, cnt = V.map(() => [0, 0]), ia = F.impIB.array; let ni = 0, full = 0, half = 0;
    const put = (v, l, i, fade) => { const a = v.g[l].userData.ib.array, o = cnt[v.idx][l]++ * 8; a[o] = i.x; a[o + 1] = i.y; a[o + 2] = i.z; a[o + 3] = i.scale; a[o + 4] = i.c; a[o + 5] = i.s; a[o + 6] = i.seed; a[o + 7] = fade; };
    // the nearest first, put in order again every few metres: what stands behind them is turned away by depth before it is shaded
    if (!nearest || nearest.length !== F.inst.length || lastN.distanceToSquared(cam.position) > 16) { lastN.copy(cam.position); nearest = F.inst.slice(); for (const i of nearest) i.dz = (i.x - cx) * (i.x - cx) + (i.z - cz) * (i.z - cz); nearest.sort(NEARE); }
    for (const i of nearest) {
      sph.center.set(i.x, i.cy, i.z); sph.radius = i.rad * 1.15; if (!fr.intersectsSphere(sph)) continue;
      const v = i.v, d = LR.hyp(i.x - cx, i.y + v.top * i.scale * 0.4 - cy, i.z - cz), k = (i.hero ? 2.4 : 1) * Math.sqrt(i.scale), n0 = near * k, m0 = Math.max(mid * (i.hero ? 1.5 : 1), n0 + band0 + 10);
      if (d < n0) { put(v, 0, i, 1); full++; }
      else if (d < n0 + band0) { const f = (d - n0) / band0; put(v, 0, i, Math.max(0.001, 1 - f)); put(v, 1, i, -Math.max(0.001, f)); full++; half++; }
      else if (d < m0) { put(v, 1, i, 1); half++; }
      else { const f = Math.min(1, (d - m0) / band1); if (f < 1) { put(v, 1, i, Math.max(0.001, 1 - f)); half++; }
        const o = ni++ * 8; ia[o] = i.x; ia[o + 1] = i.y; ia[o + 2] = i.z; ia[o + 3] = i.scale; ia[o + 4] = v.idx; ia[o + 5] = i.seed; ia[o + 6] = f < 1 ? -Math.max(0.001, f) : 1; ia[o + 7] = i.seed < 0.5 ? -1 : 1; }
    }
    for (const v of V) for (let l = 0; l < 2; l++) { const n = cnt[v.idx][l], g = v.g[l], ib = g.userData.ib; g.instanceCount = n; v.mesh[l].visible = n > 0; if (n) { ib.clearUpdateRanges(); ib.addUpdateRange(0, n * 8); ib.needsUpdate = true; } }
    F.impMesh.geometry.instanceCount = ni; F.impMesh.visible = ni > 0; if (ni) { F.impIB.clearUpdateRanges(); F.impIB.addUpdateRange(0, ni * 8); F.impIB.needsUpdate = true; }
    // shadow casters: the lighter tree, nearest first, so each cascade can stop early
    const sf = LR.render.frame;
    if (LR.RENDER || sf - sFrame > 20 || lastS.distanceToSquared(cam.position) > 9) {
      sFrame = sf; lastS.copy(cam.position); const SD = tier.shadowDist + 45, sp = LR.render.shadow.splits, nC = LR.render.shadow.n; let sc = 0;
      const lim = nC === 3 ? [sp[1] + 45, sp[2] + 45, SD] : [sp[1] + 45, SD, SD];
      for (const v of V) { const L = v.list || [], sel = []; for (const i of L) { const d = LR.hyp(i.x - cx, i.z - cz); if (d < SD) sel.push([d, i]); } sel.sort((a, b) => a[0] - b[0]);
        let c0 = 0, c1 = 0; sel.forEach(([d], k) => { if (d < lim[0]) c0 = k + 1; if (d < lim[1]) c1 = k + 1; });
        v.sel = sel; v.scount = [c0, c1, sel.length]; sc += sel.length; }
      F.stats.shadowCasters = sc;
    }
    F.stats.full = full; F.stats.mid = half; F.stats.billboards = ni;
  };
  F.info = () => F.stats;
  // how near a film's camera is to the nearest wood in its picture — stems and boughs, not leaves: metres outside the bark, below 0
  // inside it.  The objects' check (models.lens) does not know the trees: in L07 (2027-01-01) the lens went through the top of a birch's stem,
  // a bar across the whole picture, cut open by the near plane.  That stem was 3 cm thick there: what counts is how wide the wood stands
  // in the picture (`wide`: its radius over its distance; 0.08 is about a sixth of the picture's height), not its size.  Wood beside or
  // behind the lens does not count unless it touches it.  Trees at rest (the wind moves a stem a few centimetres at eye height, a crown by more).
  const lp = new T.Vector3();
  F.lens = (cam, reach = 0.6, wide = 0.08) => { cam.updateMatrixWorld();      /* (a dry run draws nothing, so nothing else has) */ const p = [cam.position.x, cam.position.y, cam.position.z]; let best = null;
    const seen = (x, y, z) => { lp.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (lp.z > -0.02) return false; lp.applyMatrix4(cam.projectionMatrix); return Math.abs(lp.x) < 1.05 && Math.abs(lp.y) < 1.05; };
    for (const i of F.inst || []) { const dx = p[0] - i.x, dz = p[2] - i.z, R = i.rad + 1; if (!i.v || dx * dx + dz * dz > R * R) continue; const sc = i.scale, q = [(dx * i.c - dz * i.s) / sc, (p[1] - i.y) / sc, (dx * i.s + dz * i.c) / sc];
      for (const b of i.v.tree.branches) { if (b.dead) continue;
        for (let j = 1; j < b.pts.length; j++) { const A = b.pts[j - 1], B = b.pts[j], ra = b.rads[j - 1], rb = b.rads[j]; if (Math.max(ra, rb) * sc < 0.006) break;
          const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [q[0] - A[0], q[1] - A[1], q[2] - A[2]], t = LR.sat((u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / Math.max(1e-9, u[0] * u[0] + u[1] * u[1] + u[2] * u[2]));
          const foot = b.level ? 1 : 1 + i.v.def.trunk.flare * Math.exp(-Math.max(0, A[1] + u[1] * t + 0.2) / 0.55), d = (LR.hyp(w[0] - u[0] * t, w[1] - u[1] * t, w[2] - u[2] * t) - (ra + (rb - ra) * t) * foot) * sc, r = (ra + (rb - ra) * t) * sc;
          if (d > reach || (best && d >= best.d) || r < wide * (Math.max(0, d) + r)) continue; let on = d < 0.1;
          for (let k = 0; k <= 16 && !on; k++) { const e = k / 16, X = (A[0] + u[0] * e) * sc, Y = (A[1] + u[1] * e) * sc, Z = (A[2] + u[2] * e) * sc; on = seen(i.x + i.c * X + i.s * Z, i.y + Y, i.z - i.s * X + i.c * Z); }
          if (on) best = { d, id: 'tree:' + i.sp + (b.level ? ':bough' : ':stem'), at: [i.x, i.y, i.z] }; } } }
    return best; };
}
