// machine-wilds · held-clock.mjs — run in the page before it starts (addInitScript): its clock can be held and stepped by hand, so what
// happens does not depend on how fast this machine draws.  window.__hold(), then window.step(seconds, dt, each).
export const clock = () => {
  const raf = window.requestAnimationFrame.bind(window), now0 = performance.now.bind(performance), c = { hold: false, t: 0, q: [] };
  window.requestAnimationFrame = (f) => (c.hold ? (c.q.push(f), 0) : raf((t) => (c.hold ? c.q.push(f) : f(t))));
  performance.now = () => (c.hold ? c.t : now0());
  window.__hold = () => new Promise((r) => { c.t = now0(); c.hold = true; setTimeout(r, 1500); });
  window.step = (s, dt = 1 / 30, each) => { const n = Math.round(s / dt); for (let i = 0; i < n; i++) { c.t += dt * 1000; const q = c.q; c.q = []; for (const f of q) f(c.t); if (each && each(i) === false) break; } };
  window.pads = null; Object.defineProperty(navigator, 'getGamepads', { value: () => { if (window.pads === 'shut') throw new DOMException('blocked', 'SecurityError'); return window.pads || []; } });
};
