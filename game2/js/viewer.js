/* 黃昏事務所 2.0｜R2.5 共用物件檢視（G2View）
   點場景物件 → 放大查看：道具圖片（插畫不含文字）＋程式疊加的正式文字＋依物件需要的操作（閱讀、翻面、開封、收錄、分類…）。
   關閉後焦點回到原本按下的物件。圖層 .ov-layer（1700）在 HUD（1500）、行程簿（1600）之上、對話框之下由呼叫端避免同時出現。
   不做拖曳引擎、不做複雜動畫；動畫時間乘 --motion（減少動畫時為 0）。 */
(function (root) {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sfx = n => root.Sfx && root.Sfx.play(n);
  let cur = null;
  /** o：{ kicker, title, img, alt, zoom:{x,y,s}（照片局部放大，%）, label（疊在圖片上的程式文字 html）, html（說明 html，可含 <b>）,
        back（翻面後的 html；有就出現「翻面」）, doc（G2Doc.html 產生的文件卡，可放大閱讀）, kind（'photo'｜'paper'｜'prop'）, note, actions:[{ id, label, primary, keep, fn(api) }] }
      回傳 Promise，關閉時完成並帶回最後按下的 action id（或 null）。fn 可回傳 false 讓視窗保持開啟。 */
  function open(o) {
    close();
    const from = document.activeElement;
    const el = document.createElement('div'); el.className = 'ov-layer'; el.id = 'ov'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.title || '物件');
    const z = o.zoom ? `style="--zx:${o.zoom.x}%;--zy:${o.zoom.y}%;--zs:${o.zoom.s}"` : '';
    el.innerHTML = `<div class="ov-veil"></div><div class="ov-box ov-k-${o.kind || 'prop'} ${o.img || o.paper || o.doc ? '' : 'ov-noart'}">
      <button type="button" class="ov-x" id="ov-x" aria-label="關閉，回到原處">×</button>
      <div class="ov-art ${o.zoom ? 'zoom' : ''}">${o.img ? `<div class="ov-pic" ${z}><div class="pz-in"><img src="${esc(o.img)}" alt="${esc(o.alt || '')}" draggable="false">${o.label ? `<div class="ov-label">${o.label}</div>` : ''}</div></div>` : ''}
        ${o.paper ? `<div class="ov-paper">${o.paper}</div>` : ''}${o.doc ? `<div class="ov-docwrap">${o.doc}</div>` : ''}</div>
      <div class="ov-text">${o.kicker ? `<p class="ov-kick">${o.kicker}</p>` : ''}${o.title ? `<h2>${esc(o.title)}</h2>` : ''}
        <div class="ov-front">${o.html || ''}</div>${o.back ? `<div class="ov-back" hidden>${o.back}</div>` : ''}
        ${o.note ? `<p class="ov-note">${o.note}</p>` : ''}
        <div class="ov-row">${o.back ? '<button type="button" class="ghost" id="ov-flip">翻面</button>' : ''}${(o.actions || []).map(a => `<button type="button" class="${a.primary ? 'primary' : 'ghost'}" id="ov-act-${a.id}" data-act="${a.id}">${a.label}</button>`).join('')}</div></div></div>`;
    document.body.appendChild(el); sfx('paper');
    // UR-002／005：一般圖片與證物完整顯示、不給縮放按鈕。只有指定了「細看處」（o.zoom）的照片可以放大：起始就停在細看處，
    // 點一下在「細看處」與「整張」之間切換；放大時可拖曳、滾輪微調（G2Pan 手勢，沒有控制列）
    let pz = null; const pic = el.querySelector('.ov-pic');
    if (pic && root.G2Pan && o.zoom) { const zm = o.zoom, start = { s: zm.s, cx: zm.x / 100 + (0.5 - zm.x / 100) / zm.s, cy: zm.y / 100 + (0.5 - zm.y / 100) / zm.s };
      pz = root.G2Pan.attach(pic, pic.querySelector('.pz-in'), { start }); pic.classList.add('ov-detail'); pic.title = '點一下：細看處／整張';
      // 用 pointerup 判斷「點一下」（短、幾乎沒移動）：觸控拖曳之後 Chrome 不一定再送 click
      let p0 = null; pic.addEventListener('pointerdown', e => { p0 = { x: e.clientX, y: e.clientY, t: performance.now() }; });
      pic.addEventListener('pointerup', e => { if (!p0 || Math.hypot(e.clientX - p0.x, e.clientY - p0.y) > 6 || performance.now() - p0.t > 500) { p0 = null; return; } p0 = null;
        if (pz.view().s > 1) pz.reset(); else pz.set(start.s, start.cx, start.cy); }); } if (root.G2Doc) root.G2Doc.bind(el); if (o.bind) o.bind(el);   // R3.1：內文裡的互動按鈕（例如索引卡查詢）
    requestAnimationFrame(() => el.classList.add('on'));
    return new Promise(res => {
      const api = { el, set: html => { el.querySelector('.ov-front').innerHTML = html; }, close: id => done(id) };
      let last = null;
      const done = id => { if (!cur || cur.el !== el) return; cur = null; if (pz) pz.destroy(); el.remove(); document.removeEventListener('keydown', key, true); if (from && from.focus && document.body.contains(from)) from.focus({ preventScroll: true }); res(id == null ? last : id); };
      const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
      cur = { el, done };
      document.addEventListener('keydown', key, true);
      el.querySelector('#ov-x').onclick = () => done(null);
      const t0 = Date.now(); el.querySelector('.ov-veil').onclick = () => { if (Date.now() - t0 > 400) done(null); };   // 觸控的延遲點擊不會關掉剛接著打開的下一個視窗
      const fl = el.querySelector('#ov-flip'); if (fl) fl.onclick = () => { const b = el.querySelector('.ov-back'), f = el.querySelector('.ov-front'); const toBack = b.hidden; b.hidden = !toBack; f.hidden = toBack;
        if (o.backImg) { const im = el.querySelector('.ov-pic img'), lb = el.querySelector('.ov-label'); im.src = toBack ? o.backImg : o.img; im.alt = toBack ? (o.backAlt || '') : (o.alt || ''); if (lb) lb.innerHTML = toBack ? (o.backLabel || '') : (o.label || ''); if (pz) pz.reset(false); }   // 翻面時實際換背面圖，翻回恢復
        if (toBack && o.onFlip) o.onFlip(); el.querySelector('.ov-box').classList.toggle('flipped', toBack); fl.textContent = toBack ? '翻回正面' : '翻面'; sfx('card'); };
      (o.actions || []).forEach(a => { el.querySelector('#ov-act-' + a.id).onclick = async () => { last = a.id; const r = a.fn ? await a.fn(api) : undefined; if (r !== false && !a.keep) done(a.id); }; });
      const first = el.querySelector('.ov-row .primary') || el.querySelector('#ov-x'); first.focus({ preventScroll: true });
    });
  }
  function close() { if (cur) cur.done(null); }
  root.G2View = { open, close, active: () => !!cur };
})(typeof window !== 'undefined' ? window : globalThis);
