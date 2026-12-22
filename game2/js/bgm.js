/* 黃昏事務所 2.0｜背景音樂（UR-051，2026-12-23）
   - 5 首 Suno 生成曲（原檔在 ..\音樂原始素材\BGM_Suno_20261223\，遊戲用 96kbps、去除標籤、響度 -18 LUFS）。
   - 依畫面自動選曲：每 0.8 秒看一次畫面，同一個目標連續出現兩次才換曲（避免對話切換時來回跳），換曲淡出淡入約 1.2 秒。
   - 瀏覽器不允許自動播放：玩家第一次點擊或按鍵後才開始播。分頁切到背景時暫停。
   - 設定存在 dalin2-bgm（不進存檔）。只讀畫面，不改任何遊戲狀態。 */
(function (root) {
  'use strict';
  const KEY = 'dalin2-bgm';
  const TRACKS = { office: 'bgm-office', study: 'bgm-study', field: 'bgm-field', board: 'bgm-board', finale: 'bgm-finale' };
  const FADE = 1200, GAIN = 0.3;   // 12-23 製作人：太大聲，0.6→0.3（約 -6 dB）
  let pref = { vol: 0.5, mute: false };
  try { Object.assign(pref, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* 無痕模式 */ }
  let unlocked = false, cur = null, el = null, want = null, seen = null, timer = 0;

  const level = () => (pref.mute ? 0 : pref.vol * GAIN);
  function fade(a, to, done) {
    const from = a.volume, t0 = performance.now();
    clearInterval(a._f);
    a._f = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / FADE); a.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k >= 1) { clearInterval(a._f); if (done) done(); } }, 50);
  }
  function start(k) {
    const old = el; cur = k;
    if (old) fade(old, 0, () => { old.pause(); old.removeAttribute('src'); old.load(); });
    el = null;
    if (!k || !level()) return;
    const a = new Audio(`audio/${TRACKS[k]}.mp3`); a.loop = true; a.volume = 0; a.preload = 'auto';
    a.onerror = () => { if (el === a) el = null; };   // 檔案缺漏（例如公開版未附音檔）時安靜略過
    el = a;
    const p = a.play(); if (p && p.catch) p.catch(() => { /* 尚未允許播放：下次互動再試 */ if (el === a) { el = null; cur = null; } });
    fade(a, level());
  }
  /** 目前畫面該播哪一首 */
  function pick() {
    const B = document.body, q = s => document.querySelector(s);
    if (!B || B.classList.contains('at-menu') || !B.classList.contains('in-day')) return 'office';
    if (B.classList.contains('fin-on')) return 'finale';
    if (B.classList.contains('b5-on') || q('.b5') || q('.d5-map') || q('#work[data-step="reason"]')) return 'board';
    const vn = q('#vn'), who = vn && !vn.hidden && vn.dataset.who;
    if ((root.G2Field && root.G2Field.active()) || who === 'huang' || who === 'lin') return 'field';
    if (q('#gd') || q('#work') || q('.arc')) return 'study';
    return 'office';
  }
  function tick() {
    if (document.hidden) return;
    const k = pick();
    if (k !== seen) { seen = k; return; }   // 連續兩次相同才算數
    want = k;
    if (unlocked && (want !== cur || (!el && level()))) start(want);
  }
  function unlock() {
    if (unlocked) return; unlocked = true;
    want = want || pick(); seen = want; start(want);
  }
  function set(o) {
    Object.assign(pref, o); try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { /* 無痕模式 */ }
    if (!level()) { start(null); return; }
    if (el) { clearInterval(el._f); el.volume = level(); } else if (unlocked) start(want || pick());
  }
  function init() {
    if (timer) return;
    ['pointerdown', 'keydown', 'touchstart'].forEach(t => addEventListener(t, unlock, { once: false, passive: true, capture: true }));
    document.addEventListener('visibilitychange', () => { if (!el) return; if (document.hidden) el.pause(); else { const p = el.play(); if (p && p.catch) p.catch(() => {}); } });
    timer = setInterval(tick, 800);
  }

  /** 設定面板用：開關鈕＋音量滑桿（沿用音效控制的樣式） */
  const LABEL = m => (m ? '開啟' : '關閉');
  function control() {
    return `<span class="sfx-ctl bgm-ctl"><button type="button" class="b ghost bgm-mute" aria-pressed="${pref.mute}" aria-label="背景音樂開關">${LABEL(pref.mute)}</button><input type="range" class="bgm-vol" min="0" max="100" value="${Math.round(pref.vol * 100)}" aria-label="背景音樂音量"></span>`;
  }
  function wire(rootEl) {
    const m = rootEl.querySelector('.bgm-mute'), v = rootEl.querySelector('.bgm-vol'); if (!m) return;
    const face = mu => { m.textContent = LABEL(mu); m.setAttribute('aria-pressed', mu); };
    m.onclick = () => { set({ mute: !pref.mute }); face(pref.mute); };
    v.oninput = () => { set({ vol: v.value / 100, mute: false }); face(false); };
  }

  root.Bgm = { init, control, wire, pick, get pref() { return Object.assign({}, pref); }, get track() { return el ? cur : null; }, get audio() { return el; } };
  init();
})(window);
