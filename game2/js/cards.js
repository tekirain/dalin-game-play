/* 黃昏事務所 2.0｜工具收藏卡元件（由 prototypes/cards/cards.js 改寫：成果改讀證據，不再使用示意數字）
   狀態：locked（未取得）／owned（已取得）／used（首次成功使用後：揭曉術語、「已使用」印、可翻面）。 */
/** UR-044 D2：重畫畫面時保留玩家的閱讀位置。記下畫面上所有已捲動的容器（含外勤等掛在 body 的圖層）（依 id／class 路徑找回），重畫後還原。 */
window.G2KeepScroll = function (fn) {
  const path = el => { const a = []; for (let n = el; n && n !== document.body; n = n.parentElement) { a.unshift(n.id ? '#' + n.id : n.tagName.toLowerCase() + (n.classList[0] ? '.' + n.classList[0] : '')); if (n.id) break; } return a.join('>'); };
  const keep = [...document.querySelectorAll('body *')].filter(n => n.scrollTop > 0 || n.scrollLeft > 0).map(n => [path(n), n.scrollTop, n.scrollLeft]), wy = window.scrollY;
  const r = fn();
  const put = () => { keep.forEach(([p, t, l]) => { let n = null; try { n = document.querySelector(p); } catch (e) { } if (n) { n.scrollTop = t; n.scrollLeft = l; } }); if (wy) window.scrollTo(0, wy); };
  put(); requestAnimationFrame(put);
  return r;
};

(function () {
  'use strict';
  const EV = window.G2Evidence, ART = 'art/tools/';
  const corners = '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>';
  const stateOf = (S, t) => S.tools[t.id].firstUse ? 'used' : S.tools[t.id].got ? 'owned' : 'locked';
  const DAYL = d => window.G2State.DAYS[d] ? window.G2State.DAYS[d].label : '';

  /** 背面「調查成果」：讀證據 t.ev 的 result.card（各日關卡提供 rows）；沒有就顯示「完成調查後記錄」 */
  /** 主要證據還沒有、或只是暫代時，改讀玩家實際做過的後續成果（t.alt，例如第四日用透視鏡、描圖筆的成果） */
  function evKey(S, t) { const R = S.evidence.results, p = R[t.ev]; if (t.alt && R[t.alt] && !R[t.alt].stub && (!p || p.stub)) return t.alt; return t.ev; }
  /** R2.1：學習文案跟著「實際顯示的成果」走（例如第四日用透視鏡做的是影像判讀，不是地理配準），不拿暫代關卡的內容充當玩家學過的東西 */
  function lesson(S, t) {
    let k = evKey(S, t);
    if (t.altUntilDay && k === t.ev && !S.evidence.results[t.ev] && t.lessons && t.lessons[t.alt] && (S.day || 0) <= t.altUntilDay) k = t.alt;   // UR-044：還在第三日、主要用法還沒學到時，說明跟著當天實際的用法
    const L = t.lessons && t.lessons[k];
    if (!L && t.partial && t.partial.when(S)) { const P = t.partial; return { ev: k, focus: P.focus, learn: P.learn, tip: P.tip, review: P.review || t.use.replace(/。$/, '') }; }
    return { ev: k, focus: L ? L.focus : '', learn: L ? L.learn : t.learn, tip: L ? L.tip : t.tip, review: L ? L.review : t.use.replace(/。$/, '') };
  }
  function result(S, t) {
    const k = evKey(S, t), r = S.evidence.results[k];
    if (!r) return '<div class="res"><div class="cap"><span>完成調查後記錄</span></div></div>';
    const st = EV.status(S, k), badge = st === '有效' ? '' : `<span class="tag warn">${st === '待確認' ? '待重新確認' : '需要重新計算'}</span>`;
    const rows = r.result && r.result.card && Array.isArray(r.result.card.rows) ? r.result.card.rows : [['紀錄', '已完成']];
    return `<div class="res"><div class="cap"><span>${EV.NODES[k].name}</span>${r.test ? '<span class="tag">測試資料</span>' : ''}${r.stub ? '<span class="tag tmp">暫代</span>' : ''}${badge}</div>${rows.map(([k, v]) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;
  }
  function envelope() { return `<div class="face envelope" role="img" aria-label="未開封的信"><div class="lbl"><b>未開封</b><span>調查進行到某個時候送達</span></div></div>`; }
  function front(S, t, used) {
    const g = S.tools[t.id].got;
    return `<div class="face front">${corners}<div class="no">${t.id} ／ 09</div>
      <div class="art"><img src="${ART}${t.id}.webp" alt="${t.name}" decoding="async"${t.art ? ` style="transform:rotate(${t.art.rotate || 0}deg) scale(${t.art.scale || 1})"` : ''}></div>
      <p class="name">${t.name}</p>
      ${used ? `<div class="plaque"><b>${t.term}</b>${t.sub ? `<small>${t.sub}</small>` : ''}</div>` : '<div class="plaque hidden"><b>正式名稱：首次成功使用後揭曉</b></div>'}
      <p class="use">${t.use}</p>
      <div class="foot"><span>${g ? DAYL(g.day) + '取得' : ''}</span><span>${used ? '可翻面 ↻' : ''}</span></div>
      ${used ? '<div class="stamp">已使用</div>' : ''}</div>`;
  }
  function back(S, t) {
    return `<div class="face back">${corners}<div class="no">${t.id} ／ 09　${t.name}</div>
      <div class="bk-body"><h3>調查成果</h3>${result(S, t)}<h3>偵探學會了</h3>${(L => `${L.focus ? `<p class="focus">這次練習：${L.focus}</p>` : ''}<p>${L.learn}</p><h3>偵探小提醒</h3><p>${L.tip}</p>`)(lesson(S, t))}</div>
      <div class="foot bk-foot"><span>${t.term}</span></div></div>`;
  }
  /** 完整卡片 */
  function html(S, t, opt = {}) {
    const st = opt.state || stateOf(S, t), used = st === 'used';
    return `<div class="slot"><div class="card${opt.flip ? ' flip' : ''}" id="card-${t.id}" data-state="${st}" role="group" aria-label="${st === 'locked' ? '未開封的信' : t.name}">
      <div class="inner">${st === 'locked' ? envelope() : front(S, t, used)}${used ? back(S, t) : ''}</div></div>
      ${used ? `<button type="button" data-flip="${t.id}">翻面</button>` : ''}</div>`;
  }
  /** 圖鑑縮覽 */
  function thumb(S, t) {
    const st = stateOf(S, t);
    if (st === 'locked') return `<button type="button" class="thumb locked" disabled aria-label="未開封"><span class="env"></span><span>未開封</span></button>`;
    return `<button type="button" class="thumb ${st}" data-card="${t.id}" aria-label="${t.name}"><img src="${ART}${t.id}.webp" alt=""${t.art ? ` style="transform:rotate(${t.art.rotate}deg)"` : ''}><span>${t.name}</span>${st === 'used' ? '<i class="mini-stamp">已使用</i>' : ''}</button>`;
  }
  function bind(root) { root.querySelectorAll('[data-flip]').forEach(b => b.onclick = () => root.querySelector('#card-' + b.dataset.flip).classList.toggle('flip')); }
  window.G2Cards = { html, thumb, bind, stateOf, lesson, evKey };
})();
