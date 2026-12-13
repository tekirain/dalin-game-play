/* 黃昏事務所 2.0｜每日章節轉場（G2Chapter，第一～五日共用）
   前一畫面淡出（深暖褐）→ 換到當日場景（mid）→ 大字「第Ｎ日」＋章節名浮現 → 停留 → 緩慢上移淡出 → 露出當日事務所。
   只在「進入新的一天」時播放（前往下一日、開發跳日），重新整理與繼續遊戲不重播；不寫存檔欄位。
   點擊、Enter、空白、Esc 可略過；減少動畫：不位移、不淡入淡出，只靜態停留。純 CSS 動畫，不用圖片。 */
(function (root) {
  'use strict';
  const T = { fade: 600, rise: 900, hold: 1700, out: 1000, still: 1400 };
  let cur = null;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = () => document.documentElement.dataset.motion === 'reduce';
  /** label：「第四日」；title：章節名；mid()：畫面全暗時換到當日場景。回傳 Promise（播完或略過後完成）。 */
  function play(label, title, mid) {
    if (cur) cur.skip();
    const el = document.createElement('div'); el.id = 'chap'; el.className = 'chap'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', `${label}・${title}`);
    el.innerHTML = `<div class="chap-bg"></div><div class="chap-card"><i class="chap-rule"></i><b class="chap-day">${label}</b><span class="chap-title">${title}</span><i class="chap-rule"></i></div><p class="chap-skip">點擊略過</p>`;
    document.body.appendChild(el);
    let midDone = false, skipped = false, res; const done = new Promise(r => { res = r; });
    const doMid = () => { if (!midDone) { midDone = true; try { mid && mid(); } catch (e) { console.error(e); } } };
    const p = (async () => {
      const R = reduced();
      el.getBoundingClientRect(); el.classList.add('in');
      if (!R) await wait(T.fade); if (skipped) return;
      doMid(); el.classList.add('show');
      await wait(R ? T.still : T.rise + T.hold); if (skipped) return;
      el.classList.add('out');
      if (!R) await wait(T.out);
    })().then(() => { if (!skipped) end(); });
    const end = () => { doMid(); el.remove(); document.removeEventListener('keydown', key, true); if (cur && cur.el === el) cur = null; res(); };
    const key = e => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); finish(); } };
    const finish = () => { if (skipped) return; skipped = true; end(); };
    el.addEventListener('click', finish); document.addEventListener('keydown', key, true);
    cur = { el, skip: finish, done };
    return done;
  }
  /** 等目前的章節轉場結束（沒有就立即完成）；當日開場對話在轉場後才開始。 */
  const idle = () => cur ? cur.done : Promise.resolve();
  root.G2Chapter = { play, idle, active: () => !!cur };
})(typeof window !== 'undefined' ? window : globalThis);
