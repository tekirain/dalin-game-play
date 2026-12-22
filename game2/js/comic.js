/* 黃昏事務所 2.0｜共用分層漫畫播放器（G2Comic；R3.1 UX10、GDD V0.3.4 D04／D10）
   - 移植自製作人提供的 美術原始素材/01_場景/開頭/Dalin-Opening-Comic.html：分層 WebP 逐次揭露、滑入、蓋章震動、旁白 aria-live。
   - 操作：點擊／Enter／空白／→ 下一格；「略過」按鈕或 Esc 直接結束；最後一格後按「繼續」結束。觸控同點擊。
   - 減少動態效果（html[data-motion=reduce] 或系統設定）：不位移、不縮放，只直接出現。
   - 不寫存檔；看過與否由呼叫端記在 flags（例如 S.flags.seenOpening）。序章、結尾漫畫共用。 */
(function (root) {
  'use strict';
  /** 開場漫畫（OP-01～09）：與原 HTML 相同的圖層順序、旁白、位移量 */
  const OPENING = {
    id: 'opening', label: '開場漫畫：偵探事務所的神祕寶箱', ratio: '1701 / 1235',
    layers: [
      { src: 'art/comic/OP-01-base-1.webp', cap: '偵探走進事務所。', p: 0 },
      { src: 'art/comic/OP-02-effect-1.webp', cap: '那天，我照常上班。', off: '3%', p: 0 },
      { src: 'art/comic/OP-03-base-2.webp', cap: '偵探與助手交談。', off: '-9%', p: 1 },
      { src: 'art/comic/OP-04-effect-2.webp', cap: '和助手小蘭討論最近的新聞與案件。', off: '3%', p: 1 },
      { src: 'art/comic/OP-05-base-3.webp', cap: '兩人望向門口。', p: 2 },
      { src: 'art/comic/OP-06-effect-3.webp', cap: '咚、咚！', stamp: true, p: 2 },
      { src: 'art/comic/OP-07-effect-4.webp', cap: '偵探問：「誰？」', off: '3%', p: 2 },
      { src: 'art/comic/OP-08-base-4.webp', cap: '門外放著一只寶箱和一封信。', p: 3 },
      { src: 'art/comic/OP-09-effect-5.webp', cap: '偵探問：「這是……？」', off: '3%', p: 3 },
    ],
    /* R3.1 待決 4：手機直式逐格閱讀用的分格範圍（百分比，原圖 1701×1235）。由各 base 圖層與其效果圖層的不透明範圍實算（alpha>24），外加約 1% 邊界；不裁切原始素材 */
    panels: [{ x: 0.3, y: 6.1, w: 22.3, h: 87.3 }, { x: 22.3, y: 0, w: 48.9, h: 47.6 }, { x: 22.4, y: 46.8, w: 48.7, h: 47 }, { x: 71.1, y: 6.4, w: 28, h: 87 }],
  };
  /** 手機直式：一次只放大一格（桌機與橫式維持整頁逐格出現） */
  const soloMQ = () => root.matchMedia && root.matchMedia('(max-width:760px) and (orientation:portrait)').matches;
  let cur = null;
  /** 播放；回傳 Promise<{ skipped:boolean }>。opt：{ onBeat(i) } */
  function play(def, opt = {}) {
    if (cur) cur.finish(true);
    const el = document.createElement('section');
    el.className = 'comic'; el.id = 'comic'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', def.label);
    el.innerHTML = `<div class="comic-view"><div class="comic-art" style="aspect-ratio:${def.ratio}" aria-hidden="true">${def.layers.map((l, i) =>
        `<img class="comic-panel${l.stamp ? ' comic-bang' : ''}" data-i="${i}" src="${l.src}" alt="" hidden draggable="false"${l.off ? ` style="--comic-offset:${l.off}"` : ''}>`).join('')}</div></div>
      <p class="comic-sr" aria-live="polite"></p>
      <p class="comic-cap" aria-hidden="true"></p><span class="comic-prog" aria-hidden="true"></span>
      <button type="button" class="comic-advance" aria-label="下一格"><span>繼續…</span></button>
      <button type="button" class="comic-skip">略過</button>`;
    document.body.appendChild(el);
    const imgs = [...el.querySelectorAll('.comic-panel')], cap = el.querySelector('.comic-sr'), vcap = el.querySelector('.comic-cap'), prog = el.querySelector('.comic-prog'), adv = el.querySelector('.comic-advance'), skip = el.querySelector('.comic-skip');
    let beat = 0, res; const done = new Promise(r => { res = r; });
    const view = el.querySelector('.comic-view'), art = el.querySelector('.comic-art'), [RW, RH] = String(def.ratio).split('/').map(Number);
    /** 手機直式：把視窗對準目前這一格（整頁圖放大、平移；原圖不動） */
    function fit() {
      const L = def.layers[Math.max(0, beat - 1)], P = def.panels && L && def.panels[L.p];
      const on = !!P && soloMQ(); el.classList.toggle('solo', on); el.dataset.panel = on ? String(L.p + 1) : '';
      if (!on) { view.removeAttribute('style'); art.style.width = art.style.left = art.style.top = ''; return; }
      const ar = (P.w * RW) / (P.h * RH), w = Math.min(innerWidth * 0.96, Math.max(160, innerHeight - 270) * ar), h = w / ar, aw = w * 100 / P.w;
      view.style.width = w + 'px'; view.style.height = h + 'px';
      art.style.width = aw + 'px'; art.style.left = -(P.x / 100) * aw + 'px'; art.style.top = -(P.y / 100) * (aw * RH / RW) + 'px';
    }
    addEventListener('resize', fit);
    const last = () => beat >= imgs.length;
    function next() {
      if (last()) return finish(false);
      imgs[beat].hidden = false; cap.textContent = vcap.textContent = def.layers[beat].cap; prog.textContent = `${beat + 1}／${imgs.length}`; if (opt.onBeat) opt.onBeat(beat); beat++; fit();   // 3F-3：畫面字幕與進度（第一格起就顯示）
      if (last()) adv.querySelector('span').textContent = '繼續';
    }
    function finish(skipped) {
      if (!el.isConnected) return; el.remove(); removeEventListener('resize', fit); document.removeEventListener('keydown', key, true); if (cur && cur.el === el) cur = null; res({ skipped });
    }
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(true); }
      else if (['Enter', ' ', 'ArrowRight'].includes(e.key) && document.activeElement !== skip) { e.preventDefault(); e.stopPropagation(); next(); }
    };
    adv.onclick = next; skip.onclick = () => finish(true);
    document.addEventListener('keydown', key, true);
    cur = { el, finish, done, next, beat: () => beat };
    next(); adv.focus({ preventScroll: true });
    return done;
  }
  root.G2Comic = { play, OPENING, active: () => !!cur, next: () => cur && cur.next(), beat: () => cur ? cur.beat() : -1 };
})(typeof window !== 'undefined' ? window : globalThis);
