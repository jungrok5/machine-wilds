// machine-wilds · 35_terrain — the land: a height function sampled to a grid you can edit (level a site, lay a road,
// cut a stream bed), cover maps painted with the same strokes (dirt, paving, leaf litter, grass, flowers, shore),
// and the mesh: 1 m near the middle, coarser rings out to the mountains.
{
  const T = THREE;
  const L = (LR.land = { half: 256, res: 0.5, far: 4096, waterY: -1e9 });
  // the walker's prints: where each foot came down (the last 64; the oldest is replaced), pressed into soft ground by the land
  // shader (70_render, PRINTS).  uPrint: x, z, heading (rad), time it was made · uPrintB: half-length, half-width, centre ahead (m)
  const NPRINT = (L.NPRINT = 64);
  L.prints = { n: 0, U: { uPrint: { value: Array.from({ length: NPRINT }, () => new T.Vector4(0, 0, 0, -1e5)) }, uPrintB: { value: Array.from({ length: NPRINT }, () => new T.Vector4(0.2, 0.1, 0, 0)) } } };
  L.addPrint = (x, z, yaw, t, len = 0.2, wid = 0.1, fwd = 0) => { const k = L.prints.n++ % NPRINT; L.prints.U.uPrint.value[k].set(x, z, yaw, t); L.prints.U.uPrintB.value[k].set(len, wid, fwd, 0); };
  // the machines' own: they set their feet where they set them last time, so each place is a print kept open, ball and toes, whether the machine is there or
  // not.  The NMP nearest the eye are drawn, the last of them fading: uMPrint x, z, heading, ball's radius · uMToes four toe angles (9: none) · uMPrintB toe length, toe width, strength
  const NMP = (L.NMP = 20), V4 = (n, w) => Array.from({ length: n }, () => new T.Vector4(0, 0, 0, w)); Object.assign(L.prints.U, { uMPrint: { value: V4(NMP, 0) }, uMToes: { value: V4(NMP, 9) }, uMPrintB: { value: V4(NMP, 0) } }); let feet = null;
  L.machinePrints = (cam) => { const M = LR.mech; if (!M || !M.units) return; if (!feet || feet.n !== M.units.length) { feet = []; const seen = new Set(); for (const u of M.units) { if (u.fly || u.avatar || !u.plants) continue; for (const l of u.kin.limbs) for (const P of u.plants[l.name] || []) { const k = Math.round(P.x / 0.8) + ":" + Math.round(P.z / 0.8); if (seen.has(k) || l.ball > 3 || LR.water.levelAt(P.x, P.z) > P.y - 0.05) continue; seen.add(k); feet.push({ x: P.x, z: P.z, yaw: P.yaw, l, d: 0 }); } } feet.n = M.units.length; }
    const e = cam.matrixWorld.elements, cx = cam.position.x - e[8] * 9, cz = cam.position.z - e[10] * 9, near = []; for (const f of feet) { f.d = LR.hyp(f.x - cx, f.z - cz); if (f.d < 50) near.push(f); } near.sort((a, b) => a.d - b.d); const far = near.length > NMP ? near[NMP].d : 50, U = L.prints.U;
    for (let i = 0; i < NMP; i++) { const f = near[i]; if (!f) { U.uMPrint.value[i].w = 0; continue; } const l = f.l, t = l.toes.map((a) => (a * Math.PI) / 180); U.uMPrint.value[i].set(f.x, f.z, f.yaw, l.ball); U.uMToes.value[i].set(t[0] === undefined ? 9 : t[0], t[1] === undefined ? 9 : t[1], t[2] === undefined ? 9 : t[2], t[3] === undefined ? 9 : t[3]); U.uMPrintB.value[i].set(l.toeLen, l.ball * 0.66, LR.sat((far - f.d) / 4), 0); } };
  LR.on('frame', (t, dt, cam) => { if (cam && LR.gpu.tier.name !== 'low') L.machinePrints(cam); }, 40);
  L.clearPrints = () => { for (const v of L.prints.U.uPrint.value) v.w = -1e5; };
  LR.on('avatarstep', (e) => L.addPrint(e.p[0], e.p[2], e.yaw || 0, LR.wx ? LR.wx.time || 0 : 0, e.len, e.wid, e.fwd));

  // LR.land.create({ height:(x,z)=>m, half:256, res:.5, far:4096, biome:(x,z,h,slope)=>[forest,rock,snow] })
  L.create = (o) => {
    Object.assign(L, o);
    const n = (L.n = Math.round((L.half * 2) / L.res) + 1), H = (L.H = new Float32Array(n * n));
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = o.height(-L.half + i * L.res, -L.half + j * L.res);
    L.fn = o.height;
    const cn = (L.cn = Math.round((L.half * 2) / 0.5) + 1);                 // cover maps at 0.5 m
    L.splat = new Uint8Array(cn * cn * 4); L.cover = new Uint8Array(cn * cn * 4);
    for (let i = 0; i < cn * cn; i++) { L.splat[i * 4 + 3] = 255; L.cover[i * 4 + 1] = 160; }
    return L;
  };
  const gi = (x) => (x + L.half) / L.res;
  // height anywhere: the edited grid inside, the function outside (edits fade out toward the rim)
  L.h = (x, z) => {
    const fx = gi(x), fz = gi(z), n = L.n;
    if (fx < 0 || fz < 0 || fx > n - 1 || fz > n - 1) return L.fn(x, z);
    const i = Math.min(Math.floor(fx), n - 2), j = Math.min(Math.floor(fz), n - 2), u = fx - i, v = fz - j, H = L.H, k = j * n + i;
    return H[k] * (1 - u) * (1 - v) + H[k + 1] * u * (1 - v) + H[k + n] * (1 - u) * v + H[k + n + 1] * u * v;
  };
  L.normal = (x, z, e = 0.6, out = [0, 1, 0]) => { const dx = L.h(x + e, z) - L.h(x - e, z), dz = L.h(x, z + e) - L.h(x, z - e), l = Math.hypot(dx, 2 * e, dz); out[0] = -dx / l; out[1] = (2 * e) / l; out[2] = -dz / l; return out; };
  const rim = (x, z) => LR.sm(L.half - 4, L.half - 28, Math.max(Math.abs(x), Math.abs(z)));

  // ── editing: every stroke takes world metres ────────────────────────────────────────────────────────────────────
  // visit grid cells within r of a point
  const eachH = (x, z, r, fn) => { const n = L.n, i0 = Math.max(0, Math.floor(gi(x - r))), i1 = Math.min(n - 1, Math.ceil(gi(x + r))), j0 = Math.max(0, Math.floor(gi(z - r))), j1 = Math.min(n - 1, Math.ceil(gi(z + r))); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const wx = -L.half + i * L.res, wz = -L.half + j * L.res; fn(j * n + i, wx, wz); } };
  const eachC = (x0, z0, x1, z1, fn) => { const n = L.cn, c = (v) => (v + L.half) / 0.5, i0 = Math.max(0, Math.floor(c(x0))), i1 = Math.min(n - 1, Math.ceil(c(x1))), j0 = Math.max(0, Math.floor(c(z0))), j1 = Math.min(n - 1, Math.ceil(c(z1))); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * n + i, -L.half + i * 0.5, -L.half + j * 0.5); };
  const segDist = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1e-9; const t = LR.sat(((px - a[0]) * dx + (pz - a[1]) * dz) / l2); return [Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t), t]; };
  const CH = { dirt: [L, 'splat', 0], paved: [L, 'splat', 1], litter: [L, 'splat', 2], grass: [L, 'splat', 3], flowers: [L, 'cover', 0], tall: [L, 'cover', 1], shore: [L, 'cover', 2], fern: [L, 'cover', 3] };
  const setC = (name, k, v, mode) => { const c = CH[name], a = L[c[1]], i = k * 4 + c[2]; const nv = Math.round(LR.sat(v) * 255); a[i] = mode === 'max' ? Math.max(a[i], nv) : mode === 'min' ? Math.min(a[i], nv) : nv; };
  const getC = (name, k) => { const c = CH[name]; return L[c[1]][k * 4 + c[2]] / 255; };
  // level the ground inside an oriented box (a building site) to y (default: the mean), with a soft margin
  L.level = (x, z, hx, hz, yaw = 0, y, margin = 3) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), R = Math.hypot(hx, hz) + margin;
    if (y === undefined) { let sum = 0, cnt = 0; eachH(x, z, Math.hypot(hx, hz), (k, wx, wz) => { const lx = (wx - x) * c - (wz - z) * s, lz = (wx - x) * s + (wz - z) * c; if (Math.abs(lx) <= hx && Math.abs(lz) <= hz) { sum += L.H[k]; cnt++; } }); y = cnt ? sum / cnt : L.h(x, z); }
    eachH(x, z, R, (k, wx, wz) => { const lx = (wx - x) * c - (wz - z) * s, lz = (wx - x) * s + (wz - z) * c; const d = Math.max(Math.abs(lx) - hx, Math.abs(lz) - hz); const w = LR.sm(margin, 0, d) * rim(wx, wz); L.H[k] += (y - L.H[k]) * w; });
    return y;
  };
  L.levelDisc = (x, z, r, y, margin = 4) => { if (y === undefined) y = L.h(x, z); eachH(x, z, r + margin, (k, wx, wz) => { const w = LR.sm(margin, 0, Math.hypot(wx - x, wz - z) - r) * rim(wx, wz); L.H[k] += (y - L.H[k]) * w; }); return y; };
  // a way along points [[x,z],…]: paints `kind` ('dirt' | 'paved'), thins the grass, and eases the ground across its width
  L.road = (pts, width, o = {}) => {
    const kind = o.kind || 'dirt', hw = width / 2, soft = o.soft === undefined ? 1.6 : o.soft, wob = o.wobble === undefined ? 0.9 : o.wobble;
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1], R = hw + soft + 3;
      eachC(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (k, wx, wz) => {
        const [d] = segDist(wx, wz, a, b); const e = d + (LR.fbm(wx * 0.35, wz * 0.35, 3) - 0.5) * 2 * wob;
        const w = LR.sm(hw + soft, hw - 0.3, e); if (w <= 0) return;
        setC(kind, k, w * (o.strength || 1), 'max'); setC('grass', k, 1 - w * 0.98, 'min'); setC('flowers', k, 1 - w, 'min'); setC('fern', k, 1 - w, 'min'); if (kind === 'paved') setC('dirt', k, getC('dirt', k) * (1 - w));
      });
      if (o.ease !== false) { const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5); for (let i = 0; i <= steps; i++) { const t = i / steps, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = o.y !== undefined ? o.y : L.h(x, z); eachH(x, z, hw + 2.5, (k, wx, wz) => { const w = LR.sm(hw + 2.5, hw * 0.5, Math.hypot(wx - x, wz - z)) * 0.5 * rim(wx, wz); L.H[k] += (y - L.H[k]) * w; }); } }
    }
  };
  // a disc of paving or dirt (a square, a yard)
  L.patch = (x, z, r, o = {}) => { const kind = o.kind || 'paved', soft = o.soft || 1.5, wob = o.wobble === undefined ? 0.8 : o.wobble; eachC(x - r - soft - 2, z - r - soft - 2, x + r + soft + 2, z + r + soft + 2, (k, wx, wz) => { const sq = o.box ? Math.max(Math.abs(wx - x) - o.box[0], Math.abs(wz - z) - o.box[1]) + r : Math.hypot(wx - x, wz - z); const e = sq + (LR.fbm(wx * 0.4, wz * 0.4, 3) - 0.5) * 2 * wob; const w = LR.sm(r + soft, r - 0.3, e) * (o.strength || 1); if (w <= 0) return; setC(kind, k, w, 'max'); setC('grass', k, 1 - w, 'min'); setC('flowers', k, 1 - w, 'min'); setC('fern', k, 1 - w, 'min'); if (kind === 'paved') setC('dirt', k, getC('dirt', k) * (1 - w)); }); };
  // the worn earth round a building's foot: an oriented box with a ragged edge
  L.apron = (x, z, hx, hz, yaw = 0, o = {}) => { const c = Math.cos(yaw), s = Math.sin(yaw), R = Math.hypot(hx, hz) + 3, wd = o.width || 1.3; eachC(x - R, z - R, x + R, z + R, (k, wx, wz) => { const lx = (wx - x) * c - (wz - z) * s, lz = (wx - x) * s + (wz - z) * c, d = Math.max(Math.abs(lx) - hx, Math.abs(lz) - hz) + (LR.fbm(wx * 0.6, wz * 0.6, 3) - 0.5) * 1.6; const w = LR.sm(wd, wd * 0.15, d) * (o.strength || 0.75); if (w <= 0) return; if (getC('paved', k) < 0.3) setC('dirt', k, w, 'max'); setC('grass', k, 1 - w * 0.9, 'min'); setC('flowers', k, 1 - w, 'min'); }); };
  // a strip just outside an oriented box where weeds and flowers are left to grow (the foot of a wall, a fence line)
  L.border = (x, z, hx, hz, yaw = 0, o = {}) => { const c = Math.cos(yaw), s = Math.sin(yaw), wd = o.width || 2, R = Math.hypot(hx, hz) + wd + 2; eachC(x - R, z - R, x + R, z + R, (k, wx, wz) => { const lx = (wx - x) * c - (wz - z) * s, lz = (wx - x) * s + (wz - z) * c, d = Math.max(Math.abs(lx) - hx, Math.abs(lz) - hz); if (d < -0.3 || d > wd) return; const n = LR.fbm(wx * 0.33 + 3, wz * 0.33 + 8, 3), w = LR.sm(0.42, 0.62, n) * LR.sm(wd, wd * 0.4, d); if (w <= 0 || getC('paved', k) > 0.3 || getC('dirt', k) > 0.55) return; setC('flowers', k, w * (o.flowers === undefined ? 0.5 : o.flowers), 'max'); setC('tall', k, 0.55 + 0.4 * w, 'max'); setC('fern', k, w * 0.35 * (o.weeds === undefined ? 1 : o.weeds), 'max'); }); };
  // a stream bed along points [[x,z],…]: cut down by depth, shore gravel painted, grass kept off.  o.y(t): bed level along it
  L.carve = (pts, width, depth, o = {}) => {
    const hw = width / 2, bank = o.bank || 3.5; if (pts[0][2] !== undefined && o.keep !== false) L.beds.push({ pts, hw, bank, depth });
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1], steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.0);
      for (let i = 0; i <= steps; i++) { const t = i / steps, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; const wy = a[2] !== undefined ? a[2] + (b[2] - a[2]) * t : undefined;
        eachH(x, z, hw + bank, (k, wx, wz) => { const d = Math.hypot(wx - x, wz - z); const w = LR.sm(hw + bank, hw * 0.35, d); const target = (wy !== undefined ? wy : L.H[k]) - depth * LR.sm(hw + 1.0, hw * 0.2, d) + (wy !== undefined ? 0.5 * LR.sm(hw * 0.6, hw + bank, d) : 0); if (wy !== undefined) L.H[k] = Math.min(L.H[k], LR.lerp(L.H[k], target, w * rim(wx, wz))); else L.H[k] -= depth * w * rim(wx, wz) * 0.34; }); }
      const R = hw + bank + 2;
      eachC(Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, (k, wx, wz) => { const [d] = segDist(wx, wz, a, b); const e = d + (LR.fbm(wx * 0.5, wz * 0.5, 2) - 0.5) * 1.4; const w = LR.sm(hw + 2.2, hw + 0.2, e); if (w <= 0) return; setC('shore', k, w, 'max'); setC('grass', k, 1 - w, 'min'); setC('flowers', k, 1 - w, 'min'); setC('dirt', k, getC('dirt', k) * (1 - w)); });
    }
  };
  // the beds cut again, after something has laid ground over them (the ways the machines wear are brought to level, a brook under them and all: it ran
  // into the ground and out again).  Water cuts through a metre or two of fill, its banks laid back three metres more (what walks there goes through it); under more than that (a bank thrown across the valley) it stays buried
  L.beds = []; L.recarve = (max = 2.4) => { if (!L.beds.length) return 0; const H0 = L.H.slice(), n = L.n, at = (x, z) => H0[Math.round((z + L.half) / L.res) * n + Math.round((x + L.half) / L.res)]; let cut = 0;
    for (const { pts, hw, bank: bank0, depth } of L.beds) for (let s = 0, bank = bank0 + 4.5;  s < pts.length - 1; s++) { const a = pts[s], b = pts[s + 1], steps = Math.ceil(LR.hyp(b[0] - a[0], b[1] - a[1]));
      for (let i = 0; i <= steps; i++) { const t = i / steps, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, y = a[2] + (b[2] - a[2]) * t; if (Math.max(Math.abs(x), Math.abs(z)) > L.half - 2) continue; const over = at(x, z) - (y - depth), k0 = LR.sm(max + depth, max * 0.6 + depth, over); if (over < 0.1 || k0 <= 0) continue;
        eachH(x, z, hw + bank, (k, wx, wz) => { const d = LR.hyp(wx - x, wz - z), y1 = y - depth * LR.sm(hw + 1.0, hw * 0.2, d) + 0.5 * LR.sm(hw * 0.6, hw + bank, d), h = LR.lerp(H0[k], y1, LR.sm(hw + bank, hw * 0.35, d) * k0 * rim(wx, wz)); if (h < L.H[k]) { L.H[k] = h; cut++; } }); } }
    return cut; };
  // a pond: a bowl around (x, z) with radius r, bed `depth` below `level`
  L.pond = (x, z, r, level, depth, o = {}) => {
    const wob = o.wobble || 0.18;
    const edge = (wx, wz) => { const a = Math.atan2(wz - z, wx - x); return r * (1 + wob * (LR.fbm(Math.cos(a) * 1.3 + 5, Math.sin(a) * 1.3 + 9, 3) - 0.5) * 2); };
    eachH(x, z, r * 1.4 + 6, (k, wx, wz) => { const d = Math.hypot(wx - x, wz - z), e = edge(wx, wz); const w = LR.sm(e + 5, e - 1.5, d) * rim(wx, wz); const bowl = level + 0.35 - (depth + 0.35) * LR.sm(e + 0.6, e * 0.35, d); L.H[k] = LR.lerp(L.H[k], Math.min(L.H[k], bowl) * 0.999 + 0.001 * bowl, w); if (d < e + 1.2) L.H[k] = Math.min(L.H[k], bowl); else if (d < e + 10) L.H[k] = Math.max(L.H[k], level + 0.55 * LR.sm(e + 1.0, e + 3.0, d) * LR.sm(e + 10, e + 5.5, d) * rim(wx, wz)); });
    eachC(x - r * 1.4 - 6, z - r * 1.4 - 6, x + r * 1.4 + 6, z + r * 1.4 + 6, (k, wx, wz) => { const d = Math.hypot(wx - x, wz - z), e = edge(wx, wz) + (LR.fbm(wx * 0.5, wz * 0.5, 2) - 0.5) * 1.2; const w = LR.sm(e + 2.4, e * 0.86 - 0.5, d); if (w <= 0) return; setC('shore', k, w, 'max'); setC('grass', k, 1 - w, 'min'); setC('flowers', k, 1 - w, 'min'); });
    L.pondEdge = edge;
  };
  // paint a cover channel from a function of (x, z) → 0..1 over the whole middle.  mode: 'set' | 'max' | 'min' | 'mul'
  L.paint = (name, fn, mode = 'set') => { const n = L.cn; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, v = fn(-L.half + i * 0.5, -L.half + j * 0.5, k); if (v === undefined) continue; if (mode === 'mul') setC(name, k, getC(name, k) * v); else setC(name, k, v, mode); } };
  L.coverAt = (name, x, z) => { const n = L.cn, i = LR.clamp(Math.round((x + L.half) / 0.5), 0, n - 1), j = LR.clamp(Math.round((z + L.half) / 0.5), 0, n - 1); return getC(name, j * n + i); };

  // ── the mesh ────────────────────────────────────────────────────────────────────────────────────────────────────
  // vertex: position f32x3 · normal i8x4 · biome u8x4 (far forest, far rock, snow cap, inner 1/0)
  // rings of different density meet without cracks: on a ring's outer edge the finer side takes the coarser side's
  // straight line (outer = the ring's half-width, coarse = the next ring's step)
  const chunk = (x0, z0, size, step, inner, outer, coarse) => {
    const n = Math.round(size / step), row = n + 1;
    const nv = row * row, P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), B = new Uint8Array(nv * 4), I = []; let v = 0, lo = 1e9, hi = -1e9;
    // outside the edited grid every height is the realm's function, read five times a vertex (normal, four biome reads):
    // remembered per chunk, the far rings cost a quarter of that
    const memo = new Map(), fn = (x, z) => { const k = (x + 8192) * 32768 + (z + 8192); let h = memo.get(k); if (h === undefined) { h = L.fn(x, z); memo.set(k, h); } return h; };
    const raw = inner ? L.h : (x, z) => (Math.max(Math.abs(x), Math.abs(z)) <= L.half ? L.h(x, z) : fn(x, z));
    const hAt = (x, z) => {
      if (outer >= L.far * 2 - 1e-6 && (Math.abs(Math.abs(x) - outer) < 1e-6 || Math.abs(Math.abs(z) - outer) < 1e-6)) return raw(x, z) - 600;
      if (coarse) { const ex = Math.abs(Math.abs(x) - outer) < 1e-6, ez = Math.abs(Math.abs(z) - outer) < 1e-6;
        if (ex && !ez) { const a = Math.floor(z / coarse) * coarse, t = (z - a) / coarse; if (t > 1e-6) return raw(x, a) * (1 - t) + raw(x, a + coarse) * t; }
        else if (ez && !ex) { const a = Math.floor(x / coarse) * coarse, t = (x - a) / coarse; if (t > 1e-6) return raw(a, z) * (1 - t) + raw(a + coarse, z) * t; } }
      return raw(x, z);
    };
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = x0 + i * step, z = z0 + j * step, y = hAt(x, z), e = Math.max(step, 0.75); const dx = raw(x + e, z) - raw(x - e, z), dz = raw(x, z + e) - raw(x, z - e), l = Math.hypot(dx, 2 * e, dz), ny = (2 * e) / l;
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 4] = Math.round((-dx / l) * 127); N[v * 4 + 1] = Math.round(ny * 127); N[v * 4 + 2] = Math.round((-dz / l) * 127);
      // the far rings' vertices are 8 and 32 m apart: a biome read at each one alone (forest or rock, by its own slope) is
      // interpolated into a grid of diamonds you can see from the valley.  There it is the mean of four reads round the vertex.
      let bi = [0, 0, 0]; if (L.biome) { if (inner || step < 8) bi = L.biome(x, z, y, 1 - ny); else { const q = step * 0.5; for (const [ox, oz] of [[-q, -q], [q, -q], [-q, q], [q, q]]) { const px = x + ox, pz = z + oz, h0 = raw(px, pz), ddx = raw(px + q, pz) - raw(px - q, pz), ddz = raw(px, pz + q) - raw(px, pz - q), b = L.biome(px, pz, h0, 1 - (2 * q) / Math.hypot(ddx, 2 * q, ddz)); bi[0] += b[0] / 4; bi[1] += b[1] / 4; bi[2] += b[2] / 4; } } } B[v * 4] = Math.round(LR.sat(bi[0]) * 255); B[v * 4 + 1] = Math.round(LR.sat(bi[1]) * 255); B[v * 4 + 2] = Math.round(LR.sat(bi[2]) * 255); B[v * 4 + 3] = inner ? 255 : 0;
      if (y < lo) lo = y; if (y > hi) hi = y; v++;
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * row + i, b = a + 1, c = a + row, d = c + 1; if ((i + j) & 1) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('biome', new T.BufferAttribute(B, 4, true));
    g.setIndex(new T.BufferAttribute(nv > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
    const cy = (lo + hi) / 2; g.boundingSphere = new T.Sphere(new T.Vector3(x0 + size / 2, cy, z0 + size / 2), Math.hypot(size / 2, size / 2, (hi - lo) / 2 + 2));
    return { g, tris: I.length / 3 };
  };

  // nothing people walk on is level: a gentle swell everywhere inside `radius` (less under paving), so the lines of a
  // lane and the feet of walls are never ruled.  Call it after the ways are laid and before anything is built.
  L.roughen = (amp = 0.09, o = {}) => { const n = L.n, f = o.scale || 0.21, R = o.radius || L.half, H = L.H;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -L.half + i * L.res, z = -L.half + j * L.res; if (x * x + z * z > R * R) continue;
      const pav = L.coverAt('paved', x, z), k = 1 - 0.45 * pav; H[j * n + i] += ((LR.fbm(x * f, z * f, 3) - 0.5) * 2 * amp + (LR.fbm(x * 0.9 + 7, z * 0.9, 2) - 0.5) * amp * 0.45) * k; } };
  L.build = () => {
    const W = LR.world, n = L.n, half = L.half;
    // textures: height (R16F, the grass and the rain read it), splat and cover (RGBA8)
    const hf = new Float32Array(n * n); let lo = 1e9, hi = -1e9; for (let i = 0; i < n * n; i++) { const h = L.H[i]; hf[i] = h; if (h < lo) lo = h; if (h > hi) hi = h; }
    L.minY = lo; L.maxY = hi;
    const half16 = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) half16[i] = T.DataUtils.toHalfFloat(hf[i]);
    const ht = (L.heightTex = new T.DataTexture(half16, n, n, T.RedFormat, T.HalfFloatType)); ht.minFilter = ht.magFilter = T.LinearFilter; ht.wrapS = ht.wrapT = T.ClampToEdgeWrapping; ht.needsUpdate = true;
    const mk = (d) => { const t = new T.DataTexture(d, L.cn, L.cn, T.RGBAFormat, T.UnsignedByteType); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
    // no fern or flower grows on the bed of a brook, nor grass where the water stands over it (sedge at a pond's edge may)
    if (LR.water && LR.water.parts.length) { LR.water.settle(); const q = (2 * half) / L.cn; for (let j = 0; j < L.cn; j++) for (let i = 0; i < L.cn; i++) { const x = -half + (i + 0.5) * q, z = -half + (j + 0.5) * q, y = LR.water.levelAt(x, z); if (y < -1e8) continue;
      const deep = y - L.h(x, z), o = (j * L.cn + i) * 4; if (deep > -0.04) { L.cover[o] = 0; L.cover[o + 3] = 0; } if (deep > 0.1) L.splat[o + 3] = 0; } }
    L.splatTex = mk(L.splat); L.coverTex = mk(L.cover);
    L.rect = new T.Vector4(-half, -half, 1 / (2 * half), 1 / (2 * half));
    L.U = { uSplat: { value: L.splatTex }, uCover: { value: L.coverTex }, uHeight: { value: L.heightTex }, uLandRect: { value: L.rect }, uWaterY: { value: L.waterY } };
    const mat = LR.render.matTerrain(), smat = LR.render.matShadow({ terrain: true });
    let tris = 0;
    const put = (g, shadow) => { const m = new T.Mesh(g, mat); m.matrixAutoUpdate = false; m.name = 'land'; m.renderOrder = 5;      /* (last: its shader is the dearest of the ground's, and what stands on it hides half of it) */ W.scene.add(m); if (shadow) { const s = new T.Mesh(g, smat); s.name = 'land'; s.matrixAutoUpdate = false; W.shadowScene.add(s); } };
    // far rings are joined into one mesh per quarter of the compass: four draws instead of sixty
    const join = (list) => { let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; } const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), B = new Uint8Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0; const box = new T.Box3();
      for (const g of list) { P.set(g.attributes.position.array, v * 3); N.set(g.attributes.normal.array, v * 4); B.set(g.attributes.biome.array, v * 4); const ix = g.index.array; for (let k = 0; k < ix.length; k++) I[i + k] = ix[k] + v; v += g.attributes.position.count; i += ix.length; g.dispose(); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('biome', new T.BufferAttribute(B, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g; };
    // ring 0: 1 m inside ±128 · ring 1: 2 m to ±256 · ring 2: 8 m to ±1024 · ring 3: 32 m to ±far · ring 4: 64 m to ±2·far (at 64 m the mountains
    // were facets you could count: a face a kilometre off is a dozen pixels a step)
    const ring = (inner, outer, cs, step, isInner, shadow, coarse, merged) => { const q = [[], [], [], []];
      for (let z = -outer; z < outer; z += cs) for (let x = -outer; x < outer; x += cs) { if (x >= -inner && x + cs <= inner && z >= -inner && z + cs <= inner) continue; const c = chunk(x, z, cs, step, isInner, outer, coarse); tris += c.tris; if (merged) q[(x + cs / 2 > 0 ? 1 : 0) + (z + cs / 2 > 0 ? 2 : 0)].push(c.g); else put(c.g, shadow); }
      if (merged) for (const l of q) if (l.length) put(join(l), false); };
    const r0 = Math.min(128, half);
    ring(0, r0, 64, 1, true, true, half > r0 ? 2 : 8); if (half > r0) ring(r0, half, 128, 2, true, true, 8);
    ring(half, 1024, 256, 8, false, false, 32, true); ring(1024, L.far, 1024, 32, false, false, 128, true);
    // and out to the horizon: 64 m (at 128 the summits, which stand six to eight kilometres off, had three facets a side) to twice `far` (the camera sees 9 km; without it, where the land is low, its edge was a
    // ruled line across the view with sky under it), the last row let down so the land ends below its own skyline
    ring(L.far, L.far * 2, 2048, LR.gpu && LR.gpu.tier && LR.gpu.tier.name === 'low' || LR.q('farcell') === '128' ? 128 : 64, false, false, 0, true);
    W.stats.tris += tris; L.tris = tris; L.built = true;
    return L;
  };
}
