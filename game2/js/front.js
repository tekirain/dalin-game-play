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
  /** UR-050（D5）：正式製作人員名錄。姓名與分工依製作人 2026-12-20 提供，順序不變；未確認的授權不標成已取得 */
  const ROLES = [['專案統籌', '莊昆翰、蔣嘉芸'], ['遊戲企劃', '蔣嘉芸'], ['劇情與世界觀設計', '蔣嘉芸'], ['GIS 資料與歷史研究', '蔣嘉芸'], ['遊戲程式開發', '莊昆翰'], ['美術與視覺設計', '莊昆翰、蔣嘉芸'], ['介面與互動設計', '莊昆翰'], ['現地調查與攝影', '莊昆翰、蔣嘉芸']];
  const ST = { ok: ['已確認', 'ok'], wip: ['確認中', 'wip'], tbd: ['待確認', 'tbd'] };
  const src = (h, items) => `<section class="cr-grp"><h3>${h}</h3><dl>${items.map(([n, d, s]) => `<div><dt>${n}${s ? ` <span class="cr-st ${ST[s][1]}">${ST[s][0]}</span>` : ''}</dt><dd>${d}</dd></div>`).join('')}</dl></section>`;
  const CREDITS = `<div class="cr"><div class="cr-tabs" role="tablist" aria-label="製作名錄">
      <button type="button" class="cr-tab" role="tab" data-k="team" aria-selected="true">製作團隊</button><button type="button" class="cr-tab" role="tab" data-k="ai" aria-selected="false" tabindex="-1">AI 輔助製作</button><button type="button" class="cr-tab" role="tab" data-k="src" aria-selected="false" tabindex="-1">素材與授權</button></div>
    <section class="cr-page" data-k="team" role="tabpanel">
      <p class="cr-work">《塵封的財富》<small>大林秘藏事件 — CASE No. 1</small></p>
      <div class="cr-lead"><span>共同製作</span><b>莊昆翰<i>・</i>蔣嘉芸</b></div>
      <dl class="cr-roles">${ROLES.map(([r, n]) => `<div><dt>${r}</dt><dd>${n}</dd></div>`).join('')}</dl>
    </section>
    <section class="cr-page" data-k="ai" role="tabpanel" hidden>
      <p class="cr-lede">本作由上述製作團隊企劃、撰寫與完成；以下 AI 工具為輔助製作工具，不列為製作者。</p>
      ${src('使用的 AI 工具', [['Claude（Anthropic）', '協助程式開發與除錯、自動測試與驗收腳本、企劃與研究文件整理、文字修改建議。內容方向與定稿由製作團隊決定。'], ['ChatGPT（OpenAI）', '協助製作部分美術素材，包含 GIS 工具收藏卡插畫；各素材的製作方式逐項確認中。', 'wip'], ['Codex（OpenAI）', '協助程式與流程審查、開發環境檢查。'], ['Suno', '生成背景音樂；曲風方向與選曲由製作團隊決定。']])}
      ${src('尚待確認', [['漫畫、角色立繪與其他美術素材', '製作方式與來源待製作團隊確認，確認前不推定。', 'tbd']])}
    </section>
    <section class="cr-page" data-k="src" role="tabpanel" hidden>
      ${src('GIS 地圖圖資', [['中央研究院人社中心 GIS 專題中心', '歷史地圖線上圖磚（只在線上瀏覽，不下載保存）', 'wip'], ['內政部國土測繪中心', '現代地圖線上圖磚（只在線上瀏覽，不下載保存）', 'wip']])}
      ${src('歷史文獻與研究', [['糖廠沿革與地名資料', '依公開文獻與網頁整理，遊戲內各筆標示出處與驗證狀態；人物與劇情為虛構。']])}
      ${src('現地照片', [['莊昆翰、蔣嘉芸', '2026 年現地調查拍攝']])}
      ${src('漫畫、角色立繪與遊戲美術', [['開場與結尾漫畫、角色立繪、場景與介面素材', '來源與授權待確認', 'tbd'], ['GIS 工具收藏卡插畫', '以 ChatGPT 協助製作', 'wip']])}
      ${src('字型', [['宇文天穹 ThenKhung', 'SIL Open Font License 1.1（授權文件隨附）', 'ok'], ['Hina Mincho', 'SIL Open Font License 1.1（授權文件隨附）', 'ok'], ['Cormorant Garamond', 'SIL Open Font License 1.1（授權文件隨附）', 'ok'], ['明朝體 Ming A', '使用授權確認中', 'wip'], ['Noto Sans／Serif TC、LXGW WenKai TC、IBM Plex Mono、Old Standard TT', '授權待逐一確認', 'tbd']])}
      ${src('音樂與音效', [['音效', '由遊戲程式即時合成，未使用外部音檔'], ['背景音樂', '製作團隊以 Suno 付費方案生成（5 首）', 'ok']])}
      ${src('其他第三方資源', [['Leaflet', '開源地圖函式庫（BSD 2-Clause，授權文件隨附）', 'ok']])}
    </section></div>`;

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
        const p = paper('設定', `${window.Bgm ? `<div class="set-row"><span>背景音樂</span>${Bgm.control()}</div>` : ''}<label class="op-check"><input type="checkbox" id="op-motion" ${reduced() ? 'checked' : ''}> 減少場景動畫</label>`, []);
        const box = document.querySelector('#op-motion'); const sm = document.querySelector('.op-modal:last-of-type'); if (sm && window.Bgm) Bgm.wire(sm);
        box.onchange = () => { try { localStorage.setItem(MOTION_KEY, box.checked ? 'reduce' : 'full'); } catch (e) {} applyMotion(); };
        return p;
      },
      credits: () => { const P = paper('製作團隊', CREDITS, []); const m = document.querySelector('.op-modal:last-of-type'); if (m) { m.classList.add('cr-modal');
          const tabs = [...m.querySelectorAll('.cr-tab')], pages = [...m.querySelectorAll('.cr-page')];
          const pick = k => { tabs.forEach(t => { const on = t.dataset.k === k; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; }); pages.forEach(pg => { pg.hidden = pg.dataset.k !== k; }); m.querySelector('.op-paper').scrollTop = 0; };
          tabs.forEach((t, i) => { t.onclick = () => pick(t.dataset.k); t.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; pick(n.dataset.k); n.focus(); } }; }); }
        return P; },
      info: () => paper('遊戲背景資訊', '<p>現代的大林，偵探與助手小蘭收到一封褪色的舊信、一張殘缺的手繪圖，和一只帶有三枚黃銅印記的木箱。信上寫的地方，現在似乎已經找不到了。</p><p>委託人五日後來訪。在那之前，要用嘉義大林糖廠的史料與地圖，把這張記憶地圖找回來。</p><p class="fic">人物與劇情為虛構；糖廠歷史、地圖與 GIS 資料取自真實來源，並標示驗證狀態。</p>', [])
    };
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => M[b.dataset.m]().then(() => b.focus()));
    (opt.canResume ? $('#go-cont') : $('#go-new')).focus({ preventScroll: true });
  }

  window.G2Front = { menu, paper, reduced };
})();
