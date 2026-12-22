// machine-wilds · land-hides.mjs — how much of what a view draws stands wholly behind the land (what occlusion culling by the
// heightfield would save): land tiles, trees, cells of scans, counted and in thousands of triangles (cells: in copies).
//   node scripts/land-hides.mjs <realm-dir> --shots "cam=…;tod=14|cam=…" [--no-build]
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
if (!args.includes('--size')) process.argv.push('--size', '320x180');
if (!args.includes('--q')) process.argv.push('--q', 'tierx=shadow:256');
if (!opt('shots')) { console.error('usage: land-hides.mjs <realm-dir> --shots "cam=…;tod=14|cam=…" [--no-build]'); process.exit(1); }
const { open, parseShot } = await import('./render.mjs'), { browser, page } = await open();
try { for (const s of opt('shots').split('|')) {
  const r = await page.evaluate((o) => { const LR = window.realm.LR; LR.RENDER = false; window.realm.shot(Object.assign({}, o, { frames: 3 })); const cam = LR.cam, e = cam.position, h = LR.land.h;
    const M = new cam.projectionMatrix.constructor().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements;
    const hidden = (x, y, z, r) => { const dx = x - e.x, dz = z - e.z, D = Math.hypot(dx, dz); if (D < r + 6) return false; const top = (y + r - e.y) / (D - r), a = Math.atan2(r, D);
      for (const s of [-1, -0.5, 0, 0.5, 1]) { const c = Math.cos(a * s), q = Math.sin(a * s), ux = (dx * c - dz * q) / D, uz = (dx * q + dz * c) / D; let hid = false; for (let t = 3; t < D - r; t += Math.max(1, t * 0.02)) if ((h(e.x + ux * t, e.z + uz * t) - 0.3 - e.y) / t > top + 0.002) { hid = true; break; } if (!hid) return false; } return true; };
    const inF = (x, y, z, r) => { for (const [i, s] of [[0, 1], [0, -1], [1, 1], [1, -1]]) { const a = M[3] + s * M[i], b = M[7] + s * M[4 + i], c = M[11] + s * M[8 + i], d = M[15] + s * M[12 + i], l = Math.hypot(a, b, c); if ((a * x + b * y + c * z + d) / l < -r) return false; } return true; };
    const out = {}; const add = (k, t, hid) => { const q = out[k] || (out[k] = [0, 0, 0, 0]); q[0]++; q[1] += t; if (hid) { q[2]++; q[3] += t; } };
    LR.world.scene.traverseVisible((m) => { if (!m.isMesh || m.layers.mask !== 1 || !/^land|^far/.test(m.name) || !m.geometry.boundingSphere) return; const b = m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld), t = Math.min(m.geometry.drawRange.count, (m.geometry.index || { count: 0 }).count) / 3; if (inF(b.center.x, b.center.y, b.center.z, b.radius)) add('land', t, hidden(b.center.x, b.center.y, b.center.z, b.radius)); });
    const tr = {}; for (const v of LR.flora.variants) for (let l = 0; l < 2; l++) { const g = v.g[l], a = g.userData.ib.array, t = g.index.count / 3; for (let i = 0; i < g.instanceCount; i++) { const x = a[i * 8], y = a[i * 8 + 1], z = a[i * 8 + 2], r = v.top * a[i * 8 + 3] * 0.55; add('trees', t, hidden(x, y + r * 0.9, z, r)); } }
    for (const d of LR.models.live) { for (const c of d.cells) if (inF(c.x, c.y, c.z, c.r)) add('scan cells', c.ids.length, hidden(c.x, c.y, c.z, c.r)); }
    return out; }, parseShot(s));
  console.log(s.slice(0, 26).padEnd(28), Object.entries(r).map(([k, [n, t, a, b]]) => `${k}: ${a}/${n} hidden, ${(b / 1e3).toFixed(0)} of ${(t / 1e3).toFixed(0)} k`).join(' · '));
} } finally { await browser.close(); }
