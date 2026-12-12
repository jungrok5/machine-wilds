// machine-wilds · 79_probes — WebGPU: light that has met the land once, kept in probes laid over it round the eye.
// The light pass's bounce (75_post, giFS) marches a few rays through the depth buffer: it sees only what is on screen
// and within about eight metres, so a wall turned from the camera, the sunlit field behind the eye or a slope beyond
// the frame's edge send nothing into the shade.  Here, on WebGPU:
//   1 · update — a grid of probes (NX × NY × NZ, SP metres apart, its layers following the ground) each send a few
//       rays a frame round six directions (an "ambient cube", as the probe fields of baked games keep).  A ray walks
//       out to REACH metres and stops on the ground (the land's height map) or on anything the sun sees (the shadow
//       map, read as a height field from the sun: a ray that has just slipped under its surface has met a sunlit face).
//       What it brings back is that face's albedo (the G-buffer's where the face is on screen, a ground colour where
//       not) times the sun on it, its own shadow and the clouds' — the warm fill a sunlit floor throws into a doorway.
//       Every face a ray meets also sends back what the probes nearest it held last frame (times its albedo), so light
//       goes round more than once: the floor lights the ceiling, the ceiling the floor in its shade.  A face met from
//       behind (a roof from under it) sends only that; rays that meet nothing bring nothing (the sky's light is the
//       light pass's).  Each probe keeps most of what it held (world-anchored: the grid
//       moves in whole cells with the eye, and a cell new to it starts from its first rays).
//   2 · gather — at half size, each pixel reads its eight probes (weighted by where they sit, and against those
//       behind its surface) in the direction of its normal, and keeps the larger of that and the screen's bounce, so
//       the two are not counted twice: the screen's is sharper where it sees, the probes fill where it cannot.
// LR.probes.run(R) from 75_post after the bounce pass.  Off with ?gprobe=0 (or on any failure, with a console error).
{
  const T = THREE, P = (LR.probes = { on: false });
  const NX = 32, NY = 6, NZ = 32, SP = 2.5, DY = 2.0, Y0 = 0.6, RAYS = 4, STEPS = 20, REACH = '30.0';
  const common = `
uniform sampler2D uHeight; uniform vec4 uLandRect;
uniform vec4 uPG;    // x, z: the grid's first cell (whole cells), y: frame's random, w: 1 when the probes can be read
uniform vec4 uPG2;   // x, z: last frame's first cell, y: how much of last frame's value is kept, w: unused
const int NX = ${NX}, NY = ${NY}, NZ = ${NZ};
const float SP = ${SP.toFixed(2)}, DY = ${DY.toFixed(2)}, Y0 = ${Y0.toFixed(2)};
float landAt(vec2 xz){ return textureLod(uHeight, (xz - uLandRect.xy) * uLandRect.zw, 0.0).r; }
vec3 probeAt(int i, int j, int k, vec2 first){ vec2 xz = (first + vec2(float(i), float(k))) * SP; return vec3(xz.x, landAt(xz) + Y0 + float(j) * DY, xz.y); }
vec3 faceDir(int f){ return f == 0 ? vec3(1.0, 0.0, 0.0) : f == 1 ? vec3(-1.0, 0.0, 0.0) : f == 2 ? vec3(0.0, 1.0, 0.0) : f == 3 ? vec3(0.0, -1.0, 0.0) : f == 4 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 0.0, -1.0); }
`;
  const updateCS = `//#include head
//#include hash
//#include pack
//#include frame
//#include air
${common}
uniform highp sampler2D uShadowZ; uniform mat4 uShadowMat[3]; uniform vec4 uShadowInfo;
uniform sampler2D tDepth, tG0; uniform highp sampler3D tPrev;
layout(local_size_x = 8, local_size_y = 1, local_size_z = 8) in;
layout(rgba16f) uniform writeonly image3D uOut;
float smZ(vec2 uv, float ci){ vec2 t = texelFetch(uShadowZ, ivec2(vec2((uv.x + ci) / uShadowInfo.x, uv.y) * vec2(textureSize(uShadowZ, 0))), 0).rg; return t.r + t.g / 255.0; }
// the first cascade that holds p: its index, and p in its coordinates (−1 when none does)
float cascadeOf(vec3 p, out vec3 sc){
  int n = int(uShadowInfo.x);
  for (int i = 0; i < 3; i++) { if (i >= n) break; sc = (uShadowMat[i] * vec4(p, 1.0)).xyz; vec2 e = min(sc.xy, 1.0 - sc.xy); if (min(e.x, e.y) > 0.004 && sc.z > 0.0 && sc.z < 1.0) return float(i); }
  return -1.0;
}
// what a face at p with normal n sends back toward -rd: its albedo in the sun
vec3 faceLight(vec3 p, vec3 n, vec3 alb, float vis){ return alb * uSunCol * sat(dot(n, uSunDir)) * vis * cloudShadow(p); }
vec3 albedoAt(vec3 p, vec3 fallback){
  vec4 c = uViewProj * vec4(p, 1.0); if (c.w <= 0.0) return fallback; vec3 q = c.xyz / c.w * 0.5 + 0.5;
  if (q.x <= 0.0 || q.x >= 1.0 || q.y <= 0.0 || q.y >= 1.0) return fallback;
  float d = textureLod(tDepth, q.xy, 0.0).r, zr = viewZ(q.z), zs = viewZ(d);
  if (d >= 0.999999 || abs(zr - zs) > 0.25 + 0.02 * zr) return fallback;                 // (something else is in front of it)
  vec3 a = textureLod(tG0, q.xy, 0.0).rgb; return a * a;
}
// what a face at p turned to n already receives from the probes (last frame's): light that has gone round more than once
vec3 bounced(vec3 p, vec3 n){
  if (uPG.w < 0.5) return vec3(0.0);
  ivec2 c = ivec2(floor(p.xz / SP - uPG2.xz + 0.5)); int jj = int(clamp(floor((p.y - landAt(p.xz) - Y0) / DY + 0.5), 0.0, float(NY - 1)));
  if (c.x < 0 || c.y < 0 || c.x >= NX || c.y >= NZ) return vec3(0.0);
  vec3 n2 = n * n;
  return n2.x * texelFetch(tPrev, ivec3((n.x > 0.0 ? 0 : 1) * NX + c.x, jj, c.y), 0).rgb
       + n2.y * texelFetch(tPrev, ivec3((n.y > 0.0 ? 2 : 3) * NX + c.x, jj, c.y), 0).rgb
       + n2.z * texelFetch(tPrev, ivec3((n.z > 0.0 ? 4 : 5) * NX + c.x, jj, c.y), 0).rgb;
}
void main(){
  ivec3 g = ivec3(gl_GlobalInvocationID); int f = g.x / NX, i = g.x - f * NX, j = g.y, k = g.z;
  if (f >= 6 || j >= NY || k >= NZ) return;
  vec3 p0 = probeAt(i, j, k, uPG.xz), D = faceDir(f);
  vec3 Tt = normalize(abs(D.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), D) : vec3(1.0, 0.0, 0.0)), Bt = cross(D, Tt);
  vec3 ground = mix(vec3(0.20, 0.19, 0.15), vec3(0.75, 0.78, 0.82), sat(uWx.z * 1.2));      // what the land is where the camera cannot see it
  vec3 acc = vec3(0.0);
  for (int r = 0; r < ${RAYS}; r++) {
    vec3 h = hash33(vec3(float(g.x) + 0.37 * float(r), float(j * 131 + k), uPG.y + float(r) * 17.0));
    float ph = TAU * h.x, rr = sqrt(h.y);
    vec3 rd = normalize(Tt * (rr * cos(ph)) + Bt * (rr * sin(ph)) + D * sqrt(max(1.0 - rr * rr, 0.0)));   // cosine round the face
    float t = 0.25 + 0.3 * h.z, prevT = 0.0;
    for (int s = 0; s < ${STEPS}; s++) {
      vec3 p = p0 + rd * t; float stp = t - prevT;
      // the ground
      float gy = landAt(p.xz);
      if (p.y < gy) {
        float a = prevT, b = t; for (int q = 0; q < 4; q++) { float m = 0.5 * (a + b); vec3 pm = p0 + rd * m; if (pm.y < landAt(pm.xz)) b = m; else a = m; } p = p0 + rd * b;
        float e = 0.6; vec3 n = normalize(vec3(landAt(p.xz - vec2(e, 0.0)) - landAt(p.xz + vec2(e, 0.0)), 2.0 * e, landAt(p.xz - vec2(0.0, e)) - landAt(p.xz + vec2(0.0, e))));
        vec3 sc; float ci = cascadeOf(p + n * 0.15, sc), vis = ci < 0.0 ? 1.0 : step(sc.z, smZ(sc.xy, ci) + 3e-4);
        vec3 alb = albedoAt(p, ground); acc += faceLight(p, n, alb, vis) + alb * bounced(p + n * 0.3, n);
        break;
      }
      // anything the sun sees: just under the shadow map's surface
      vec3 sc; float ci = cascadeOf(p, sc);
      if (ci >= 0.0) {
        float zs = smZ(sc.xy, ci); mat4 SM = uShadowMat[int(ci)]; vec3 gz = vec3(SM[0][2], SM[1][2], SM[2][2]); float zk = length(gz);
        float under = (sc.z - zs) / zk;                                                  // metres along the sun's ray below the lit face
        if (under > 0.0 && under < 0.3 + stp * 1.2) {
          vec3 gx = vec3(SM[0][0], SM[1][0], SM[2][0]), gy3 = vec3(SM[0][1], SM[1][1], SM[2][1]); vec2 tx = 1.0 / vec2(textureSize(uShadowZ, 0)) * vec2(uShadowInfo.x, 1.0);
          float zu = smZ(sc.xy + vec2(tx.x, 0.0), ci) - smZ(sc.xy - vec2(tx.x, 0.0), ci), zv = smZ(sc.xy + vec2(0.0, tx.y), ci) - smZ(sc.xy - vec2(0.0, tx.y), ci);
          vec3 Tu = gx / dot(gx, gx) * (2.0 * tx.x) + gz / (zk * zk) * zu, Tv = gy3 / dot(gy3, gy3) * (2.0 * tx.y) + gz / (zk * zk) * zv;
          vec3 n = normalize(cross(Tu, Tv)); if (dot(n, uSunDir) < 0.0) n = -n;
          vec3 alb = albedoAt(p, vec3(0.28, 0.27, 0.25));
          if (dot(n, -rd) > 0.0) acc += faceLight(p, n, alb, 1.0) + alb * bounced(p + n * 0.3, n);
          else acc += alb * bounced(p - n * 0.3, -n);                                    // (from behind: a roof seen from under it, lit only by what the floor throws up)
          break;
        }
      }
      prevT = t; t = t * 1.32 + 0.12; if (t > ${REACH}) break;
    }
  }
  vec3 cur = acc / float(${RAYS});
  // last frame's, where this cell was in the grid then
  ivec2 pi = ivec2(int(uPG.x - uPG2.x) + i, int(uPG.z - uPG2.z) + k);
  if (uPG.w > 0.5 && pi.x >= 0 && pi.x < NX && pi.y >= 0 && pi.y < NZ) {
    vec4 pv = texelFetch(tPrev, ivec3(f * NX + pi.x, j, pi.y), 0);
    cur = mix(pv.rgb, cur, pv.a > 0.5 ? 1.0 - uPG2.y : 1.0);
  }
  imageStore(uOut, g, vec4(cur, 1.0));
}`;
  const gatherCS = `//#include head
//#include hash
//#include pack
//#include gin
//#include frame
${common}
uniform sampler2D tDepth, tG1, tGI; uniform highp sampler3D tProbe;
uniform vec4 uHS;     // x, y: half size; z: the probes' strength; w: 1 when the screen's bounce is there
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(rgba16f) uniform writeonly image2D uOut;
vec3 cube(ivec3 c, vec3 N){
  vec3 n2 = N * N;
  return n2.x * texelFetch(tProbe, ivec3((N.x > 0.0 ? 0 : 1) * NX + c.x, c.y, c.z), 0).rgb
       + n2.y * texelFetch(tProbe, ivec3((N.y > 0.0 ? 2 : 3) * NX + c.x, c.y, c.z), 0).rgb
       + n2.z * texelFetch(tProbe, ivec3((N.z > 0.0 ? 4 : 5) * NX + c.x, c.y, c.z), 0).rgb;
}
void main(){
  ivec2 g = ivec2(gl_GlobalInvocationID.xy); if (g.x >= int(uHS.x) || g.y >= int(uHS.y)) return;
  vec2 uv = (vec2(g) + 0.5) / uHS.xy, uvc = uv + uRes.zw * 0.25;                              // (the same full-size pixel the bounce pass reads)
  vec3 scr = uHS.w > 0.5 ? texelFetch(tGI, g, 0).rgb : vec3(0.0);
  float d = textureLod(tDepth, uvc, 0.0).r;
  if (d >= 0.999999 || uPG.w < 0.5) { imageStore(uOut, g, vec4(scr, 1.0)); return; }
  vec3 wp = worldAt(uvc, d), N = nrmUnpack(textureLod(tG1, uvc, 0.0).rgb);
  vec2 c = wp.xz / SP - uPG.xz; float jf = clamp((wp.y - landAt(wp.xz) - Y0) / DY, 0.0, float(NY - 1));
  if (c.x < 0.0 || c.y < 0.0 || c.x > float(NX - 1) || c.y > float(NZ - 1)) { imageStore(uOut, g, vec4(scr, 1.0)); return; }
  ivec3 c0 = ivec3(int(floor(c.x)), int(floor(jf)), int(floor(c.y))); vec3 fr = vec3(c.x, jf, c.y) - vec3(c0);
  vec3 sum = vec3(0.0); float ws = 0.0;
  for (int q = 0; q < 8; q++) {
    ivec3 o = ivec3(q & 1, (q >> 1) & 1, (q >> 2) & 1), cc = min(c0 + o, ivec3(NX - 1, NY - 1, NZ - 1));
    vec3 tw = mix(1.0 - fr, fr, vec3(o)); float w = tw.x * tw.y * tw.z;
    vec3 pp = probeAt(cc.x, cc.y, cc.z, uPG.xz), dv = pp - wp; float dl = length(dv);
    float facing = dl > 1e-3 ? dot(dv / dl, N) : 1.0; w *= 0.05 + (facing * 0.5 + 0.5) * (facing * 0.5 + 0.5);   // (a probe behind the surface counts little)
    sum += cube(cc, N) * w; ws += w;
  }
  vec3 pr = sum / max(ws, 1e-4) * uHS.z;
  float edge = min(min(c.x, float(NX - 1) - c.x), min(c.y, float(NZ - 1) - c.y)); pr *= smoothstep(0.0, 3.0, edge);   // (fades out at the grid's edge)
  imageStore(uOut, g, vec4(max(scr, pr), 1.0));
}`;
  P.want = () => { const r = LR.gpu.renderer; return !!(r && r.isWebGPU && r.compute) && LR.q('gprobe') !== '0' && !LR.off.has('gprobe') && !!(LR.land && LR.land.U); };
  P.init = (R) => {
    if (P.mUpdate || P.dead || !P.want()) return P.on;
    try {
      const L = LR.land, vol = () => { const t = new T.WebGL3DRenderTarget(NX * 6, NY, NZ); t.texture.type = T.HalfFloatType; t.texture.format = T.RGBAFormat; t.texture.minFilter = t.texture.magFilter = T.NearestFilter; t.texture.generateMipmaps = false; t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = T.ClampToEdgeWrapping; t._wgStorage = true; return t; };
      P.a = vol(); P.b = vol(); P.uPG = { value: new T.Vector4() }; P.uPG2 = { value: new T.Vector4() }; P.uHS = { value: new T.Vector4() };
      const AIRU = 'uFogCol uFog uSunDir uSunCol uSkyAmb uGroundAmb uCloud uCloudOff';
      P.mUpdate = { name: 'probe-update', version: 0, computeShader: updateCS, uniforms: Object.assign(LR.uni(R.FRAME + ' ' + AIRU + ' uShadowZ uShadowMat uShadowInfo'), { uHeight: L.U.uHeight, uLandRect: L.U.uLandRect, tDepth: R.U.tDepth, tG0: R.U.tG0, tPrev: { value: null }, uOut: { value: null }, uPG: P.uPG, uPG2: P.uPG2 }) };
      P.mGather = { name: 'probe-gather', version: 0, computeShader: gatherCS, uniforms: Object.assign(LR.uni(R.FRAME), { uHeight: L.U.uHeight, uLandRect: L.U.uLandRect, tDepth: R.U.tDepth, tG1: R.U.tG1, tGI: { value: null }, tProbe: { value: null }, uOut: { value: null }, uPG: P.uPG, uHS: P.uHS }) };
      P.on = true; P.fresh = true; P.k = LR.qn('gprobek', 1);
    } catch (e) { console.error('GPU probes off:', e && e.message); P.on = false; P.dead = true; }
    return P.on;
  };
  P.size = (w, h) => {
    if (P.w === w && P.h === h) return; P.w = w; P.h = h; if (P.out) P.out.dispose();
    P.out = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); P.out._wgStorage = true;
  };
  // after the bounce pass has set R.U.tGI (the screen's, or black), before the light pass reads it
  P.run = (R, cam, cut) => {
    if (!P.on) return;
    const r = LR.gpu.renderer;
    try {
      const fx = Math.floor(cam.position.x / SP) - (NX >> 1), fz = Math.floor(cam.position.z / SP) - (NZ >> 1);
      if (cut) P.fresh = true;
      const flip = (P.flip = !P.flip), cur = flip ? P.a : P.b, prev = flip ? P.b : P.a;
      P.uPG.value.set(fx, (R.frame % 4096) * 1.618, fz, P.fresh ? 0 : 1);
      P.uPG2.value.set(P.px === undefined ? fx : P.px, 0.88, P.pz === undefined ? fz : P.pz, 0);
      P.mUpdate.uniforms.tPrev.value = prev.texture; P.mUpdate.uniforms.uOut.value = cur;
      r.compute(P.mUpdate, [Math.ceil((NX * 6) / 8), NY, Math.ceil(NZ / 8)]);
      P.px = fx; P.pz = fz; P.fresh = false; P.uPG.value.w = 1;
      const hw = Math.max(4, R.hdr.width >> 1), hh = Math.max(4, R.hdr.height >> 1); P.size(hw, hh);
      const scr = R.U.tGI.value; P.uHS.value.set(hw, hh, P.k, scr && scr !== R.black ? 1 : 0);
      P.mGather.uniforms.tGI.value = scr || R.black; P.mGather.uniforms.tProbe.value = cur.texture; P.mGather.uniforms.uOut.value = P.out;
      r.compute(P.mGather, [Math.ceil(hw / 8), Math.ceil(hh / 8), 1]);
      R.U.tGI.value = P.out.texture;
    } catch (e) { console.error('GPU probes off:', e && e.message); P.on = false; P.dead = true; }
  };
}
