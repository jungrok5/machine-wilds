// Machine Wilds · the relays: six masts the valley's people talked by, asleep since they left — five where the walk goes and one
// carried by Ridge — and Nimbus, which listens over all of them (lib/86_journey runs it).  Awake, a mast lights its lamp and a
// thin blue line into the mist; when the last is lit Nimbus can be called from its own deck, and every machine in the valley answers.
// a mast: a cabinet with its door ajar, a pole on three stays, two arms, a dish and the lamp's cage at the top
V.mast = (g, x, y, z, yaw) => { g.at(x, y, z, yaw, 0, 0); g.mat('concrete', { seed: 31 }); g.box(0, 0.05, 0, 1.5, 0.3, 1.3, { soft: 0.1 });
    g.mat('paintmetal', { tint: '#7f9a97', seed: 5 }); g.box(0.12, 0.85, 0.3, 0.72, 1.3, 0.5, { soft: 0.06 }); g.at(-0.2, 0.85, 0.57, 0.5, 0, 0); g.box(0.3, 0, 0, 0.62, 1.2, 0.04, { soft: 0.03 }); g.pop();
    // a terminal on each side a walker can stand at: a dark block, a painted rim, two brass studs (V.terminals: where they are)
    for (const t of V.terminals) { g.at(t.p[0], t.p[1], t.p[2], Math.atan2(t.n[0], t.n[1]), 0, 0); g.mat('paintmetal', { tint: '#b8742a', seed: 3 }); g.box(0, 0, -0.045, 0.2, 0.17, 0.03, { soft: 0.02 }); g.mat('iron', { tint: '#2c2e30' }); g.box(0, 0, -0.03, 0.14, 0.11, 0.04, { soft: 0.01 }); g.mat('iron', { tint: '#c9a05a' }); for (const s of [-1, 1]) g.box(s * 0.028, 0, -0.008, 0.024, 0.024, 0.016, { soft: 0.004 }); g.pop(); }
    g.mat('iron', { tint: '#8c8a84' }); g.box(0.12, 1.55, 0.3, 0.82, 0.06, 0.62, {}); g.cyl(0, 0.1, -0.2, 0.09, 0.06, 5.3, { seg: 8 }); for (const [a, h] of [[0, 3.4], [2.1, 3.4], [4.2, 3.4]]) g.beam([Math.cos(a) * 0.08, h, -0.2 + Math.sin(a) * 0.08], [Math.cos(a) * 1.25, 0, -0.2 + Math.sin(a) * 1.25], 0.025, 0.025, { caps: false });
    g.beam([-0.75, 4.2, -0.2], [0.75, 4.2, -0.2], 0.05, 0.05); g.beam([-0.45, 4.7, -0.2], [0.45, 4.7, -0.2], 0.04, 0.04); for (const s of [-1, 1]) g.cyl(s * 0.72, 3.95, -0.2, 0.035, 0.035, 0.5, { seg: 6 });
    g.mat('paintmetal', { tint: '#c9c4b6', seed: 9 }); g.at(0.02, 3.4, 0.05, 0.4, 0.5, 0); g.cyl(0, 0, 0, 0.06, 0.42, 0.16, { seg: 14 }); g.pop();
    g.mat('iron', { tint: '#5e5c58' }); for (const s of [-1, 1]) { g.beam([s * 0.1, 5.4, -0.2], [s * 0.1, 5.75, -0.2], 0.02, 0.02); g.beam([0, 5.4, -0.2 + s * 0.1], [0, 5.75, -0.2 + s * 0.1], 0.02, 0.02); } g.box(0, 5.77, -0.2, 0.28, 0.03, 0.28, {}); g.pop(); };
