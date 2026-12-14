#!/usr/bin/env node
// What is drawn at a pixel: sets a shot as render.mjs does, then casts a ray from its camera through each pixel given and
// names the meshes it meets (nearest first), and lists the scene's meshes larger than --big metres across (a plane or a
// ring that follows the eye shows at the horizon from every height).
//   node scripts/probe-pixel.mjs <realm-dir> --shot "cam=0,0,90,2,700;tod=16.6" --px 320,190 [--px …] [--size 640x360] [--big 6000]
import { open, parseShot } from './render.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const all = (k) => args.map((a, i) => (a === '--' + k ? args[i + 1] : null)).filter(Boolean);
const [W, H] = opt('size', '640x360').split('x').map(Number), o = parseShot(opt('shot', 'cam=0,0,0,0')), px = all('px').map((s) => s.split(',').map(Number));
const { browser, page } = await open();
try {
  const r = await page.evaluate(([o, px, W, H, big]) => {
    const LR = window.realm.LR, T = LR.THREE; window.realm.shot(Object.assign({ frames: 1 }, o));
    const cam = LR.cam, scene = LR.world.scene, ray = new T.Raycaster(); ray.far = cam.far;
    const name = (m) => { const p = []; for (let q = m; q && q !== scene; q = q.parent) p.unshift(q.name || q.type); return p.join('/') + (m.material && m.material.name ? ` [${m.material.name}]` : ''); };
    const hits = px.map(([x, y]) => { ray.setFromCamera(new T.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), cam);
      const d = ray.ray.direction; return { px: [x, y], dir: [d.x, d.y, d.z].map((v) => +v.toFixed(4)), hits: ray.intersectObjects(scene.children, true).slice(0, 4).map((h) => ({ what: name(h.object), dist: +h.distance.toFixed(1), y: +h.point.y.toFixed(1) })) }; });
    const large = []; scene.traverse((m) => { if (!m.geometry || !m.visible) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const s = m.geometry.boundingSphere, k = m.getWorldScale(new T.Vector3()).x;
      if (s && s.radius * k * 2 > big) large.push({ what: name(m), across: Math.round(s.radius * k * 2), at: m.getWorldPosition(new T.Vector3()).toArray().map(Math.round), frustum: m.frustumCulled }); });
    return { cam: cam.position.toArray().map((v) => +v.toFixed(1)), hits, large };
  }, [o, px, W, H, +opt('big', '6000')]);
  console.log(JSON.stringify(r, null, 1));
} finally { await browser.close(); }
