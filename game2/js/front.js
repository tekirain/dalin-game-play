/* 黃昏事務所 2.0｜主選單（移植自舊版 js/opening.js 的 menu() 與 paper()，畫面與樣式沿用 ../css/opening.css）。
   只負責畫面；存檔與進度由 game.js（dalin2-save）決定。不讀寫舊版存檔，也不讀寫舊版的動畫設定 dalin-motion。
   開場漫畫與書桌委託信屬序章演出，R4 實作（相容性盤點見 game2/README.md）。 */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MOTION_KEY = 'dalin2-motion';   // 2.0 自己的裝置偏好，不是遊戲進度
  const reduced = () => { try { if (localStorage.getItem(MOTION_KEY) === 'reduce') return true; } catch (e) {} return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  const applyMotion = () => { const r = reduced(); document.documentElement.style.setProperty('--motion', r ? 0 : 1); document.documentElement.dataset.motion = r ? 'reduce' : 'full'; };
  applyMotion();
  const ART = '../assets/';

  // 小型紙張對話框（同舊版 paper()）
  function paper(title, html, buttons) {
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'op-modal'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title);
      d.innerHTML = `<div class="op-paper"><button type="button" class="op-x" aria-label="關閉">×</button><div class="paper-kicker">大林糖廠事件　／　CASE No. 1</div><h2>${esc(title)}</h2><div class="op-body">${html}</div>
        ${buttons && buttons.length ? `<div class="op-btns">${buttons.map((b, i) => `<button type="button" class="ornate${b.ghost ? ' ghost' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>` : ''}</div>`;
      document.body.appendChild(d);
      const done = v => { d.remove(); document.removeEventListener('keydown', key); res(v); };
      const key = e => { if (e.key === 'Escape') done(null); };
      document.addEventListener('keydown', key);
      d.querySelector('.op-x').onclick = () => done(null);
      d.onclick = e => { if (e.target === d) done(null); };
      d.querySelectorAll('[data-i]').forEach(b => b.onclick = () => done(+b.dataset.i));
      (d.querySelector('[data-i]') || d.querySelector('.op-x')).focus();
    });
  }

  /** opt: { app, canResume, notice, dev, onNew, onCont }
      onNew 回傳 false 代表不能開新進度（例如較新版本存檔），不會跳出覆寫確認。 */
  function menu(opt) {
    document.body.classList.add('at-menu');
    opt.app.innerHTML = `<section class="front" aria-labelledby="menu-title">
      <div class="front-bg" aria-hidden="true"><img src="art/scenes/OFFICE-1.webp" alt=""></div>
      <div class="front-in">
        <header class="front-title"><div class="case"><i></i>大林糖廠事件<i></i></div><h1 id="menu-title">塵封的財富</h1><div class="issue">CASE No. 1</div></header>
        <nav class="front-menu" aria-label="遊戲選單">
          <button type="button" class="ornate main" id="go-new">開始遊戲</button>
          <button type="button" class="ornate" id="go-cont" ${opt.canResume ? '' : 'disabled'}>繼續遊戲</button>
          <button type="button" class="sub" data-m="settings">設定</button>
          <button type="button" class="sub" data-m="credits">製作團隊</button>
          <button type="button" class="sub" data-m="info">遊戲背景資訊</button>
        </nav>
        ${window.G2_SITE && window.G2_SITE.playtest ? '<p class="front-playtest" role="note"><b>《黃昏事務所 2.0》開發中試玩版</b><span>部分場景、功能及研究資料仍在製作中，目前可遊玩到第四日，尚非完整的五日劇情。</span></p>' : ''}
        ${opt.notice ? `<p class="front-notice" role="alert">${esc(opt.notice)}</p>` : ''}
      </div>${opt.dev ? '<span class="front-dev">開發者模式（測試存檔）</span>' : ''}</section>`;
    const leave = () => document.body.classList.remove('at-menu');
    $('#go-cont').onclick = () => { if (!opt.canResume) return; leave(); opt.onCont(); };
    $('#go-new').onclick = async () => {
      if (opt.blockNew) { await paper('無法開始新遊戲', `<p>${esc(opt.blockNew)}</p>`, []); $('#go-new').focus(); return; }
      if (opt.canResume) {
        const k = await paper('開始新遊戲', '<p>開始後會清除目前的調查進度，重新接受委託。</p>', [{ label: '確認開始' }, { label: '取消', ghost: true }]);
        if (k !== 0) { $('#go-new').focus(); return; }
      }
      leave(); opt.onNew();
    };
    const M = {
      settings: () => {
        const p = paper('設定', `<label class="op-check"><input type="checkbox" id="op-motion" ${reduced() ? 'checked' : ''}> 減少場景動畫</label>`, []);
        const box = document.querySelector('#op-motion');
        box.onchange = () => { try { localStorage.setItem(MOTION_KEY, box.checked ? 'reduce' : 'full'); } catch (e) {} applyMotion(); };
        return p;
      },
      credits: () => paper('製作團隊', '<p>企劃、劇情、史料與 GIS 圖資：專案團隊</p><p>漫畫、角色立繪與介面素材：專案提供的美術素材</p><p>GIS 工具收藏卡插畫：專案以 ChatGPT 製作</p><p>線上地圖圖磚：中央研究院人社中心 GIS 專題中心、內政部國土測繪中心（只在線上瀏覽，不下載保存；使用授權確認中）</p><p>現地照片：專案團隊 2026 年拍攝</p><p>字型：宇文天穹（SIL Open Font License 1.1）、明朝體 Ming A（使用授權確認中）</p>', []),
      info: () => paper('遊戲背景資訊', '<p>現代的大林，偵探與助手小蘭收到一封褪色的舊信、一張殘缺的手繪圖，和一只帶有三枚黃銅印記的木箱。信上寫的地方，現在似乎已經找不到了。</p><p>委託人五日後來訪。在那之前，要用嘉義大林糖廠的史料與地圖，把這張記憶地圖找回來。</p><p class="fic">人物與劇情為虛構；糖廠歷史、地圖與 GIS 資料取自真實來源，並標示驗證狀態。</p>', [])
    };
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => M[b.dataset.m]().then(() => b.focus()));
    (opt.canResume ? $('#go-cont') : $('#go-new')).focus({ preventScroll: true });
  }

  window.G2Front = { menu, paper, reduced };
})();
