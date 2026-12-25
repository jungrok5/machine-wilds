// Machine Wilds · the small things, and the scans placed by name: what stands on the old road and on the viaduct, the
// camp in the hall, crags on the north bank, mossy rocks on the slopes, and what the machines have knocked down along
// their ways.  Every placed scan has a generated stand-in or is simply absent without scans (?scan=0).
V.details = () => {
  const MD = LR.models, L = LR.land, W = LR.world, P = LR.props, M = LR.mech, r = LR.rng('details'), TAU = Math.PI * 2, D = V.deck;
  const car = (x, z, yaw, o = {}) => MD.place('covered_car#4', x, z, Object.assign({ yaw, sink: 0.04, solid: 'box' }, o)) || (() => { const g = P.g(x, z), y = o.y === undefined ? L.h(x, z) : o.y; g.at(x, y, z, yaw, 0, 0); g.mat('cloth', { tint: '#5c6468' }); g.box(0, 0.5, 0, 1.75, 0.9, 4.3, { soft: 0.5 }); g.box(0, 1.05, -0.2, 1.5, 0.45, 2.2, { soft: 0.6 }); g.pop(); W.solidBox(x, z, 0.95, 2.2, yaw); })();
  // the old road: three cars where they stopped, one in the ditch
  car(-128, 129.4, 1.72); car(-88, 124.2, 1.45); car(-51, 132.5, 0.6, { roll: 0.2 }); car(-9, 126.8, 1.65);
  // on the viaduct: two more, a line of barriers before each broken edge (they stop the walker too)
  if (D) { car(D.x - 2.4, 84, 0.1, { y: D.y + 0.03 }); car(D.x + 2.6, 58, 2.9, { y: D.y + 0.03 });
    for (const [z, k] of [[D.z0 + 2.0, 1], [V.viaduct.gone[0] - 2.0, -1]]) { for (let i = 0; i < 6; i++) { const x = D.x - 4.4 + i * 1.72; if (!MD.place('concrete_road_barrier_02', x, z + (r() - 0.5) * 0.3, { y: D.y + 0.03, yaw: (r() - 0.5) * 0.25 + (i * 3 % 4 > 1 ? Math.PI : 0), scale: 1.0 + r() * 0.08, solid: false })) { const g = P.g(x, z); g.mat('concrete'); g.box(x, D.y + 0.5, z, 1.5, 1.0, 0.4, { soft: 0.2 }); } } W.solidBox(D.x, z, D.w / 2, 0.35, 0, { y0: D.y - 0.5, y1: D.y + 1.03 }); }
    // saplings have taken the cracks in the deck
    for (const [dx, z, s] of [[-3.8, 96, 1.9], [3.2, 79, 1.5], [-4.2, 66, 2.2], [4.1, 47, 1.4], [-1.2, 41, 1.7], [3.6, -22, 2.0], [-3.9, -44, 1.6]]) MD.place('fir_sapling#' + ((z & 1) + 1), D.x + dx, z, { y: D.y + 0.02, scale: s, yaw: z, solid: false }); }
  // the camp in the hall: fuel, a generator that still runs the one lamp, boxes to sit on
  { const H = V.hall, C = V.camp, y = H.y + 0.25, put = (id, dx, dz, o = {}) => MD.place(id, C.x + dx, C.z + dz, Object.assign({ y, yaw: r() * TAU }, o));
    put('portable_generator#0', -3.2, -2.6, { yaw: 0.4 }) || P.crate(C.x - 3.2, C.z - 2.6, { y }); put('metal_jerrycan', -2.5, -3.1); put('metal_jerrycan', -2.1, -2.7, { lie: true }); put('barrel_03', 3.1, -2.2) || P.barrel(C.x + 3.1, C.z - 2.2, { y }); put('barrel_03', 3.9, -2.6); put('barrel_03', 3.4, -3.1, { lie: true });
    put('old_military_crate#4', 1.5, 1.4, { scale: 1.3 }) || P.crate(C.x + 1.5, C.z + 1.4, { y }); put('old_military_crate#4', -1.6, 1.2, { scale: 1.3 }); put('old_military_crate#3', -1.9, 1.5, { scale: 1.3, y: y + 0.34 });
    for (const [dx, dz] of [[5.5, 1], [5.9, 1.5], [6.4, 0.6]]) put('old_tyre', dx, dz, { lie: r() < 0.6 }); put('rusted_wheel_rim_01', 5.2, 2.2, { lie: true }); put('rusted_wheel_rim_01', 6.8, 1.8);
    MD.place('utility_box_01', H.x - 12 + 0.45, H.z - 2, { y: H.y + 1.1, yaw: Math.PI / 2, solid: false });
    // a work light on a pole by the door, lit when the lamps are
    P.lampPost(C.x - 5.5, C.z + 4.8, { yaw: 0.6, h: 3.2 });
    // the workshop along the north wall, under the floor that still holds: somebody kept a bench here after everyone left —
    // shelves, a desk with a vice on it, a tool chest, a welding cart and gas, crates; tubes on the ceiling (one dying), a
    // lamp over the bench, a caged lamp on the open side and a flood light outside throwing the hall's shape on the rain
    { const x0 = H.x - 12, z0 = H.z - 7, fl = H.y + 0.24, ceil = H.y + 4.38, beam = H.y + 3.8, at = (id, x, z, o = {}) => MD.place(id, x, z, Object.assign({ y: fl, yaw: 0 }, o));
      for (const [i, x] of [23.6, 24.25].entries()) at('steel_frame_shelves_02', x0 + x - 22, z0 + 0.45, { solid: 'box', yaw: i * 0.02 });
      at('plastic_crate_01', x0 + 3.3, z0 + 0.6, { yaw: 0.2 }); at('plastic_crate_01', x0 + 3.32, z0 + 0.62, { y: fl + 0.26, yaw: -0.15 }); at('cardboard_box_01', x0 + 1.5, z0 + 2.1, { yaw: 0.5 }); at('cardboard_box_01', x0 + 1.9, z0 + 2.6, { yaw: -0.3, lie: true });
      at('metal_office_desk', x0 + 5.1, z0 + 0.75, { solid: 'box' }); at('bench_vice_01', x0 + 4.5, z0 + 0.6, { y: fl + 0.79, yaw: Math.PI / 2, solid: false }); at('metal_toolbox', x0 + 5.6, z0 + 0.7, { y: fl + 0.79, yaw: 0.25, solid: false }); at('can_rusted', x0 + 6.0, z0 + 0.95, { y: fl + 0.79, solid: false });
      at('metal_tool_chest', x0 + 7.0, z0 + 0.5, { solid: 'box' }); at('tool_cart', x0 + 6.2, z0 + 2.6, { yaw: 0.45 }); at('portable_welding_cart', x0 + 8.6, z0 + 0.7, { yaw: -0.2 });
      at('propane_tank', x0 + 9.6, z0 + 0.45); at('propane_tank', x0 + 10.0, z0 + 0.55, { yaw: 1 }); at('industrial_storage_cart', x0 + 11.0, z0 + 3.2, { yaw: 0.35, solid: 'box' });
      at('hand_truck', x0 + 1.2, z0 + 12.4, { yaw: 2.4 }); at('ladder_sectioned_01', x0 + 11.6, z0 + 0.4, { pitch: -0.18 }); at('power_box_01', x0 + 0.34, z0 + 9.2, { y: fl + 1.35, yaw: Math.PI / 2, solid: false });
      at('modular_electric_cables', x0 + 2.4, z0 + 5.2, { yaw: 1.2, solid: false });
      // made for this place (models/, Varco 3D finished in Blender): an engine on the hoist by the bench, a forklift left where
      // the roof came down, and a delivery van at the open side, the flood light on it
      at('depot_engine_hoist', x0 + 2.6, z0 + 3.9, { yaw: 0.8, solid: 'box' }); at('depot_forklift', x0 + 18.5, z0 + 10.5, { yaw: 2.1, solid: 'box' });
      at('depot_van', x0 + 13.5, z0 + 17.2, { y: LR.land.h(x0 + 13.5, z0 + 17.2), yaw: Math.PI / 2 + 0.22, sink: 0.04, solid: 'box' });
      // the light: cold tubes under the slab (the third flickers on its way out), warm over the bench, a caged lamp, an old halogen flood
      // (a cold-white flood turned the van and the walker's white paint pale at night: FEEDBACK.md, 2026-12-13)
      for (const [k, [x, z]] of [[3, 3.5], [9, 3.5], [3, 10.5], [9, 10.5]].entries()) { at('mounted_fluorescent_lights', x0 + x, z0 + z, { y: ceil - 0.05, yaw: Math.PI / 2, solid: false });
        if (k !== 1) W.light({ x: x0 + x, y: ceil - 0.25, z: z0 + z, r: 7.5, power: k === 2 ? 1.3 : 1.7, color: [0.74, 0.88, 1.0], kind: 'tube', flicker: k === 2 ? 0.95 : 0.03, glow: 0 }); }      /* (the second is dead: the far corner stays dark) */
      at('hanging_industrial_lamp', x0 + 5.1, z0 + 1.2, { y: ceil - 1.36, solid: false }); W.light({ x: x0 + 5.1, y: ceil - 1.45, z: z0 + 1.2, r: 5, power: 2.0, color: [1, 0.66, 0.34], kind: 'lamp', flicker: 0.02, glow: 0.25 });
      at('caged_hanging_light', x0 + 17, z0 + 13.8, { y: beam - 0.75, solid: false }); W.light({ x: x0 + 17, y: beam - 0.7, z: z0 + 13.8, r: 8, power: 1.8, color: [1, 0.72, 0.42], kind: 'lamp', flicker: 0.05, glow: 0.3 });
      at('flood_lights', x0 + 22.5, z0 + 19.5, { y: LR.land.h(x0 + 22.5, z0 + 19.5), yaw: 2.4 }); W.light({ x: x0 + 21.5, y: LR.land.h(x0 + 21.5, z0 + 18.5) + 1.7, z: z0 + 18.5, r: 18, power: 4.0, color: [1.0, 0.8, 0.55], kind: 'lamp', flicker: 0.01, glow: 0.5 }); } }
  // crags: the banks' rock comes through in blocks — a scanned boulder that is whole on every side, three to a crag, split and leaning on each other, deep in the
  // ground, wearing the engine's rock near the eye.  (They were one scanned rock face each: a shell, open behind and below, and the walk began beside one)
  { const tor = (x, z, s, yaw) => { const g = LR.rng(`crag ${x} ${z}`), c = Math.cos(yaw), n = Math.sin(yaw), k = (dx, dz, sc, o) => { const X = x + (dx * c + dz * n) * s, Z = z + (dz * c - dx * n) * s; return (dx || dz) && LR.mech.wayDist(X, Z) < s * sc * 0.75 + 1.5 ? false : MD.place('boulder_01', X, Z, Object.assign({ scale: s * sc, solid: 0.78, yaw: yaw + (g() - 0.5) * 0.5 }, o)); };      /* (none on a machine's way) */
      if (!k(0, 0, 1.75, { roll: 0.22 + g() * 0.2, pitch: -0.12, sink: s * 0.42 })) return P.rocks(x, z, 3, s * 1.2, { size: s * 0.8 });
      k(0.78, 0.62, 1.2, { yaw: yaw + 1.9 + g() * 0.6, roll: -0.3 - g() * 0.25, pitch: 0.2, sink: s * 0.34 }); k(-0.72, 0.8, 0.8, { yaw: yaw + 3.4 + g(), roll: 0.35, pitch: 0.3 * g(), sink: s * 0.2 }); };
    for (const [x, z, s, yaw] of [[-116, -71, 3.8, 0.3], [-108, -72, 3.0, 1.9], [-61, -58, 3.4, 4.0], [6, -52, 4.6, 2.4], [16, -56, 3.2, 0.9], [54, -34, 4.0, 5.1], [138, -40, 4.4, 1.2], [148, -36, 3.0, 3.3], [-192, -66, 3.8, 2.7], [-86, 113.5, 2.9, 0.5], [-90, 100, 2.6, 2.2], [-102, 99, 2.8, 4.4], [203, 32, 3.6, 0.2], [-6, 62, 2.8, 1.1], [72, 62, 3.0, 3.9]]) tor(x, z, s, yaw); }
  // boulders that came down the banks, mossy rocks in the woods
  const way = (x, z) => M.wayDist(x, z), paved = (x, z) => L.coverAt('paved', x, z) > 0.2, wet = (x, z) => LR.water.levelAt(x, z) > L.h(x, z) - 0.3, steep = (x, z) => 1 - L.normal(x, z, 2.5)[1];
  MD.scatter({ ids: ['boulder_01'], seed: 'boulders', spacing: 13, scale: [1.2, 3.4], sink: 0.25, tilt: 0.25, tintVar: 0.08, density: (x, z) => LR.sm(0.05, 0.16, steep(x, z)) * LR.sm(0.45, 0.7, LR.fbm(x * 0.03 + 5, z * 0.03, 2)) * 0.8, avoid: (x, z) => way(x, z) < 2 || V.laneDist(x, z) < 2.5 || paved(x, z) });
  MD.scatter({ ids: Array.from({ length: 6 }, (_, k) => 'rock_moss_set_01#' + k), seed: 'mossrocks', spacing: 9, scale: [0.6, 1.5], sink: 0.2, tilt: 0.15, tintVar: 0.06, density: (x, z) => LR.sm(0.4, 0.8, V.woods(x, z)) * LR.sm(0.5, 0.72, LR.fbm(x * 0.045 + 1, z * 0.045 + 7, 2)) * 0.55, avoid: (x, z) => way(x, z) < 1.5 || V.laneDist(x, z) < 2 || paved(x, z) || wet(x, z) });
  MD.scatter({ ids: Array.from({ length: 7 }, (_, k) => 'rock_moss_set_02#' + k), seed: 'stones', spacing: 5, scale: [0.6, 1.3], sink: 0.12, tilt: 0.2, tintVar: 0.06, density: (x, z) => LR.sm(22, 6, Math.abs(z - V.axis(x))) * 0.35 + LR.sm(0.08, 0.2, steep(x, z)) * 0.25, avoid: (x, z) => way(x, z) < 1 || paved(x, z) });
  // what the machines leave: along every way trunks pushed aside and snapped stumps; in the woods, deadfall
  MD.scatter({ ids: ['dead_tree_trunk'], seed: 'felled', spacing: 11, scale: [3.2, 5.4], sink: 0.06, tilt: 0.1, tintVar: 0.1, area: [-200, -200, 200, 200], density: (x, z) => { const d = way(x, z); return LR.sm(0.5, 2, d) * LR.sm(8, 4, d) * 0.55; }, avoid: (x, z) => V.laneDist(x, z) < 4 || paved(x, z) || wet(x, z) });
  MD.scatter({ ids: ['tree_stump_02'], seed: 'stumps', spacing: 9, scale: [0.7, 1.3], sink: 0.1, tintVar: 0.1, area: [-200, -200, 200, 200], density: (x, z) => { const d = way(x, z); return LR.sm(-2, 1, d) * LR.sm(7, 3, d) * 0.4 * LR.sm(0.2, 0.5, V.woods(x, z)); }, avoid: (x, z) => paved(x, z) || wet(x, z) || way(x, z) < -3 || V.laneDist(x, z) < 1.8 });
  MD.scatter({ ids: ['dead_tree_trunk'], seed: 'deadfall', spacing: 16, scale: [1.6, 3.2], sink: 0.05, tilt: 0.12, tintVar: 0.1, density: (x, z) => LR.sm(0.5, 0.85, V.woods(x, z)) * 0.5, avoid: (x, z) => way(x, z) < 6 || V.laneDist(x, z) < 4 || paved(x, z) || wet(x, z) });
  MD.scatter({ ids: [0, 1, 2].map((k) => 'dry_branches_medium_01#' + k), seed: 'twigs', spacing: 5, scale: [0.9, 1.7], tilt: 0.05, tintVar: 0.08, density: (x, z) => LR.sm(0.4, 0.8, V.woods(x, z)) * 0.5, avoid: (x, z) => paved(x, z) || wet(x, z) });
  // a crane that went down long ago, by the brook: its body on the ground, its legs folded under and over it, its neck along the bank
  V.fallen = LR.mech.wreck('crane', { x: V.wreck.x, z: V.wreck.z, yaw: 205, moss: 0.6, pose: (cmd, q) => { const h = q.h, fw = [Math.cos(h), Math.sin(h)], rt = [-Math.sin(h), Math.cos(h)], x = V.wreck.x, z = V.wreck.z, gy = L.h(x, z);
    cmd.body = q.bodyFrame([x, gy + 2.4, z], h, -0.1, 0.42); for (const l of q.kin.limbs) { const k = l.side > 0 ? 0.55 : 1.5, px = x + fw[0] * l.home[0] * 1.25 + rt[0] * l.home[1] * k, pz = z + fw[1] * l.home[0] * 1.25 + rt[1] * l.home[1] * k; cmd.limbs[l.name] = { p: [px, L.h(px, pz) + l.ball * 0.6, pz], n: [0.3 * l.side, 0.9, 0.1], yaw: h + l.side * 0.6, gamma: 38, curl: 20 }; }
    cmd.neck = { pitch: 74, yaw: -16 }; cmd.head = { pitch: 18, yaw: -10, roll: 24, level: 0 }; } });
  // the names of things, the sounds placed in them
  W.places.push({ x: V.spawn.x, z: V.spawn.z, r: 14, name: 'Wood Gate', sub: 'where the old road goes into the forest' }, { x: V.lookout.x, z: V.lookout.z, r: 9, name: 'Lookout Rock', sub: 'the valley below' }, { x: D.x, z: 50, r: 16, name: 'Broken Viaduct', sub: '22 m up, and then nothing' },
    { x: V.hall.x, z: V.hall.z, r: 15, name: 'Old Depot', sub: 'a dead workshop with a live fire' }, { x: V.tarn.x - 30, z: V.tarn.z + 6, r: 14, name: 'Iron Tarn', sub: 'where the cranes wade' }, { x: V.wreck.x, z: V.wreck.z + 14, r: 16, name: 'Fallen Crane', sub: 'a giant gone to moss' },
    { x: V.yard.x, z: V.yard.z, r: 16, name: 'Freight Yard', sub: 'where the porters stop' }, { x: V.ford.x, z: V.ford.z, r: 9, name: 'The Ford', sub: 'shallow water across the brook' });
  for (let i = 4; i < V.brook.length - 3; i += 3) W.sounds.push({ x: V.brook[i][0], y: V.brook[i][2], z: V.brook[i][1], kind: 'stream', r: 26, gain: 0.8 });
  W.sounds.push({ x: V.tarn.x, y: V.tarn.level, z: V.tarn.z, kind: 'frogs', r: 46, gain: 0.8 }); W.fireflyAreas = [{ x: V.tarn.x, z: V.tarn.z, r: 40 }, { x: V.hall.x, z: V.hall.z + 14, r: 18 }];
};
