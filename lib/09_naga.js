// machine-wilds · 09_naga — naga (the wgpu project's shader translator, vendor/naga.wasm) in the page: Vulkan-style GLSL
// from 09_wgsl → WGSL.  LR.naga.load(bytes) once; then LR.naga.wgsl(glsl, 'vert' | 'frag' | 'comp') returns WGSL or throws
// naga's message.
(() => {
  const E = typeof LR !== 'undefined' ? LR : (globalThis.LR = globalThis.LR || {});      // the engine's LR in the page; a fresh one in node
  let X = null; const enc = new TextEncoder(), dec = new TextDecoder();
  const load = async (bytes) => { const { instance } = await WebAssembly.instantiate(bytes, {}); X = instance.exports; return X; };
  const wgsl = (src, stage) => {
    if (!X) throw new Error('naga is not loaded');
    const b = enc.encode(src), p = X.alloc(b.length);
    new Uint8Array(X.memory.buffer, p, b.length).set(b);
    const ok = X.translate(p, b.length, stage === 'vert' ? 0 : stage === 'frag' ? 1 : 2);
    X.dealloc(p, b.length);
    const out = dec.decode(new Uint8Array(X.memory.buffer, X.result_ptr(), X.result_len()).slice());
    if (!ok) throw new Error(out);
    // GLSL lets a texture be sampled with implicit derivatives inside branches that differ per pixel; so does WGSL, once told
    return stage === 'frag' ? 'diagnostic(off, derivative_uniformity);\n' + out : out;
  };
  E.naga = { load, wgsl, get ready() { return !!X; } };
  if (typeof module !== 'undefined') module.exports = E.naga;
})();
