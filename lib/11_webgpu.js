// machine-wilds · 11_webgpu — a WebGPU renderer in the place of three.js's WebGLRenderer.  The engine draws through a small
// part of three's renderer (render a scene into a target, clear, viewport, prepare programs) with its own GLSL in
// RawShaderMaterials; this renders the same scenes, the same materials and the same render targets on WebGPU.  Each
// program is translated once (09_wgsl → naga → WGSL).  Every target keeps WebGL's rows (bottom row first): the vertex
// stage turns y over, and only the last copy to the canvas turns it back — so texture coordinates, gl_FragCoord and
// viewports mean in the engine's shaders exactly what they meant on WebGL.  three's scene graph, geometry, cameras and
// textures are used as they are.
{
  const T = THREE;
  const GU = typeof GPUBufferUsage !== 'undefined' ? GPUBufferUsage : {}, TU = typeof GPUTextureUsage !== 'undefined' ? GPUTextureUsage : {};
  const SS = typeof GPUShaderStage !== 'undefined' ? GPUShaderStage : {};

  // ── formats ─────────────────────────────────────────────────────────────────────────────
  const texFormat = (format, type, internal) => {
    if (internal) { const m = { R8: 'r8unorm', R16F: 'r16float', R32F: 'r32float', RG8: 'rg8unorm', RG16F: 'rg16float', RGBA8: 'rgba8unorm', RGBA16F: 'rgba16float', RGBA32F: 'rgba32float', R11F_G11F_B10F: 'rg11b10ufloat' }[internal]; if (m) return m; }
    const f = format === T.RedFormat ? 'r' : format === T.RGFormat ? 'rg' : 'rgba';
    if (type === T.HalfFloatType) return f + '16float';
    if (type === T.FloatType) return f + '32float';
    return f + '8unorm';
  };
  const bytesPer = (fmt) => ({ r8unorm: 1, rg8unorm: 2, rgba8unorm: 4, r16float: 2, rg16float: 4, rgba16float: 8, r32float: 4, rg32float: 8, rgba32float: 16 }[fmt] || 4);
  const unfilterable = (fmt, dev) => /32float/.test(fmt) && !dev.features.has('float32-filterable');
  const WRAP = (w) => (w === T.RepeatWrapping ? 'repeat' : w === T.MirroredRepeatWrapping ? 'mirror-repeat' : 'clamp-to-edge');
  const FIL = (f) => (f === T.NearestFilter || f === T.NearestMipmapNearestFilter || f === T.NearestMipmapLinearFilter ? 'nearest' : 'linear');
  const MIPF = (f) => (f === T.NearestMipmapNearestFilter || f === T.LinearMipmapNearestFilter ? 'nearest' : 'linear');
  const hasMipFilter = (f) => f === T.LinearMipmapLinearFilter || f === T.LinearMipmapNearestFilter || f === T.NearestMipmapLinearFilter || f === T.NearestMipmapNearestFilter;
  const BF = {
    [T.ZeroFactor]: 'zero', [T.OneFactor]: 'one', [T.SrcColorFactor]: 'src', [T.OneMinusSrcColorFactor]: 'one-minus-src', [T.SrcAlphaFactor]: 'src-alpha',
    [T.OneMinusSrcAlphaFactor]: 'one-minus-src-alpha', [T.DstAlphaFactor]: 'dst-alpha', [T.OneMinusDstAlphaFactor]: 'one-minus-dst-alpha',
    [T.DstColorFactor]: 'dst', [T.OneMinusDstColorFactor]: 'one-minus-dst', [T.SrcAlphaSaturateFactor]: 'src-alpha-saturated',
  };
  const BE = { [T.AddEquation]: 'add', [T.SubtractEquation]: 'subtract', [T.ReverseSubtractEquation]: 'reverse-subtract', [T.MinEquation]: 'min', [T.MaxEquation]: 'max' };
  const OFF = new Uint32Array(1);      // (a draw's place in the uniform ring, handed over without an array of its own)
  const CAMU = new Set(['projectionMatrix', 'viewMatrix', 'modelMatrix', 'modelViewMatrix', 'normalMatrix', 'cameraPosition', 'isOrthographic']);
  const blendOf = (m) => {
    if (!m.transparent && m.blending === T.NormalBlending) return undefined;
    switch (m.blending) {
      case T.NoBlending: return undefined;
      case T.NormalBlending: return { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } };
      case T.AdditiveBlending: return { color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } };
      case T.MultiplyBlending: return { color: { srcFactor: 'dst', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } };
      case T.CustomBlending: {
        const c = { srcFactor: BF[m.blendSrc], dstFactor: BF[m.blendDst], operation: BE[m.blendEquation] };
        const a = { srcFactor: BF[m.blendSrcAlpha ?? m.blendSrc], dstFactor: BF[m.blendDstAlpha ?? m.blendDst], operation: BE[m.blendEquationAlpha ?? m.blendEquation] };
        if (c.operation === 'min' || c.operation === 'max') { c.srcFactor = c.dstFactor = 'one'; }
        if (a.operation === 'min' || a.operation === 'max') { a.srcFactor = a.dstFactor = 'one'; }
        return { color: c, alpha: a };
      }
    }
    return undefined;
  };
  const DEPTHF = { [T.NeverDepth]: 'never', [T.AlwaysDepth]: 'always', [T.LessDepth]: 'less', [T.LessEqualDepth]: 'less-equal', [T.EqualDepth]: 'equal', [T.GreaterEqualDepth]: 'greater-equal', [T.GreaterDepth]: 'greater', [T.NotEqualDepth]: 'not-equal' };
  const CMP = { [T.LessEqualCompare]: 'less-equal', [T.LessCompare]: 'less', [T.GreaterCompare]: 'greater', [T.GreaterEqualCompare]: 'greater-equal', [T.AlwaysCompare]: 'always', [T.NeverCompare]: 'never', [T.EqualCompare]: 'equal', [T.NotEqualCompare]: 'not-equal' };

  // a vertex attribute's GPU format; what WebGPU has no format for (three 8- or 16-bit components) is widened to four
  const vtxFormat = (arr, size, norm, wantInt) => {
    const k = arr instanceof Float32Array ? 'float32' : arr instanceof Uint8Array || arr instanceof Uint8ClampedArray ? (norm ? 'unorm8' : 'uint8') : arr instanceof Int8Array ? (norm ? 'snorm8' : 'sint8')
      : arr instanceof Uint16Array ? (norm ? 'unorm16' : 'uint16') : arr instanceof Int16Array ? (norm ? 'snorm16' : 'sint16') : arr instanceof Uint32Array ? 'uint32' : arr instanceof Int32Array ? 'sint32' : 'float32';
    if (k === 'float32' || k === 'uint32' || k === 'sint32') return { fmt: size === 1 ? k : `${k}x${size}`, widen: 0 };
    const n = size === 1 || size === 3 ? 4 : size;
    if (!norm && !wantInt) {
      // an integer array read as float without normalising: WebGL converts; WebGPU will not — widen to float32
      return { fmt: size === 1 ? 'float32' : `float32x${size}`, widen: -1 };
    }
    return { fmt: `${k}x${n}`, widen: n !== size ? n : 0 };
  };

  // the names a WGSL module's entry point reaches (through the functions it calls): a texture the shader declares but never
  // reads is left out of its bindings — bound, it would count as used in the pass (WebGL drops such a sampler unseen)
  const reached = (code) => {
    const fns = new Map(); const re = /\bfn\s+(\w+)\s*\(/g; let m;
    const starts = []; while ((m = re.exec(code))) starts.push([m[1], m.index]);
    for (let i = 0; i < starts.length; i++) fns.set(starts[i][0], code.slice(starts[i][1], i + 1 < starts.length ? starts[i + 1][1] : code.length));
    const seen = new Set(), todo = ['main'], ids = new Set();
    while (todo.length) { const f = todo.pop(); if (seen.has(f) || !fns.has(f)) continue; seen.add(f);
      for (const w of fns.get(f).match(/\b\w+\b/g) || []) { ids.add(w); if (fns.has(w) && !seen.has(w)) todo.push(w); } }
    return ids;
  };

  class WGPURenderer {
    constructor(canvas, device, adapter) {
      this.domElement = canvas; this.device = device; this.adapter = adapter;
      this.ctx = canvas.getContext('webgpu');
      this.canvasFormat = navigator.gpu.getPreferredCanvasFormat();
      this.ctx.configure({ device, format: this.canvasFormat, alphaMode: 'opaque', usage: TU.RENDER_ATTACHMENT | TU.COPY_SRC });
      this.isWebGPU = true; this.autoClear = true; this.outputColorSpace = T.LinearSRGBColorSpace;
      this.debug = { checkShaderErrors: true };
      this.info = { render: { calls: 0, triangles: 0, frame: 0 }, memory: { textures: 0, geometries: 0 }, programs: [], autoReset: false, reset() { this.render.calls = 0; this.render.triangles = 0; } };
      this.capabilities = { isWebGL2: true, getMaxAnisotropy: () => 16, maxTextures: 16, maxVertexTextures: 16, maxSamples: 4, precision: 'highp', maxTextureSize: device.limits.maxTextureDimension2D, max3DTextureSize: device.limits.maxTextureDimension3D };
      this._w = canvas.width || 1; this._h = canvas.height || 1; this._pr = 1;
      this._target = null; this._layer = 0; this._mip = 0;
      this._clearColor = new T.Color(0, 0, 0); this._clearAlpha = 1;
      this._viewport = null; this._scissor = null; this._scissorTest = false;
      this._pending = new Map();                       // target key → { color, depth, colors[] } clears not yet carried out
      this._attClear = [];                              // per-attachment clear colours (gl.clearBufferfv)
      this._enc = null; this._flushQueued = false;
      this._tex = new WeakMap(); this._bufs = new WeakMap(); this._rts = new WeakMap(); this._progs = new Map(); this._pipes = new Map();
      this._samplers = new Map(); this._layouts = new Map(); this._bgs = new WeakMap(); this._dummy = {};
      this._ring = { size: 16 << 20, buf: null, cpu: null, f32: null, i32: null, at: 0, written: 0 };
      this._ring.buf = device.createBuffer({ size: this._ring.size, usage: GU.UNIFORM | GU.COPY_DST });
      this._ring.cpu = new ArrayBuffer(this._ring.size); this._ring.f32 = new Float32Array(this._ring.cpu); this._ring.i32 = new Int32Array(this._ring.cpu);
      this._last = { pipe: null, bufs: [], ib: null, ifmt: '' };
      this._frustum = new T.Frustum(); this._pv = new T.Matrix4(); this._mv = new T.Matrix4(); this._nm = new T.Matrix3(); this._v3 = new T.Vector3();
      this._proxy = null;                               // the canvas in WebGL's rows, copied to the screen turned over
      this._gl = this._glShim();
      this._mipper = null; this._flipper = null; this._depthCopier = null;
      this._lost = false; this._subNo = 1;
      device.lost.then((i) => { this._lost = true; if (this.onLost) this.onLost(i); });
      // validation errors would otherwise pass without a word: the first few of each kind go to the console
      this._errSeen = new Map(); device.addEventListener('uncapturederror', (e) => { const m = String(e.error && e.error.message || e.error); if (!LR.readyAt || performance.now() - LR.readyAt < 20000) { if (LR.toWebGL(m)) return; } const k = m.slice(0, 120), n = (this._errSeen.get(k) || 0) + 1; this._errSeen.set(k, n); if (n <= 3) console.error('WebGPU: ' + m); });
    }

    // ── three's renderer API ─────────────────────────────────────────────────────────────
    getContext() { return this._gl; }
    setPixelRatio(r) { this._pr = r; }
    getPixelRatio() { return this._pr; }
    setSize(w, h, style = true) { this._w = Math.max(1, Math.floor(w * this._pr)); this._h = Math.max(1, Math.floor(h * this._pr)); this.domElement.width = this._w; this.domElement.height = this._h; if (style) { this.domElement.style.width = w + 'px'; this.domElement.style.height = h + 'px'; } }
    setDrawingBufferSize(w, h, pr) { this._pr = pr; this.setSize(w, h, false); }
    getSize(v) { return v.set(this._w / this._pr, this._h / this._pr); }
    getDrawingBufferSize(v) { return v.set(this._w, this._h); }
    setRenderTarget(rt, layer = 0, mip = 0) {
      this._target = rt || null; this._layer = layer; this._mip = mip; this._viewport = null; this._scissor = null; this._scissorTest = false;
      // a target's own viewport and scissor, as three keeps them (rt.viewport: the whole target unless set)
      if (rt && rt.viewport && (rt.viewport.x || rt.viewport.y || rt.viewport.z !== rt.width || rt.viewport.w !== rt.height)) this._viewport = [rt.viewport.x, rt.viewport.y, rt.viewport.z, rt.viewport.w];
      if (rt && rt.scissorTest) { this._scissorTest = true; this._scissor = [rt.scissor.x, rt.scissor.y, rt.scissor.z, rt.scissor.w]; }
    }
    getRenderTarget() { return this._target; }
    getActiveCubeFace() { return this._layer; }
    getActiveMipmapLevel() { return this._mip; }
    setClearColor(c, a) { this._clearColor.set(c); if (a !== undefined) this._clearAlpha = a; }
    getClearColor(t) { return t.copy(this._clearColor); }
    setClearAlpha(a) { this._clearAlpha = a; }
    getClearAlpha() { return this._clearAlpha; }
    setViewport(x, y, w, h) { if (x && x.isVector4) this._viewport = [x.x, x.y, x.z, x.w]; else this._viewport = [x, y, w, h]; }
    setScissor(x, y, w, h) { if (x && x.isVector4) this._scissor = [x.x, x.y, x.z, x.w]; else this._scissor = [x, y, w, h]; }
    setScissorTest(on) { this._scissorTest = !!on; }
    clear(color = true, depth = true) {
      // with the scissor on and narrower than the target, WebGL clears only inside it (the shadow atlas clears one cascade
      // and keeps the others): a draw inside the scissor, not the pass's clear
      if (this._scissorTest && this._scissor) { const tg = this._passTarget(), [x, y, w, h] = this._scissor; if (x > 0 || y > 0 || w < tg.w || h < tg.h) { this._scissorClear(tg, color, depth); return; } }
      const key = this._targetKey(); const p = this._pending.get(key) || { color: null, depth: false, target: this._target, layer: this._layer, mip: this._mip, atts: null };
      if (color) { p.color = [this._clearColor.r, this._clearColor.g, this._clearColor.b, this._clearAlpha]; p.atts = this._attClear.length ? this._attClear.slice() : null; }
      if (depth) p.depth = true;
      this._attClear = []; this._pending.set(key, p);
    }
    clearColor() { this.clear(true, false); }
    clearDepth() { this.clear(false, true); }
    dispose() { for (const v of [this._ring.buf]) v.destroy(); }
    resetState() {}
    forceContextLoss() { this.device.destroy(); }
    initTexture(t) { this._gpuTex(t); }
    async compileAsync(scene, camera) {
      const list = []; scene.traverse((o) => { if (o.isMesh && o.material) for (const m of Array.isArray(o.material) ? o.material : [o.material]) list.push(m); });
      for (const m of list) { try { this._program(m); } catch (e) { console.error(e); } }
      await Promise.resolve();
    }
    compile(scene, camera) { return this.compileAsync(scene, camera); }

    // ── a WebGL context's few calls the engine makes ───────────────────────────────────────
    _glShim() {
      const r = this;
      return {
        COLOR: 0x1800, getExtension: () => null, getParameter: () => 0, isContextLost: () => r._lost,
        clearBufferfv(kind, i, v) { const c = [v[0], v[1], v[2], v[3]], p = r._pending.get(r._targetKey()); if (p && p.color) (p.atts || (p.atts = []))[i] = c; else r._attClear[i] = c; },      // (WebGL's order is clear(), then one attachment again: kept for the next clear() it went to another target)
        finish() { r.flush(); }, flush() { r.flush(); },
        drawingBufferWidth: 0, drawingBufferHeight: 0,
      };
    }

    // ── resources ──────────────────────────────────────────────────────────────────────────
    _targetKey() { return this._target ? this._target.uuid + ':' + this._layer + ':' + this._mip : 'canvas'; }

    _texInfo(t) {
      // what kind of GPU texture a three texture wants
      if (t.isDepthTexture) return { dim: '2d', fmt: 'depth32float', depth: true };
      if (t.isData3DTexture) return { dim: '3d', fmt: texFormat(t.format, t.type, t.internalFormat) };
      if (t.isDataArrayTexture) return { dim: '2d-array', fmt: texFormat(t.format, t.type, t.internalFormat) };
      return { dim: '2d', fmt: texFormat(t.format, t.type, t.internalFormat) };
    }

    _mipCount(w, h, t) { return t.generateMipmaps && hasMipFilter(t.minFilter) ? Math.floor(Math.log2(Math.max(w, h))) + 1 : (t.mipmaps && t.mipmaps.length) || 1; }

    // the GPU texture behind a three texture (made or updated when it says needsUpdate)
    _gpuTex(t) {
      if (!t) return null;
      let g = this._tex.get(t);
      if (t.isRenderTargetTexture || t._wgRT) { const rt = t._wgRT; if (rt) this._rtRes(rt); g = this._tex.get(t); return g; }
      if (t.isDepthTexture) return g;
      const img = t.image; if (!img) return null;
      const w = img.width || 1, h = img.height || 1, d = img.depth || 1;
      const info = this._texInfo(t);
      if (!g || g.w !== w || g.h !== h || g.d !== d || g.fmt !== info.fmt) {
        if (g) g.tex.destroy();
        const mips = this._mipCount(w, h, t);
        const tex = this.device.createTexture({ size: [w, h, info.dim === '2d' ? 1 : d], dimension: info.dim === '3d' ? '3d' : '2d', format: info.fmt, mipLevelCount: info.dim === '3d' ? 1 : mips,
          usage: TU.TEXTURE_BINDING | TU.COPY_DST | TU.RENDER_ATTACHMENT | TU.COPY_SRC });
        g = { tex, w, h, d, fmt: info.fmt, dim: info.dim, mips: info.dim === '3d' ? 1 : mips, version: -1, views: new Map(), used: 0 };
        this._tex.set(t, g); this.info.memory.textures++;
        t.addEventListener('dispose', () => { const q = this._tex.get(t); if (q) { this._tex.delete(t); this._later(() => q.tex.destroy()); this.info.memory.textures--; } });
      }
      if (g.version !== t.version) { this._upload(t, g); g.version = t.version; }
      return g;
    }

    _upload(t, g) {
      if (g.used === this._subNo && this._enc) this.flush();
      const img = t.image, q = this.device.queue;
      if (img.data || t.isDataTexture || t.isDataArrayTexture || t.isData3DTexture) {
        const bpp = bytesPer(g.fmt), data = img.data;
        if (data) {
          const layers = g.dim === '2d' ? 1 : g.d;
          q.writeTexture({ texture: g.tex }, data.buffer ? new Uint8Array(data.buffer, data.byteOffset, Math.min(data.byteLength, g.w * g.h * layers * bpp)) : data, { bytesPerRow: g.w * bpp, rowsPerImage: g.h }, [g.w, g.h, layers]);
        }
        if (t.mipmaps && t.mipmaps.length > 1 && !t.generateMipmaps) {
          for (let l = 1; l < Math.min(t.mipmaps.length, g.mips); l++) { const m = t.mipmaps[l]; q.writeTexture({ texture: g.tex, mipLevel: l }, m.data, { bytesPerRow: m.width * bpp, rowsPerImage: m.height }, [m.width, m.height, 1]); }
        } else if (g.mips > 1) this._genMips(g);
      } else {
        // an image, a bitmap or a canvas: three turns it over (flipY) by default — the bottom row of the picture is row 0
        try { q.copyExternalImageToTexture({ source: img, flipY: t.flipY !== false }, { texture: g.tex }, [g.w, g.h]); }
        catch (e) { console.warn('texture upload', e); }
        if (g.mips > 1) this._genMips(g);
      }
    }

    _view(g, o = {}) {
      const key = `${o.dim || ''}|${o.base || 0}|${o.count || ''}|${o.layer ?? ''}|${o.aspect || ''}`;
      let v = g.views.get(key);
      if (!v) {
        const d = { dimension: o.dim || g.dim };
        if (o.base !== undefined) { d.baseMipLevel = o.base; d.mipLevelCount = o.count || 1; }
        if (o.layer !== undefined) { d.baseArrayLayer = o.layer; d.arrayLayerCount = 1; d.dimension = '2d'; }
        if (o.aspect) d.aspect = o.aspect;
        v = g.tex.createView(d); g.views.set(key, v);
      }
      return v;
    }

    // a render target's textures: colour (one per attachment) and depth
    _rtRes(rt) {
      let r = this._rts.get(rt);
      const w = Math.max(1, rt.width | 0), h = Math.max(1, rt.height | 0), d = rt.depth || 1;
      const texs = rt.textures || [rt.texture];
      if (r && r.w === w && r.h === h && r.d === d) return r;
      if (r) { for (const c of r.colors) c.tex.destroy(); if (r.depth && !r.depthShared) r.depth.tex.destroy(); }
      const colors = texs.map((t) => {
        t._wgRT = rt;
        const dim = rt.isWebGL3DRenderTarget ? '3d' : rt.isWebGLArrayRenderTarget ? '2d-array' : '2d';
        const fmt = texFormat(t.format, t.type, t.internalFormat);
        // (by its filter alone: a target may hold its mips back until it is full — the far trees' atlas did, was given one level, and
        // every tree in the distance was drawn from its full-size picture, thin and glittering)
        const mips = dim === '3d' ? 1 : hasMipFilter(t.minFilter) ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1;
        const tex = this.device.createTexture({ size: [w, h, dim === '2d' ? 1 : d], dimension: dim === '3d' ? '3d' : '2d', format: fmt, mipLevelCount: mips, usage: TU.TEXTURE_BINDING | TU.RENDER_ATTACHMENT | TU.COPY_SRC | TU.COPY_DST | (rt._wgStorage ? TU.STORAGE_BINDING : 0) });
        const g = { tex, w, h, d, fmt, dim, mips, version: 0, views: new Map(), used: 0, rt };
        this._tex.set(t, g); return g;
      });
      let depth = null;
      if (rt.depthTexture) {
        const dt = rt.depthTexture; dt._wgRT = rt;
        const tex = this.device.createTexture({ size: [w, h], format: 'depth32float', usage: TU.TEXTURE_BINDING | TU.RENDER_ATTACHMENT | TU.COPY_SRC });
        depth = { tex, w, h, d: 1, fmt: 'depth32float', dim: '2d', mips: 1, views: new Map(), used: 0, rt, isDepth: true, floatCopy: null, dirty: true };
        this._tex.set(dt, depth);
      } else if (rt.depthBuffer) {
        const tex = this.device.createTexture({ size: [w, h], format: 'depth24plus', usage: TU.RENDER_ATTACHMENT });
        depth = { tex, w, h, d: 1, fmt: 'depth24plus', dim: '2d', mips: 1, views: new Map(), used: 0, rt, isDepth: true };
      }
      r = { w, h, d, colors, depth };
      this._rts.set(rt, r);
      if (!rt._wgDispose) { rt._wgDispose = true; rt.addEventListener('dispose', () => { const q = this._rts.get(rt); if (q) { this._rts.delete(rt); this._later(() => { for (const c of q.colors) c.tex.destroy(); if (q.depth) q.depth.tex.destroy(); }); } }); }
      return r;
    }

    _canvasProxy() {
      const w = this._w, h = this._h;
      if (!this._proxy || this._proxy.w !== w || this._proxy.h !== h) {
        if (this._proxy) { this._proxy.colors[0].tex.destroy(); }
        const tex = this.device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: TU.TEXTURE_BINDING | TU.RENDER_ATTACHMENT | TU.COPY_SRC });
        const dtex = this.device.createTexture({ size: [w, h], format: 'depth24plus', usage: TU.RENDER_ATTACHMENT });
        this._proxy = { w, h, d: 1, colors: [{ tex, w, h, fmt: 'rgba8unorm', dim: '2d', mips: 1, views: new Map(), used: 0 }], depth: { tex: dtex, fmt: 'depth24plus', views: new Map(), dim: '2d' } };
      }
      return this._proxy;
    }

    _sampler(t, kind) {
      const cmp = kind === 'comparison';
      const nf = kind === 'non-filtering';
      const key = `${t.wrapS}|${t.wrapT}|${t.wrapR}|${t.magFilter}|${t.minFilter}|${cmp ? t.compareFunction : ''}|${nf}|${Math.min(16, t.anisotropy || 1)}`;
      let s = this._samplers.get(key);
      if (!s) {
        const d = { addressModeU: WRAP(t.wrapS), addressModeV: WRAP(t.wrapT), addressModeW: WRAP(t.wrapR ?? T.ClampToEdgeWrapping),
          magFilter: nf ? 'nearest' : FIL(t.magFilter), minFilter: nf ? 'nearest' : FIL(t.minFilter), mipmapFilter: nf ? 'nearest' : hasMipFilter(t.minFilter) ? MIPF(t.minFilter) : 'nearest' };
        if (!hasMipFilter(t.minFilter)) d.lodMaxClamp = 0;
        if (cmp) { d.compare = CMP[t.compareFunction] || 'less-equal'; }
        const an = Math.min(16, t.anisotropy || 1);
        if (an > 1 && d.magFilter === 'linear' && d.minFilter === 'linear' && d.mipmapFilter === 'linear') d.maxAnisotropy = an;
        s = this.device.createSampler(d); this._samplers.set(key, s);
      }
      return s;
    }

    // ── programs ────────────────────────────────────────────────────────────────────────────
    _src(m) {
      const defs = Object.entries(m.defines || {}).filter(([, v]) => v !== false).map(([k, v]) => `#define ${k} ${v}`);
      const pre = ['#define SHADER_TYPE RawShaderMaterial', `#define SHADER_NAME ${m.name || ''}`, ...defs].join('\n') + '\n';
      return ['#version 300 es\n' + pre + m.vertexShader, '#version 300 es\n' + pre + m.fragmentShader];
    }

    _program(m) {
      if (m._wgP && m._wgVer === m.version) return m._wgP;
      let p;
      const [vs, fs] = this._src(m);
      const k = vs + '\u0000' + fs;
      p = this._progs.get(k);
      if (!p) {
        const r = LR.wgsl.pairToVk(vs, fs);
        let vw, fw;
        try { vw = LR.naga.wgsl(r.vert, 'vert'); fw = LR.naga.wgsl(r.frag, 'frag'); }
        catch (e) { const err = new Error(`WebGPU: a shader did not translate (${m.name || m.type}): ${String(e.message).slice(0, 600)}`); err.trouble = 'nogl'; console.error(err.message, '\n', r.vert, '\n', r.frag); throw err; }
        const vm = this.device.createShaderModule({ code: vw }), fm = this.device.createShaderModule({ code: fw });
        const rv = reached(vw), rf = reached(fw);
        const tex = r.tex.map((t) => ({ ...t, vert: rv.has(t.name + '_t'), frag: rf.has(t.name + '_t') })).filter((t) => t.vert || t.frag);
        p = { id: this._progs.size, vm, fm, block: r.block, blockSize: r.blockSize, tex, attribs: r.attribs, targets: r.targets, layouts: new Map() };
        if (this.debug.checkShaderErrors) for (const [mod, code, st] of [[vm, vw, 'vertex'], [fm, fw, 'fragment']]) mod.getCompilationInfo().then((i) => { for (const msg of i.messages) if (msg.type === 'error') console.error(`WebGPU ${st} shader (${m.name || ''}): ${msg.message} @${msg.lineNum}`, '\n', code.split('\n').slice(Math.max(0, msg.lineNum - 4), msg.lineNum + 2).join('\n')); });
        this._progs.set(k, p);
        this.info.programs.push(p);
      }
      m._wgP = p; m._wgVer = m.version;
      return p;
    }

    // the bind group layout for a program with the textures it is given (a texture's kind decides the binding's type)
    _layout(p, kinds) {
      const key = kinds.join('');
      let l = p.layouts.get(key);
      if (!l) {
        const vis = SS.VERTEX | SS.FRAGMENT;
        const entries = [{ binding: 0, visibility: vis, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: Math.max(16, p.blockSize) } }];
        p.tex.forEach((t, i) => {
          const kd = kinds[i], vis = (t.vert ? SS.VERTEX : 0) | (t.frag ? SS.FRAGMENT : 0) || SS.FRAGMENT;
          const vd = t.dim;
          if (t.compare) { entries.push({ binding: t.binding, visibility: vis, texture: { sampleType: 'depth', viewDimension: vd } }); entries.push({ binding: t.binding + 1, visibility: vis, sampler: { type: 'comparison' } }); return; }
          const st = t.sampleType === 'sint' ? 'sint' : t.sampleType === 'uint' ? 'uint' : kd === 'u' ? 'unfilterable-float' : 'float';
          entries.push({ binding: t.binding, visibility: vis, texture: { sampleType: st, viewDimension: vd } });
          entries.push({ binding: t.binding + 1, visibility: vis, sampler: { type: st === 'float' ? 'filtering' : 'non-filtering' } });
        });
        const bgl = this.device.createBindGroupLayout({ entries });
        l = { bgl, pl: this.device.createPipelineLayout({ bindGroupLayouts: [bgl] }), key };
        p.layouts.set(key, l);
      }
      return l;
    }

    // (what a material was last drawn with is kept on it: the key below is a long string, and a frame asks some hundreds of times)
    _pipeline(p, lay, geoKey, buffers, mat, pass) {
      const L = mat._wgPL || (mat._wgPL = []);
      for (const q of L) if (q.p === p && q.lay === lay && q.gk === geoKey && q.pk === pass.key && q.side === mat.side && q.dt === mat.depthTest && q.df === mat.depthFunc && q.dw === mat.depthWrite && q.po === mat.polygonOffset && q.pf === mat.polygonOffsetFactor && q.pu === mat.polygonOffsetUnits && q.cw === mat.colorWrite && q.tr === mat.transparent && q.bl === mat.blending && q.be === mat.blendEquation && q.bs === mat.blendSrc && q.bd === mat.blendDst && q.bsa === mat.blendSrcAlpha && q.bda === mat.blendDstAlpha && q.bea === mat.blendEquationAlpha && q.pm === mat.premultipliedAlpha) return q.pl;
      const pl = this._pipelineFor(p, lay, geoKey, buffers, mat, pass); if (L.length > 7) L.length = 0;
      L.push({ p, lay, gk: geoKey, pk: pass.key, side: mat.side, dt: mat.depthTest, df: mat.depthFunc, dw: mat.depthWrite, po: mat.polygonOffset, pf: mat.polygonOffsetFactor, pu: mat.polygonOffsetUnits, cw: mat.colorWrite, tr: mat.transparent, bl: mat.blending, be: mat.blendEquation, bs: mat.blendSrc, bd: mat.blendDst, bsa: mat.blendSrcAlpha, bda: mat.blendDstAlpha, bea: mat.blendEquationAlpha, pm: mat.premultipliedAlpha, pl });
      return pl;
    }
    _pipelineFor(p, lay, geoKey, buffers, mat, pass) {
      const blend = blendOf(mat);
      const cull = mat.side === T.DoubleSide ? 'none' : mat.side === T.BackSide ? 'front' : 'back';
      const dfun = mat.depthTest === false ? 'always' : DEPTHF[mat.depthFunc] || 'less-equal';
      const key = `${p.id}|${lay.key}|${geoKey}|${pass.key}|${JSON.stringify(blend || 0)}|${cull}|${dfun}|${mat.depthWrite !== false && !!pass.depthFmt}|${mat.polygonOffset ? mat.polygonOffsetFactor + ',' + mat.polygonOffsetUnits : ''}|${mat.colorWrite === false}`;
      let pl = this._pipes.get(key);
      if (pl) return pl;
      const targets = pass.formats.map((f, i) => {
        const o = { format: f, writeMask: mat.colorWrite === false ? 0 : 0xF };
        // a fragment shader that does not write this attachment (fewer outs than the target has colours) leaves it as it was
        if (!p.targets.find((x) => x.location === i)) o.writeMask = 0;
        if (blend && !/32float/.test(f)) o.blend = blend;
        return o;
      });
      const d = {
        layout: lay.pl,
        vertex: { module: p.vm, entryPoint: 'main', buffers },
        fragment: { module: p.fm, entryPoint: 'main', targets },
        primitive: { topology: 'triangle-list', cullMode: cull, frontFace: 'cw' },
      };
      if (pass.depthFmt) {
        d.depthStencil = { format: pass.depthFmt, depthWriteEnabled: mat.depthWrite !== false && mat.depthTest !== false, depthCompare: dfun };
        if (mat.polygonOffset) { d.depthStencil.depthBias = Math.round(mat.polygonOffsetUnits || 0); d.depthStencil.depthBiasSlopeScale = mat.polygonOffsetFactor || 0; }
      }
      pl = this.device.createRenderPipeline(d);
      this._pipes.set(key, pl);
      return pl;
    }

    // ── geometry ───────────────────────────────────────────────────────────────────────────
    _gpuBuf(src, usage, widen) {
      // src: a BufferAttribute, an InterleavedBuffer or an index attribute
      let b = this._bufs.get(src);
      const arr = src.array;
      const want = widen ? widen.bytes : arr.byteLength;
      if (!b || b.size < want) {
        if (b) this._later(((old) => () => old.buf.destroy())(b));
        const size = Math.max(4, Math.ceil(want / 4) * 4);
        b = { buf: this.device.createBuffer({ size, usage: usage | GU.COPY_DST | (src._wgStorage ? GU.STORAGE | GU.VERTEX | GU.COPY_SRC : 0) }), size, version: -1, used: 0 };      // (a buffer compute writes and draws read: both)
        this._bufs.set(src, b);
      }
      if (b.version !== src.version) {
        if (b.used === this._subNo && this._enc) this.flush();
        const data = widen ? widen.make() : arr;
        const ranges = !widen && src.updateRanges && src.updateRanges.length ? src.updateRanges : null;
        if (ranges && b.version >= 0) {
          for (const r of ranges) { const bpe = arr.BYTES_PER_ELEMENT, start = r.start * bpe, len = r.count * bpe; const s4 = Math.floor(start / 4) * 4, e4 = Math.min(arr.byteLength, Math.ceil((start + len) / 4) * 4); this.device.queue.writeBuffer(b.buf, s4, arr.buffer, arr.byteOffset + s4, e4 - s4); }
          if (src.clearUpdateRanges) src.clearUpdateRanges();
        } else {
          const bytes = data.byteLength, pad = bytes % 4 ? new Uint8Array(Math.ceil(bytes / 4) * 4) : null;
          if (pad) { pad.set(new Uint8Array(data.buffer, data.byteOffset, bytes)); this.device.queue.writeBuffer(b.buf, 0, pad); }
          else this.device.queue.writeBuffer(b.buf, 0, data.buffer, data.byteOffset, bytes);
          if (src.clearUpdateRanges) src.clearUpdateRanges();
        }
        b.version = src.version;
      }
      b.used = this._subNo;
      return b.buf;
    }

    // vertex buffers for a program from a geometry: [layouts], [buffers], key
    _vertexInput(p, geo) {
      const cache = geo._wgVI || (geo._wgVI = new Map());
      let vi = cache.get(p.id);
      let stamp = 0; for (const k in geo.attributes) stamp++;
      if (vi && vi.stamp === stamp) { return this._vertexRefresh(vi); }
      const layouts = [], srcs = [];
      for (const a of p.attribs) {
        const at = geo.attributes[a.name];
        const wantInt = /^(int|uint|ivec|uvec)/.test(a.type);
        if (!at) { layouts.push({ arrayStride: 0, stepMode: 'instance', attributes: [{ shaderLocation: a.location, offset: 0, format: wantInt ? 'sint32x4' : 'float32x4' }] }); srcs.push({ zero: true }); continue; }
        const inst = !!(at.isInstancedBufferAttribute || (at.isInterleavedBufferAttribute && at.data.isInstancedInterleavedBuffer));
        const step = inst ? 'instance' : 'vertex';
        if (at.isInterleavedBufferAttribute) {
          const arr = at.data.array, bpe = arr.BYTES_PER_ELEMENT;
          const vf = vtxFormat(arr, at.itemSize, at.normalized, wantInt);
          if (vf.widen) { srcs.push(this._widened(at, vf, a, step, layouts)); continue; }
          layouts.push({ arrayStride: at.data.stride * bpe, stepMode: step, attributes: [{ shaderLocation: a.location, offset: at.offset * bpe, format: vf.fmt }] });
          srcs.push({ src: at.data });
        } else {
          const vf = vtxFormat(at.array, at.itemSize, at.normalized, wantInt);
          if (vf.widen) { srcs.push(this._widened(at, vf, a, step, layouts)); continue; }
          layouts.push({ arrayStride: at.itemSize * at.array.BYTES_PER_ELEMENT, stepMode: step, attributes: [{ shaderLocation: a.location, offset: 0, format: vf.fmt }] });
          srcs.push({ src: at });
        }
      }
      vi = { layouts, srcs, key: JSON.stringify(layouts), stamp, bufs: [] };
      cache.set(p.id, vi);
      return this._vertexRefresh(vi);
    }
    _widened(at, vf, a, step, layouts) {
      // a copy in a format WebGPU has: four components, or float32 for an unnormalised integer array read as float
      const n = at.itemSize, cnt = at.count, toF = vf.widen === -1, w = toF ? n : vf.widen;
      const Ctor = toF ? Float32Array : at.isInterleavedBufferAttribute ? at.data.array.constructor : at.array.constructor;
      const holder = { version: -1, array: null };
      const make = () => { const out = new Ctor(cnt * w); for (let i = 0; i < cnt; i++) for (let c = 0; c < n; c++) out[i * w + c] = at.getComponent ? at.getComponent(i, c) : at.array[i * n + c]; if (!toF && w === 4 && n < 4) for (let i = 0; i < cnt; i++) out[i * w + 3] = 0; return out; };
      layouts.push({ arrayStride: w * Ctor.BYTES_PER_ELEMENT, stepMode: step, attributes: [{ shaderLocation: a.location, offset: 0, format: toF ? (n === 1 ? 'float32' : `float32x${n}`) : vf.fmt }] });
      return { widen: { at, holder, make, bytes: cnt * w * Ctor.BYTES_PER_ELEMENT } };
    }
    _vertexRefresh(vi) {
      vi.bufs.length = 0;
      for (const s of vi.srcs) {
        if (s.zero) { vi.bufs.push(this._zeroBuf()); continue; }
        if (s.widen) { const src = s.widen.at.isInterleavedBufferAttribute ? s.widen.at.data : s.widen.at; const key = s.widen.holder; key.version = src.version; key.array = src.array; vi.bufs.push(this._gpuBuf(Object.assign(key, { updateRanges: null }), GU.VERTEX, { bytes: s.widen.bytes, make: s.widen.make })); continue; }
        vi.bufs.push(this._gpuBuf(s.src, GU.VERTEX));
      }
      return vi;
    }
    _zeroBuf() { if (!this._zero) this._zero = this.device.createBuffer({ size: 64, usage: GU.VERTEX }); return this._zero; }

    // ── uniforms ───────────────────────────────────────────────────────────────────────────
    _writeUniforms(p, mat, obj, cam) {
      const R = this._ring, size = Math.max(16, p.blockSize), at = R.at;
      if (at + size > R.size) throw new Error('WebGPU: the uniform ring is full in one scene');
      R.at = Math.ceil((at + size) / 256) * 256;
      const f = R.f32, i32 = R.i32, base = at >> 2, U = mat.uniforms || {};
      const B = p.block; if (!p.sorted) { p.sorted = true; for (const m of B) { m.int = /^(int|uint|bool|ivec|uvec|bvec)/.test(m.type); m.cam = CAMU.has(m.name); } }
      for (let b = 0; b < B.length; b++) {
        const m = B[b]; let v;
        if (!m.cam) { const u = U[m.name]; if (u === undefined) continue; v = u.value; } else switch (m.name) {
          case 'projectionMatrix': v = cam.projectionMatrix; break;
          case 'viewMatrix': v = cam.matrixWorldInverse; break;
          case 'modelMatrix': v = obj.matrixWorld; break;
          case 'modelViewMatrix': v = this._mv.multiplyMatrices(cam.matrixWorldInverse, obj.matrixWorld); break;
          case 'normalMatrix': v = this._nm.getNormalMatrix(this._mv.multiplyMatrices(cam.matrixWorldInverse, obj.matrixWorld)); break;
          case 'cameraPosition': v = this._v3.setFromMatrixPosition(cam.matrixWorld); break;
          case 'isOrthographic': v = !!cam.isOrthographicCamera; break;
        }
        if (v === undefined || v === null) continue;
        const o = base + (m.offset >> 2), isInt = m.int;
        if (m.count) { this._writeArray(f, i32, o, m, v, isInt); continue; }
        this._writeOne(f, i32, o, m.type, v, isInt);
      }
      return at;
    }
    _writeOne(f, i32, o, type, v, isInt) {
      if (typeof v === 'number' || typeof v === 'boolean') { if (isInt) i32[o] = +v | 0; else f[o] = +v; return; }
      if (type === 'mat4') { f.set(v.elements, o); return; }
      if (type === 'mat3') { const e = v.elements; f[o] = e[0]; f[o + 1] = e[1]; f[o + 2] = e[2]; f[o + 4] = e[3]; f[o + 5] = e[4]; f[o + 6] = e[5]; f[o + 8] = e[6]; f[o + 9] = e[7]; f[o + 10] = e[8]; return; }
      const dst = isInt ? i32 : f;
      if (v.isColor) { dst[o] = v.r; dst[o + 1] = v.g; dst[o + 2] = v.b; return; }
      if (v.isVector2) { dst[o] = v.x; dst[o + 1] = v.y; return; }
      if (v.isVector3) { dst[o] = v.x; dst[o + 1] = v.y; dst[o + 2] = v.z; return; }
      if (v.isVector4 || v.isQuaternion) { dst[o] = v.x; dst[o + 1] = v.y; dst[o + 2] = v.z; dst[o + 3] = v.w; return; }
      if (v.length !== undefined) { for (let k = 0; k < v.length && k < 16; k++) dst[o + k] = v[k]; }
    }
    _writeArray(f, i32, o, m, v, isInt) {
      const stride = m.stride >> 2, n = m.count;
      const comps = { float: 1, int: 1, uint: 1, bool: 1, vec2: 2, ivec2: 2, vec3: 3, ivec3: 3, vec4: 4, ivec4: 4 }[m.type];
      if (ArrayBuffer.isView(v) || (Array.isArray(v) && typeof v[0] === 'number')) {
        // a flat array of numbers: comps per element
        const per = m.type === 'mat4' ? 16 : m.type === 'mat3' ? 9 : comps;
        for (let k = 0; k < n; k++) {
          if (m.type === 'mat4') { for (let c = 0; c < 16; c++) f[o + k * stride + c] = v[k * 16 + c] || 0; continue; }
          for (let c = 0; c < per; c++) { const x = v[k * per + c]; if (x === undefined) break; if (isInt) i32[o + k * stride + c] = x | 0; else f[o + k * stride + c] = x; }
        }
        return;
      }
      for (let k = 0; k < n && k < v.length; k++) this._writeOne(f, i32, o + k * stride, m.type, v[k], isInt);
    }

    // the textures a draw binds; returns { group, kinds }
    _bindings(p, mat) {
      const U = mat.uniforms || {}, B = p.bind || (p.bind = { kinds: [], res: p.tex.map(() => ({ g: null, tx: null, kind: 'f' })) }), kinds = B.kinds, res = B.res;      /* (read before the next draw is made ready) */
      for (let i = 0; i < p.tex.length; i++) { const t = p.tex[i];
        const u = U[t.name]; let tx = u ? u.value : null;
        let g = null, kind = 'f';
        if (tx) {
          if (tx.isDepthTexture) {
            g = this._tex.get(tx) || (tx._wgRT && (this._rtRes(tx._wgRT), this._tex.get(tx)));
            if (g && !t.compare) { g = this._depthAsFloat(g); kind = unfilterable('r32float', this.device) ? 'u' : 'f'; }
          } else g = this._gpuTex(tx);
          if (g && !g.isDepth && unfilterable(g.fmt, this.device)) kind = 'u';
        }
        if (!g) { g = this._dummyTex(t); kind = 'f'; tx = null; }
        g.used = this._subNo;
        kinds[i] = kind; const q = res[i]; q.g = g; q.tx = tx; q.kind = kind;
      }
      return B;
    }
    _dummyTex(t) {
      const key = t.compare ? 'depth' : t.dim + t.sampleType;
      if (!this._dummy[key]) {
        const fmt = t.compare ? 'depth32float' : t.sampleType === 'sint' ? 'rgba8sint' : t.sampleType === 'uint' ? 'rgba8uint' : 'rgba8unorm';
        const tex = this.device.createTexture({ size: [1, 1, 1], dimension: t.dim === '3d' ? '3d' : '2d', format: fmt, usage: TU.TEXTURE_BINDING | TU.COPY_DST | (t.compare ? TU.RENDER_ATTACHMENT : 0) });
        if (!t.compare) this.device.queue.writeTexture({ texture: tex }, new Uint8Array([0, 0, 0, 255]), { bytesPerRow: 4 }, [1, 1, 1]);
        this._dummy[key] = { tex, fmt, dim: t.dim, mips: 1, views: new Map(), isDepth: !!t.compare };
      }
      return this._dummy[key];
    }
    _bindGroup(p, lay, res, tg, mat) {
      // the group a material was last given, if every view and sampler is the same (compared one by one: no string is made)
      const mips = !!(tg && tg.att && tg.mip > 0), M = !mips && mat && (mat._wgBG || (mat._wgBG = [])); let hit = null;
      if (M) for (const c of M) { if (c.bgl !== lay.bgl) continue; let ok = true; for (let i = 0; ok && i < p.tex.length; i++) { const q = res[i], tx = q.tx; ok = c.g[i] === q.g && c.tex[i] === q.g.tex && c.tx[i] === tx && (!tx || (c.mg[i] === tx.magFilter && c.mn[i] === tx.minFilter && c.ws[i] === tx.wrapS && c.wt[i] === tx.wrapT && c.an[i] === tx.anisotropy && c.cf[i] === tx.compareFunction)); } if (ok) { hit = c; break; } }
      if (hit) return hit.bg;
      const bg = this._bindGroupFor(p, lay, res, tg);
      if (M) { if (M.length > 3) M.length = 0; const T1 = (k) => res.map((q) => (q.tx ? q.tx[k] : 0)); M.push({ bgl: lay.bgl, bg, g: res.map((q) => q.g), tex: res.map((q) => q.g.tex), tx: res.map((q) => q.tx), mg: T1('magFilter'), mn: T1('minFilter'), ws: T1('wrapS'), wt: T1('wrapT'), an: T1('anisotropy'), cf: T1('compareFunction') }); }
      return bg;
    }
    _bindGroupFor(p, lay, res, tg) {
      // cached on the layout by the textures' views and samplers
      const entries = [{ binding: 0, resource: { buffer: this._ring.buf, size: Math.max(16, p.blockSize) } }];
      let key = '';
      p.tex.forEach((t, i) => {
        const { g, tx, kind } = res[i];
        // a texture drawn into this pass (one of its mip levels) is read from the levels above it only — a mip chain made
        // level by level from the level before, as WebGL allows when the shader asks for those levels
        const view = tg && tg.att && tg.att.includes(g) && tg.mip > 0 ? this._view(g, { dim: t.dim, base: 0, count: tg.mip }) : this._view(g, { dim: t.dim });
        const smp = this._sampler(tx || { wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, compareFunction: T.LessEqualCompare }, t.compare ? 'comparison' : kind === 'u' ? 'non-filtering' : 'filtering');
        entries.push({ binding: t.binding, resource: view }, { binding: t.binding + 1, resource: smp });
        key += (view.__id || (view.__id = ++WGPURenderer._vid)) + ':' + (smp.__id || (smp.__id = ++WGPURenderer._vid)) + ',';
      });
      let cache = this._bgs.get(lay.bgl); if (!cache) { cache = new Map(); this._bgs.set(lay.bgl, cache); }
      let bg = cache.get(key);
      if (!bg) { bg = this.device.createBindGroup({ layout: lay.bgl, entries }); if (cache.size > 256) cache.clear(); cache.set(key, bg); }
      return bg;
    }

    // a depth texture read as a number (not compared): a float copy, refreshed after each pass that drew into it
    _depthAsFloat(g) {
      if (!g.floatCopy || g.floatCopy.w !== g.w || g.floatCopy.h !== g.h) {
        const tex = this.device.createTexture({ size: [g.w, g.h], format: 'r32float', usage: TU.TEXTURE_BINDING | TU.RENDER_ATTACHMENT });
        g.floatCopy = { tex, w: g.w, h: g.h, fmt: 'r32float', dim: '2d', mips: 1, views: new Map(), used: 0 }; g.dirty = true;
      }
      if (g.dirty) { this._copyDepth(g); g.dirty = false; }
      return g.floatCopy;
    }
    _copyDepth(g) {
      if (!this._depthCopier) {
        const mod = this.device.createShaderModule({ code: `@group(0) @binding(0) var d: texture_depth_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { var p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3)); return vec4f(p[i], 0, 1); }
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f { return vec4f(textureLoad(d, vec2i(q.xy), 0), 0, 0, 1); }` });
        this._depthCopier = this.device.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: 'r32float' }] }, primitive: { topology: 'triangle-list' } });
      }
      const enc = this._encoder();
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: this._view(g.floatCopy), loadOp: 'clear', storeOp: 'store', clearValue: [1, 0, 0, 0] }] });
      pass.setPipeline(this._depthCopier);
      pass.setBindGroup(0, this.device.createBindGroup({ layout: this._depthCopier.getBindGroupLayout(0), entries: [{ binding: 0, resource: this._view(g, { aspect: 'depth-only' }) }] }));
      pass.draw(3); pass.end();
    }

    // mip chains, made by halving with a linear filter (2D and each layer of an array)
    _genMips(g) {
      if (g.mips < 2 || g.dim === '3d') return;
      const fmt = g.fmt;
      if (!this._mipper) this._mipper = { mods: null, pipes: new Map(), smp: this.device.createSampler({ minFilter: 'linear', magFilter: 'linear' }) };
      const M = this._mipper;
      if (!M.mod) M.mod = this.device.createShaderModule({ code: `@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
struct O { @builtin(position) p: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> O { var p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3)); var o: O; o.p = vec4f(p[i], 0, 1); o.uv = p[i] * vec2f(0.5, -0.5) + 0.5; return o; }
@fragment fn fs(i: O) -> @location(0) vec4f { return textureSampleLevel(t, s, i.uv, 0); }` });
      let pipe = M.pipes.get(fmt);
      if (!pipe) { pipe = this.device.createRenderPipeline({ layout: 'auto', vertex: { module: M.mod, entryPoint: 'vs' }, fragment: { module: M.mod, entryPoint: 'fs', targets: [{ format: fmt }] }, primitive: { topology: 'triangle-list' } }); M.pipes.set(fmt, pipe); }
      const enc = this._encoder(), layers = g.dim === '2d-array' ? g.d : 1;
      const smp = unfilterable(fmt, this.device) ? this.device.createSampler({}) : M.smp;
      for (let L = 0; L < layers; L++) for (let l = 1; l < g.mips; l++) {
        const src = g.tex.createView({ dimension: '2d', baseMipLevel: l - 1, mipLevelCount: 1, baseArrayLayer: L, arrayLayerCount: 1 });
        const dst = g.tex.createView({ dimension: '2d', baseMipLevel: l, mipLevelCount: 1, baseArrayLayer: L, arrayLayerCount: 1 });
        const pass = enc.beginRenderPass({ colorAttachments: [{ view: dst, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] });
        pass.setPipeline(pipe);
        pass.setBindGroup(0, this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: src }, { binding: 1, resource: smp }] }));
        pass.draw(3); pass.end();
      }
    }

    // ── drawing ────────────────────────────────────────────────────────────────────────────
    _encoder() {
      if (!this._enc) { this._enc = this.device.createCommandEncoder(); }
      if (!this._flushQueued) { this._flushQueued = true; queueMicrotask(() => { this._flushQueued = false; this.flush(); }); }
      return this._enc;
    }

    // where a pass draws: views, formats, depth
    _passTarget() {
      const rt = this._target;
      if (!rt) {
        const px = this._canvasProxy();
        return { res: px, colors: [this._view(px.colors[0])], formats: ['rgba8unorm'], depthView: this._view(px.depth), depthFmt: 'depth24plus', w: px.w, h: px.h, key: 'canvas', canvas: true };
      }
      const r = this._rtRes(rt), mip = this._mip, layer = this._layer;
      const colors = r.colors.map((g) => {
        if (g.dim === '3d') return { view: this._view(g, { dim: '3d' }), slice: layer };
        if (g.dim === '2d-array') return this._view(g, { layer, base: mip, count: 1 });
        return this._view(g, { dim: '2d', base: mip, count: 1 });
      });
      const w = Math.max(1, r.w >> mip), h = Math.max(1, r.h >> mip);
      return { res: r, att: r.colors, mip, colors, formats: r.colors.map((g) => g.fmt), depthView: r.depth ? this._view(r.depth) : null, depthFmt: r.depth ? r.depth.fmt : null, w, h, key: r.colors.map((g) => g.fmt).join('+') + '/' + (r.depth ? r.depth.fmt : '-') };
    }

    _beginPass(tg) {
      const key = this._targetKey(), pc = this._pending.get(key); this._pending.delete(key);
      const enc = this._encoder();
      const colorAttachments = tg.colors.map((c, i) => {
        const a = c.view ? { view: c.view, depthSlice: c.slice } : { view: c };
        const cc = pc && pc.color ? (pc.atts && pc.atts[i]) || pc.color : null;
        a.loadOp = cc ? 'clear' : 'load'; a.storeOp = 'store'; if (cc) a.clearValue = cc;
        return a;
      });
      const d = { colorAttachments };
      if (tg.depthView) d.depthStencilAttachment = { view: tg.depthView, depthLoadOp: pc && pc.depth ? 'clear' : 'load', depthStoreOp: 'store', depthClearValue: 1 };
      const pass = enc.beginRenderPass(d);
      if (this._viewport) { const [x, y, w, h] = this._viewport; pass.setViewport(Math.max(0, x), Math.max(0, y), Math.min(w, tg.w - Math.max(0, x)), Math.min(h, tg.h - Math.max(0, y)), 0, 1); }
      if (this._scissorTest && this._scissor) { const [x, y, w, h] = this._scissor; pass.setScissorRect(Math.max(0, x | 0), Math.max(0, y | 0), Math.max(0, Math.min(w | 0, tg.w - x)), Math.max(0, Math.min(h | 0, tg.h - y))); }
      return pass;
    }

    _scissorClear(tg, color, depth) {
      const fmts = tg.formats.join('+'), key = fmts + '/' + (tg.depthFmt || '-') + '/' + (+color) + (+depth);
      const C = this._clearer || (this._clearer = { pipes: new Map(), mod: this.device.createShaderModule({ code: `@group(0) @binding(0) var<uniform> c: vec4f;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { var p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3)); return vec4f(p[i], 1, 1); }
@fragment fn fs() -> @location(0) vec4f { return c; }` }) });
      const mods = (n) => { let code = '@group(0) @binding(0) var<uniform> c: vec4f;\nstruct O {' + Array.from({ length: n }, (_, i) => ` @location(${i}) o${i}: vec4f,`).join('') + ' };\n@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { var p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3)); return vec4f(p[i], 1, 1); }\n@fragment fn fs() -> O { var o: O;' + Array.from({ length: n }, (_, i) => ` o.o${i} = c;`).join('') + ' return o; }'; return this.device.createShaderModule({ code }); };
      let pipe = C.pipes.get(key);
      if (!pipe) {
        const mod = tg.formats.length === 1 ? C.mod : mods(tg.formats.length);
        pipe = this.device.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: tg.formats.map((f) => ({ format: f, writeMask: color ? 0xf : 0 })) }, primitive: { topology: 'triangle-list' },
          depthStencil: tg.depthFmt ? { format: tg.depthFmt, depthWriteEnabled: !!depth, depthCompare: 'always' } : undefined });
        C.pipes.set(key, pipe);
      }
      const buf = this.device.createBuffer({ size: 16, usage: GU.UNIFORM, mappedAtCreation: true }); new Float32Array(buf.getMappedRange()).set([this._clearColor.r, this._clearColor.g, this._clearColor.b, this._clearAlpha]); buf.unmap();
      this._runClears(); this._attClear = [];
      const pass = this._beginPass(tg); pass.setPipeline(pipe);
      pass.setBindGroup(0, this.device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: buf } }] }));
      pass.draw(3); pass.end();
      if (tg.res && tg.res.depth) tg.res.depth.dirty = true;
      this._later(() => buf.destroy());
    }

    // clears asked for and not followed by a draw: carried out now
    _runClears(except) {
      for (const [key, pc] of [...this._pending]) {
        if (key === except) continue;
        const save = [this._target, this._layer, this._mip, this._viewport, this._scissorTest];
        this._target = pc.target; this._layer = pc.layer; this._mip = pc.mip; this._viewport = null; this._scissorTest = false;
        const tg = this._passTarget(); const pass = this._beginPass(tg); pass.end();
        if (tg.res && tg.res.depth) tg.res.depth.dirty = true;
        [this._target, this._layer, this._mip, this._viewport, this._scissorTest] = save;
      }
    }

    // ── compute (what only WebGPU has) ─────────────────────────────────────────────────────────
    // m: { name, computeShader (GLSL ES with layout(local_size_…) in; and layout(rgba16f) uniform writeonly image3D …), uniforms }
    // A storage image's uniform holds a render target made with ._wgStorage = true (its texture is read by other passes as
    // any texture is).  groups: the workgroups to run, [x, y, z].
    compute(m, groups) {
      if (this._lost) return;
      const R = this._ring; if (R.at > R.size / 2) { this.flush(); R.at = R.written = 0; }
      let p = m._wgComp;
      if (!p || p.ver !== m.version) {
        const r = LR.wgsl.compToVk('#version 300 es\n' + LR.sh(m.computeShader, false).replace(/^#version[^\n]*\n/, ''));
        let cw; try { cw = LR.naga.wgsl(r.comp, 'comp'); } catch (e) { console.error(`WebGPU: a compute shader did not translate (${m.name || ''}): ${String(e.message).slice(0, 600)}`, '\n', r.comp); throw e; }
        const mod = this.device.createShaderModule({ code: cw }), rc = reached(cw);
        if (this.debug.checkShaderErrors) mod.getCompilationInfo().then((i) => { for (const msg of i.messages) if (msg.type === 'error') console.error(`WebGPU compute shader (${m.name || ''}): ${msg.message} @${msg.lineNum}`, '\n', cw.split('\n').slice(Math.max(0, msg.lineNum - 4), msg.lineNum + 2).join('\n')); });
        p = m._wgComp = { id: 'c' + this._progs.size, mod, block: r.block, blockSize: r.blockSize, tex: r.tex.filter((t) => rc.has(t.name + '_t')), images: r.images, buffers: r.buffers, pipes: new Map(), ver: m.version, compute: true };
      }
      const off = this._writeUniforms(p, m, this._cObj || (this._cObj = new T.Object3D()), this._cCam || (this._cCam = new T.Camera()));
      const { kinds, res } = this._bindings(p, m);
      const CS = SS.COMPUTE, lkey = kinds.join(',');
      let pl = p.pipes.get(lkey);
      if (!pl) {
        const entries = [{ binding: 0, visibility: CS, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: Math.max(16, p.blockSize) } }];
        p.tex.forEach((t, i) => {
          if (t.compare) { entries.push({ binding: t.binding, visibility: CS, texture: { sampleType: 'depth', viewDimension: t.dim } }, { binding: t.binding + 1, visibility: CS, sampler: { type: 'comparison' } }); return; }
          const st = t.sampleType === 'sint' ? 'sint' : t.sampleType === 'uint' ? 'uint' : kinds[i] === 'u' ? 'unfilterable-float' : 'float';
          entries.push({ binding: t.binding, visibility: CS, texture: { sampleType: st, viewDimension: t.dim } }, { binding: t.binding + 1, visibility: CS, sampler: { type: st === 'float' ? 'filtering' : 'non-filtering' } });
        });
        const SF = { rgba16f: 'rgba16float', rgba32f: 'rgba32float', r32f: 'r32float', rgba8: 'rgba8unorm', rg16f: 'rg16float', r16f: 'r16float' };
        for (const im of p.images) entries.push({ binding: im.binding, visibility: CS, storageTexture: { access: im.access, format: SF[im.fmt], viewDimension: im.dim } });
        for (const bf of p.buffers) entries.push({ binding: bf.binding, visibility: CS, buffer: { type: bf.readonly ? 'read-only-storage' : 'storage' } });
        const bgl = this.device.createBindGroupLayout({ entries }), layout = this.device.createPipelineLayout({ bindGroupLayouts: [bgl] });
        pl = { bgl, pipe: this.device.createComputePipeline({ layout, compute: { module: p.mod, entryPoint: 'main' } }) };
        p.pipes.set(lkey, pl);
      }
      const entries = [{ binding: 0, resource: { buffer: R.buf, size: Math.max(16, p.blockSize) } }];
      p.tex.forEach((t, i) => { const { g, tx, kind } = res[i]; entries.push({ binding: t.binding, resource: this._view(g, { dim: t.dim }) }, { binding: t.binding + 1, resource: this._sampler(tx || { wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping, magFilter: T.LinearFilter, minFilter: T.LinearFilter, compareFunction: T.LessEqualCompare }, t.compare ? 'comparison' : kind === 'u' ? 'non-filtering' : 'filtering') }); });
      for (const im of p.images) {
        const u = m.uniforms[im.name], v = u && u.value, rt = v && (v.isRenderTarget || v.isWebGLRenderTarget ? v : v._wgRT);
        if (!rt) throw new Error(`WebGPU compute (${m.name || ''}): storage image ${im.name} has no render target`);
        const g = this._rtRes(rt).colors[0]; g.used = this._subNo;
        entries.push({ binding: im.binding, resource: this._view(g, { dim: im.dim, base: 0, count: 1 }) });
      }
      for (const bf of p.buffers) {
        const u = m.uniforms[bf.name], a = u && u.value; if (!a) throw new Error(`WebGPU compute (${m.name || ''}): storage buffer ${bf.name} has no attribute`);
        const src = a.isInterleavedBufferAttribute ? a.data : a; src._wgStorage = true; const buf = this._gpuBuf(src, GU.STORAGE | GU.VERTEX);      // (it returns the GPUBuffer and marks its record used)
        entries.push({ binding: bf.binding, resource: { buffer: buf } });
      }
      this._runClears();
      const bg = this.device.createBindGroup({ layout: pl.bgl, entries });      // (made before the pass opens: a throw here must not leave it open)
      const enc = this._encoder(), pass = enc.beginComputePass();
      pass.setPipeline(pl.pipe); pass.setBindGroup(0, bg, [off]);
      pass.dispatchWorkgroups(Math.max(1, groups[0] | 0), Math.max(1, groups[1] | 0), Math.max(1, groups[2] | 0)); pass.end();
      this.info.render.calls++;
    }

    render(scene, camera) {
      if (this._lost) return;
      // the uniform ring starts over only between scenes, once what was written before has gone to the GPU: a draw made
      // ready before a mid-scene flush must still find its numbers where it left them
      const R = this._ring; if (R.at > R.size / 2) { this.flush(); R.at = R.written = 0; }
      if (scene.matrixWorldAutoUpdate !== false) scene.updateMatrixWorld();
      if (camera.parent === null && camera.matrixWorldAutoUpdate !== false) camera.updateMatrixWorld();
      this._pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this._frustum.setFromProjectionMatrix(this._pv);
      const P = this._pool || (this._pool = { it: [], n: 0 }); P.n = 0; const opaque = (this._op || (this._op = [])), trans = (this._tr || (this._tr = [])), ready = (this._rd || (this._rd = [])); opaque.length = trans.length = ready.length = 0;
      const visit = (o) => {
        if (o.visible === false) return;
        if (!o.layers.test(camera.layers)) { for (const c of o.children) visit(c); return; }
        if (o.isMesh && o.material && o.geometry) {
          if (!o.frustumCulled || this._inFrustum(o)) {
            const m = o.material;
            if (m.visible !== false) {
              let z = 0; if (o.frustumCulled !== false || m.transparent) { this._v3.setFromMatrixPosition(o.matrixWorld).applyMatrix4(this._pv); z = this._v3.z; }
              const it = P.it[P.n] || (P.it[P.n] = { o: null, m: null, z: 0, ro: 0, id: 0, d: { pipe: null, bg: null, off: 0, bufs: [], inst: 0, ib: null, ifmt: '', start: 0, count: 0 } }); P.n++;
              it.o = o; it.m = m; it.z = z; it.ro = o.renderOrder || 0; it.id = o.id; (m.transparent ? trans : opaque).push(it);
            }
          }
        }
        for (const c of o.children) visit(c);
      };
      visit(scene);
      opaque.sort((a, b) => a.ro - b.ro || a.m.id - b.m.id || a.z - b.z || a.id - b.id);
      trans.sort((a, b) => a.ro - b.ro || b.z - a.z || a.id - b.id);
      const key = this._targetKey();
      this._runClears(key);
      if (this.autoClear) this.clear(true, true);
      const tg = this._passTarget();
      // everything a draw needs (programs, uploads, mip chains, depth copies) is made before the pass opens
      for (const it of opaque) { const d = this._prepare(it.o, it.m, camera, scene, tg, it.d); if (d) ready.push(d); }
      for (const it of trans) { const d = this._prepare(it.o, it.m, camera, scene, tg, it.d); if (d) ready.push(d); }
      const pass = this._beginPass(tg);
      this._last.pipe = null; for (const d of ready) this._emit(pass, d);
      pass.end();
      if (tg.res && tg.res.depth) tg.res.depth.dirty = true;
      // a target whose texture keeps mips: the chain follows what was drawn
      if (!tg.canvas && this._target && this._mip === 0) for (const g of tg.res.colors) if (g.mips > 1 && (this._target.texture.generateMipmaps)) this._genMips(g);
      if (tg.canvas) this._canvasDirty = true;
    }

    _inFrustum(o) {
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      if (!this._sph) this._sph = new T.Sphere();
      this._sph.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      return this._frustum.intersectsSphere(this._sph);
    }

    _instances(geo) {
      if (!geo.isInstancedBufferGeometry) return 1;
      if (geo.instanceCount !== Infinity) return geo.instanceCount;
      let n = Infinity; for (const a of Object.values(geo.attributes)) { const inst = a.isInstancedBufferAttribute || (a.isInterleavedBufferAttribute && a.data.isInstancedInterleavedBuffer); if (inst) n = Math.min(n, a.count * (a.meshPerAttribute || (a.data && a.data.meshPerAttribute) || 1)); }
      return n === Infinity ? 1 : n;
    }

    _prepare(o, m, cam, scene, tg, d) {
      const geo = o.geometry;
      if (o.onBeforeRender) o.onBeforeRender(this, scene, cam, geo, m, null);
      const inst = this._instances(geo);
      if (inst <= 0) return null;
      let p; try { p = this._program(m); } catch (e) { if (!m._wgErr) { m._wgErr = true; console.error(e); } return null; }
      const vi = this._vertexInput(p, geo);
      const { kinds, res } = this._bindings(p, m);
      const lay = this._layout(p, kinds);
      const pipe = this._pipeline(p, lay, vi.key, vi.layouts, m, tg);
      const off = this._writeUniforms(p, m, o, cam);
      const bg = this._bindGroup(p, lay, res, tg, m);
      const idx = geo.index, dr = geo.drawRange;
      d.pipe = pipe; d.bg = bg; d.off = off; d.inst = inst; d.ib = null; d.bufs.length = vi.bufs.length; for (let i = 0; i < vi.bufs.length; i++) d.bufs[i] = vi.bufs[i];
      if (idx) {
        d.ib = this._gpuBuf(idx, GU.INDEX); d.ifmt = idx.array instanceof Uint32Array ? 'uint32' : 'uint16';
        d.start = Math.max(0, dr.start); d.count = Math.min(idx.count - d.start, dr.count);
      } else {
        const pos = geo.attributes.position; const n = pos ? pos.count : 0;
        d.start = Math.max(0, dr.start); d.count = Math.min(n - d.start, dr.count);
      }
      return d.count > 0 ? d : null;
    }

    _emit(pass, d) {
      // (only what differs from the draw before is set)
      const L = this._last; if (L.pipe === null) { L.bufs.length = 0; L.ib = null; }
      if (L.pipe !== d.pipe) { pass.setPipeline(d.pipe); L.pipe = d.pipe; }
      OFF[0] = d.off; pass.setBindGroup(0, d.bg, OFF, 0, 1);
      for (let i = 0; i < d.bufs.length; i++) if (L.bufs[i] !== d.bufs[i]) { pass.setVertexBuffer(i, d.bufs[i]); L.bufs[i] = d.bufs[i]; }
      if (d.ib) { if (L.ib !== d.ib || L.ifmt !== d.ifmt) { pass.setIndexBuffer(d.ib, d.ifmt); L.ib = d.ib; L.ifmt = d.ifmt; } pass.drawIndexed(d.count, d.inst, d.start, 0, 0); }
      else pass.draw(d.count, d.inst, d.start, 0);
      this.info.render.triangles += (d.count / 3) * d.inst; this.info.render.calls++;
    }

    // what has been recorded goes to the GPU; a frame drawn for the canvas is copied to it, turned over
    flush() {
      if (!this._enc && !this._pending.size) return;
      this._runClears(null);
      if (this._canvasDirty) { this._present(); this._canvasDirty = false; }
      const R = this._ring;
      if (R.at > R.written) { this.device.queue.writeBuffer(R.buf, R.written, R.cpu, R.written, R.at - R.written); R.written = R.at; }
      if (this._enc) { this.device.queue.submit([this._enc.finish()]); this._enc = null; }
      this._subNo = (this._subNo || 0) + 1;
      if (this._laterList && this._laterList.length) { const l = this._laterList; this._laterList = []; this.device.queue.onSubmittedWorkDone().then(() => { for (const f of l) f(); }); }
    }
    // a debugging aid: the mean of each channel of a target's colour texture k (or the canvas proxy), read back and decoded
    // the first n floats of what a storage attribute holds on the GPU now (what compute wrote there)
    async debugBuffer(src, n = 16) {
      this.flush(); const b = this._bufs.get(src.isInterleavedBufferAttribute ? src.data : src); if (!b) return null;
      const bytes = Math.min(b.size, n * 4), rd = this.device.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      const e = this.device.createCommandEncoder(); e.copyBufferToBuffer(b.buf, 0, rd, 0, bytes); this.device.queue.submit([e.finish()]);
      await rd.mapAsync(GPUMapMode.READ); const out = Array.from(new Float32Array(rd.getMappedRange().slice(0))); rd.unmap(); rd.destroy(); return out;
    }
    async debugMean(rt, k = 0) {
      const g = rt ? this._rtRes(rt).colors[k] : this._proxy && this._proxy.colors[0]; if (!g) return null;
      const bpp = bytesPer(g.fmt), bpr = Math.ceil(g.w * bpp / 256) * 256, buf = this.device.createBuffer({ size: bpr * g.h, usage: GU.COPY_DST | GU.MAP_READ });
      this.flush(); const e = this.device.createCommandEncoder(); e.copyTextureToBuffer({ texture: g.tex }, { buffer: buf, bytesPerRow: bpr }, [g.w, g.h]); this.device.queue.submit([e.finish()]);
      await buf.mapAsync(GPUMapMode.READ); const dv = new DataView(buf.getMappedRange().slice(0)); buf.unmap(); buf.destroy();
      const comps = /^rgba|^bgra/.test(g.fmt) ? 4 : /^rg/.test(g.fmt) ? 2 : 1, cb = bpp / comps, sum = new Array(comps).fill(0), max = new Array(comps).fill(-Infinity); let n = 0;
      const h2f = (x) => { const s = x >> 15, ex = (x >> 10) & 31, m = x & 1023; return (s ? -1 : 1) * (ex === 0 ? m / 1024 / 16384 : ex === 31 ? 0 : Math.pow(2, ex - 15) * (1 + m / 1024)); };
      for (let y = 0; y < g.h; y += 3) for (let x = 0; x < g.w; x += 3) { const o = y * bpr + x * bpp; n++;
        for (let c = 0; c < comps; c++) { const v = cb === 1 ? dv.getUint8(o + c) / 255 : cb === 2 ? h2f(dv.getUint16(o + c * 2, true)) : dv.getFloat32(o + c * 4, true); sum[c] += v; if (v > max[c]) max[c] = v; } }
      return { fmt: g.fmt, w: g.w, h: g.h, mean: sum.map((v) => +(v / n).toFixed(4)), max: max.map((v) => +v.toFixed(4)) };
    }
    _later(f) { (this._laterList || (this._laterList = [])).push(f); }
    _present() {
      if (!this._flipper) {
        const mod = this.device.createShaderModule({ code: `@group(0) @binding(0) var t: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { var p = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3)); return vec4f(p[i], 0, 1); }
@fragment fn fs(@builtin(position) q: vec4f) -> @location(0) vec4f { let d = textureDimensions(t); return textureLoad(t, vec2i(i32(q.x), i32(d.y) - 1 - i32(q.y)), 0); }` });
        this._flipper = this.device.createRenderPipeline({ layout: 'auto', vertex: { module: mod, entryPoint: 'vs' }, fragment: { module: mod, entryPoint: 'fs', targets: [{ format: this.canvasFormat }] }, primitive: { topology: 'triangle-list' } });
      }
      const px = this._proxy; if (!px) return;
      const enc = this._enc || (this._enc = this.device.createCommandEncoder());
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: this.ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] });
      pass.setPipeline(this._flipper);
      pass.setBindGroup(0, this.device.createBindGroup({ layout: this._flipper.getBindGroupLayout(0), entries: [{ binding: 0, resource: this._view(px.colors[0]) }] }));
      pass.draw(3); pass.end();
    }
  }
  WGPURenderer._vid = 0;

  // which to draw with: ?gpu=webgl keeps WebGL 2; ?gpu=webgpu insists.  Asked for neither, the live page on a desktop browser that
  // has WebGPU starts on it (the owner's call, 2026-12-15): the two pictures match
  // (scripts/webgpu/compare-rts.mjs) and only WebGPU draws the compute effects.  Phones and tablets, safe mode, the graphics
  // check and a script's stills stay on WebGL 2 unless asked; so does a tab where WebGPU already failed once (LR.toWebGL).
  LR.wantWebGPU = () => {
    const q = LR.q ? LR.q('gpu', '') : '';
    if (typeof navigator === 'undefined' || !navigator.gpu || q === 'webgl') return false;
    if (q === 'webgpu') return true;
    const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    let failed = false; try { failed = sessionStorage.getItem('lr-webgpu-failed') === location.pathname; } catch (e) { /* storage may be shut */ }
    LR.gpuAuto = !mobile && !LR.RENDER && !LR.q('safe') && !LR.q('diag') && !failed;
    return LR.gpuAuto;
  };
  // WebGPU chosen by default that then fails (a shader that will not translate, a validation error, the device lost):
  // the page reopens once on WebGL 2, which draws the same picture without the compute effects.  Asked for by ?gpu=webgpu,
  // a failure is shown as before.
  LR.toWebGL = (why) => {
    if (!LR.gpuAuto || LR.RENDER || LR._toWebGL) return false;
    LR._toWebGL = true; console.warn('WebGPU failed (' + String(why).slice(0, 200) + '): reopening on WebGL 2');
    try { sessionStorage.setItem('lr-webgpu-failed', location.pathname); } catch (e) { /* the address says it instead */ }
    const x = new URL(location.href); x.searchParams.set('gpu', 'webgl'); x.searchParams.set('go', '1'); location.replace(x.href); return true;      /* (go: the start was pressed once; a phone's or a frame's start button does not ask again) */
  };
  // an error thrown while drawing the first frames (the frame loop has no catch of its own) is taken the same way
  if (typeof window !== 'undefined') window.addEventListener('error', (e) => { if (LR.gpu && LR.gpu.webgpu && (!LR.readyAt || performance.now() - LR.readyAt < 20000)) LR.toWebGL(e.message); });
  // the device: features the engine can use when they are there
  LR.initWebGPU = async (canvas) => {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('no WebGPU adapter');
    // a software adapter (no usable graphics card) is slower than WebGL's own software path: not chosen by default
    if (LR.gpuAuto && adapter.info && adapter.info.isFallbackAdapter) throw new Error('a software WebGPU adapter');
    const want = ['float32-filterable', 'rg11b10ufloat-renderable', 'timestamp-query'].filter((f) => adapter.features.has(f));
    const lim = {}; for (const k of ['maxColorAttachmentBytesPerSample', 'maxTextureDimension2D', 'maxBufferSize', 'maxStorageBufferBindingSize']) if (adapter.limits[k]) lim[k] = adapter.limits[k];
    const device = await adapter.requestDevice({ requiredFeatures: want, requiredLimits: lim });
    // naga: inside the page (a local build), or a file beside it (the site: fetched only here)
    if (!LR.naga.ready) { if (typeof NAGA_WASM !== 'string') throw new Error('no naga in this build');
      let u8; if (/\.wasm$/.test(NAGA_WASM)) { const res = await fetch(NAGA_WASM); if (!res.ok) throw new Error('naga.wasm: ' + res.status); u8 = new Uint8Array(await res.arrayBuffer()); }
      else { const bin = atob(NAGA_WASM); u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); }
      await LR.naga.load(u8); }
    const r = new WGPURenderer(canvas, device, adapter);
    const info = adapter.info || {};
    r.adapterName = [info.vendor, info.architecture, info.description].filter(Boolean).join(' ') || 'WebGPU';
    return r;
  };
  LR.WGPURenderer = WGPURenderer;
}