// the terminals of a mast, in its own frame: the studs' face and the way out from it.  V.touchAt(world) picks the one nearest the walker that
// has room before it (at the lookout a rock stands in front of one)
V.terminals = [{ p: [0.32, 1.2, 0.61], n: [0, 1] }, { p: [0.54, 1.2, 0.3], n: [1, 0] }, { p: [-0.3, 1.2, 0.3], n: [-1, 0] }];
V.touchAt = (toWorld) => (P) => { let best = null, bd = 1e9; for (const t of V.terminals) { const q = toWorld([t.p[0] + t.n[0] * 1.05, 0, t.p[2] + t.n[1] * 1.05]), d = Math.hypot(q[0] - P.x, q[2] - P.z) + (P.ride || !P.roomAt || P.roomAt(q[0], q[2]) ? 0 : 50); if (d < bd) { bd = d; best = t; } } return () => { const p = toWorld(best.p), o = toWorld([best.p[0] + best.n[0], best.p[1], best.p[2] + best.n[1]]), l = Math.hypot(o[0] - p[0], o[2] - p[2]) || 1; return { p, n: [(o[0] - p[0]) / l, (o[2] - p[2]) / l] }; }; };
// where they stand (asked by the plants too: no tree grows in front of a relay)
V.relaySpots = () => { const D = V.viaduct, T = V.tarn; return [
    { id: 'lookout', name: 'Lookout relay', hint: 'on the rock above the valley', x: V.lookout.x + 3.5, z: V.lookout.z + 5, yaw: 0.6 },
    { id: 'viaduct', name: 'Viaduct relay', hint: 'beyond the broken span: thirty-six metres of nothing, and you have wings', x: D.x + 3.4, z: -30, yaw: -1.2, y: D.y + 0.02 },
    { id: 'depot', name: 'Depot relay', hint: 'behind the workshop; its generator feeds it', x: V.hall.x - 16.5, z: V.hall.z + 3, yaw: 1.4 },
    { id: 'tarn', name: 'Tarn relay', hint: 'its cells are flat: a Crane charges them, passing by or called', x: T.x - 31, z: T.z + 13, yaw: 0.2 },
    { id: 'yard', name: 'Yard relay', hint: 'it comes up slowly, and dies down while a machine sees you: hide', x: V.yard.x - 7, z: V.yard.z + 14, yaw: 2.6 }]; };
