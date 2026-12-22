/* 複製自舊版 js/sfx.js（2026-12-05），只把設定鍵改成 dalin2-sfx。 */
/* 柔和的物件音效（用 Web Audio 即時合成，不用外部音檔）：紙張、抽屜、鉛筆、紙條、印章。
   音量與靜音存在這台瀏覽器（localStorage 讀不到時用預設值）。 */
(function () {
  const KEY = 'dalin2-sfx';   // 2.0 自己的音效設定（不讀寫舊版 dalin-sfx）
  let pref = { vol: 0.6, mute: false };
  try { Object.assign(pref, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  let ctx = null, master = null;
  // UR-041（12-18）音效穩定性：
  // - 瀏覽器（Chrome、Safari／iOS）要在使用者點擊時才允許出聲：第一次點擊或按鍵就建立並喚醒音訊，
  //   之後沒在執行（被暫停、分頁在背景）時直接略過，不排進佇列，避免恢復時一次補播一堆舊音效。
  // - 同一個音效在很短時間內重複觸發只播一次（印章 0.3 秒）。
  // - 主音量後加一個輕壓縮器，多個音效疊在一起時不爆音。
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      ctx = new C(); master = ctx.createGain();
      let out = ctx.destination;
      if (ctx.createDynamicsCompressor) { const k = ctx.createDynamicsCompressor(); k.threshold.value = -14; k.knee.value = 10; k.ratio.value = 6; k.attack.value = 0.003; k.release.value = 0.2; k.connect(out); out = k; }
      master.connect(out);
    }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(() => {});
    master.gain.value = pref.mute ? 0 : pref.vol * 0.5;
    return ctx;
  }
  function unlock() { try { ac(); } catch (e) {} if (ctx && ctx.state === 'running') ['pointerdown', 'touchend', 'keydown'].forEach(t => window.removeEventListener(t, unlock, true)); }
  ['pointerdown', 'touchend', 'keydown'].forEach(t => window.addEventListener(t, unlock, true));
  const bufs = {};
  function noise(len) { const n = Math.ceil(ctx.sampleRate * len); if (bufs[n]) return bufs[n]; const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return (bufs[n] = b); }
  /** 一段濾波噪音：type 濾波種類、f 起訖頻率、t 長度、a 音量 */
  function hiss(type, f0, f1, t, a, at = 0, q = 0.8) {
    const t0 = ctx.currentTime + at, src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noise(t); fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f0, t0); fl.frequency.exponentialRampToValueAtTime(f1, t0 + t);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + Math.min(0.03, t / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
    src.connect(fl); fl.connect(g); g.connect(master); src.start(t0); src.stop(t0 + t + 0.02);
  }
  function tone(f0, f1, t, a, at = 0, type = 'sine') {
    const t0 = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f1, t0 + t);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(a, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + t + 0.02);
  }
  const SOUNDS = {
    paper: () => { hiss('bandpass', 2400, 5200, 0.16, 0.5, 0, 0.6); hiss('highpass', 3000, 6000, 0.1, 0.25, 0.09); },
    drawer: () => { hiss('lowpass', 420, 900, 0.42, 0.55, 0, 2); tone(95, 70, 0.12, 0.25, 0.36); },
    drawerClose: () => { hiss('lowpass', 900, 380, 0.3, 0.45, 0, 2); tone(110, 60, 0.14, 0.35, 0.26); },
    card: () => { hiss('bandpass', 3200, 4200, 0.12, 0.35, 0, 1.2); },
    pencil: () => { for (let i = 0; i < 4; i++) hiss('highpass', 4200, 5200, 0.05, 0.18, i * 0.055, 2); },
    place: () => { hiss('lowpass', 1800, 900, 0.07, 0.35); tone(320, 260, 0.08, 0.12); },
    stamp: () => { tone(140, 48, 0.28, 0.6); hiss('lowpass', 1200, 300, 0.18, 0.42); hiss('bandpass', 2600, 1800, 0.06, 0.12, 0.02, 1); },   // 木柄印章落在紙上：低頻「咚」＋紙面摩擦
    item: () => { hiss('bandpass', 2000, 3500, 0.2, 0.3); tone(523, 523, 0.5, 0.06, 0.1, 'triangle'); tone(659, 659, 0.6, 0.05, 0.22, 'triangle'); }
  };
  const GAP = { stamp: 300, item: 250, drawer: 200, drawerClose: 200 }, last = {};
  function play(name) {
    if (pref.mute || !pref.vol || !SOUNDS[name] || document.hidden) return;
    const now = Date.now(); if (now - (last[name] || 0) < (GAP[name] || 90)) return;
    try { if (!ac() || ctx.state !== 'running') return; last[name] = now; SOUNDS[name](); } catch (e) { /* 沒有聲音也能玩 */ }
  }
  function set(o) { Object.assign(pref, o); try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) {} if (master) master.gain.value = pref.mute ? 0 : pref.vol * 0.5; }
  /** 音量控制：一個靜音鈕＋一條音量滑桿 */
  const ICON = m => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${m ? '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" fill="none"/>' : '<path d="M16 8.5q2.5 3.5 0 7M18.5 6q4.5 6 0 12" stroke="currentColor" stroke-width="1.8" fill="none"/>'}</svg>`;
  /** opt.text：設置選單用文字按鈕（「靜音」／「開聲音」），不用圖示 */
  const LABEL = m => m ? '開聲音' : '靜音';
  function control(opt = {}) {
    return `<span class="sfx-ctl"><button type="button" class="b ghost sfx-mute" aria-pressed="${pref.mute}" aria-label="靜音"${opt.text ? ' data-text="1"' : ''}>${opt.text ? LABEL(pref.mute) : ICON(pref.mute)}</button><input type="range" class="sfx-vol" min="0" max="100" value="${Math.round(pref.vol * 100)}" aria-label="音量"></span>`;
  }
  function wire(root) {
    const m = root.querySelector('.sfx-mute'), v = root.querySelector('.sfx-vol'); if (!m) return;
    const face = mu => { if (m.dataset.text) m.textContent = LABEL(mu); else m.innerHTML = ICON(mu); m.setAttribute('aria-pressed', mu); };
    m.onclick = () => { set({ mute: !pref.mute }); face(pref.mute); if (!pref.mute) play('place'); };
    v.oninput = () => { set({ vol: v.value / 100, mute: false }); face(false); };
    v.onchange = () => play('place');
  }
  window.Sfx = { play, control, wire, get pref() { return Object.assign({}, pref); } };
})();
