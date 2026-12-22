// machine-wilds · settings — the player's own: how loud the machines, the valley and the music are, how fast the look turns,
// which way is up, how much the camera moves.  Sliders in the menu; kept in the browser.  LR.set.v is what is set now.
{
  const S = (LR.set = { v: { volume: 0.8, music: 1, look: 1, invert: 0, motion: 1 } }), KEY = 'mw-settings';
  const RANGE = { volume: [0, 1], music: [0, 1.5], look: [0.3, 2.5], invert: [0, 1], motion: [0, 1] };
  try { const k = JSON.parse(localStorage.getItem(KEY) || 'null'); if (k) for (const q in S.v) if (Number.isFinite(k[q])) S.v[q] = LR.clamp(k[q], RANGE[q][0], RANGE[q][1]); } catch (e) { /* kept badly, or not kept: as it comes */ }
  if (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches && S.v.motion === 1) S.v.motion = 0.25;
  if (LR.RENDER) Object.assign(S.v, { look: 1, invert: 0, motion: 1 });
  S.apply = () => { if (LR.audio) { LR.audio.setVolume(S.v.volume); LR.audio.mix.music = S.v.music; if (LR.audio.setMusicVolume) LR.audio.setMusicVolume(S.v.music); } };
  S.to = (k, x) => { if (!(k in S.v)) return; S.v[k] = LR.clamp(+x, RANGE[k][0], RANGE[k][1]); S.apply(); try { localStorage.setItem(KEY, JSON.stringify(S.v)); } catch (e) { /* for this visit only */ } };
  LR.on('init', () => { S.apply(); const E = LR.hud && LR.hud.els; if (LR.RENDER || !E || !E.menu) return;
    const st = document.createElement('style'); st.textContent = `#lr-menu .sets{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px 22px;margin:18px 0 0;padding-top:16px;border-top:1px solid rgba(241,237,228,.14)} #lr-menu .sets h4{grid-column:1/-1;margin:0} #lr-menu .sets label{display:grid;grid-template-columns:1fr auto;gap:4px 10px;font-size:12.5px;letter-spacing:.04em} #lr-menu .sets output{color:var(--dim);font-variant-numeric:tabular-nums;font-size:11px} #lr-menu .sets input[type=range]{grid-column:1/-1;width:100%;height:24px;margin:0;accent-color:var(--acc)} #lr-menu .sets label.tick{grid-template-columns:auto 1fr;align-items:center;min-height:34px} #lr-menu .sets input[type=checkbox]{width:18px;height:18px;margin:0;accent-color:var(--acc)}`; document.head.appendChild(st);
    const row = (k, name) => `<label>${name}<output></output><input type="range" data-s="${k}" min="${RANGE[k][0]}" max="${RANGE[k][1]}" step="0.05"></label>`, box = document.createElement('div'); box.className = 'sets';
    box.innerHTML = `<h4>Settings</h4>${row('volume', 'Volume')}${row('music', 'Music volume')}${row('look', 'Look speed')}${row('motion', 'Camera movement')}<label class="tick"><input type="checkbox" data-s="invert">Invert up and down</label>`;
    E.menu.querySelector('.ctl').before(box); const show = () => { for (const i of box.querySelectorAll('[data-s]')) { const v = S.v[i.dataset.s]; if (i.type === 'checkbox') i.checked = !!v; else { i.value = v; i.parentNode.querySelector('output').textContent = Math.round(v * 100) + '%'; } } }; show();
    box.addEventListener('input', (e) => { const i = e.target; S.to(i.dataset.s, i.type === 'checkbox' ? +i.checked : i.value); show(); }); }, 96);
}
