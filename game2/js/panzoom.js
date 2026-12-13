/* 黃昏事務所 2.0｜R3.1-05 共用平移縮放（G2Pan）
   用法：const pz = G2Pan.attach(frame, inner, { max: 4, start: { s, cx, cy } })
     frame：裁切框（overflow:hidden）；inner：要放大的內容（圖片或「圖片＋疊字」的包裝），左上角對齊框。
   狀態用「縮放倍率 s（1＝全圖）＋可見範圍中心 cx、cy（0～1，以內容寬高為單位）」表示，與螢幕尺寸無關；
   5A 底片工作台可直接重用同一組座標與控制（set／zoomBy／reset／view／onchange）。
   操作：滑鼠拖曳、單指拖曳平移（不需捏合）；滾輪縮放；按鈕由呼叫端放在框外（不蓋住關閉鈕）。
   s＝1 時不攔截觸控捲動（touch-action: pan-y），放大後才攔截，避免手機整頁卡住。 */
(function (root) {
  'use strict';
  function attach(frame, inner, o = {}) {
    const max = o.max || 4, min = 1, ls = [];
    let s = 1, tx = 0, ty = 0, drag = null;
    const W = () => frame.clientWidth, H = () => frame.clientHeight;
    const clamp = () => { s = Math.min(max, Math.max(min, s)); tx = Math.min(0, Math.max(W() * (1 - s), tx)); ty = Math.min(0, Math.max(H() * (1 - s), ty)); };
    const apply = (anim) => { clamp(); inner.style.transformOrigin = '0 0'; inner.style.transition = anim ? 'transform calc(.25s * var(--motion,1)) ease-out' : 'none';
      inner.style.transform = s === 1 ? '' : `translate(${tx}px,${ty}px) scale(${s})`; frame.classList.toggle('pz-on', s > 1); frame.style.touchAction = s > 1 ? 'none' : 'pan-y'; ls.forEach(f => f(view())); };
    /** 可見範圍：倍率與中心（0～1） */
    const view = () => ({ s: +s.toFixed(3), cx: +((W() / 2 - tx) / (W() * s)).toFixed(4), cy: +((H() / 2 - ty) / (H() * s)).toFixed(4) });
    /** 設定倍率與中心（0～1）；未給中心時保持目前中心 */
    function set(ns, cx, cy, anim = true) { const v = view(); cx = cx == null ? v.cx : cx; cy = cy == null ? v.cy : cy; s = Math.min(max, Math.max(min, ns)); tx = W() / 2 - cx * W() * s; ty = H() / 2 - cy * H() * s; apply(anim); }
    /** 以框內某點（px，預設中心）為準縮放 */
    function zoomBy(f, px, py, anim = true) { px = px == null ? W() / 2 : px; py = py == null ? H() / 2 : py; const ns = Math.min(max, Math.max(min, s * f)), k = ns / s; tx = px - (px - tx) * k; ty = py - (py - ty) * k; s = ns; apply(anim); }
    const reset = (anim = true) => { s = 1; tx = 0; ty = 0; apply(anim); };
    const down = e => { if (s <= 1 || (e.pointerType === 'mouse' && e.button !== 0)) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, tx, ty }; frame.setPointerCapture(e.pointerId); frame.classList.add('pz-drag'); e.preventDefault(); };
    const move = e => { if (!drag || e.pointerId !== drag.id) return; tx = drag.tx + e.clientX - drag.x; ty = drag.ty + e.clientY - drag.y; apply(false); };
    const up = e => { if (!drag || e.pointerId !== drag.id) return; drag = null; frame.classList.remove('pz-drag'); };
    const wheel = e => { e.preventDefault(); const r = frame.getBoundingClientRect(); zoomBy(e.deltaY < 0 ? 1.25 : 0.8, e.clientX - r.left, e.clientY - r.top, false); };
    frame.addEventListener('pointerdown', down); frame.addEventListener('pointermove', move); frame.addEventListener('pointerup', up); frame.addEventListener('pointercancel', up);
    frame.addEventListener('wheel', wheel, { passive: false });
    const ro = root.ResizeObserver ? new ResizeObserver(() => apply(false)) : null; if (ro) ro.observe(frame);   // 直式／橫式切換時重新夾住範圍
    frame.classList.add('pz'); apply(false);
    if (o.start && o.start.s > 1) set(o.start.s, o.start.cx, o.start.cy, false);
    return { set, zoomBy, reset, view, max, onchange: f => ls.push(f),
      destroy: () => { if (ro) ro.disconnect(); frame.removeEventListener('wheel', wheel); ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => frame.removeEventListener(n, [down, move, up, up][i])); } };
  }
  /** 標準控制列（－／＋／全圖），放在框外；回傳元素 */
  function controls(pz, label = '圖片') {
    const c = document.createElement('div'); c.className = 'pz-ctl'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', label + '縮放');
    c.innerHTML = '<button type="button" data-pz="out" aria-label="縮小">－</button><button type="button" data-pz="in" aria-label="放大">＋</button><button type="button" data-pz="fit">全圖</button><span class="pz-tip" aria-live="polite"></span>';
    const tip = c.querySelector('.pz-tip'), sync = v => { c.querySelector('[data-pz="out"]').disabled = v.s <= 1; c.querySelector('[data-pz="in"]').disabled = v.s >= pz.max; c.querySelector('[data-pz="fit"]').disabled = v.s <= 1;
      tip.textContent = v.s > 1 ? `${Math.round(v.s * 100)}%・拖曳移動` : '可放大'; };
    c.querySelector('[data-pz="in"]').onclick = () => pz.zoomBy(1.5); c.querySelector('[data-pz="out"]').onclick = () => pz.zoomBy(1 / 1.5); c.querySelector('[data-pz="fit"]').onclick = () => pz.reset();
    pz.onchange(sync); sync(pz.view()); return c;
  }
  root.G2Pan = { attach, controls };
})(typeof window !== 'undefined' ? window : globalThis);
