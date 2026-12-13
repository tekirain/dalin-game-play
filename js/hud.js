/* 共用的畫面角落元件（2026-11-30 電腦版第二輪）：
   ・左上角輕量文字（遊戲名＋第 N 日，只在事務所出現，不能點）
   ・右上角「設置」：所有主要場景共用同一個元件。內容依玩家位置決定，不適用的選項不顯示：
       音量／返回資料室、返回地圖室（近景）／返回事務所（事務所面板）／回主選單（事務所）／結束本次調查或結束重看（活動中）／案件進度（唯讀）／關閉設置
   ・左下角「提示」銘牌與三個小點（A01、A02、A03～A24 共用外觀；三級提示的內容與計數由各玩法自己處理）
   開關設置不會重畫場景、不會重建地圖、不會推進對話；點選單外圍只關閉選單，不會點到場景。
   用法：
     Hud.set({ where, office, menu, progress })   畫面切換時由 ui.js 設定（office＝返回事務所的動作）
     Hud.scene({ label, fn } | null)               SceneKit 開關近景時設定（返回資料室／返回地圖室）
     Hud.exit({ fn, keep, now, replay, when } | null)  活動中可結束的時候由 ui.js／玩法設定
     Hud.title(day)                                左上角的第 N 日
     Hud.hint(id, used) / Hud.dots(btn, used)      提示銘牌 */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let base = {}, scn = null, ex = null, open = false, confirming = false, lastFocus = null;
  const $ = s => document.querySelector(s);

  function mount() {
    if ($('#set-btn')) return;
    document.body.insertAdjacentHTML('beforeend', `<div class="hud-title" id="hud-title" aria-hidden="true"></div>
      <button type="button" class="hud-set" id="set-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="set-menu">設置</button>
      <div class="set-catch" id="set-catch" hidden></div>
      <div class="set-menu" id="set-menu" role="dialog" aria-label="設置" hidden></div>
      <div class="set-confirm" id="set-confirm" hidden><div class="set-cf" role="alertdialog" aria-labelledby="set-cf-t" aria-describedby="set-cf-d"></div></div>`);
    $('#set-btn').addEventListener('click', e => { e.stopPropagation(); open ? close() : show(); });
    // 選單外圍：按下時不傳給場景；放開（click）才關閉，避免關掉後同一下點擊落到場景物件上
    $('#set-catch').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); });
    $('#set-catch').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); close(); });
    $('#set-confirm').addEventListener('pointerdown', e => { if (e.target.id === 'set-confirm') { e.preventDefault(); e.stopPropagation(); } });
    // Esc：先關確認框（等於「繼續調查」），再關選單。捕捉階段處理，不會傳給對話或場景
    document.addEventListener('keydown', e => {
      if (!open && !confirming) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (confirming) cancel(); else close(); }
    }, true);
  }
  function title(day) { const t = $('#hud-title'); if (t) t.innerHTML = day ? `<b>塵封的財富</b><span>第<i>${esc(day)}</i>日</span>` : ''; }

  // ---------- 目前位置與可用選項 ----------
  function set(o) { base = Object.assign({}, o || {}); scn = null; if (open) render(); }
  function scene(o) { scn = o || null; if (open) render(); }
  function exit(o) { ex = o || null; if (open) render(); }
  const canExit = () => !!(ex && (!ex.when || ex.when()));
  function where() { return [base.where || '', scn && scn.label ? scn.label : ''].filter(Boolean).join('・'); }

  function render() {
    const m = $('#set-menu'), S = window.Engine && Engine.S;
    const move = [];
    if (scn && scn.back) move.push(`<button type="button" class="set-it" data-k="scene">${esc(scn.back)}</button>`);
    if (base.office) move.push(`<button type="button" class="set-it" data-k="office">返回事務所</button>`);
    if (base.menu) move.push(`<button type="button" class="set-it" data-k="menu">回主選單<small>進度已自動存檔</small></button>`);
    const end = canExit() ? `<button type="button" class="set-it end" data-k="exit">${ex.replay ? '結束重看' : '結束本次調查'}</button>` : '';
    let prog = '';
    if (base.progress && S && window.Engine) {
      const D = Engine.D, rows = [['事件', `${S.done.length}／${D.acts.length}`], ['證據', `${S.clues.length}／10`], ['推理', `${S.deds.length}／${D.deds.deductions.length}`], ['目錄', `${S.catalog.length}`], ['道具', `${S.items.length}／${D.items.length}`], ['機關', `${Engine.solvedCount()}／3`]];
      prog = `<section class="set-g set-prog" aria-label="案件進度"><p class="set-sub">案件進度</p><dl>${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>`;
    }
    m.innerHTML = `<h2>設置</h2>${where() ? `<p class="set-where">${esc(where())}</p>` : ''}
      <section class="set-g set-vol"><span class="set-lab">音量</span>${window.Sfx ? Sfx.control({ text: true }) : ''}</section>
      ${move.length ? `<section class="set-g">${move.join('')}</section>` : ''}
      ${end ? `<section class="set-g">${end}</section>` : ''}${prog}
      <button type="button" class="set-close" data-k="close">關閉設置</button>`;
    if (window.Sfx) Sfx.wire(m);
    m.querySelectorAll('[data-k]').forEach(b => b.onclick = e => { e.stopPropagation(); act(b.dataset.k); });
  }
  function show() {
    if (open) return;
    open = true; lastFocus = document.activeElement;
    render();
    $('#set-menu').hidden = false; $('#set-catch').hidden = false;
    $('#set-btn').setAttribute('aria-expanded', 'true'); document.body.classList.add('set-open');
    const f = $('#set-menu').querySelector('button, input'); if (f) f.focus({ preventScroll: true });
  }
  function close(keepFocus) {
    if (!open) return;
    open = false;
    $('#set-menu').hidden = true; $('#set-catch').hidden = true; $('#set-menu').innerHTML = '';
    $('#set-btn').setAttribute('aria-expanded', 'false'); document.body.classList.remove('set-open');
    if (!keepFocus) { const b = $('#set-btn'); if (b && b.offsetParent !== null) b.focus({ preventScroll: true }); }
  }
  function act(k) {
    if (k === 'close') return close();
    if (k === 'scene') { const f = scn && scn.fn; close(true); if (f) f(); return; }
    if (k === 'office') { const f = base.office; close(true); if (f) f(); return; }
    if (k === 'menu') { const f = base.menu; close(true); if (typeof f === 'function') f(); return; }
    if (k === 'exit') {
      if (!canExit()) return close();
      const x = ex;
      if (x.now || x.replay) { close(true); x.fn(); return; }   // 收尾動畫中（等於完成）、重看：不用確認
      close(true); ask(x);
    }
  }
  // ---------- 「結束本次調查」確認框：預設聚焦在「繼續調查」 ----------
  function ask(x) {
    const box = $('#set-confirm'), cf = box.querySelector('.set-cf');
    cf.innerHTML = `<h3 id="set-cf-t">結束本次調查？</h3><p id="set-cf-d">${x.keep ? '這個行程會算結束。進度會保留，之後排入可以接著做。' : '這個行程會算結束，畫面上的操作不會保留。之後可以再排入。'}</p>
      <div class="set-cf-b"><button type="button" class="set-yes" id="set-yes">結束調查</button><button type="button" class="set-no" id="set-no">繼續調查</button></div>`;
    box.hidden = false; confirming = true; document.body.classList.add('set-open');
    cf.querySelector('#set-no').focus({ preventScroll: true });
    cf.querySelector('#set-no').onclick = e => { e.stopPropagation(); cancel(); };
    cf.querySelector('#set-yes').onclick = e => {
      e.stopPropagation();
      box.hidden = true; confirming = false; document.body.classList.remove('set-open'); cf.innerHTML = '';
      if (ex === x && canExit()) x.fn();   // 確認期間活動已經自己結束：不再重複結束
    };
  }
  function cancel() {
    const box = $('#set-confirm'); box.hidden = true; box.querySelector('.set-cf').innerHTML = '';
    confirming = false; document.body.classList.remove('set-open');
    const b = $('#set-btn'); if (b) b.focus({ preventScroll: true });
  }
  /** 換畫面（回主選單、讀檔）：收起選單與確認框 */
  function reset() { if (open) close(true); if (confirming) { const box = $('#set-confirm'); box.hidden = true; confirming = false; document.body.classList.remove('set-open'); } }

  // ---------- 左下角「提示」 ----------
  const dotsHTML = n => [0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  function hint(id, used) { const n = Math.min(used || 0, 3); return `<button type="button" class="hud-hint" id="${id}" aria-label="提示，已用 ${n}／3">提示<span class="dots" aria-hidden="true">${dotsHTML(n)}</span></button>`; }
  function dots(btn, used) { if (!btn) return; const n = Math.min(used || 0, 3); const d = btn.querySelector('.dots'); if (d) d.innerHTML = dotsHTML(n); btn.setAttribute('aria-label', `提示，已用 ${n}／3`); }

  window.Hud = { mount, title, set, scene, exit, close, reset, hint, dots, get open() { return open || confirming; }, get state() { return { base, scn, ex: ex && Object.assign({}, ex), can: canExit() }; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
