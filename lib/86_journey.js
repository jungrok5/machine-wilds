// machine-wilds · journey — something to do in the valley: relays to wake (press use beside one), machines to record (hold one
// in the scout camera's frame), a last place that opens when every relay is awake, and an end.  Kept in the browser.
//   V.journey = { id, relays: [{ id, name, hint, at: () => [x, y, z], top: () => [x, y, z] }], last: { …the same, opened by the rest },
//     machines: [{ key: 'Crane', note }], intro: [title, sub], opened: [title, sub], done: [title, sub], finale() }
// A relay may ask for something first: needs() → null | { label, sub } (what is still missing: the prompt says it and waits) ·
// step: { id, at, label, sub, done(first) } something else to use before it · boot: seconds it takes to come up while the walker stays by it
// and no machine on the ground looks (it waits while one does; a lamp put out halves how far they see) .
// Rewards: every relay awake makes the wings' charge last longer; def.callAt relays awake teach the walker to call (Y): the nearest
// machine turns and answers.  A machine recorded while it does what only it does (its move) has a star in the log.
// (a machine's key is its unit's name without the number).  LR.journey.state is what is kept; LR.emit('relay', r, n),
// 'recorded', 'journeyopen' and 'journeyend' say what has happened.  Nothing here runs in a film or a still.
{
  const J = (LR.journey = { def: null, state: { relays: {}, log: {}, acts: {}, steps: {}, done: 0 }, frame: null });
  const key = () => 'mw-journey-' + J.def.id, MAX = 10;
  J.save = () => { try { localStorage.setItem(key(), JSON.stringify(J.state)); } catch (e) { /* a page that may not keep anything: the walk goes on */ } };
  J.load = () => { try { const s = JSON.parse(localStorage.getItem(key()) || 'null'); if (s && typeof s === 'object') for (const k of ['relays', 'log', 'acts', 'steps']) if (s[k] && typeof s[k] === 'object') Object.assign(J.state[k], s[k]); if (s && s.done) J.state.done = 1; } catch (e) { /* kept badly: begin again */ } };
  J.reset = () => { J.state = { relays: {}, log: {}, acts: {}, steps: {}, done: 0 }; for (const r of J.all) { r.k = 0; r.up = 0; } J.boot = J.gaze = null; J.later.length = 0; /* (what was promised for later belonged to the old walk) */ gifts(); J.save(); LR.emit('journey'); };
  J.awake = () => J.def.relays.filter((r) => J.state.relays[r.id]).length;
  J.open = () => J.awake() === J.def.relays.length;
  // what to go for: the nearest relay asleep, then the last place
  J.next = () => { const P = LR.player; if (J.state.done) return null; if (J.open()) return J.def.last || null; let best = null, bd = 1e9; for (const r of J.def.relays) { if (J.state.relays[r.id]) continue; const a = r.at(); if (!a) continue; const d = Math.hypot(a[0] - P.x, a[2] - P.z); if (d < bd) { bd = d; best = r; } } return best; };
  const live = () => J.def && !LR.RENDER && !(LR.cine && LR.cine.on);
  const units = () => LR.mech.units.filter((u) => !u.avatar && u.pose && u.pose.W && u.pose.W.body), mouth = (u) => (u.pose.W.head || u.pose.W.body).p;
  const gifts = () => { LR.player.thrift = 1 - 0.09 * J.awake() - (J.state.done ? 0.2 : 0); };
  J.canCall = () => J.awake() >= (J.def.callAt === undefined ? 3 : J.def.callAt);
  // a machine answers: it turns its head to the walker and calls, from where it is, when the sound has had time to get there
  const answer = (after, reach, gain = 1, tell = true) => { const P = LR.player; let best = null, bd = reach; for (const u of units()) { if (u.fly) continue; const p = u.pose.W.body.p, d = Math.hypot(p[0] - P.x, p[2] - P.z); if (d < bd) { bd = d; best = u; } } if (!best) return null; const u = best;
    J.later.push({ t: after + Math.min(0.9, bd / 340), f: () => { u.aware.call = (LR.wx.time || 0) + 9; if (LR.audio && LR.audio.ready) LR.audio.play((u.K.spec.tonnes || 0) >= 1000 ? 'call_giant' : 'call_mid', { p: mouth(u), at: () => mouth(u), gain }); if (tell) LR.hud.toast(u.name + ' answers', 3.2); } }); return u; };
  J.answer = answer; J.later = []; let calledAt = -1e9;
  J.call = () => { const P = LR.player, t = LR.wx.time || 0; if (!live() || !J.canCall() || t - calledAt < 5) return null; calledAt = t; const at = () => [P.x, P.y + 1.6, P.z]; if (LR.audio && LR.audio.ready) LR.audio.play('call_mid', { p: at(), at, gain: 0.55, rate: 1.7 }); const u = answer(1.1, 260); if (!u) LR.hud.toast('No machine near enough to hear', 2.6); LR.emit('called', u); return u; };
  // the eye goes up to the lamp as it lights, unless the player looks elsewhere
  const lookUp = (r) => { J.gaze = { r, t: 0 }; };
  const wake = (r) => { r.up = 0; J.boot = null; lookUp(r); const p = (r.top || r.at)(); J.state.relays[r.id] = 1; r.t0 = LR.wx.time || 0; if (LR.audio && LR.audio.ready) LR.audio.play('relay', { p, gain: 1 }); const last = r === J.def.last, n = J.awake();
    if (last) { J.state.done = 1; J.save(); if (J.def.finale) J.def.finale(); LR.hud.card(J.def.done[0], J.def.done[1], ''); LR.emit('journeyend'); }
    else { J.save(); if (J.open()) { LR.hud.card(J.def.opened[0], J.def.opened[1], r.name); LR.emit('journeyopen'); } else LR.hud.card(r.name, n === J.def.callAt ? 'the machines can hear you now: ' + (LR.gpu.mobile ? 'Call, in the menu' : 'Y calls them') : `awake · ${n} of ${J.def.relays.length}`, ''); answer(2.4, 400); } gifts();
    LR.emit('relay', r, n); LR.emit('journey'); };
  J.wake = wake;

  // ── the record: the machine nearest the middle of the scout camera's frame, near enough to fill some of it, nothing of
  // the land in front of it; held there for a second and a half it is in the log ──
  const kindOf = (u) => u.name.replace(/ \d+$/, '');
  const inFrame = () => { const c = LR.cam, M = LR.mech; if (!c || !M) return null; c.updateMatrixWorld(); const e = c.matrixWorld.elements, f = [-e[8], -e[9], -e[10]], o = [e[12], e[13], e[14]]; let best = null, bs = 0;
    for (const u of M.units) { if (u.avatar || !u.pose || !u.pose.W || !u.pose.W.body || !J.def.machines.some((m) => m.key === kindOf(u))) continue; const b = u.pose.W.body.p, d = [b[0] - o[0], b[1] - o[1], b[2] - o[2]], l = Math.hypot(d[0], d[1], d[2]), size = u.K && u.K.spec && u.K.spec.height || (u.pose.W.body.p[1] - LR.land.h(b[0], b[2])) || 8, R = LR.clamp(u.fly && kindOf(u) !== 'Nimbus' ? 5 : size, 2, 60), reach = 24 + R * 9; if (l > reach) continue;
      const cs = (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / (l || 1), wide = Math.cos(Math.min(1.2, 0.2 + Math.atan(R * 0.5 / Math.max(1, l)))); if (cs < wide) continue;
      let hid = false; for (let i = 1; i < 14 && !hid; i++) { const t = i / 15; if (LR.land.h(o[0] + d[0] * t, o[2] + d[2] * t) > o[1] + d[1] * t + 1.5) hid = true; } if (hid) continue;
      const s = (J.state.log[kindOf(u)] ? 0.01 : 1) * cs; if (s > bs) { bs = s; best = u; } } return best; };
  const record = (dt) => { const P = LR.player; if (!P.scout || P.touring) { J.frame = null; return; } const u = inFrame(), was = J.frame; if (!u) { J.frame = null; return; } const k = kindOf(u); J.frame = was && was.key === k ? was : { key: k, t: 0 }; const act = !!(u.pose.cmd && u.pose.cmd.move && !u.fly); if (act && J.state.log[k] && !J.state.acts[k]) { J.frame.a = (J.frame.a || 0) + dt; if (J.frame.a > 1) { J.state.acts[k] = 1; J.save(); if (LR.audio && LR.audio.ready) LR.audio.play('shutter', { gain: 1, late: 0 }); LR.hud.toast(`${k} recorded in the act ★`, 3.4); LR.emit('journey'); } } if (J.state.log[k]) { J.frame.t = 1.5; return; }
    J.frame.t += dt; if (J.frame.t >= 1.5) { J.state.log[k] = 1; J.save(); if (LR.audio && LR.audio.ready) LR.audio.play('shutter', { gain: 1, late: 0 }); const n = J.def.machines.filter((m) => J.state.log[m.key]).length; LR.hud.toast(`${k} recorded · ${n} of ${J.def.machines.length}`, 3.4); LR.emit('recorded', k, n); LR.emit('journey'); } };

  // ── what stands over a relay that is awake: its lamp, and a thin light straight up into the air, seen across the valley ──
  const beacons = () => { const K = LR.fx && LR.fx.kit; if (!K) return; const T = THREE, B = (J.uB = { value: Array.from({ length: MAX }, () => new T.Vector4()) }), n = Math.min(MAX, J.all.length), g = K.quad(), a = new Float32Array(n * 2 * 4); for (let i = 0; i < n * 2; i++) { a[i * 4] = i >> 1; a[i * 4 + 1] = i & 1; a[i * 4 + 2] = (i >> 1) * 0.37; } g.setAttribute('seed', new T.InstancedBufferAttribute(a, 4)); g.instanceCount = n * 2;
    K.mk('beacons', g, K.P + `in vec3 position; in vec4 seed; uniform vec4 uBeacon[${MAX}]; out vec2 vQ; out float vA; out float vUp;
void main(){ vec4 b = uBeacon[int(seed.x + 0.5)]; float d = length(b.xyz - uCamPos), on = b.w, night = 0.22 + 0.78 * uWx2.z; vUp = seed.y; vQ = position.xy; vec3 wp;
  if (seed.y > 0.5) { vec3 to = b.xyz - uCamPos; vec3 side = normalize(vec3(-to.z, 0.0, to.x) + vec3(1e-4, 0.0, 0.0)); float up = position.y * 0.5 + 0.5; wp = b.xyz + side * position.x * (0.2 + 0.005 * d + up * 0.9) + vec3(0.0, up * 90.0, 0.0); vA = on * night * 0.9; }
  else { vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float s = 0.5 + 0.012 * d; wp = b.xyz + (r * position.x + u * position.y) * s; vA = on * (0.5 + 0.5 * night) * (0.9 + 0.1 * sin(uTime * 2.1 + seed.z * 9.0)); }
  gl_Position = vA > 0.001 ? projectionMatrix * viewMatrix * vec4(wp, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
      `in vec2 vQ; in float vA; in float vUp; out vec4 o; void main(){ float f = softDepth(0.4), g; if (vUp > 0.5) { float y = vQ.y * 0.5 + 0.5; g = pow(max(1.0 - abs(vQ.x), 0.0), 2.0) * pow(1.0 - y, 1.6) * smoothstep(0.0, 0.01, y); } else { float k = max(1.0 - length(vQ), 0.0); g = pow(k, 5.0) * 3.0 + 0.22 * k * k; }
  o = vec4(vec3(0.42, 0.86, 1.0) * g * vA * f, 0.0); }`, { order: 5, uniforms: { uBeacon: B } }); };

  // ── the glass: the line under the unit's panel, the log in the menu ──
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const glass = () => { const E = LR.hud.els; if (!E.unit) return; const D = J.def, st = document.createElement('style');
    st.textContent = `#lr-unit .goal{margin-top:7px;font:600 11px/1.45 system-ui,sans-serif;letter-spacing:.04em;max-width:240px} #lr-unit .goal b{color:var(--acc);font-weight:700} #lr-unit .goal small{display:block;font-size:10.5px;color:var(--dim);letter-spacing:.02em}
#lr-rec{position:absolute;left:50%;bottom:24%;transform:translateX(-50%);min-width:180px;text-align:center;font:700 11px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;opacity:0;transition:opacity .2s;pointer-events:none;text-shadow:0 1px 3px #000} #lr-rec.on{opacity:1} #lr-rec i{display:block;height:2px;margin-top:8px;background:rgba(241,237,228,.25)} #lr-rec i u{display:block;height:100%;width:0;background:var(--acc)}
#lr-menu .log{margin:0 0 18px;padding-bottom:16px;border-bottom:1px solid rgba(241,237,228,.14)} #lr-menu .log .lcols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:4px 26px} #lr-menu .log p{margin:0;padding:4px 0;font-size:12.5px;line-height:1.35;color:var(--dim)} #lr-menu .log p b{color:inherit;font-weight:600} #lr-menu .log p.got{color:#f1ede4} #lr-menu .log p.got b::before{content:'◆ ';color:var(--acc)} #lr-menu .log p b::before{content:'◇ '}
#lr-menu .log button.again{width:auto;height:30px;margin-top:8px} @media (max-width:720px){#lr-unit .goal{max-width:150px;font-size:10.5px}} @media (max-width:430px){#lr-watch{top:calc(max(14px,env(safe-area-inset-top)) + 160px)!important} #lr-toast{top:calc(max(14px,env(safe-area-inset-top)) + 184px)!important}}`; document.head.appendChild(st);
    E.goal = E.unit.appendChild(document.createElement('div')); E.goal.className = 'goal'; E.rec = document.getElementById('hud').appendChild(document.createElement('div')); E.rec.id = 'lr-rec'; E.rec.innerHTML = '<span></span><i><u></u></i>';
    E.log = document.createElement('div'); E.log.className = 'log'; const cols = E.menu.querySelector('.cols'); cols.parentNode.insertBefore(E.log, cols); E.log.addEventListener('click', (e) => { const b = e.target.closest('.again'); if (!b) return; if (b.classList.contains('call')) { LR.hud.openMenu(false); J.call(); return; } if (b.dataset.sure) J.reset(); else { b.dataset.sure = 1; b.textContent = 'Press again to forget everything'; } });
    const draw = () => { const S = J.state, row = (got, name, note, star) => `<p class="${got ? 'got' : ''}"><b>${esc(name)}</b>${star ? ' ★' : ''} · ${esc(note)}</p>`, any = Object.keys(S.relays).length + Object.keys(S.log).length;
      E.log.innerHTML = `<div class="lcols"><div><h4>Relays ${J.awake()} / ${D.relays.length}</h4>${D.relays.map((r) => row(S.relays[r.id], r.name, r.hint)).join('')}${D.last ? row(S.relays[D.last.id], D.last.name, J.open() ? D.last.hint : 'answers when every relay is awake') : ''}</div><div><h4>Field log ${D.machines.filter((m) => S.log[m.key]).length} / ${D.machines.length}</h4>${D.machines.map((m) => (S.log[m.key] ? row(1, m.key, m.note + (m.act && !S.acts[m.key] ? ' (★ ' + m.act + ')' : ''), S.acts[m.key]) : row(0, '—', m.where))).join('')}</div></div>${J.canCall() ? '<button type="button" class="again call">Call the nearest machine' + (LR.gpu.mobile ? '' : ' · Y') + '</button> ' : ''}${any ? '<button type="button" class="again">Start over</button>' : ''}`; };
    draw(); LR.on('journey', draw); };

  LR.on('init', () => { if (typeof V === 'undefined' || !V.journey) return; J.def = V.journey; J.all = J.def.relays.concat(J.def.last ? [J.def.last] : []); if (!LR.RENDER) J.load(); beacons(); for (const r of J.all) r.k = J.state.relays[r.id] ? 1 : 0; if (LR.RENDER) return; glass();
    for (const r of J.all) LR.interact.add({ poll: (P) => { if (!live() || P.touring || J.state.relays[r.id] || (r === J.def.last && !J.open())) return null; const at = r.at(); if (!at) return null; const next = J.goal === r, far = { at: [at[0], at[1] + 1.2, at[2]], range: 3.2, see: next ? 600 : 70, mark: r.name }, w = r.needs && r.needs(); if (w) return Object.assign({ state: 'wait' }, w, far); if (r.up > 0) return Object.assign({ state: 'wait', label: `Coming up · ${Math.round((r.up / r.boot) * 100)}%`, sub: r.held ? r.held + ' is looking: it waits' : 'stay by it, unseen' }, far); return { state: 'ready', label: r === J.def.last ? 'Send the call' : 'Wake the relay', sub: r.name, at: [at[0], at[1] + 1.2, at[2]], range: 3.2, see: next ? 600 : 70, mark: r.name, relay: r, up: at[1] }; } });
    for (const r of J.all) if (r.step) LR.interact.add({ poll: (P) => { if (!live() || P.touring || J.state.relays[r.id] || J.state.steps[r.step.id]) return null; return { state: 'ready', label: r.step.label, sub: r.step.sub, at: r.step.at, range: 2.6, see: J.goal === r ? 60 : 14, mark: r.step.mark || r.step.label }; } });
    for (const r of J.all) if (r.step && J.state.steps[r.step.id] && r.step.done) r.step.done(false); gifts();
    LR.on('key', (code) => { if (code === 'KeyY') J.call(); });
    // (asked before what carries the walker: beside a relay on a deck the key is the relay's, not the way down)
    LR.player.useFirst = () => { const P = LR.player; return live() && !P.flying && reach(P); }; }, 95);
  const reach = (P) => { for (const r of J.all) { if (J.state.relays[r.id] || (r === J.def.last && !J.open())) continue; const a = r.at(); if (a && Math.hypot(a[0] - P.x, a[2] - P.z) < 3.2 && Math.abs(a[1] - P.y) < 4) { if (r.needs && r.needs()) return true; if (r.boot) { if (!r.up) { r.up = 0.001; J.boot = r; if (LR.audio && LR.audio.ready) LR.audio.play('clank', { p: a, gain: 0.5 }); } return true; } wake(r); return true; } }
    for (const r of J.all) { const s = r.step; if (s && !J.state.steps[s.id] && !J.state.relays[r.id] && Math.hypot(s.at[0] - P.x, s.at[2] - P.z) < 2.6 && Math.abs(s.at[1] - P.y) < 4) { J.state.steps[s.id] = 1; J.save(); if (s.done) s.done(true); if (s.said) LR.hud.toast(s.said, 3.4); LR.emit('journey'); return true; } } return false; };
  // every frame: what comes up while the walker stays by it, what was promised for later, the look up the mast, how far the
  // machines see the walker (its lamp out, after dark, halves it)
  const tick = (dt) => { const P = LR.player, night = LR.wx.lampsOn || 0; P.seen = P.torch ? 1 : 1 - 0.55 * night;
    for (let i = J.later.length - 1; i >= 0; i--) { const q = J.later[i]; if ((q.t -= dt) <= 0) { J.later.splice(i, 1); q.f(); } }
    const r = J.boot; if (r) { const a = r.at(), by = a && Math.hypot(a[0] - P.x, a[2] - P.z) < 7 && !P.flying, w = units().find((u) => !u.fly && u.aware && u.aware.w > 0.3); r.held = w ? w.name : ''; if (!by) { r.up -= dt * 2; if (r.up <= 0) { r.up = 0; J.boot = null; } } else if (!w) { r.up += dt; if (r.up >= r.boot) wake(r); } }
    const g = J.gaze; if (g) { g.t += dt; if (g.t > 2.6 || P.lookT < dt * 1.5 && g.t > 0.3 || P.flying) J.gaze = null; else { const p = (g.r.top || g.r.at)(); if (p && LR.set.v.motion > 0.3) { const k = Math.min(1, dt * 2.2), c = LR.cam.position, yaw = Math.atan2(p[0] - c.x, -(p[2] - c.z)), d = Math.hypot(p[0] - c.x, p[2] - c.z), by = LR.wrapPi(yaw - P.camYaw()) * k; if (P.view === 'third') P.orb.yaw += by; else if (P.view === 'first') P.yaw += by; if (P.view !== 'top') P.pitch += (LR.clamp(Math.atan2(p[1] - c.y, Math.max(1.5, d)), -0.2, 0.75) - P.pitch) * k; } } } };

  let nextT = 0, said = false;
  LR.on('frame', (time, dt) => { if (!J.def || !J.uB) return; J.all.forEach((r, i) => { if (i >= MAX) return; const on = J.state.relays[r.id] ? 1 : 0; r.k += (on - r.k) * Math.min(1, dt * 0.9); const p = r.k > 0.002 ? (r.top || r.at)() : null, v = J.uB.value[i]; if (p) v.set(p[0], p[1], p[2], r.k * (J.state.done ? 1.6 : 1)); else v.w = 0; }); const m = LR.fx.parts && LR.fx.parts.beacons; if (m) m.visible = J.all.some((r) => r.k > 0.002) && !(LR.cine && LR.cine.on); });
  LR.on('after', (time, dt) => { const E = LR.hud.els; if (!E.goal) return; const on = live(); E.goal.style.display = on ? '' : 'none'; if (!on) { E.rec.classList.remove('on'); return; }
    tick(dt); if (E.watch) E.watch.classList.toggle('hot', !!(J.boot && J.boot.held));      /* (red only when being seen costs something) */ record(dt); { const f = J.frame; E.rec.classList.toggle('on', !!f); if (f) { E.rec.firstChild.textContent = J.state.log[f.key] ? f.key + ' · in the log' : 'Recording ' + f.key; E.rec.querySelector('u').style.width = Math.min(100, (f.t / 1.5) * 100) + '%'; } }
    if ((nextT -= dt) > 0) return; nextT = 0.4; const r = (J.goal = J.next()), P = LR.player, D = J.def, logN = D.machines.filter((m) => J.state.log[m.key]).length; let s;
    if (r) { const a = r.at(), d = a ? Math.round(Math.hypot(a[0] - P.x, a[2] - P.z)) : 0; s = `<b>${r === D.last ? 'Send the call' : 'Wake the relays ' + J.awake() + ' / ' + D.relays.length}</b><small>${esc(r.name)} · ${d} m</small><small>Log ${logN} / ${D.machines.length}${logN ? '' : ' · scout camera' + (LR.gpu.mobile ? '' : ' (N)')}</small>`; }
    else s = `<b>The valley answers</b><small>Log ${logN} / ${D.machines.length}</small>`; if (E.goal.innerHTML !== s) E.goal.innerHTML = s;
    if (!said && time > 4 && !P.touring) { said = true; if (!J.awake() && D.intro) LR.hud.card(D.intro[0], D.intro[1], ''); } });
}
