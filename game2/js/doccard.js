/* 黃昏事務所 2.0｜PR-15 共用文件卡（G2Doc）
   三種空白版型（PR-15A 歷史剪報、PR-15B 官方公文、PR-15C 地籍通知）只當紙張；所有文字由 HTML 疊加在版型的空白欄位上，
   不使用插畫上的任何裝飾文字（不是史料）。欄位位置＝原圖 1086×1448 上量得的空白區，換成百分比；字級用容器寬度單位（cqw），
   卡片縮放時文字與欄位一起縮放。可「放大閱讀」（全螢幕閱讀層，Esc／點背景／× 關閉）。
   用法：G2Doc.html({ type:'news'|'gov'|'land', ...欄位 }) → HTML 字串；G2Doc.bind(根元素) 接上放大閱讀按鈕。 */
(function (root) {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const IMG = { news: 'art/props/PR-15A.webp', gov: 'art/props/PR-15B.webp', land: 'art/props/PR-15C.webp' };
  const NAME = { news: '剪報', gov: '公文', land: '地籍通知' };
  // [left, top, width, height]（%），依原圖量測
  const BOX = {
    gov: { no: [18.4, 14.6, 21.6, 3.1], y: [70.0, 14.6, 4.8, 3.1], m: [76.9, 14.6, 4.9, 3.1], d: [84.0, 14.6, 4.9, 3.1],
      subject: [20.7, 21.9, 70.0, 4.2], body: [12.9, 32.0, 77.8, 43.3], a: [16.1, 84.6, 17.8, 3.2], b: [45.1, 84.6, 17.5, 3.2], c: [73.2, 84.6, 18.0, 3.2] },
    land: { title: [26.7, 10.4, 47.0, 6.2], no: [17.5, 22.1, 17.7, 2.9], y: [65.2, 22.1, 5.7, 2.9], m: [74.4, 22.1, 5.3, 2.9], d: [83.1, 22.1, 5.5, 2.9],
      lot: [29.9, 27.5, 61.6, 4.3], use: [29.9, 31.9, 61.6, 4.4], area: [29.9, 36.5, 61.6, 4.4], loc: [29.9, 41.2, 61.6, 5.1],
      body: [12.4, 53.1, 75.5, 21.2], a: [17.0, 83.0, 18.4, 3.9], b: [45.1, 83.0, 18.0, 3.9], c: [72.7, 83.0, 18.9, 3.9] },
    news: { mast: [23.2, 7.7, 53.0, 6.7], date: [32.2, 17.2, 36.4, 2.6], head: [7.2, 22.6, 85.7, 11.5], photo: [5.6, 36.8, 48.2, 23.9],
      body: [57.8, 36.6, 35.8, 23.2], body2: [5.6, 63.7, 87.9, 30.0], box: [67.0, 81.2, 26.8, 12.0] },
  };
  const f = (type, k, html, cls) => { const b = BOX[type][k]; return html == null || html === '' ? '' : `<div class="df df-${k} ${cls || ''}" style="left:${b[0]}%;top:${b[1]}%;width:${b[2]}%;height:${b[3]}%">${html}</div>`; };
  const date = (type, d) => d ? ['y', 'm', 'd'].map(k => f(type, k, esc(d[k]))).join('') : '';
  /** o：{ type, label（無障礙名稱）, no, date:{y,m,d}, subject, body, sign:{a,b,c}, title, rows:{lot,use,area,loc}, mast, dateText, head, photo, box, stamp } */
  function html(o) {
    const t = o.type, P = s => esc(s).replace(/\n/g, '<br>');
    let h = '';
    if (t === 'gov') h = f(t, 'no', esc(o.no)) + date(t, o.date) + f(t, 'subject', esc(o.subject)) + f(t, 'body', P(o.body)) + (o.sign ? f(t, 'a', esc(o.sign.a)) + f(t, 'b', esc(o.sign.b)) + f(t, 'c', esc(o.sign.c)) : '');
    if (t === 'land') h = f(t, 'title', esc(o.title)) + f(t, 'no', esc(o.no)) + date(t, o.date) + (o.rows ? ['lot', 'use', 'area', 'loc'].map(k => f(t, k, esc(o.rows[k]))).join('') : '') + f(t, 'body', P(o.body))
      + (o.sign ? f(t, 'a', esc(o.sign.a)) + f(t, 'b', esc(o.sign.b)) + f(t, 'c', esc(o.sign.c)) : '');
    if (t === 'news') h = f(t, 'mast', esc(o.mast)) + f(t, 'date', esc(o.dateText)) + f(t, 'head', esc(o.head)) + f(t, 'photo', esc(o.photo), 'faint') + f(t, 'body', P(o.body)) + f(t, 'body2', o.body2 ? P(o.body2) : '') + f(t, 'box', esc(o.box));
    const label = o.label || NAME[t];
    return `<div class="doc doc-${t}" role="group" aria-label="${esc(label)}"><img class="doc-bg" src="${IMG[t]}" alt="" aria-hidden="true" draggable="false">${h}
      ${o.stamp ? `<span class="doc-stamp">${esc(o.stamp)}</span>` : ''}<button type="button" class="doc-zoom" aria-label="放大閱讀：${esc(label)}">放大閱讀</button></div>`;
  }
  /** 放大閱讀：複製卡片到全螢幕閱讀層 */
  function zoom(card) {
    if (document.getElementById('doc-read')) return;
    const from = document.activeElement;
    const el = document.createElement('div'); el.className = 'doc-read'; el.id = 'doc-read'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '放大閱讀');
    const c = card.cloneNode(true); c.querySelector('.doc-zoom').remove();
    el.innerHTML = '<div class="doc-read-veil"></div><button type="button" class="doc-read-x" aria-label="關閉放大閱讀">×</button>'; el.appendChild(c);
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    const done = () => { el.remove(); window.removeEventListener('keydown', key, true); if (from && from.focus && document.body.contains(from)) from.focus({ preventScroll: true }); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); } };
    window.addEventListener('keydown', key, true);   // window 捕獲先於 document：Esc 只關閱讀層，不連物件檢視一起關
    el.querySelector('.doc-read-veil').onclick = done; el.querySelector('.doc-read-x').onclick = done; c.onclick = done;
    el.querySelector('.doc-read-x').focus({ preventScroll: true });
  }
  function bind(rootEl) { (rootEl || document).querySelectorAll('.doc .doc-zoom').forEach(b => b.onclick = e => { e.stopPropagation(); zoom(b.closest('.doc')); }); }
  root.G2Doc = { html, bind, zoom, BOX, IMG };
})(typeof window !== 'undefined' ? window : globalThis);
