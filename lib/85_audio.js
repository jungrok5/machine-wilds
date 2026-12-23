// machine-wilds · 85_audio — what the realm sounds like, live.  Recorded-style samples (sounds/, made with VARCO Sound, baked by
// scripts/sound/bake.py), each placed where its picture is: the listener is the camera, and every sound with a place goes
// through its own panner in the camera's own space every frame, so it stays where it is while the view turns.
//   what happens   lib/87_ear calls LR.audio.hear({ events, loops, dt }) once a frame: feet, calls, servos, faults, wings, the lift …
//   what is there  LR.world.sounds [{ x, y, z, kind, r, gain }]: the brook, the fire, frogs, tubes (each nearest one its own voice)
//   what is round  the beds (day, dawn, night, rain, storm, snow) in stereo, by the hour and the weather; birds, ravens, owls and
//                  creaking trunks each at a tree of the land's; music, sparsely, by the hour, the storm and flight
// How a sound reaches the ear: level by distance (each kind its half-level distance), the air takes its top with distance, a
// ridge between or a roof overhead dulls it, what is far is late (343 m/s past 60 m), and the valley or the hall answers.
//   LR.audio.init()                  from a user gesture; safe to call again
//   LR.audio.update(dt, s)           every frame — s = { cam, x, y, z (the walker's head), moving, running, surface, flying }
//   LR.audio.play(kind, { p | at: () => p, gain, rate, delay, … })      one sound at a place now
//   LR.audio.ui(gain) · setVolume(v) · mute(b) · muted · setMusic(b) · musicOn · ready · mix { beds, world, machines, steps, music }
//   LR.audio.stats()                 what is sounding now: scripts/sound/sound-check.mjs reads it
//   LR.audio.renderOffline(seconds, scenario) → Promise<{ peak, rms, channels, buffer }>: the same engine, faster than real time
// ?off=audio and still-render mode (without ?sound=1) make every method a no-op.
{
  const A = (LR.audio = { ready: false, muted: false, volume: 0.8, musicOn: true, ctx: null, errors: 0, missing: [], mix: { beds: 1, world: 1, machines: 1, steps: 1, music: 1 } });
  const OFF = (!!LR.RENDER && !LR.q('sound', '')) || LR.off.has('audio');
  const win = typeof window !== 'undefined' ? window : {}, AC = win.AudioContext || win.webkitAudioContext, OAC = win.OfflineAudioContext || win.webkitOfflineAudioContext;
  const { clamp, sm, lerp } = LR, sat = LR.sat, num = (v, d) => (typeof v === 'number' && v === v ? v : d);
  const LIB = (LR.ASSETS && LR.ASSETS.sounds) || {};
  // kind → [bus, half-level distance (m), level, how much goes to the echo]
  const K = { foot_giant: ['machines', 70, 1.25, 0.5], foot_machine: ['machines', 30, 0.85, 0.35], foot_small: ['machines', 8, 0.3, 0.2], splash_big: ['machines', 26, 0.7, 0.3], call_giant: ['machines', 130, 0.85, 0.9], call_mid: ['machines', 60, 0.6, 0.7], cry: ['machines', 90, 0.42, 0.8],
    servo: ['machines', 14, 0.5, 0.2], hiss: ['machines', 16, 0.5, 0.25], sparks: ['machines', 14, 0.45, 0.2], crackle: ['machines', 14, 0.55, 0.25], creak_steel: ['machines', 34, 0.42, 0.5], squeal: ['machines', 20, 0.36, 0.45], grease: ['machines', 8, 0.6, 0.05], clank: ['machines', 34, 0.8, 0.5], relay: ['world', 16, 0.8, 0.4], shutter: ['ui', 0, 0.6, 0], hum: ['machines', 12, 0.42, 0.1], drone: ['machines', 130, 0.6, 0.3], winch: ['machines', 14, 0.5, 0.2],
    thunder: ['world', 1500, 1.0, 0.5], thunder_near: ['world', 900, 1.35, 0.5], ironrain: ['world', 7, 0.6, 0.05], brook: ['world', 9, 0.75, 0.05], fire: ['world', 5, 0.75, 0.05], frogs: ['world', 20, 0.5, 0.15], tube: ['world', 2.6, 0.3, 0.05],
    tape: ['world', 5, 0.8, 0.08], radio: ['world', 9, 0.6, 0.15],
    bird: ['world', 26, 0.3, 0.35], raven: ['world', 60, 0.42, 0.7], owl: ['world', 50, 0.36, 0.7], creak_tree: ['world', 14, 0.4, 0.2],
    step_grass: ['steps', 9, 0.3, 0.05], step_gravel: ['steps', 9, 0.27, 0.05], step_stone: ['steps', 10, 0.26, 0.12], step_metal: ['steps', 12, 0.24, 0.2], step_water: ['steps', 11, 0.34, 0.08], step_snow: ['steps', 9, 0.28, 0.02], land: ['steps', 14, 0.6, 0.15], feather: ['steps', 9, 0.2, 0.1], wingopen: ['steps', 10, 0.4, 0.15], wingbeat: ['steps', 14, 0.55, 0.05], air: ['steps', 12, 0.5, 0], ui: ['ui', 1, 0.35, 0] };
  const SOURCE = { stream: 'brook', fountain: 'brook', waterwheel: 'brook', fire: 'fire', forge: 'fire', frogs: 'frogs', tube: 'tube', tape: 'tape' }, NEAR = { stream: 4 };      // world sounds → samples; how many of a kind sound at once (2)
  const BEDS = { bed_day: 0.5, bed_dawn: 0.34, bed_night: 0.5, bed_rain: 1.0, bed_roof: 0.7, bed_storm: 0.62, bed_snow: 0.6 };
  const VOICES = 44, SOUND = 343;

  // ── the samples: fetched when first wanted, decoded once for every context at that rate ─────────────────────────
  const store = new Map();
  const url = (e) => e.file, bytes = (u) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('GET', u); x.responseType = 'arraybuffer'; x.onload = () => (x.response && x.response.byteLength > 200 && (x.status === 200 || x.status === 0) ? ok(x.response) : no(new Error('HTTP ' + x.status))); x.onerror = () => no(new Error('could not be read')); x.send(); });      /* (not fetch: a page opened from a folder may read its files this way only) */
  const load = (ctx, kind) => { const id = kind + '@' + ctx.sampleRate; let s = store.get(id); if (s) return s; const e = LIB[kind];
    s = { kind, buf: null, at: null, loop: null, used: 0 }; store.set(id, s);
    if (!e) { s.failed = true; if (!A.missing.includes(kind)) A.missing.push(kind); s.ready = Promise.resolve(s); return s; }
    const go = () => LR.tries(url(e), bytes).then((ab) => new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); })).then((b) => {
      s.buf = b; if (e.loop) s.loop = e.loop; else { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * 0.4 | 0); let i = 0; while (i < n && Math.abs(d[i]) < 0.004) i++; const off = i < n ? clamp(i / b.sampleRate - e.at[0][0], -0.02, 0.08) : 0; s.at = e.at.map((q) => [Math.max(0, q[0] + off - 0.002), q[1]]); }      /* (what the decoder added before the first sound) */
      return s; }, (err) => { s.failed = true; A.missing.push(kind); LR.log('audio: ' + kind + ': ' + (err && err.message)); return s; });
    s.ready = go(); return s; };

  // ── one engine for a context (the live one, or an offline one that is stepped) ──────────────────────────────────
  const build = (ctx, o = {}) => {
    const E = { ctx, voices: [], loops: new Map(), beds: {}, listener: null, shelter: 0, played: {}, n: 0 }, rnd = o.seed === undefined && !o.offline ? Math.random : LR.rng('audio-' + (o.seed || 1)), pick = {};
    const G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const now = () => ctx.currentTime, to = (p, v, tc) => p.setTargetAtTime(v, now(), tc);
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 14; lim.attack.value = 0.003; lim.release.value = 0.22; const master = G(0, null), out = G(0.94, ctx.destination); master.connect(lim); lim.connect(out);
    const duck = G(1, master), bus = { machines: G(1, master), steps: G(1, master), world: G(1, master), ui: G(1, master), beds: G(1, duck), music: G(0, duck) };
    // two rooms: the valley (sparse late returns off its walls, dark) and the hall (close, dense)
    const room = (secs, fill) => { const n = Math.round(secs * ctx.sampleRate), b = ctx.createBuffer(2, n, ctx.sampleRate), r = LR.rng('audio-room' + secs); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); fill(d, n, r); let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; const k = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= k; } const v = ctx.createConvolver(); v.normalize = false; v.buffer = b; return v; };
    const sr = ctx.sampleRate, valley = room(3.4, (d, n, r) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += ((r() * 2 - 1) - lp) * (0.05 + 0.3 * Math.exp(-t * 2)); d[i] = lp * Math.exp(-t * 1.5) * sm(0.05, 0.4, t) * (1 - t / 3.4) * 0.5; } for (let j = 0; j < 9; j++) { const p = (0.09 + 1.5 * r() * r()) * sr | 0, a = (r() < 0.5 ? -1 : 1) * 1.6 * Math.exp((-p / sr) * 1.4); let q = 0; for (let i = 0; i < 260 && p + i < n; i++) { q += ((r() * 2 - 1) - q) * 0.4; d[p + i] += a * q * Math.exp(-i / 70); } } });
    const hall = room(1.5, (d, n, r) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += ((r() * 2 - 1) - lp) * (0.12 + 0.5 * Math.exp(-t * 7)); d[i] = lp * Math.exp(-t * 4.2) * sm(0, 0.012, t); } });
    const send = G(1, null), sV = G(1, valley), sH = G(0, hall); send.connect(sV); send.connect(sH); const wetV = G(0.55, master), wetH = G(0.7, master); valley.connect(wetV); hall.connect(wetH);
    E.setVolume = (v) => { E.vol = v; to(master.gain, E.quiet ? 0 : v * v * 1.3, 0.06); }; E.mute = (m) => { E.quiet = m; E.setVolume(E.vol); }; E.vol = num(o.volume, A.volume); E.quiet = false; if (o.offline) master.gain.value = E.vol * E.vol * 1.3; else E.setVolume(E.vol);

    // where a point of the world is for this ear
    const L = { p: [0, 0, 0], h: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], b: [0, 0, 1] };
    const listen = (s) => { const m = s.cam && s.cam.matrixWorld && s.cam.matrixWorld.elements; if (m) { s.cam.updateMatrixWorld(); L.p = [m[12], m[13], m[14]]; L.r = [m[0], m[1], m[2]]; L.u = [m[4], m[5], m[6]]; L.b = [m[8], m[9], m[10]]; } else { const c = Math.cos(s.yaw || 0), n = Math.sin(s.yaw || 0); L.p = [s.x, s.y, s.z]; L.r = [c, 0, n]; L.u = [0, 1, 0]; L.b = [-n, 0, c]; }
      // how near a thing is, is judged from between the camera and the walker it follows; where it is, from the camera
      const near = m && s.x !== undefined && LR.hyp(s.x - L.p[0], s.y - L.p[1], s.z - L.p[2]) < 40; L.h = near ? [(L.p[0] + s.x) / 2, (L.p[1] + s.y) / 2, (L.p[2] + s.z) / 2] : L.p; E.listener = L; };
    const ridge = (p, d) => { if (d < 14 || !LR.land || !LR.land.h) return 0; let over = 0; for (let i = 1; i < 7; i++) { const k = i / 7, y = lerp(L.p[1], p[1] + 1.5, k); over = Math.max(over, LR.land.h(lerp(L.p[0], p[0], k), lerp(L.p[2], p[2], k)) - y); } return sat(over / 9); };
    const where = (p, spec, size) => { const dx = p[0] - L.p[0], dy = p[1] - L.p[1], dz = p[2] - L.p[2], x = dx * L.r[0] + dy * L.r[1] + dz * L.r[2], y = dx * L.u[0] + dy * L.u[1] + dz * L.u[2], z = dx * L.b[0] + dy * L.b[1] + dz * L.b[2], n = LR.hyp(x, y, z) || 1e-3;
      const d = Math.max(0, LR.hyp(p[0] - L.h[0], p[1] - L.h[1], p[2] - L.h[2]) - (size || 0) * 0.5), g = 1 / (1 + Math.pow(d / spec[1], 1.7)), close = Math.max(0.6, (size || 0) * 0.6), wide = sat(n / close), oc = ridge(p, d), roof = E.shelter * (1 - (LR.ear && LR.ear.shelter ? sat(LR.ear.shelter(p[0], p[1], p[2])) : 0));
      const back = sat(z / n); return { d, x: (x / n) * wide, y: (y / n) * wide, z: (z / n) * wide - (1 - wide) * 0.6, g: g * (1 - 0.5 * oc) * (1 - 0.45 * roof), fc: clamp((20000 / (1 + Math.pow(d / 95, 1.25))) * (1 - 0.72 * oc) * (1 - 0.7 * roof) * (1 - 0.55 * back), 260, 20000), side: x / n }; };
    // a voice: source → its own level → the air's filter → its place → bus, and part of it to the rooms
    const chain = (spec, w, near) => { const v = { level: ctx.createGain(), air: ctx.createBiquadFilter(), pan: ctx.createPanner(), ild: ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(), wet: ctx.createGain() }; v.level.gain.value = 0; v.air.type = 'lowpass'; v.air.Q.value = 0.4; v.air.frequency.value = w.fc; v.pan.panningModel = near && !LR.gpu.mobile ? 'HRTF' : 'equalpower'; v.pan.distanceModel = 'linear'; v.pan.rolloffFactor = 0; v.level.connect(v.air); v.air.connect(v.pan); v.pan.connect(v.ild); v.ild.connect(bus[spec[0]]); v.ild.connect(v.wet); v.wet.connect(send); setPan(v.pan, w, 0); lean(v, w, 0); return v; };
    // (a head hardly shades a low sound from the far ear, so over speakers a giant's step has no side: lean it a little more)
    const lean = (v, w, tc) => { if (!v.ild.pan) return; const x = clamp(w.x * 0.62, -0.7, 0.7); if (tc) to(v.ild.pan, x, tc); else v.ild.pan.value = x; };
    const setPan = (pn, w, tc) => { if (pn.positionX) { if (tc) { to(pn.positionX, w.x, tc); to(pn.positionY, w.y, tc); to(pn.positionZ, w.z, tc); } else { pn.positionX.value = w.x; pn.positionY.value = w.y; pn.positionZ.value = w.z; } } else pn.setPosition(w.x, w.y, w.z); };
    const drop = (v) => { try { v.src.onended = null; v.src.stop(); } catch (e) { /* not begun */ } for (const n of [v.src, v.shape, v.level, v.air, v.pan, v.ild, v.wet]) if (n) n.disconnect(); };
    const place = (v, w, tc) => { const lv = w.g * v.gain; setPan(v.pan, w, tc); lean(v, w, tc); if (tc) { to(v.level.gain, lv, tc); to(v.air.frequency, w.fc, tc); to(v.wet.gain, v.spec[3] * (0.25 + 0.75 * sat(w.d / (v.spec[1] * 1.5))), tc); } else { v.level.gain.value = lv; v.air.frequency.value = w.fc; v.wet.gain.value = v.spec[3] * (0.25 + 0.75 * sat(w.d / (v.spec[1] * 1.5))); } v.now = lv; v.side = w.side; v.d = w.d; };

    // one sound at a place: q = { p | at, gain, rate, delay, ago, len, env + sr, reverse, i }
    E.play = (kind, q) => { const spec = K[kind]; if (!spec) return null; const s = load(ctx, kind); if (!s.buf) return null; s.used = now(); if (q.at) { const p = q.at(); if (p) q.p = p; }
      const w = q.p ? where(q.p, spec, q.size) : { d: 0, x: 0, y: 0, z: -1, g: 1, fc: 20000, side: 0 }, gain = spec[2] * num(q.gain, 1); if (w.g * gain < 0.0035) return null;
      if (E.voices.length >= VOICES) { let q0 = null; for (const v of E.voices) if (!q0 || v.now < q0.now) q0 = v; if (q0.now > w.g * gain) return null; drop(q0); E.voices.splice(E.voices.indexOf(q0), 1); }
      let i = q.i; if (i === undefined) { const n = s.at.length; i = Math.floor(rnd() * n); if (i === pick[kind]) i = (i + 1) % n; pick[kind] = i; } const at = s.at[i % s.at.length], rate = num(q.rate, 1) * (1 + (rnd() - 0.5) * (kind === 'ui' ? 0 : 0.09));
      const late = q.late === undefined ? Math.max(0, w.d - 60) / SOUND : q.late, ago = num(q.ago, 0), wait = late + num(q.delay, 0) - ago, skip = Math.max(0, -wait) * rate, len = Math.min(at[1], num(q.len, 99) * rate); if (skip > len * 0.6) return null;
      const v = Object.assign(chain(spec, w, w.d < 45), { kind, spec, gain, at: q.at, p: q.p, size: q.size, src: ctx.createBufferSource(), shape: ctx.createGain() }), t0 = now() + Math.max(0, wait); v.src.buffer = s.buf; v.src.playbackRate.value = rate; v.src.connect(v.shape); v.shape.connect(v.level); place(v, w, 0);
      const T = (len - skip) / rate; v.end = t0 + T; if (q.env && q.env.length > 1) { v.shape.gain.setValueAtTime(q.env[0], t0); try { v.shape.gain.setValueCurveAtTime(Float32Array.from(q.env), t0, Math.max(0.05, Math.min(T, q.env.length / (q.sr || 200)))); } catch (e) { v.shape.gain.value = 0.7; } } else { v.shape.gain.setValueAtTime(skip > 0 ? 0 : 1, t0); if (skip > 0) v.shape.gain.linearRampToValueAtTime(1, t0 + 0.02); if (len < at[1]) { v.shape.gain.setValueAtTime(1, Math.max(t0, v.end - 0.12)); v.shape.gain.linearRampToValueAtTime(0, v.end); } if (q.swell) { v.shape.gain.cancelScheduledValues(t0); v.shape.gain.setValueAtTime(0.0001, t0); v.shape.gain.linearRampToValueAtTime(1, t0 + T * 0.4); v.shape.gain.linearRampToValueAtTime(0, v.end); } }
      v.src.start(t0, at[0] + skip, T * rate); E.voices.push(v); E.played[kind] = (E.played[kind] || 0) + 1; E.n++;
      const loud = w.g * gain; if (loud > 0.3 && kind !== 'thunder') { duck.gain.cancelScheduledValues(t0); duck.gain.setTargetAtTime(1 - Math.min(0.45, loud * 0.45), t0, 0.03); duck.gain.setTargetAtTime(1, t0 + 0.35, 0.6); } return v; };

    // something that lasts, at a place: named each frame while it does, let go when it is not
    E.loop = (id, kind, p, o2) => { const spec = K[kind]; let v = E.loops.get(id); if (!v) { const s = load(ctx, kind); if (!s.buf) return; const w = where(p, spec, o2.size); if (w.g * spec[2] * o2.gain < 0.003) return; v = Object.assign(chain(spec, w, w.d < 45), { kind, spec, gain: 0, src: ctx.createBufferSource() }); v.src.buffer = s.buf; v.src.loop = true; v.src.loopStart = s.loop[0]; v.src.loopEnd = s.loop[1]; v.src.playbackRate.value = o2.rate || 1; v.src.connect(v.level); v.src.start(now(), s.loop[0] + rnd() * (s.loop[1] - s.loop[0])); place(v, Object.assign({}, w, { g: 0 }), 0); E.loops.set(id, v); }
      v.seen = E.frame; v.p = p; v.gain = spec[2] * o2.gain; place(v, where(p, spec, o2.size), o2.tc || 0.09); if (o2.rate) to(v.src.playbackRate, o2.rate, 0.25); };

    const water = (e) => e.wet || e.surface === 'water', stepKind = { grass: 'step_grass', dirt: 'step_grass', gravel: 'step_gravel', stone: 'step_stone', wood: 'step_stone', metal: 'step_metal', deck: 'step_metal', snow: 'step_snow', water: 'step_water' };
    // what an event sounds like
    E.event = (e) => { const p = e.p, at = e.at, ago = num(e.ago, 0), tn = e.tonnes || 0;
      if (e.kind === 'footfall') { const feet = 1 + 0.18 * ((e.feet || 1) - 1);
        if (tn >= 1000) { E.play('foot_giant', { p, ago, size: 12, gain: 1.15 * feet, rate: 0.86 }); E.play('foot_machine', { p, ago, size: 12, gain: 0.8, rate: 0.6 }); } else if (tn >= 80) { const k = sat((tn - 80) / 500); E.play('foot_machine', { p, ago, size: 4, gain: (0.75 + 0.35 * k) * feet, rate: 1.05 - 0.25 * k }); E.play('foot_giant', { p, ago, size: 4, gain: 0.22 + 0.4 * k, rate: 1.25 - 0.25 * k }); }
        else if (tn >= 8) E.play('foot_machine', { p, ago, size: 2, gain: 0.5 * feet, rate: 1.35 }); else E.play('foot_small', { p, ago, gain: (0.55 + 0.1 * tn) * feet, rate: 1.15 - 0.03 * tn });
        if (e.wet) E.play(tn >= 80 ? 'splash_big' : 'step_water', { p, ago, size: 3, gain: tn >= 1000 ? 1.4 : tn >= 80 ? 1 : 0.8 }); else if (tn >= 8) { if (e.surf === 'snow') E.play('step_snow', { p, ago, gain: 2.2, rate: 0.6 }); else if (e.loose > 0.3) E.play('step_gravel', { p, ago: ago - 0.03, gain: 2.4 * e.loose * (tn >= 80 ? 1.3 : 0.7), rate: 0.62 }); } }
      else if (e.kind === 'step') { const s = e.surface === 'water' || e.wet ? 'water' : e.surface; E.play(stepKind[s] || 'step_grass', { p, ago, late: 0, gain: e.run ? 1.25 : 0.9, rate: e.run ? 1.05 : 0.97 }); E.play('foot_machine', { p, ago, late: 0, gain: e.run ? 0.1 : 0.065, rate: 1.7 }); }
      else if (e.kind === 'land') { const k = sat((num(e.speed, 4) - 2) / 9); E.play('land', { p, ago, late: 0, gain: 0.45 + 0.75 * k, rate: 1.1 - 0.15 * k }); E.play(water(e) ? 'splash_big' : stepKind[e.surface] || 'step_grass', { p, ago, late: 0, gain: water(e) ? 0.8 : 1.3 }); }
      else if (e.kind === 'call') { const f = num(e.f, 80); if (e.cry) E.play('cry', { p, at, ago, gain: 0.8 + 0.5 * num(e.gain, 0.6), rate: clamp(Math.pow(f / 520, 0.35), 0.7, 1.35) }); else if (e.glance) E.play('call_mid', { p, at, ago, gain: 0.55, len: 2.2, rate: clamp(1.25 - tn / 2500, 0.75, 1.25) }); else { const big = f < 75; E.play(big ? 'call_giant' : 'call_mid', { p, at, ago, size: big ? 10 : 3, gain: num(e.gain, 1), len: Math.max(2.5, num(e.len, 4) * 1.4), rate: big ? clamp(f / 52, 0.72, 1.2) : clamp(f / 130, 0.75, 1.3) }); } }
      else if (e.kind === 'servo') E.play('servo', { p, at, ago, size: e.soft ? 1 : 3, len: clamp(num(e.lenC, num(e.len, 1)), 0.25, 4), gain: e.soft ? 0.28 : 0.45 + 0.6 * num(e.amt, 0.5), rate: clamp(1.35 - 0.16 * Math.log10(Math.max(1, tn)) * 1.2, 0.6, 1.35) * (e.dir < 0 ? 0.93 : 1), swell: 1 });
      else if (e.kind === 'hiss') E.play('hiss', { p, ago, size: 2, gain: 0.35 + 0.35 * num(e.size, 1), rate: clamp(1.25 - 0.13 * num(e.size, 1), 0.7, 1.2) });
      else if (e.kind === 'sparks') E.play('sparks', { p, ago, gain: (e.grind ? 0.45 : 0.6) * num(e.size, 1), rate: e.grind ? 0.8 : 1.1, len: e.grind ? 0.9 : 1.2 });
      else if (e.kind === 'crackle') E.play('crackle', { p, at, ago, gain: (e.own ? 0.55 : 0.9) * num(e.power, 1), env: e.env, sr: e.sr, rate: e.own ? 1.2 : 0.95 });
      else if (e.kind === 'clank') E.play('clank', { p, ago, gain: 0.7 * num(e.size, 1), rate: e.lock ? 0.85 : 1 });
      else if (e.kind === 'wingopen' || e.kind === 'wingclose') { E.play('wingopen', { p, at, ago, late: 0, gain: e.kind === 'wingopen' ? 0.8 : 0.5, rate: e.kind === 'wingopen' ? 1 : 0.85 }); for (const c of e.clicks || []) E.play('feather', { p, at, late: 0, ago, delay: c[0], gain: 0.75 * c[1] * (c[3] ? 1.8 : 1), rate: c[2] }); }
      else if (e.kind === 'wingbeat') E.play('wingbeat', { p, at, ago, late: 0, gain: 0.35 + 0.75 * num(e.amp, 0.5), rate: clamp(0.62 / num(e.len, 0.6), 0.7, 1.3) });
      else if (e.kind === 'thunder') { const d = LR.hyp(p[0] - L.p[0], p[1] - L.p[1], p[2] - L.p[2]); E.play(d < 700 ? 'thunder_near' : 'thunder', { p, ago, late: Math.min(4.5, d / SOUND), gain: 0.95 }); }
      else if (K[e.kind]) E.play(e.kind, Object.assign({}, e, { ago })); };
    const LOOPS = { hum: (l) => ({ gain: 0.55 + 0.35 * num(l.moving, 0) + 0.2 * sat(l.tonnes / 900), rate: clamp(1.25 - 0.2 * Math.log10(Math.max(10, l.tonnes) / 10), 0.62, 1.2) * (1 + 0.06 * num(l.moving, 0)), size: 3 }), drone: (l) => ({ gain: num(l.gain, 1), rate: 0.8, size: num(l.size, 40) }), winch: (l) => ({ gain: 0.35 + 0.65 * num(l.rate, 1), rate: (0.75 + 0.3 * num(l.rate, 1)) * (l.dir < 0 ? 0.94 : 1.04) }), ironrain: (l) => ({ gain: num(l.rain, 1), size: num(l.size, 1), rate: clamp(1.15 - 0.05 * num(l.size, 1), 0.75, 1.15) }),
      air: (l) => ({ gain: num(l.lv, 1) * sat(l.speed / 26) * (0.8 + 0.2 * num(l.flutter, 0)), rate: 0.75 + 0.55 * sat(l.speed / 34), size: 6 }) };
    E.hear = (h) => { for (const e of h.events || []) E.event(e); E.named = h.loops || []; };

    // ── every frame ──
    let stepT = 0, life = { bird: 2, raven: 9, owl: 14, tree: 6, creak: 8 }, near = new Map(), pickT = 0;
    const trees = (r0, r1) => { const W = LR.world, c = []; for (const s of (W && W.solids) || []) { if (!s.r || s.mech) continue; const d = LR.hyp(s.x - L.h[0], s.z - L.h[2]); if (d > r0 && d < r1) c.push(s); } return c.length ? c[Math.floor(rnd() * c.length)] : null; };
    const sunTimes = (season) => { const rad = Math.PI / 180, lat = ((LR.sky && LR.sky.lat) || 47) * rad, dec = lerp(21, -20, season) * rad, h = (Math.acos(clamp(-Math.tan(lat) * Math.tan(dec), -1, 1)) * 12) / Math.PI; return [12 - h, 12 + h]; };
    E.frame = 0; let gone = 0;
    E.update = (dt, s, wx, sources) => { E.frame++; listen(s); const first = E.frame === 1, W = wx, rain = sat(W.rain), wind = sat(W.wind), season = num(W.season, 0), [up, dn] = sunTimes(season), tod = num(W.tod, 12), day = sm(up - 0.4, up + 0.8, tod) * (1 - sm(dn - 0.6, dn + 0.6, tod)), night = 1 - day, warm = 1 - sm(0.45, 0.8, season), snow = sat(W.snow);
      const sh = s.sheltered !== undefined ? s.sheltered : LR.ear && LR.ear.shelter ? sat(LR.ear.shelter(L.h[0], L.h[1], L.h[2])) : 0; E.shelter += (sh - E.shelter) * (first ? 1 : Math.min(1, dt * 4));
      if (E.frame % 6 === 1) { for (const k of ['beds', 'machines', 'steps', 'world']) to(bus[k].gain, num((o.mix || A.mix)[k], 1), 0.1); to(sV.gain, 1 - 0.8 * E.shelter, 0.2); to(sH.gain, E.shelter, 0.2);
        // the air all round
        const high = sm(12, 70, L.p[1] - (LR.land && LR.land.h ? LR.land.h(L.p[0], L.p[2]) : L.p[1])), dawn = Math.max(1 - Math.abs(tod - up - 0.6) / 1.7, 0.7 * (1 - Math.abs(tod - dn + 0.5) / 1.3)), out1 = 1 - 0.62 * E.shelter;
        const want = { bed_day: (0.35 + 0.65 * day) * (1 - 0.8 * rain) * (1 - 0.6 * snow) * (0.65 + 0.9 * wind) * out1, bed_dawn: sat(dawn) * warm * (1 - sat(rain * 2.5)) * (1 - 0.7 * high) * (1 - 0.5 * E.shelter), bed_night: night * warm * (1 - sat(rain * 1.8)) * (1 - 0.8 * high) * (1 - 0.35 * E.shelter), bed_rain: Math.pow(rain, 0.7) * (1 - 0.72 * E.shelter), bed_roof: Math.pow(rain, 0.7) * E.shelter, bed_storm: Math.max(sm(0.5, 0.85, wind), 0.5 * high) * (0.5 + 0.5 * rain) * out1, bed_snow: Math.max(snow * 0.6, sat(W.snowfall)) * out1 };
        for (const k in BEDS) { let b = E.beds[k]; const g = want[k] * BEDS[k]; if (!b) { if (g < 0.012) continue; const smp = load(ctx, k); if (!smp.buf) continue; b = E.beds[k] = { src: ctx.createBufferSource(), lv: G(0, null), lp: ctx.createBiquadFilter(), quiet: 0 }; b.lp.type = 'lowpass'; b.lp.frequency.value = 18000; b.src.buffer = smp.buf; b.src.loop = true; b.src.loopStart = smp.loop[0]; b.src.loopEnd = smp.loop[1]; b.src.connect(b.lp); b.lp.connect(b.lv); b.lv.connect(bus.beds); b.src.start(now(), smp.loop[0] + rnd() * (smp.loop[1] - smp.loop[0])); if (o.offline) b.lv.gain.value = g; }
          b.g = g; to(b.lv.gain, g, first ? 0.05 : 0.8); to(b.lp.frequency, k === 'bed_roof' ? 18000 : lerp(18000, 1500, E.shelter), 0.3); b.quiet = g < 0.005 ? b.quiet + 1 : 0; if (b.quiet > 600) { b.src.stop(); b.src.disconnect(); b.lv.disconnect(); delete E.beds[k]; store.delete(k + '@' + ctx.sampleRate); } } }
      // the places that sound: the nearest of each kind, each its own voice
      pickT -= dt; if (pickT <= 0) { pickT = 0.35; near = new Map(); const by = {}; for (const q of sources || []) { const k = SOURCE[q.kind]; if (!k) continue; const d = LR.hyp(q.x - L.h[0], q.y - L.h[1], q.z - L.h[2]); if (d < Math.max(q.r || 20, K[k][1]) * 3) (by[q.kind] = by[q.kind] || []).push([d, q]); }
        for (const k in by) { by[k].sort((a, b) => a[0] - b[0]); const n = NEAR[k] || 2; for (const [, q] of by[k].slice(0, n)) near.set(q, k); } }
      for (const [q, k] of near) { if (q.id === undefined) q.id = k + ':' + q.x.toFixed(1) + ',' + q.z.toFixed(1); const live = k === 'frogs' ? warm * Math.max(night, 0.35 * rain) * (1 - 0.6 * sat(rain - 0.6)) : k === 'stream' ? (1 - 0.7 * sm(0.75, 0.95, season)) * 0.62 : 1; if (live > 0.02) E.loop(q.id, SOURCE[k], [q.x, q.y, q.z], { gain: num(q.gain, 1) * live, tc: 0.18, size: k === 'stream' ? 3 : 0 }); }
      for (const l of E.named || []) { const f = LOOPS[l.kind]; if (f && l.p) E.loop(l.id, l.kind, l.p, f(l)); } E.named = [];
      for (const [id, v] of E.loops) if (v.seen !== E.frame) { if (!v.off) { v.off = now(); to(v.level.gain, 0, 0.18); } else if (now() - v.off > 1) { drop(v); E.loops.delete(id); } } else v.off = 0;
      // what is alive in the trees, and the wind in their trunks; the giants' plates
      const calm = (1 - sat(rain * 2)) * (1 - sat(W.snowfall * 2)), tick = (k, rate, fn, a, b) => { if (rate <= 0.02) return; life[k] -= dt * rate; if (life[k] <= 0) { life[k] = a + (b - a) * rnd(); fn(); } }, crown = (t, h) => [t.x, (LR.land ? LR.land.h(t.x, t.z) : 0) + h, t.z];
      tick('bird', day * calm * warm * (dawnish(tod, up, dn) ? 1.7 : 1), () => { const t = trees(9, 60); if (t) E.play('bird', { p: crown(t, 6 + 8 * rnd()), gain: 0.6 + 0.5 * rnd() }); }, 3, 11);
      tick('raven', day * calm, () => { const t = trees(45, 160); if (t) E.play('raven', { p: crown(t, 14), gain: 0.7 + 0.4 * rnd() }); }, 24, 70); tick('owl', night * calm, () => { const t = trees(25, 120); if (t) E.play('owl', { p: crown(t, 10), gain: 0.9 }); }, 18, 50);
      tick('tree', sm(0.3, 0.8, wind), () => { const t = trees(3, 32); if (t) E.play('creak_tree', { p: crown(t, 5), gain: 0.5 + 0.7 * wind }); }, 4, 13);
      tick('creak', 1, () => { const M = LR.mech; let best = null; for (const u of (M && M.units) || []) if (!u.avatar && u.pose && u.pose.W && (u.K.spec.tonnes || 0) >= 80 && u.dist < 110 && (!best || rnd() < 0.4)) best = u; if (best) E.play('creak_steel', { at: () => best.pose.W.body.p, size: 6, gain: 0.5 + 0.5 * rnd(), rate: clamp(1.15 - best.K.spec.tonnes / 3000, 0.6, 1.15) }); }, 6, 18);
      // a walker without a body of its own: its steps by its speed (with one, lib/87_ear says when each foot comes down)
      if (s.autoStep !== false && !(LR.ear && LR.ear.steps) && s.moving && s.surface !== 'air') { stepT -= dt; if (stepT <= 0) { stepT = s.running ? 0.33 : 0.52; E.event({ kind: 'step', p: [L.p[0], L.p[1] - 1.6, L.p[2]], surface: s.surface, run: s.running }); } }
      // the voices follow what made them
      const t = now(); for (let i = E.voices.length - 1; i >= 0; i--) { const v = E.voices[i]; if (t > v.end + 0.1) { drop(v); E.voices.splice(i, 1); gone++; continue; } if (v.p) { if (v.at) { const p = v.at(); if (p) v.p = p; } place(v, where(v.p, v.spec, v.size), 0.05); } } };
    const dawnish = (t, up, dn) => Math.abs(t - up - 0.7) < 1.4 || Math.abs(t - dn + 0.6) < 1;
    E.bus = bus; E.close = () => { for (const v of E.voices) drop(v); for (const v of E.loops.values()) drop(v); };
    return E;
  };

  // ── music: one long quiet piece, then the valley alone for a while; what is happening chooses it ────────────────
  const MU = { el: null, kind: null, gain: null, rest: 14, mood: null, held: 0, turn: { day: 0, night: 0 } };
  const music = (E, dt, s) => { const W = LR.wx, t = W.tod, mood = s.flying ? 'sky' : W.rain > 0.7 ? 'storm' : t > 20.3 || t < 5.2 ? 'night' : 'day'; if (mood !== MU.mood) { MU.held += dt; if (MU.held > (mood === 'sky' ? 1.5 : 6)) { const was = MU.mood; MU.mood = mood; MU.held = 0; if (was && (mood === 'sky' || was === 'sky' || mood === 'storm')) { stop(3); MU.rest = Math.min(MU.rest, mood === 'sky' ? 0.8 : 9); } } } else MU.held = 0;
    if (!A.musicOn || A.muted) { if (MU.el) stop(0.6); return; } if (MU.el || !MU.mood) return; MU.rest -= dt; if (MU.rest > 0) return;
    const set = Object.keys(LIB).filter((k) => LIB[k].type === 'music' && k.startsWith('music_' + MU.mood)); if (!set.length) { MU.rest = 60; return; } const kind = set[(MU.turn[MU.mood] = (MU.turn[MU.mood] || 0) + 1) % set.length], el = new Audio(), g = E.ctx.createGain(), u = url(LIB[kind]); if (/^https?:/.test(u)) el.crossOrigin = 'anonymous'; el.preload = 'auto'; el.src = u;
    g.gain.value = 0; let node; try { node = E.ctx.createMediaElementSource(el); } catch (e) { MU.rest = 1e9; return; } node.connect(g); g.connect(E.bus.music); E.bus.music.gain.value = 1; const me = (MU.el = { el, g, node, kind }); const end = () => { if (MU.el === me) { MU.el = null; MU.rest = 55 + Math.random() * 70; } node.disconnect(); g.disconnect(); };
    el.addEventListener('ended', end); el.addEventListener('error', () => { end(); MU.rest = 180; }); const p = el.play(); if (p) p.then(() => { g.gain.setTargetAtTime(0.42 * num(A.mix.music, 1), E.ctx.currentTime, 2.2); }, () => { end(); MU.rest = 20; }); };
  const stop = (sec) => { const m = MU.el; if (!m || !live) return; MU.el = null; m.g.gain.cancelScheduledValues(live.ctx.currentTime); m.g.gain.setTargetAtTime(0, live.ctx.currentTime, sec / 3); setTimeout(() => { m.el.pause(); m.el.removeAttribute('src'); m.node.disconnect(); m.g.disconnect(); }, sec * 1000 + 200); };

  // ── the live page ──
  let live = null, fillT = 0, sleeping = false;
  const guard = (fn) => { if (!live) return undefined; try { return fn(live); } catch (err) { if (++A.errors <= 3) console.error('[mw] audio', err); return undefined; } };
  const wake = () => { if (!live) return; const want = !(document.hidden || (A.muted && sleeping)); if (want && live.ctx.state !== 'running') live.ctx.resume().catch(() => {}); if (!want && live.ctx.state === 'running') live.ctx.suspend().catch(() => {}); if (MU.el) { if (want) MU.el.el.play().catch(() => {}); else MU.el.el.pause(); } };
  A.init = () => { if (OFF || !AC) return false; if (live) { wake(); return true; } if (!Object.keys(LIB).length) { LR.log('audio: the realm has no sounds (scripts/fetch-assets.mjs lists them)'); return false; }
    try { const ctx = new AC({ latencyHint: 'interactive' }); live = build(ctx, {}); A.ctx = ctx; A.ready = true; live.mute(A.muted); if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      for (const k of ['ui', 'step_grass', 'step_stone', 'foot_machine', 'foot_giant', 'foot_small', 'brook', 'bed_day', 'land']) load(ctx, k); document.addEventListener('visibilitychange', wake); for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, () => { if (live && live.ctx.state !== 'running') wake(); }); return true;      /* (a phone may stop the context on its own: the next touch starts it) */
    } catch (err) { live = null; A.ready = false; A.ctx = null; LR.log('audio: unavailable', err); return false; } };
  const ORDER = ['step_gravel', 'step_water', 'step_metal', 'step_snow', 'servo', 'hiss', 'sparks', 'crackle', 'call_mid', 'call_giant', 'cry', 'hum', 'splash_big', 'creak_steel', 'squeal', 'grease', 'creak_tree', 'bird', 'raven', 'owl', 'feather', 'wingopen', 'wingbeat', 'air', 'clank', 'winch', 'fire', 'tube', 'frogs', 'ironrain', 'drone', 'thunder', 'thunder_near'];      // the rest, one at a time, once the first are in
  A.update = (dt, s) => guard((E) => { if (E.ctx.state !== 'running') return; fillT += dt; if (fillT > 0.4 && ORDER.length) { fillT = 0; if (![...store.values()].some((x) => !x.buf && !x.failed)) load(E.ctx, ORDER.shift()); } E.update(Math.min(dt, 0.1), s, LR.wx, LR.world && LR.world.sounds); music(E, dt, s); });
  A.hear = (h) => guard((E) => { if (E.ctx.state === 'running' && E.listener) E.hear(h); });
  A.play = (kind, q) => guard((E) => E.play(kind, q)); A.ui = (g) => guard((E) => E.play('ui', { gain: g || 1, i: 0, late: 0 }));
  A.setVolume = (v) => { A.volume = clamp(num(v, 0.8), 0, 1); guard((E) => E.setVolume(A.volume)); };
  A.setMusicVolume = (v) => { A.mix.music = clamp(num(v, 1), 0, 1.5); if (live && MU.el) MU.el.g.gain.setTargetAtTime(0.42 * A.mix.music, live.ctx.currentTime, 0.2); };
  let sleepT = 0; A.mute = (m) => { if (OFF) return A.muted; A.muted = m === undefined ? !A.muted : !!m; clearTimeout(sleepT); sleeping = false; if (A.muted) sleepT = setTimeout(() => { sleeping = true; wake(); }, 700); else wake(); guard((E) => E.mute(A.muted)); return A.muted; };
  A.setMusic = (on) => { A.musicOn = on === undefined ? !A.musicOn : !!on; if (!A.musicOn) stop(0.8); else MU.rest = Math.min(MU.rest, 1.5); return A.musicOn; };
  A.stats = () => (live ? { state: live.ctx.state, voices: live.voices.map((v) => ({ kind: v.kind, d: +v.d.toFixed(1), side: +v.side.toFixed(2), level: +v.now.toFixed(3) })), loops: [...live.loops].map(([id, v]) => ({ id, kind: v.kind, d: +v.d.toFixed(1), side: +v.side.toFixed(2), level: +v.now.toFixed(3) })), beds: Object.fromEntries(Object.entries(live.beds).map(([k, b]) => [k, +(b.g || 0).toFixed(3)])), shelter: +live.shelter.toFixed(2), music: MU.el ? MU.el.kind : null, mood: MU.mood, played: Object.assign({}, live.played), missing: A.missing.slice(), errors: A.errors } : null);
  // a strike: heard from where it was, as late as it is far (what draws it says where: 25_weather, 63_glow, 64_cloud)
  LR.on('thunder', (delay, p) => { if (p) A.hear({ events: [{ kind: 'thunder', p: p.slice() }], loops: (live && live.named) || [] }); });

  // ── a fixed scenario, rendered faster than real time and measured ────────────────────────────────────────────────
  // scenario: { x, y, z, yaw | cam: (t) => ({ x, y, z, yaw }), tod, season, rain, snowfall, snow, wind, sheltered, moving, surface, volume, mix, seed,
  //   sources: [{ x, y, z, kind, r, gain }], events: [{ at, kind, p | d + side, … }], loops: (t) => [{ id, kind, p, … }], keep: true → .buffer }
  A.renderOffline = async (seconds, sc = {}) => { const none = (why) => Object.assign({ peak: 0, rms: 0, sampleRate: 0 }, why); if (OFF) return none({ disabled: true }); if (!OAC) return none({ unavailable: true });
    const sr = 44100, ctx = new OAC(2, Math.ceil(seconds * sr), sr), E = build(ctx, { offline: true, seed: sc.seed || 1, mix: sc.mix || A.mix, volume: num(sc.volume, 0.8) }), W = Object.assign({ tod: 12, season: 0, rain: 0, snowfall: 0, snow: 0, wind: 0.25 }); for (const k in W) if (typeof sc[k] === 'number') W[k] = sc[k];
    const kinds = Object.keys(LIB).filter((k) => LIB[k].type !== 'music' && (!sc.kinds || sc.kinds.includes(k))); for (let i = 0; i < kinds.length; i += 6) await Promise.all(kinds.slice(i, i + 6).map((k) => load(ctx, k).ready));
    const evs = (sc.events || []).slice().sort((a, b) => a.at - b.at), dt = 1 / 40; let ei = 0, failed = null; const state = { x: num(sc.x, 0), y: num(sc.y, 1.7), z: num(sc.z, 0), yaw: num(sc.yaw, 0), moving: !!sc.moving, running: !!sc.running, surface: sc.surface || 'grass', sheltered: sc.sheltered, autoStep: !!sc.moving };
    const tick = (t) => { if (sc.cam) Object.assign(state, sc.cam(t)); if (sc.loops) E.named = sc.loops(t).map((l) => Object.assign({}, l)); E.update(dt, state, W, sc.sources || []); while (ei < evs.length && evs[ei].at <= t) { const e = Object.assign({}, evs[ei++]); delete e.at; if (!e.p) { const a = state.yaw + Math.asin(clamp(e.side || 0, -1, 1)), d = Math.max(1, e.d || 1); e.p = [state.x + Math.sin(a) * d, state.y, state.z - Math.cos(a) * d]; } E.event(e); } };
    tick(0); for (let i = 1; i * dt < seconds; i++) ctx.suspend(i * dt).then(() => { try { if (!failed) tick(ctx.currentTime); } catch (err) { failed = err; } ctx.resume(); }, () => {});
    const b = await ctx.startRendering(); let peak = 0, sq = 0; const channels = []; for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let q = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > peak) peak = v; q += v * v; } sq += q; channels.push(Math.sqrt(q / d.length)); }
    const res = { peak, rms: Math.sqrt(sq / (2 * b.length)), sampleRate: sr, seconds: b.duration, channels, played: E.played, missing: A.missing.slice() }; if (failed) res.error = String(failed.stack || failed); if (sc.keep) res.buffer = b; return res; };
}
