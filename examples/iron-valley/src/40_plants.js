// Machine Wilds · what grows.  A dark wood of spruce and pine that has had the valley to itself for a long time, birch and
// brush by the water and wherever a machine has opened the canopy, young firs at every edge and in the cracks of what
// people built.  Nothing grows on the machines' ways: they are walked too often.
V.plants = () => {
  const F = LR.flora, MD = LR.models, L = LR.land, M = LR.mech, W = LR.world;
  const wet = (x, z) => LR.water.levelAt(x, z) > L.h(x, z) - 0.35, paved = (x, z) => L.coverAt('paved', x, z) > 0.3, way = (x, z) => M.wayDist(x, z);
  const clear = (x, z, pad = 0.9) => { for (const s of W.solids) { if (s.mech || s.y0 !== undefined) continue; if (s.r !== undefined) { if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return false; } else { const dx = x - s.x, dz = z - s.z, lx = dx * s.c - dz * s.s, lz = dx * s.s + dz * s.c; if (Math.abs(lx) < s.hx + pad && Math.abs(lz) < s.hz + pad) return false; } } return true; };
  const onDeck = (x, z) => V.deck && Math.abs(x - V.deck.x) < V.deck.w / 2 + 2.5 && z > V.viaduct.piers[0] - 8 && z < V.viaduct.piers[5] + 8;
  const spots = V.relaySpots(), tapes = V.tapeSpots(), relay = (x, z) => spots.some((s) => Math.hypot(x - s.x, z - s.z) < 4.5) || tapes.some((s) => Math.hypot(x - s.x, z - s.z) < 1.6);      // (the yard's stood behind a spruce)
  // the fifth woodlouse lies in the open, and between it and its kind there is room for a thing two metres wide and somebody walking ahead of it
  const lane = (x, z) => { let b = Math.hypot(x - V.fifth.x, z - V.fifth.z) - 2; const H = V.homeward; for (let i = 1; i < H.length; i++) { const ax = H[i - 1][0], az = H[i - 1][1], dx = H[i][0] - ax, dz = H[i][1] - az, t = LR.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b < 2; };
  const avoid = (x, z) => wet(x, z) || lane(x, z) || relay(x, z) || paved(x, z) || way(x, z) < 2.6 || !clear(x, z, 1.8) || onDeck(x, z) || L.coverAt('dirt', x, z) > 0.45;
  // the young broadleaf is a quiet green, not lime: three-quarters of the stock birch's (and brush's) saturation and value
  F.defs.birch.leaf.summer = ['#4c6438', '#576f40', '#415931']; F.defs.birch.leaf.trans = 0.6;
  // … and hung with more and smaller sprays, with air between their leaves: large ones read as torn sheets close to
  Object.assign(F.defs.birch.leaf, { size: [0.62, 0.92], perTwig: 14, twigs: 6, leafStep: 0.075, leafFill: 0.6, leafLen: 0.085, leafAspect: 0.42, leafTurn: 0.6, tilt: 0.8 }); Object.assign(F.defs.bush.leaf, { perTwig: 10, twigs: 6, leafStep: 0.078, leafFill: 0.62, leafLen: 0.1, leafTurn: 0.6, tilt: 0.7 });
  F.defs.bush.leaf.summer = ['#3b542e', '#476036', '#324928'];
  // stands: the wood grows in runs of 50–200 m — dark spruce, mixed spruce and pine, lighter birch — with clearings between, not
  // tree by tree; the far forest and the land's paint of it (lib/70_render) follow the same field
  const stand = (x, z) => LR.fbm(x * 0.0075 + 13, z * 0.0075 + 5, 3), glade = (x, z) => LR.sm(0.64, 0.72, LR.fbm(x * 0.011 + 3, z * 0.011 + 17, 2));
  const kinds = (x, z) => { const q = stand(x, z); return q < 0.43 ? [['spruce', 6], ['pine', 0.8]] : q < 0.57 ? [['spruce', 3], ['pine', 3], ['birch', 0.3]] : [['birch', 3], ['pine', 1.3], ['spruce', 0.8]]; };
  V.stand = stand;
  // heroes: the pines of the lookout, a great spruce over the hall, birches at the tarn
  F.plant('pine', V.lookout.x + 7, V.lookout.z + 8, { scale: 1.35, hero: true, yaw: 1.1 }); F.plant('pine', V.lookout.x - 9, V.lookout.z + 3, { scale: 1.1, hero: true, yaw: 4.0 }); F.plant('spruce', V.hall.x - 25, V.hall.z + 9, { scale: 1.6, hero: true });      // (ten metres from the depot's relay: from four its boughs hid the lamp that says it is awake)
  F.plant('birch', V.tarn.x - 30, V.tarn.z - 10, { scale: 1.1 }); F.plant('birch', V.tarn.x - 33, V.tarn.z - 6, { scale: 0.9 }); F.plant('birch', V.tarn.x - 16, V.tarn.z + 24, { scale: 1.0 });      // (clear of the cranes' way, which rounds the bog to the south)
  // the wood
  F.scatter({ species: kinds, area: [-316, -316, 316, 316], spacing: 6.2, seed: 'wood', density: (x, z) => LR.sm(0.22, 0.75, V.woods(x, z)) * (0.5 + 0.45 * LR.sm(0.34, 0.66, LR.fbm(x * 0.04 + 4, z * 0.04 + 9, 2))) * (1 - 0.85 * glade(x, z)), avoid, scale: [0.95, 1.6] });
  // light-loving trees where the canopy is open: by the brook, round the tarn, beside the ways
  F.scatter({ species: [['birch', 3], ['bush', 2.4], ['spruce', 0.6]], area: [-250, -250, 250, 250], spacing: 6.4, seed: 'edges', density: (x, z) => { const d = Math.abs(z - V.axis(x)), wd = way(x, z), t = Math.hypot(x - V.tarn.x, z - V.tarn.z); return Math.max(LR.sm(4, 8, d) * LR.sm(26, 12, d) * 0.4, LR.sm(3, 5, wd) * LR.sm(13, 7, wd) * 0.34, LR.sm(V.tarn.r + 3, V.tarn.r + 8, t) * LR.sm(V.tarn.r + 30, V.tarn.r + 14, t) * 0.42); }, avoid, scale: [0.7, 1.15] });
  F.scatter({ species: [['bush', 1]], area: [-230, -230, 230, 230], spacing: 5.5, seed: 'brush', density: (x, z) => { const w = V.woods(x, z); return LR.sm(0.1, 0.35, w) * LR.sm(0.8, 0.45, w) * 0.5; }, avoid, scale: [0.8, 1.4] });
  // beyond the walk: forest as billboards, parted where the colossus goes
  F.far({ density: (x, z) => LR.sm(0.2, 0.6, LR.noise(x * 0.004 + 3, z * 0.004 + 1) + 0.4) * LR.sm(600, 430, L.h(x, z)) * 0.85 * LR.sm(2, 9, way(x, z)) * (1 - 0.9 * glade(x, z)), inner: 314, outer: 820, spacing: 12, species: (x, z) => (stand(x, z) > 0.6 ? [['birch', 3], ['spruce', 1]] : stand(x, z) < 0.45 ? [['spruce', 5], ['pine', 1]] : [['spruce', 3], ['pine', 2]]) });
  // The rim way: the relic passes any one place once a lap and sets a foot down every fifteen metres, so between its prints and on
  // the banks its pressing left the forest floor comes back — leaf litter, grass where it is level, ferns on the banks and thickest
  // in the damp at their foot — and what it knocked over lies about: stones, logs, branches.  (Painted after the ways were pressed.)
  { const r = M.routes.rim; if (r) { const half = L.half, st = 2, gn = Math.ceil((2 * half) / st) + 1, D = new Float32Array(gn * gn).fill(1e9), S = new Float32Array(gn * gn), C = new Float32Array(gn * gn);
      for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) { const x = -half + i * st, z = -half + j * st, R = Math.hypot(x, z); if (R < 170 || R > 300) continue; const d = r.dist(x, z) - r.width / 2; if (d > 30) continue; const k = j * gn + i; D[k] = d;
        const h = L.h(x, z); S[k] = 1 - L.normal(x, z, 1.5)[1]; C[k] = (L.h(x + 5, z) + L.h(x - 5, z) + L.h(x, z + 5) + L.h(x, z - 5)) / 4 - h; }      /* slope, and how much it lies in a hollow (the foot of a bank) */
      const at = (A, x, z) => { const i = Math.round((x + half) / st), j = Math.round((z + half) / st); return i < 0 || j < 0 || i >= gn || j >= gn ? (A === D ? 1e9 : 0) : A[j * gn + i]; };
      const band = (x, z) => LR.sm(30, 10, at(D, x, z)),      /* (the corridor and its banks: the skirt of a cut runs 20 m and more past the way) */ foot = (x, z) => LR.sm(0.08, 0.5, at(C, x, z)), n1 = (x, z) => LR.fbm(x * 0.09 + 3, z * 0.09 + 7, 2), n2 = (x, z) => LR.fbm(x * 0.21 + 11, z * 0.21, 2);
      L.paint('dirt', (x, z) => { const w = band(x, z); return w > 0 ? 1 - 0.62 * w : undefined; }, 'mul');
      L.paint('litter', (x, z) => { const w = band(x, z); return w > 0 ? w * (0.3 + 0.3 * n1(x, z) + 0.35 * foot(x, z)) : undefined; }, 'max');
      L.paint('grass', (x, z) => { const w = band(x, z); return w > 0 ? w * LR.sm(0.5, 0.12, at(S, x, z)) * (0.5 + 0.5 * n2(x, z)) * (1 - 0.5 * foot(x, z)) : undefined; }, 'max');
      L.paint('fern', (x, z) => { const w = band(x, z); return w > 0 ? w * LR.sat(LR.sm(0.08, 0.3, at(S, x, z)) * 0.6 + foot(x, z) * 0.7) * LR.sm(0.3, 0.6, n1(x, z)) : undefined; }, 'max');
      L.paint('tall', (x, z) => { const w = band(x, z); return w > 0 ? w * (0.35 + 0.45 * n2(x, z)) : undefined; }, 'max');
      const rd = (x, z) => at(D, x, z), sets = (id, n) => Array.from({ length: n }, (_, k) => id + '#' + k), A = [-300, -300, 300, 300];      /* (strewn, not solid: nothing here stops a walker or a foot's numbers) */
      MD.scatter({ ids: sets('rock_moss_set_02', 7), seed: 'rim-stones', spacing: 6, area: A, scale: [0.6, 1.4], sink: 0.15, tilt: 0.25, tintVar: 0.06, density: (x, z) => (rd(x, z) < 24 ? 0.5 : 0) });
      MD.scatter({ ids: ['boulder_01'], seed: 'rim-boulders', spacing: 11, area: A, scale: [0.9, 2.2], sink: 0.3, tilt: 0.3, tintVar: 0.06, density: (x, z) => { const d = rd(x, z); return d > 1.5 && d < 24 ? 0.32 : d < -15 ? 0.12 : 0; } });
      MD.scatter({ ids: ['dead_tree_trunk'], seed: 'rim-logs', spacing: 9, area: A, scale: [2.4, 4.6], sink: 0.06, tilt: 0.1, tintVar: 0.1, density: (x, z) => { const d = rd(x, z); return d > 0.5 && d < 22 ? 0.34 : d < -14 ? 0.16 : 0; } });
      MD.scatter({ ids: [0, 1, 2].map((k) => 'dry_branches_medium_01#' + k), seed: 'rim-twigs', spacing: 5, area: A, scale: [0.9, 1.7], tilt: 0.05, tintVar: 0.08, density: (x, z) => (rd(x, z) < 14 ? 0.4 : 0) }); } }
  // scanned plants: ferns in the damp, shrubs at the edges, young firs wherever light gets in
  const set = (id, n) => Array.from({ length: n }, (_, k) => id + '#' + k), C = (n, x, z) => L.coverAt(n, x, z), bare = (x, z) => paved(x, z) || way(x, z) < 0.5 || C('dirt', x, z) > 0.5;
  MD.scatter({ ids: set('fern_02', 4), seed: 'ferns', spacing: 1.8, scale: [1.0, 2.0], area: [-190, -190, 190, 190], density: (x, z) => C('fern', x, z) * LR.sm(0.3, 0.6, V.woods(x, z)) * 0.55, avoid: bare });
  MD.scatter({ ids: set('shrub_02', 4), seed: 'shrubs', spacing: 3.4, scale: [0.9, 1.7], tintVar: 0.1, area: [-200, -200, 200, 200], density: (x, z) => { const w = V.woods(x, z), wd = way(x, z); return Math.max(LR.sm(0.1, 0.3, w) * LR.sm(0.7, 0.4, w) * 0.4, LR.sm(1, 3, wd) * LR.sm(9, 5, wd) * 0.3); }, avoid: (x, z) => bare(x, z) || wet(x, z) || !clear(x, z, 0.6) });
  MD.scatter({ ids: set('fir_sapling', 3), seed: 'young', spacing: 3.2, scale: [1.2, 2.6], tintVar: 0.1, tilt: 0.05, sink: 0.03, area: [-200, -200, 200, 200],
    density: (x, z) => { const w = V.woods(x, z), wd = way(x, z); return Math.max(LR.sm(0.08, 0.28, w) * LR.sm(0.72, 0.42, w) * 0.34, LR.sm(2, 4, wd) * LR.sm(10, 6, wd) * 0.3) * LR.sm(205, 170, Math.hypot(x, z)); }, avoid: (x, z) => bare(x, z) || wet(x, z) || !clear(x, z, 0.8) || way(x, z) < 2 });
  // the hall's floor has let them in too
  { const H = V.hall, rg = LR.rng('hallfirs'); for (let i = 0; i < 7; i++) { const x = H.x + 4 + rg() * 8, z = H.z - 6 + rg() * 12; if (clear(x, z, 0.5)) MD.place('fir_sapling#' + rg.int(3), x, z, { scale: 1.2 + rg() * 1.5, yaw: rg() * 6.28, solid: false }); } }
  LR.grass.flowers = [{ color: '#e9e4d2', center: '#d8b23a', size: 0.026, height: 0.07, share: 0.5, petals: 9 }, { color: '#6d5fc0', center: '#e2d8a0', size: 0.022, height: 0.05, share: 0.3, petals: 5 }, { color: '#d9c13a', center: '#7a5a10', size: 0.02, height: 0.03, share: 0.2, petals: 8 }];
};
