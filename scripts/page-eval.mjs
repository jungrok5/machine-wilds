#!/usr/bin/env node
// Evaluates an expression in the built page after a shot is set, as render.mjs sets it, and prints the result (JSON): to read
// what the engine decided (a pass's defines, a tier, a light's numbers) without guessing from a picture.
//   node scripts/page-eval.mjs <realm-dir> [--shot "cam=0,0,90,24,150;tod=11"] --expr "LR.cloud.mCloud.defines" [--q "q=medium"]
// `LR` is the engine (window.realm.LR); the expression may also be a block that returns a value: "{ const C = LR.cloud; return C.q; }"
import { open, parseShot } from './render.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i > -1 ? args[i + 1] : d; };
const expr = opt('expr', 'LR.gpu.tier'), o = parseShot(opt('shot', 'cam=0,0,0,0'));
const { browser, page } = await open();
try {
  const r = await page.evaluate(([o, expr]) => {
    const LR = window.realm.LR; window.realm.shot(Object.assign({ frames: 1 }, o));
    const body = expr.trim().startsWith('{') ? expr : `return (${expr});`;
    return JSON.stringify(new Function('LR', body)(LR), (k, v) => (v && v.isTexture ? '[texture]' : v), 1);
  }, [o, expr]);
  console.log(r);
} finally { await browser.close(); }
