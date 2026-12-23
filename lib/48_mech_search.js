// machine-wilds · 48_mech_search — a machine leaves its round to look at a place, and comes back to it.  The round is a closed way
// whose footfalls were planned before the walk began (48_mech_gait); this lays one more way at the moment it is wanted: off the round
// in a bend no tighter than the round's own, to a place in front of what was heard, a stand there, and home along another bend.
//   · nothing is blended: a detour keeps the footfalls of the round for the four cycles before it leaves and the four after it is back,
//     so on both sides of the change it is the same foot on the same print, and the body the same function of the same feet
//   · it is walked only if it can be: trunks, walls, low decks, steep ground, deep water and every other machine are kept clear of, and
//     the whole of it is posed and measured first, against the gym's limits.  No way there: the machine only turns its head
//   · while it is planned (a few milliseconds a frame) the machine walks on, its head on the sound: a heavy thing does not spin round
//   LR.mech.search(unit, { x, z }, { hold, time, then }) → true if it will try       u.away: { at, T0, T1, D } while it is off the round
//   LR.mech.planDetour(unit, at, { time })  the generator behind it (scripts/gym.mjs --search runs it to its end)
{
  const M = LR.mech, D2R = M.D2R, TAU = Math.PI * 2, LEAD = 4, mod = (a, n) => ((a % n) + n) % n;
  // which of its lives a unit is in at a time: on its round, away, or on its round again (later by what the detour took)
  M.who = (u, t) => { const e = u.eras; if (!e) return u; for (const q of e) if (t < q.until) return q.X; return e[e.length - 1].X; };

  // ── the shortest path between two headings with bends of one radius (Dubins): six words, each three pieces ──
  const words = (a, b, r) => { const dx = (b.x - a.x) / r, dz = (b.z - a.z) / r, d = LR.hyp(dx, dz), th = Math.atan2(dz, dx), A = mod(a.h - th, TAU), B = mod(b.h - th, TAU), sA = Math.sin(A), sB = Math.sin(B), cA = Math.cos(A), cB = Math.cos(B), cAB = Math.cos(A - B), out = [];
    const put = (w, t, p, q) => { if (t === t && p === p && q === q) out.push({ w, t: [t, p, q], len: (t + p + q) * r }); };
    { const p2 = 2 + d * d - 2 * cAB + 2 * d * (sA - sB); if (p2 >= 0) { const f = Math.atan2(cB - cA, d + sA - sB); put('LSL', mod(f - A, TAU), Math.sqrt(p2), mod(B - f, TAU)); } }
    { const p2 = 2 + d * d - 2 * cAB + 2 * d * (sB - sA); if (p2 >= 0) { const f = Math.atan2(cA - cB, d - sA + sB); put('RSR', mod(A - f, TAU), Math.sqrt(p2), mod(f - B, TAU)); } }
    { const p2 = -2 + d * d + 2 * cAB + 2 * d * (sA + sB); if (p2 >= 0) { const p = Math.sqrt(p2), f = Math.atan2(-cA - cB, d + sA + sB) - Math.atan2(-2, p); put('LSR', mod(f - A, TAU), p, mod(f - B, TAU)); } }
    { const p2 = -2 + d * d + 2 * cAB - 2 * d * (sA + sB); if (p2 >= 0) { const p = Math.sqrt(p2), f = Math.atan2(cA + cB, d - sA - sB) - Math.atan2(2, p); put('RSL', mod(A - f, TAU), p, mod(B - f, TAU)); } }
    return out.sort((p, q) => p.len - q.len); };
  const trace = (a, W, r, step, visit) => { let x = a.x, z = a.z, h = a.h, left = 0; for (let i = 0; i < W.w.length; i++) { const k = W.w[i], L = W.t[i] * r, x0 = x, z0 = z, h0 = h, c = k === 'S' ? 0 : (k === 'L' ? 1 : -1) / r, at = (s) => (c ? [x0 + (Math.sin(h0 + c * s) - Math.sin(h0)) / c, z0 - (Math.cos(h0 + c * s) - Math.cos(h0)) / c, h0 + c * s] : [x0 + Math.cos(h0) * s, z0 + Math.sin(h0) * s, h0]);
      let s = left; for (; s <= L; s += step) { const q = at(s); if (visit(q[0], q[1], q[2]) === false) return false; } left = s - L; const e = at(L); x = e[0]; z = e[1]; h = e[2]; } return { x, z, h }; };

  // ── a way through the trees: steps of one length, straight on or in the tightest bend, the cheapest tried first (hybrid A*).  srcs: poses to
  // start from { x, z, h, g, src }; goal(node) → what to keep of a place reached, or null; heur(x, z) → at least what is left ──
  const TURN = 24, roam = function* (srcs, goal, heur, step, rad, keep, cap = 7000) { const da = TAU / TURN, ds = rad * da, heap = [], best = new Map(), found = []; let pops = 0;
    const push = (n) => { let i = heap.push(n) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; }, pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
    const key = (x, z, h) => (Math.round(x / 3) + 512) * 1024 * TURN + (Math.round(z / 3) + 512) * TURN + (Math.round(mod(h, TAU) / da) % TURN); const seek = (n) => { const k = key(n.x, n.z, n.h), b = best.get(k); if (b !== undefined && b <= n.g) return; best.set(k, n.g); n.f = n.g + heur(n.x, n.z); push(n); };
    for (const q of srcs) seek({ x: q.x, z: q.z, h: q.h, g: q.g || 0, src: q.src, k: '', up: null, n: 0 });
    while (heap.length && pops++ < cap) { const n = pop(); if (pops % 24 === 0) yield; if (best.get(key(n.x, n.z, n.h)) < n.g) continue; const hit = n.n > 1 ? goal(n) : null; if (hit) { found.push({ n, hit }); if (found.length >= keep) break; }
      for (const k of 'SLR') { const c = k === 'S' ? 0 : (k === 'L' ? 1 : -1) / rad, h = n.h + c * ds, x = c ? n.x + (Math.sin(h) - Math.sin(n.h)) / c : n.x + Math.cos(h) * ds, z = c ? n.z - (Math.cos(h) - Math.cos(n.h)) / c : n.z + Math.sin(h) * ds; if (!step(n, { w: k, t: [da] })) continue; seek({ x, z, h, g: n.g + ds * (c ? 1.12 : 1) + (n.k && n.k !== k ? 1.5 : 0), src: n.src, k, up: n, n: n.n + 1 }); } }
    return found; };
  const steps = (n) => { let w = ''; const t = []; for (; n && n.k; n = n.up) { if (w[0] === n.k) t[0] += TAU / TURN; else { w = n.k + w; t.unshift(TAU / TURN); } } return { w, t }; }, joined = (a, b, r) => { const W = { w: a.w + (b ? b.w : ''), t: a.t.concat(b ? b.t : []) }; W.len = W.t.reduce((p, q) => p + q, 0) * r; return W; };

  // ── what is in the way: solids in squares of eight metres (made again when their number changes) ──
  let grid = null; const CELL = 8;
  const around = () => { const S = (LR.world && LR.world.solids) || []; if (grid && grid.n === S.length) return grid; grid = { n: S.length, m: new Map() }; for (const s of S) { if (s.mech) continue; const R = (s.r !== undefined ? s.r : LR.hyp(s.hx, s.hz)) + 10; for (let i = Math.floor((s.x - R) / CELL); i <= Math.floor((s.x + R) / CELL); i++) for (let j = Math.floor((s.z - R) / CELL); j <= Math.floor((s.z + R) / CELL); j++) { const k = i * 4096 + j; let a = grid.m.get(k); if (!a) grid.m.set(k, (a = [])); a.push(s); } } return grid; };
  const clearFor = (u) => { const L = LR.land, g = u.K.spec.gait, half = Math.min(u.track / 2 + 1.2, 9), top = u.K.spec.height || u.K.spec.ride * 2.2, deep = (g.wade === undefined ? 2.5 : g.wade) * 0.8, minY = Math.cos((g.footTilt || 26) * D2R * 0.85), n = [0, 1, 0], G = around(), memo = new Map(), lim = L.half - 14;
    return (x, z) => { const key = Math.round(x) * 4096 + Math.round(z); let v = memo.get(key); if (v !== undefined) return v; v = Math.abs(x) < lim && Math.abs(z) < lim; const y = v ? L.h(x, z) : 0;
      if (v) for (const s of G.m.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || []) { if (s.y0 !== undefined && s.y0 > y + top) continue; const dx = x - s.x, dz = z - s.z; if (s.r !== undefined ? LR.hyp(dx, dz) < s.r + half : Math.abs(dx * s.c - dz * s.s) < s.hx + half && Math.abs(dx * s.s + dz * s.c) < s.hz + half) { v = false; break; } }
      if (v) { L.normal(x, z, Math.max(1.5, u.wb * 0.3), n); if (n[1] < minY) v = false; } if (v && LR.water && LR.water.levelAt) { const w = LR.water.levelAt(x, z) - y; if (w > deep) v = false; } memo.set(key, v); return v; }; };
  // a wall, a pier or a deck on the ground between two places: it would stand where it cannot see what it came for
  const hidden = (x0, z0, x1, z1) => { const G = around(), n = Math.ceil(LR.hyp(x1 - x0, z1 - z0) / 2); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; for (const s of G.m.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || []) { if (s.r !== undefined || LR.hyp(s.hx, s.hz) < 2.5 || (s.y0 !== undefined && s.y0 > LR.land.h(x, z) + 6)) continue; const dx = x - s.x, dz = z - s.z; if (Math.abs(dx * s.c - dz * s.s) < s.hx && Math.abs(dx * s.s + dz * s.c) < s.hz) return true; } } return false; };
  // the tightest bend of the round it walks: what the gym has passed is what a detour may ask for
  const bend = (u) => { const R = u.R; if (R.bend) return R.bend; let r = 1e9; const e = Math.max(3, u.wb / 2); for (let s = 0; s < R.len; s += 2) { const a = R.at(s - e), b = R.at(s), c = R.at(s + e), h = Math.abs(LR.wrapPi(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))); if (h > 1e-4) r = Math.min(r, e / h); } return (R.bend = Math.max(r, u.wb * 0.9)); };
  // where its body is at a clock time (no pose: a phase and a place on the way)
  const placeAt = (u, t) => { const X = M.who(u, t); if (X.post) return { x: X.post[0], z: X.post[1] }; return X.bodyAt(X.Sof(M.phase(X, t + (X.offset || 0)).u)); };
  const girth = (u) => Math.max(u.wb || 2, u.track || 2) * 0.55 + u.K.spec.ride * 0.25;
  // the clock time (at or after t) at which it comes to phase k
  const when = (X, k, t, far = 400) => { let lo = t, hi = t + far; const at = (q) => M.phase(X, q + (X.offset || 0)).u; if (at(hi) < k) return null; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (at(m) < k) lo = m; else hi = m; } return hi; };

  M.planDetour = function* (u, to, o = {}) {
    const { footing, setFoot, allDown } = M.gait, R = u.R, S = u.K.spec, g = S.gait, L = LR.land, legs = u.kin.limbs, time = o.time || 0, per = g.stride / g.duty, T = u.T, E = u.ease, rad = bend(u) * (o.tight || (S.search && S.search.tight) || 1), clear = clearFor(u), stand = o.stand || (S.search && S.search.stand) || S.ride * 1.4 + u.wb, soon = o.soon || 5, no = (why) => ({ why });
    const gap = allDown(u.off, g.duty); if (gap === null || !R || u.eras) return no('it cannot stand or is away');
    // far from its halts: it leaves and comes back at a walk
    const quiet = (k) => u.haltList.every((h) => { const d = mod(k - h.u, u.N); return Math.min(d, u.N - d) > 3.2; }), ph = M.phase(u, time + (u.offset || 0));
    const leave = []; for (let k = Math.floor(ph.u) + 2; k < ph.u + 16 && leave.length < 3; k++) { if (!quiet(k)) continue; const tk = when(u, k - 1, time); if (tk === null || tk < time + soon) continue; if (tk > time + 32) break; leave.push({ k, t: tk }); k += 1; }
    // (asked to come from far: it may walk on along its round first, to where the round passes nearer)
    if (o.ahead) { const more = []; for (let k = Math.floor(ph.u) + 16; k < ph.u + 400; k += 3) { if (!quiet(k)) continue; const tk = when(u, k - 1, time, o.ahead + 60); if (tk === null || tk > time + o.ahead) break; const a = R.at(u.Sof(k)); more.push({ k, t: tk, far: LR.hyp(a[0] - to.x, a[1] - to.z) }); } more.sort((a, b) => a.far + (a.t - time) * 0.5 - b.far - (b.t - time) * 0.5); leave.push(...more.slice(0, 5)); }
    if (!leave.length) return no('it is standing');
    const headOn = (s) => { const a = R.at(s - 0.2), b = R.at(s + 0.2); return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, h: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
    // places to stand: round what was heard, as far off as it is polite for something this size, facing it or walking past it
    const spots = []; for (const m of [1, 1.35, 1.8]) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + m, x = to.x + Math.cos(a) * stand * m, z = to.z + Math.sin(a) * stand * m; if (!clear(x, z)) continue; const dark = hidden(x, z, to.x, to.z) ? 1 : 0; for (const t of [0, 0.7, -0.7, 1.4, -1.4]) spots.push({ x, z, h: a + Math.PI + t, m, t, dark }); }
    const ways = [], most = o.most || 150, seen = { n: 0 };
    const free = (a, W) => { let y = null, i = 0; return trace(a, W, rad, 1.2, (x, z) => { if (!clear(x, z)) return false; if (i++ % 4 === 0) { const q = L.h(x, z); if (y !== null && Math.abs(q - y) > 4.8 * 0.34) return false; y = q; } }); };
    for (const v of leave) { const B = headOn(u.Sof(v.k) + u.wb / 2), back = []; for (const d of [-24, -6, 12, 30, 50, 75, 110, 150]) { let k = v.k + Math.round(d / per); while (!quiet(k)) k++; if (!back.some((q) => q.k === k)) back.push({ k, C: headOn(u.Sof(k) - u.wb / 2) }); }
      for (const p of spots) { const near = LR.hyp(p.x - B.x, p.z - B.z); if (near > most) continue; let go = null; for (const W of words(B, p, rad)) { if (W.len > most) break; if (free(B, W)) { go = W; break; } } if (++seen.n % 4 === 0) yield; if (!go) continue;
        for (const b of back) { for (const W of words(p, b.C, rad)) { if (W.len > most * 1.2) break; if (!free(p, W)) continue; ways.push({ v, B, p, go, b, home: W, cost: go.len * 1.4 + W.len + 30 * (p.m - 1) + 9 * Math.abs(p.t) + 45 * p.dark }); break; } } } if (ways.length) break; }
    ways.sort((a, b) => a.cost - b.cost); let last = 'no way there';
    const tries = [], coming = new Map(); for (const w of ways) { const c = coming.get(w.b.k) || 0; if (c < 2) { coming.set(w.b.k, c + 1); tries.push(w); } }      // (the shortest two for each place to come back at: what fails is mostly who is there by then)
    for (const w of tries.slice(0, 9)) { yield; const r = yield* lay(w); if (r.D) return r; last = r.why; }
    // no single bend does it: in and out between the trees, and home to wherever on its round that comes out
    const srcs = leave.map((v) => { const B = headOn(u.Sof(v.k) + u.wb / 2); return Object.assign(B, { g: (v.t - leave[0].t) * 0.9, src: v }); }).filter((B) => LR.hyp(B.x - to.x, B.z - to.z) < most), ends = [];
    const there = yield* roam(srcs, (n) => { const d = LR.hyp(n.x - to.x, n.z - to.z); if (d < stand * 0.85 || d > stand * 2 || ends.some((e) => LR.hyp(e[0] - n.x, e[1] - n.z) < 9 && Math.cos(e[2] - n.h) > 0.6) || hidden(n.x, n.z, to.x, to.z)) return null; ends.push([n.x, n.z, n.h]); return 1; }, (x, z) => 1.6 * Math.max(0, LR.hyp(x - to.x, z - to.z) - stand * 1.3), free, rad, 8, 9000);      // (many: a place between trees may have no way out but back)
    if (!there.length) return no(last); const k9 = Math.floor(ph.u), doors = []; for (let i = 0; i < u.N; i += 3) { const k = k9 + i; if (quiet(k)) doors.push({ k, C: headOn(u.Sof(k) - u.wb / 2) }); }
    let tried = 0; for (const e of there) { if (tried > 4) break; const p = { x: e.n.x, z: e.n.z, h: e.n.h }, go = joined(steps(e.n), null, rad), used = []; if (go.len > most * 1.4) continue; let c = 0;
      const homes = yield* roam([{ x: p.x, z: p.z, h: p.h }], (n) => { if (n.n > 40 && ++c % 2) return null; for (const b of doors) { const d = LR.hyp(b.C.x - n.x, b.C.z - n.z); if (d > 40 || used.some((q) => Math.abs(q - b.k) < 9)) continue; for (const W of words(n, b.C, rad)) { if (W.len > d * 1.6 + 25) break; if (free(n, W)) { used.push(b.k); return { b, W }; } } } return null; }, (x, z) => { let m = 1e9; for (const b of doors) { const d = LR.hyp(b.C.x - x, b.C.z - z); if (d < m) m = d; } return Math.max(0, m - 8); }, free, rad, 3, 4000);
      if (homes.length) tried++; for (const q of homes) { yield; const r = yield* lay({ v: e.n.src, B: headOn(u.Sof(e.n.src.k) + u.wb / 2), p, go, b: q.hit.b, home: joined(steps(q.n), q.hit.W, rad) }); if (r.D) return r; last = r.why; } }
    return no(last);

    function* lay(w) {
      const k0 = w.v.k, kA = k0 - LEAD, px = [], pz = []; const add = (x, z) => { px.push(x); pz.push(z); }; trace(w.B, w.go, rad, 0.25, add); trace(w.p, w.home, rad, 0.25, add); add(w.b.C.x, w.b.C.z);
      const tab = new Float64Array(px.length); for (let i = 1; i < px.length; i++) tab[i] = tab[i - 1] + LR.hyp(px[i] - px[i - 1], pz[i] - pz[i - 1]); const Lm = tab[px.length - 1], Lgo = Lm * (w.go.len / (w.go.len + w.home.len));
      // distance along it, from where the body is at the lead's first cycle: the round · the detour · the round
      const sA = u.Sof(kA), sB = u.Sof(k0) + u.wb / 2 - sA, sC = u.Sof(w.b.k) - u.wb / 2, D = Object.create(u); D.eras = null; D.ff = new Map(); D.lifts = null; D._lg = null; D.of = u;
      const at = (s) => { if (s <= sB) return R.at(sA + s); if (s >= sB + Lm) return R.at(sC + s - sB - Lm); const q = s - sB; let lo = 0, hi = px.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m] <= q) lo = m; else hi = m; } const f = (q - tab[lo]) / Math.max(1e-9, tab[hi] - tab[lo]); return [px[lo] + (px[hi] - px[lo]) * f, pz[lo] + (pz[hi] - pz[lo]) * f]; };
      D.R = { name: 'detour', at, len: 1e9, sx: px, sz: pz }; D.bodyAt = (s) => { const a = at(s + u.wb / 2), b = at(s - u.wb / 2); return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, h: Math.atan2(a[1] - b[1], a[0] - b[0]) }; };
      const s0 = sB - u.wb / 2, s1 = sB + Lm + u.wb / 2, NQ = Math.max(32, Math.round((s1 - s0) / 1.5)), ds = (s1 - s0) / NQ, U = new Float64Array(NQ + 1); { let acc = 0, wp = 1; const k = g.steepSlow === undefined ? 1 : g.steepSlow; for (let i = 0; i <= NQ; i++) { const s = s0 + i * ds, a = at(s - u.wb / 2), b = at(s + u.wb / 2), gr = Math.abs(L.h(b[0], b[1]) - L.h(a[0], a[1])) / Math.max(1, u.wb), q = 1 / (1 + 0.82 * k * Math.min(1, (gr / 0.3) ** 2)); if (i) acc += ds / ((q + wp) / 2); wp = q; U[i] = acc; } }
      const Nd = Math.max(4, Math.round(U[NQ] / per)), kB = k0 + Nd, kE = kB + LEAD; if (Math.abs(U[NQ] / per / Nd - 1) > 0.05) return no('too short to fit its stride'); { const q = Nd / U[NQ]; for (let i = 0; i <= NQ; i++) U[i] *= q; }
      D.N = LEAD + Nd + LEAD; D.stride = ((s1 - s0) / Nd) * g.duty;
      D.Sof = (uu) => { if (uu <= k0) return u.Sof(uu) - sA; if (uu >= kB) return u.Sof(uu - kB + w.b.k) - sC + sB + Lm; const f = uu - k0; let lo = 0, hi = NQ; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (U[m] <= f) lo = m; else hi = m; } return s0 + (lo + (f - U[lo]) / Math.max(1e-9, U[hi] - U[lo])) * ds; };
      D.plants = {}; for (const l of legs) { const list = (D.plants[l.name] = []), own = u.plants[l.name], of = (k) => Object.assign({}, own[mod(k, own.length)]);
        for (let k = kA; k < kE; k++) { const c = k + u.off[l.name] + g.duty / 2; let P; if (c <= k0) P = of(k); else if (c >= kB) P = of(k - kB + w.b.k); else { const b = D.bodyAt(D.Sof(c)), fw = [Math.cos(b.h), Math.sin(b.h)], rt = [-Math.sin(b.h), Math.cos(b.h)], f = footing(u, l, b.x + fw[0] * l.home[0] + rt[0] * l.home[1], b.z + fw[1] * l.home[0] + rt[1] * l.home[1]); P = setFoot(u, l, { x: f[0], z: f[1], yaw: b.h, moved: f[2] }); } list[mod(k, D.N)] = P; } yield; }
      M.swings(D);
      // the timetable: it walks there, stands, looks, and walks home; how long it stands is what lets it back in among the others
      let kH = k0; while (D.Sof(kH + gap) < sB + Lgo - u.wb / 2 && kH < kB) kH++; const uH = Math.min(kH, kB - 2) + gap; if (uH < k0 + E / (2 * T) + 0.5) return no('too near its round'); const mv = S.moves && S.search && S.search.move ? S.moves[S.search.move] : null, hold0 = Math.max(o.hold || 14, mv ? mv.dur + 5.5 : 0);
      const table = (hold) => { const e = E / (2 * T), h = { u: uH, hold, move: mv, name: S.search && S.search.move }, seg = []; let t = 0; const put = (k, dt, u0) => { seg.push({ k, t0: t, t1: t + dt, u0, h: k === 'walk' || k === 'dec' ? undefined : h }); t += dt; }; put('walk', (uH - e - kA) * T, kA); put('dec', E, uH - e); h.t0 = t; put('hold', hold, uH); put('acc', E, uH); put('walk', (kE - uH - e) * T, uH + e); D.seg = seg; D.lap = t; D.haltList = [h]; };
      if (o.within && w.v.t - time + Lgo * g.duty * T / D.stride > o.within) return no('it would be too long');
      const T0 = w.v.t; D.offset = (LEAD - 1) * T - T0; const back = Object.create(u); back.eras = null; back.ff = new Map(); const tc = when(Object.assign(Object.create(u), { offset: 0 }), mod(w.b.k, u.N) + 1, 0, u.lap); if (tc === null) return no('no time to come back at');
      const rest = M.units.filter((q) => q !== u && !q.fly && !q.avatar && (q.post || q.R)), mine = girth(u); let T1 = 0, fits = false;
      for (let hold = hold0; hold <= hold0 + 96 && !fits; hold += 8) { table(hold); T1 = D.lap - (LEAD - 1) * T - D.offset; back.offset = mod(tc - T1, u.lap); fits = true;
        for (const q of rest) { const need = mine + girth(q) + 3, same = q.R === R; for (let t = T0; t < T1 && fits; t += 2) { const a = D.bodyAt(D.Sof(M.phase(D, t + D.offset).u)), b = placeAt(q, t); if (LR.hyp(a.x - b.x, a.z - b.z) < need) fits = false; } if (same) for (let t = T1; t < T1 + u.lap && fits; t += 3) { const a = back.bodyAt(back.Sof(M.phase(back, t + back.offset).u)), b = placeAt(q, t); if (LR.hyp(a.x - b.x, a.z - b.z) < need) fits = false; } if (!fits) break; } yield; }
      if (!fits) return no('another machine is in the way');
      // walked once before it is walked: the gym's numbers, seven times a second (gym --search measures the same ways in full)
      D.from = T0 + D.offset; D.to = T1 + D.offset; const bs = {}, sway = 0.94 * Math.min(2.8, Math.max(1.6, 3.2 - 0.02 * (S.tonnes || 100))), hist = []; let n = 0, bad = null, over = 0, all = 0;
      for (let t = D.from; t <= D.to && !bad; t += 0.15) { if (t > D.haltList[0].t0 + 1 && t < D.haltList[0].t0 + D.haltList[0].hold - 4 && n % 5) { n++; hist.length = 0; continue; } const r = M.poseAt(D, t - D.offset), c = r.cmd; all++;
        { hist.push(r.W.body.p); const e = hist.length - 1; if (e >= 4) { const a = hist[e - 4], b = hist[e - 2], q = hist[e]; if (LR.hyp(q[0] - 2 * b[0] + a[0], q[1] - 2 * b[1] + a[1], q[2] - 2 * b[2] + a[2]) / 0.09 > sway) bad = 'it is thrown about'; } } if (Math.abs(c.fix) > 1e-4) over++;
        for (const l of legs) { const sol = r.sols[l.name]; if (sol.clamp > 0.002) bad = 'a leg runs out'; l.bends(sol).forEach((b, j) => { const key = l.name + j; if (bs[key] === undefined) bs[key] = Math.sign(b) || 1; else if (Math.sign(b) !== bs[key]) bad = 'a joint turns over'; if (Math.abs(b) / D2R > 165) bad = 'a joint folds shut'; }); for (let j = 1; j < l.n; j++) if (sol.J[j][1] - L.h(sol.J[j][0], sol.J[j][2]) < 0.06) bad = 'a knee touches';
          for (let j = 0; j < l.n; j++) { const an = l.anchors && l.anchors[l.jointNames[j]]; if (!l.acts[j] || !an) continue; const q = M.actPoints(l, sol, j, an), len = M.v.len(M.v.sub(q[1], q[0])), eyes = 2.2 * an.r; if ((an.Bl + an.Rl + eyes - len) / an.Bl < 0.17 || len < an.Bl + eyes + 1.4 * an.r) bad = 'a rod leaves its barrel'; } }
        const bb = S.belly || [u.wb * 0.6, S.ride * 0.12, u.track * 0.3]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const p = M.apply(c.body, [sx * bb[0], -bb[1], sz * bb[2]]); if (p[1] - L.h(p[0], p[2]) < 0.55) bad = 'its belly touches'; } if (++n % 6 === 0) yield; }
      if (bad) return no(bad); if (over / all > 0.02) return no('ground too broken');
      for (const l of legs) for (const P of D.plants[l.name]) { const nn = L.normal(P.x, P.z, Math.max(0.5, l.ball * 1.5), [0, 1, 0]); if (Math.acos(LR.clamp(nn[1], -1, 1)) / D2R > (g.footTilt || 26) + 3.5) return no('too steep for its feet'); }
      return { D, back, T0, T1, at: { x: w.p.x, z: w.p.z }, arrive: D.haltList[0].t0 - D.offset, len: Lm };
    }
  };

  // ── live: one machine at a time thinks of it, a few milliseconds a frame ──
  let job = null; const jobs = [];
  M.canSearch = (u) => !!(u && u.K.spec.search && !u.eras && !u.post && !u.fly && !u.avatar && u.R && u.seg);
  M.search = (u, to, o = {}) => { if (!M.canSearch(u) || (job && job.u === u) || jobs.length > 2 || jobs.some((j) => j.u === u)) return false; jobs.push({ u, to, o }); return true; };
  M.searching = () => M.units.filter((u) => u.away);
  let was = 0; M.thinkSearch = (time, ms = LR.clamp((time - was) * 150, 2.5, 12)) => { was = time;      // (a share of the frame: at ten frames a second four times as much, or the time to leave is past before the way is found)
    for (const u of M.units) if (u.away && time > u.away.T1 + 8) { const a = u.away; u.offset = a.back.offset; u.eras = null; u.away = null; u.ff = null; u.lifts = null; u._lg = null; }      // home again: the round's own clock, set back by what it took
    if (!job) { const j = jobs.shift(); if (!j) return; job = j; j.it = M.planDetour(j.u, j.to, Object.assign({}, j.o, { time })); }
    const t0 = performance.now(); let r; do r = job.it.next(); while (!r.done && performance.now() - t0 < ms); if (!r.done) return;
    const { u, to, o } = job, q = r.value; job = null; if (q.D && time < q.T0 - 0.1) { u.eras = [{ until: q.T0, X: Object.assign(Object.create(u), { eras: null }) }, { until: q.T1, X: q.D }, { until: Infinity, X: q.back }]; u.away = Object.assign({ to }, q); if (o.then) o.then(u.away); } else if (o.fail) o.fail(q.why || 'too late'); };
}
