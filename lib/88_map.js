// machine-wilds · map — the valley seen from above, in the menu: the land lit from one side, its water, roads, walls and woods, drawn
// once from the same ground the walk uses.  On it only what the walker has earned: places it has stood in by name (the rest a small
// ring), relays asleep and awake, tapes found, and the machines the scout camera has recorded, where they are now.  Kept with the
// journey.  LR.map.draw() draws it again; LR.map.marks() lists what it shows (play-check reads that).
{
  const MP = (LR.map = { n: 520, ready: false }); let cv = null, base = null, R = null;
  const extent = () => { const W = LR.world, J = LR.journey, L = LR.land, pts = W.places.map((p) => [p.x, p.z]); if (J && J.def) for (const r of J.all || []) { const a = r !== J.def.last && r.at(); if (a) pts.push([a[0], a[2]]); }
    if (!pts.length) pts.push([0, 0]); const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), s = Math.min(L.half * 2, Math.max(x1 - x0, z1 - z0) + 90);
    const at = (a, b) => LR.clamp((a + b) / 2 - s / 2, -L.half, L.half - s); return { x: at(x0, x1), z: at(z0, z1), s }; };
  const X = (x) => ((x - R.x) / R.s) * MP.n, Y = (z) => ((z - R.z) / R.s) * MP.n;
  // the ground: height as brightness round a hillshade from the north-west, a line every ten metres, water, what is paved, trodden or bare
  const ground = () => { const n = MP.n, L = LR.land, c = document.createElement('canvas'), h = new Float32Array((n + 1) * (n + 1)), st = R.s / n; c.width = c.height = n; let lo = 1e9, hi = -1e9;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const q = L.h(R.x + i * st, R.z + j * st); h[j * (n + 1) + i] = q; if (q < lo) lo = q; if (q > hi) hi = q; }
    const g = c.getContext('2d'), im = g.createImageData(n, n), D = im.data;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, a = h[k], dx = (h[k + 1] - a) / st, dz = (h[k + n + 1] - a) / st, x = R.x + (i + 0.5) * st, z = R.z + (j + 0.5) * st, t = (a - lo) / (hi - lo || 1);
      const sh = LR.clamp(0.62 + (dx * 0.5 + dz * 0.42) / LR.hyp(1, dx, dz), 0.2, 1.25), cover = (q) => { try { return L.coverAt(q, x, z); } catch (e) { return 0; } }; let col = [92 + 66 * t, 100 + 56 * t, 78 + 62 * t];
      const mix = (b, m) => { for (let q = 0; q < 3; q++) col[q] += (b[q] - col[q]) * m; }; mix([158, 128, 90], 0.55 * cover('dirt')); mix([196, 191, 178], 0.8 * cover('paved')); for (let q = 0; q < 3; q++) col[q] *= sh;
      if (Math.floor(a / 10) !== Math.floor(h[k + 1] / 10) || Math.floor(a / 10) !== Math.floor(h[k + n + 1] / 10)) mix([20, 20, 18], 0.38); const w = LR.water ? LR.water.levelAt(x, z) - a : -1; if (w > 0.03) { col = [58, 104, 132]; mix([26, 52, 76], LR.sat(w / 3)); }
      const o = (j * n + i) * 4; D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = 255; }
    g.putImageData(im, 0, 0);
    // trunks are dots, walls and decks are what they cover
    for (const s of LR.world.solids) { if (s.mech) continue; const x = X(s.x), y = Y(s.z); if (x < -20 || y < -20 || x > n + 20 || y > n + 20) continue; if (s.r !== undefined) { g.fillStyle = s.r < 0.75 ? 'rgba(30,48,26,.8)' : 'rgba(150,146,134,.8)'; g.beginPath(); g.arc(x, y, s.r < 0.75 ? 1.5 : (s.r / R.s) * n, 0, 7); g.fill(); }
      else { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; g.fillStyle = 'rgba(196,190,176,.85)'; g.beginPath(); for (let q = 0; q < 4; q++) { const lx = e[q][0] * Math.max(s.hx, 0.35), lz = e[q][1] * Math.max(s.hz, 0.35); g[q ? 'lineTo' : 'moveTo'](X(s.x + lx * s.c + lz * s.s), Y(s.z - lx * s.s + lz * s.c)); } g.closePath(); g.fill(); } }
    return c; };
  MP.marks = () => { const J = LR.journey, W = LR.world, P = LR.player, out = [], on = J && J.def, st = on ? J.state : null;
    for (const p of W.places) { const seen = !on || (st.places && st.places[p.name]); out.push({ k: 'place', x: p.x, z: p.z, name: seen ? p.name : '', on: !!seen }); }
    if (on) { for (const r of J.all) { if (r === J.def.last && !J.open()) continue; const a = r.at(); if (a) out.push({ k: 'relay', x: a[0], z: a[2], name: r === J.goal || r === J.next() ? r.name : '', on: !!st.relays[r.id], next: r === J.next() }); }
      for (const q of J.def.tapes || []) if (st.tapes[q.id]) { const a = q.at(); if (a) out.push({ k: 'tape', x: a[0], z: a[2], name: '', on: true }); } }
    for (const u of (LR.mech && LR.mech.units) || []) { if (u.avatar || !u.pose || !u.pose.W || !u.pose.W.body) continue; if (on && !(J.kindOf && st.log[J.kindOf(u)])) continue; const b = u.pose.W.body.p; out.push({ k: 'machine', x: b[0], z: b[2], name: '', on: true, r: LR.clamp((u.K.spec.height || 6) * 0.4, 5, 11) }); }
    out.push({ k: 'walker', x: P.x, z: P.z, yaw: P.yaw, name: '', on: true }); return out; };
  MP.draw = () => { if (!cv) return; if (!base) { R = extent(); base = ground(); } const g = cv.getContext('2d'), n = MP.n; cv.width = cv.height = n; g.drawImage(base, 0, 0); const M = MP.marks(), E = (m) => [LR.clamp(X(m.x), 8, n - 8), LR.clamp(Y(m.z), 8, n - 8)], taken = [];
    g.lineWidth = 1.5; g.lineJoin = 'round';
    for (const m of M) { const [x, y] = E(m); g.globalAlpha = 1; g.strokeStyle = 'rgba(8,9,11,.85)'; g.beginPath();
      if (m.k === 'place') { g.arc(x, y, m.on ? 3 : 4, 0, 7); g.strokeStyle = 'rgba(241,237,228,.8)'; if (m.on) { g.fillStyle = '#f1ede4'; g.fill(); } g.stroke(); }
      else if (m.k === 'relay') { const q = m.next ? 9 : 7; g.moveTo(x, y - q); g.lineTo(x + q, y); g.lineTo(x, y + q); g.lineTo(x - q, y); g.closePath(); g.fillStyle = m.on ? '#f0b552' : '#17181a'; g.fill(); g.stroke(); if (!m.on) { g.strokeStyle = '#f0b552'; g.stroke(); } }
      else if (m.k === 'tape') { g.fillStyle = '#8fd2ff'; g.fillRect(x - 3.5, y - 2.5, 7, 5); g.strokeRect(x - 3.5, y - 2.5, 7, 5); }
      else if (m.k === 'machine') { g.moveTo(x, y - m.r); g.lineTo(x + m.r, y + m.r * 0.8); g.lineTo(x - m.r, y + m.r * 0.8); g.closePath(); g.fillStyle = '#ff7b5e'; g.fill(); g.stroke(); }
      else { const a = m.yaw, f = [Math.sin(a), -Math.cos(a)]; g.moveTo(x + f[0] * 12, y + f[1] * 12); g.lineTo(x - f[0] * 7 - f[1] * 7, y - f[1] * 7 + f[0] * 7); g.lineTo(x - f[0] * 3, y - f[1] * 3); g.lineTo(x - f[0] * 7 + f[1] * 7, y - f[1] * 7 - f[0] * 7); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.stroke(); } }
    // names last, over everything, and never one over another
    g.font = '600 13px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(8,9,11,.85)';
    for (const m of M.filter((q) => q.name).sort((a, b) => (b.next ? 1 : 0) - (a.next ? 1 : 0))) { const [x0, y0] = E(m), w = g.measureText(m.name).width / 2 + 3, x = LR.clamp(x0, w + 2, n - w - 2); for (const dy of [17, -17, 32, -32]) { const y = y0 + dy; if (y < 9 || y > n - 9 || taken.some((t) => Math.abs(t[0] - x) < t[2] + w && Math.abs(t[1] - y) < 16)) continue; taken.push([x, y, w]); g.strokeText(m.name, x, y); g.fillStyle = m.k === 'relay' ? '#f0b552' : '#f1ede4'; g.fillText(m.name, x, y); break; } }
    g.fillStyle = '#f1ede4'; g.strokeText('N', n - 16, 16); g.fillText('N', n - 16, 16); MP.ready = true; };
  LR.on('place', (p) => { const J = LR.journey; if (!J || !J.def || J.state.places[p.name]) return; J.state.places[p.name] = 1; J.save(); });
  LR.on('init', () => { const E = LR.hud && LR.hud.els; if (LR.RENDER || !E || !E.menu || !LR.world.places.length) return; const box = document.createElement('div'); box.className = 'map';
    const st = document.createElement('style'); st.textContent = LR.set.type(`#lr-menu .map{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:8px 22px;margin:0 0 20px;align-items:end} #lr-menu .map h4{grid-column:1/-1;margin:0} #lr-menu .map canvas{display:block;width:100%;max-width:min(520px,58vh);aspect-ratio:1;border:1px solid rgba(241,237,228,.18)} #lr-menu .map ul{list-style:none;margin:0;padding:0;font-size:12px;line-height:1.9;color:var(--dim)} #lr-menu .map li i{display:inline-block;width:18px;font-style:normal;text-align:center;margin-right:6px} @media (max-width:640px){#lr-menu .map{grid-template-columns:1fr} #lr-menu .map ul{columns:2}}`); document.head.appendChild(st);
    box.innerHTML = '<h4>Map</h4><canvas role="img" aria-label="Map of the valley: the walker, the relays, the places it has been and the machines it has recorded"></canvas><ul><li><i style="color:#fff">▲</i>You</li><li><i style="color:#f0b552">◇</i>Relay asleep</li><li><i style="color:#f0b552">◆</i>Relay awake</li><li><i>●</i>Place you know</li><li><i>○</i>Somewhere new</li><li><i style="color:#8fd2ff">■</i>Tape played</li><li><i style="color:#ff7b5e">▲</i>Machine recorded</li></ul>';
    cv = box.querySelector('canvas'); cv.width = cv.height = MP.n; E.menu.querySelector('header').after(box); LR.on('menu', (open) => { if (open) MP.draw(); }); }, 97);
}