V.relays = () => {
  const W = LR.world, L = LR.land, M = LR.mech, T = V.tarn, spots = V.relaySpots();
  const relays = spots.map((s) => { const y = s.y === undefined ? L.h(s.x, s.z) : s.y, g = new LR.Geo(); V.mast(g, s.x, y, s.z, s.yaw); W.add(g, { name: 'relay-' + s.id, double: true }); W.solidBox(s.x, s.z, 0.6, 0.6, s.yaw, s.y === undefined ? { top: y + 5 } : { y0: y - 0.4, y1: y + 5 });
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), lamp = [s.x - 0.2 * n, y + 5.6, s.z - 0.2 * c]; return { id: s.id, name: s.name, hint: s.hint, at: () => [s.x, y, s.z], top: () => lamp, touch: V.touchAt((q) => [s.x + q[0] * c + q[2] * n, y + q[1], s.z - q[0] * n + q[2] * c]) }; });
  const body = (name) => { const u = M.units.find((q) => q.name === name); return u && u.pose && u.pose.W ? u.pose.W.body : null; }, on = (name, p) => () => { const B = body(name); return B ? M.apply(B, p) : null; };
  const by = (id) => relays.find((r) => r.id === id), C = V.camp, near = (kind, x, z) => { let bd = 1e9; for (const u of M.units) if (u.name.startsWith(kind) && u.pose && u.pose.W) { const p = u.pose.W.body.p; bd = Math.min(bd, Math.hypot(p[0] - x, p[2] - z)); } return bd; };
  // the depot's: the generator by the camp (30_details puts it there) has to run
  Object.assign(by('depot'), { needs: () => (LR.journey.state.steps.generator ? null : { label: 'No power', sub: 'the generator in the workshop feeds it' }),
    step: { id: 'generator', at: [C.x - 3.2, C.y + 0.4, C.z - 2.6], label: 'Start the generator', sub: 'it has fuel for the relay behind the hall', mark: 'Generator', said: 'The generator runs', done: (first) => { if (first && LR.audio && LR.audio.ready) LR.audio.play('relay', { p: [C.x - 3.2, C.y + 0.4, C.z - 2.6], gain: 0.9, rate: 0.7 }); V.generator = [C.x - 3.2, C.y + 0.4, C.z - 2.6]; } } });
  // the tarn's: a Crane charges it — one passing within fifty metres while the walker is there to see it, or one that answers a call from there
  { const s = spots.find((q) => q.id === 'tarn'), r = by('tarn'), S = () => LR.journey.state.steps, here = (P) => Math.hypot(P.x - s.x, P.z - s.z) < 60; const charge = (u) => { if (S().tarn) return; S().tarn = 1; LR.journey.save(); LR.hud.toast(u ? u.name + ' charges the cells' : 'A Crane goes by: the cells are charged', 3.4); };
    r.needs = () => { if (S().tarn) return null; const P = LR.player, d = near('Crane', s.x, s.z); if (d < 50 && here(P)) { charge(null); return null; } return { label: 'Its cells are flat', sub: `a Crane charges them: ${LR.journey.canCall() ? 'call one' : 'wait for one to pass, or come back when the machines can hear you'} · ${Math.round(d)} m off` }; };
    r.called = (P, answer) => (!S().tarn && here(P) ? answer(1.1, 400, 1, true, 'Crane', charge) : null); }
  by('yard').boot = 14;
  relays.push({ id: 'ridge', name: 'Ridge’s relay', hint: 'on the giant’s bow deck: ride its lift, or fly', at: on('Ridge', [22, -0.1, -8.2]), top: on('Ridge', [22, 5.5, -8.4]), touch: V.touchAt((q) => { const B = body('Ridge'); return B ? M.apply(B, [22 + q[0], -0.1 + q[1], -8.6 + q[2]]) : [0, 0, 0]; }) });
  V.journey = { id: 'iron-valley', callAt: 3, relays, last: { id: 'nimbus', name: 'Nimbus', hint: 'fly up to its deck and send the call', at: on('Nimbus', [-30, V.skyDeck ? V.skyDeck.y : -33, 0]), top: on('Nimbus', [-30, (V.skyDeck ? V.skyDeck.y : -33) + 2, 0]) },
    machines: [
      { key: 'Crane', note: 'wades the tarn and passes under the viaduct on its round', act: 'surveying', where: 'something tall wades near the tarn' }, { key: 'Porter', note: 'three of them, still hauling to a yard nobody empties', act: 'kneeling at the yard', where: 'three walk in line to the freight yard' },
      { key: 'Ridge', note: 'a thousand tonnes and a town’s worth of tanks; it lets a lift down once a round', act: 'calling, or letting its lift down', where: 'the rim of the valley moves' }, { key: 'Crayfish', note: 'keeps to the brook and rears when it is met', act: 'rearing', where: 'something works along the brook' },
      { key: 'Turtle', note: 'draws its legs in and waits', act: 'tucked in', where: 'a hill by the tarn that was not there before' }, { key: 'Woodlouse', note: 'four in a row, nose to tail, along the shelf', where: 'a small train on the shelf' },
      { key: 'Kite', note: 'five, always turning; they never land', where: 'look up' }, { key: 'Nimbus', note: 'lives on lightning, inside its own cloud', where: 'the storm has something in it' }],
    intro: ['The relays are asleep', 'wake them, and see who still listens'], opened: ['Nimbus is listening', 'fly up to its deck and send the call'], done: ['The valley answers', 'every machine heard you'],
    // the storm breaks and the morning comes; one after another, the nearest first, every machine calls
    finale: () => { LR.wx.set({ weather: 'clear', tod: 7.2, manual: true }); const P = LR.player, us = M.units.filter((u) => !u.avatar && u.pose && u.pose.W && u.pose.W.body).map((u) => ({ u, d: Math.hypot(u.pose.W.body.p[0] - P.x, u.pose.W.body.p[2] - P.z) })).sort((a, b) => a.d - b.d);
// (heard at Nimbus's height, two hundred metres up: the relays carry them, so each is loud and comes from its own side)
      us.forEach(({ u }, i) => LR.journey.later.push({ t: 1.8 + i * 0.85, f: () => { if (!u.pose.W) return; if (u.aware) u.aware.call = (LR.wx.time || 0) + 20; if (!LR.audio || !LR.audio.ready) return; const at = () => { const q = (u.pose.W.head || u.pose.W.body).p, d = Math.hypot(q[0] - P.x, q[1] - P.y, q[2] - P.z), k = Math.min(1, 45 / (d || 1)); return [P.x + (q[0] - P.x) * k, P.y + (q[1] - P.y) * k, P.z + (q[2] - P.z) * k]; }; LR.audio.play(u.name === 'Ridge' ? 'call_giant' : u.fly && u.name !== 'Nimbus' ? 'cry' : 'call_mid', { p: at(), at, gain: 1.2 }); } })); } };
};
