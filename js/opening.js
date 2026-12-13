/* 主選單與新遊戲開場（2026-11-29，依美術原型 Dalin-Prototype-Assets 整合）。
   流程：置中主選單 →「開始遊戲」→ 滿版四格漫畫（第一格自動從下方滑入，每按一次「繼續...」揭開下一格；第二格從上方、三四格從下方）
   → 第四格後再按「繼續...」→ 事務所書桌近景，密封委託信微亮 → 點信：信封飄起、展開委託內容 →「開始遊戲」：信落回桌面，
   鏡頭從同一張桌子拉遠，回到事務所（之後接原本的劇情對話）。
   「繼續遊戲」用遊戲本身的存檔（Engine）恢復進度；存檔停在書桌近景，就回到書桌。漫畫只在新遊戲播放。
   這裡只負責畫面與演出，劇情、規則、存檔都還是 Engine 與 ui.js 的。 */
(function () {
  'use strict';
  const E = () => window.Engine;
  const $ = s => document.querySelector(s);
  const esc = s => window.Game.esc(s);
  const MOTION_KEY = 'dalin-motion';
  const reduced = () => { try { if (localStorage.getItem(MOTION_KEY) === 'reduce') return true; } catch (e) {} return matchMedia('(prefers-reduced-motion: reduce)').matches; };
  const applyMotion = () => document.documentElement.style.setProperty('--motion', reduced() ? 0 : 1);
  applyMotion();
  const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
  const ART = 'assets/art/';

  // 漫畫各格的文字（給螢幕報讀；圖上的對白是原圖）
  const COMIC = ['那天，我照常上班。', '和助手討論最近的新聞與案件。兩人低聲交談。', '門外傳來兩聲敲門。偵探問：「誰？」', '門外放著一只寶箱和一封信。偵探問：「這是……？」'];

  // 委託信（和 ui.js openLetter 同一段劇情文字）
  const LETTER = `<p>致願意追尋真相的人：</p><p>這只箱子裡收藏著我留下的財富。<br>但開啟它的人，必須先理解一座工廠留下的記憶。</p>
    <p>三道鎖分別藏著三個答案。<br>第一個答案在地圖裡。<br>第二個答案在建築裡。<br>第三個答案，在變化的土地裡。</p><p>從嘉義的大林糖廠開始吧。</p>
    <p class="sign">一位不願署名的委託人</p><p class="fic">這封信是遊戲劇情，委託人為虛構角色，身分與箱中財富尚未定稿。</p>`;

  // ---------- 小型紙張對話框（設定、製作團隊、背景資訊、覆寫確認） ----------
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
      d._wire = fn => fn(d);
      if (buttons && buttons.wire) buttons.wire(d);
    });
  }

  // ---------- 主選單 ----------
  function menu(ui) {
    const has = E().hasSave();
    document.body.classList.add('at-menu');
    if (window.Hud) { Hud.reset(); Hud.title(null); }
    $('#view').innerHTML = `<section class="front" aria-labelledby="menu-title">
      <div class="front-bg" aria-hidden="true"><img src="assets/img/room.jpg" alt=""></div>
      <div class="front-in">
        <header class="front-title"><div class="case"><i></i>大林糖廠事件<i></i></div><h1 id="menu-title">塵封的財富</h1><div class="issue">CASE No. 1</div></header>
        <nav class="front-menu" aria-label="遊戲選單">
          <button type="button" class="ornate main" id="go-new">開始遊戲</button>
          <button type="button" class="ornate" id="go-cont" ${has ? '' : 'disabled'}>繼續遊戲</button>
          <button type="button" class="sub" data-m="settings">設定</button>
          <button type="button" class="sub" data-m="credits">製作團隊</button>
          <button type="button" class="sub" data-m="info">遊戲背景資訊</button>
        </nav>
      </div></section>`;
    $('#go-cont').onclick = () => { if (!E().hasSave()) return; document.body.classList.remove('at-menu'); E().load(); ui.resume(); };
    $('#go-new').onclick = async () => {
      if (E().hasSave()) {
        const k = await paper('開始新遊戲', '<p>開始後會清除目前的調查進度，重新接受委託。</p>', [{ label: '確認開始' }, { label: '取消', ghost: true }]);
        if (k !== 0) { $('#go-new').focus(); return; }
      }
      newGame(ui);
    };
    const M = {
      settings: () => {
        const p = paper('設定', `<label class="op-check"><input type="checkbox" id="op-motion" ${reduced() ? 'checked' : ''}> 減少場景動畫</label>`, []);
        const box = document.querySelector('#op-motion');
        box.onchange = () => { try { localStorage.setItem(MOTION_KEY, box.checked ? 'reduce' : 'full'); } catch (e) {} applyMotion(); };
        return p;
      },
      credits: () => paper('製作團隊', '<p>企劃、劇情、史料與 GIS 圖資：專案團隊（名單待補）</p><p>漫畫、角色立繪與介面素材：專案提供的美術素材</p><p>字型：宇文天穹（SIL Open Font License 1.1）、明朝體 Ming A（授權待確認）</p>', []),
      info: () => paper('遊戲背景資訊', '<p>一名匿名委託人留下一封信和一只上了三道鎖的木箱。打開箱子的線索，藏在嘉義大林糖廠的地圖、建築和土地變遷裡。</p><p class="fic">人物與劇情為虛構；糖廠歷史、地圖與 GIS 資料取自真實來源，並標示驗證狀態。</p>', [])
    };
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => M[b.dataset.m]().then(() => b.focus()));
    (has ? $('#go-cont') : $('#go-new')).focus({ preventScroll: true });
  }

  // ---------- 新遊戲：漫畫 → 書桌 ----------
  async function newGame(ui) {
    const S = E().reset();
    S.flags.opening = 'desk';   // 漫畫途中關掉，續玩直接回到書桌（漫畫只在新遊戲播放）
    E().save();
    document.body.classList.remove('at-menu');
    await comic();
    ui.showRoom();
  }
  function comic() {
    return new Promise(res => {
      const d = document.createElement('section'); d.className = 'prologue'; d.setAttribute('aria-label', '偵探事務所的神秘寶箱');
      d.innerHTML = `<div class="comic-art" id="comic-art" data-n="0" aria-hidden="true">${COMIC.map((_, i) => `<span class="comic-panel" style="background-image:url(${ART}comic/comic-panel-${i + 1}.webp)"></span>`).join('')}</div>
        <p class="comic-sr" id="comic-sr" aria-live="polite"></p>
        <button type="button" class="comic-advance" id="comic-adv"><span>繼續...</span></button>
        <button type="button" class="ornate comic-continue" id="comic-desk" hidden>繼續...</button>`;
      document.body.appendChild(d);
      let n = 0;
      const art = d.querySelector('#comic-art'), adv = d.querySelector('#comic-adv'), go = d.querySelector('#comic-desk');
      const step = () => { if (n >= COMIC.length) return; d.querySelector('#comic-sr').textContent = COMIC[n]; n++; art.dataset.n = n;
        if (n === COMIC.length) { adv.hidden = true; go.hidden = false; go.focus({ preventScroll: true }); } };
      step(); adv.focus({ preventScroll: true });
      adv.onclick = step;
      go.onclick = () => { d.classList.add('out'); setTimeout(() => { d.remove(); res(); }, reduced() ? 0 : 350); };
    });
  }

  // ---------- 書桌近景與委託信（在 ui.showRoom 裡呼叫：同一個房間，鏡頭推近到書桌） ----------
  async function desk(room) {
    const S = E().S, box = room.querySelector('.box');
    room.classList.add('cam', 'cam-desk'); room.setAttribute('data-opening', 'desk');
    box.querySelectorAll('.hot,.tag,.hot-help,.today-obj').forEach(h => { h.inert = true; });
    const env = box.querySelector('.desk-item.denv');
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'desk-env'; btn.id = 'desk-env'; btn.setAttribute('aria-label', '開啟委託信');
    btn.innerHTML = `<span class="tip">開啟委託信</span>`;
    box.appendChild(btn);
    document.querySelectorAll('.room-dock, #set-btn').forEach(x => x.inert = true);
    await wait(60);
    btn.focus({ preventScroll: true });
    for (;;) {
      await new Promise(r => btn.onclick = r);
      btn.disabled = true;
      await fly(env, true);
      const start = await letter();
      env.src = 'assets/art/envelope-open.svg'; env.classList.add('opened');
      await fly(env, false);
      if (start) break;
      btn.disabled = false; btn.querySelector('.tip').textContent = '委託信'; btn.focus({ preventScroll: true });
    }
    btn.remove();
    delete S.flags.opening; S.flags.letter_read = true; E().save();
    room.classList.remove('cam-desk'); room.removeAttribute('data-opening');
    await wait(1500);   // 鏡頭拉遠
    room.classList.remove('cam');
    box.querySelectorAll('[inert]').forEach(h => { h.inert = false; });
    document.querySelectorAll('.room-dock, #set-btn').forEach(x => x.inert = false);
  }
  /** 信封飄起（lifting）或落回桌面 */
  async function fly(env, lifting) {
    if (reduced() || !env) return;
    const r = env.getBoundingClientRect();
    const f = document.createElement('img'); f.className = 'env-flight'; f.src = env.src; f.alt = '';
    Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.appendChild(f);
    const dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
    const desk = 'translate(0,0) rotate(8deg) scaleY(.68)', up = `translate(${dx}px,${dy}px) rotate(5deg) scale(1.26)`;
    env.style.visibility = 'hidden';
    const frames = lifting ? [{ transform: desk, opacity: 1 }, { transform: up, opacity: 1, offset: .82 }, { transform: up, opacity: 0 }]
      : [{ transform: up, opacity: 0 }, { transform: up, opacity: 1, offset: .17 }, { transform: desk, opacity: 1 }];
    try { await f.animate(frames, { duration: lifting ? 1050 : 950, easing: lifting ? 'cubic-bezier(.22,.7,.25,1)' : 'cubic-bezier(.42,.05,.57,.97)' }).finished; }
    finally { env.style.visibility = ''; f.remove(); }
  }
  /** 展開的委託信：按「開始遊戲」回傳 true，按 × 回傳 false（信落回桌面，可以再點） */
  function letter() {
    return new Promise(res => {
      const d = document.createElement('div'); d.className = 'op-modal op-letter'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'op-letter-t');
      d.innerHTML = `<article class="op-paper letter-paper"><button type="button" class="op-x" aria-label="闔上委託信">×</button>
        <div class="paper-kicker">大林糖廠事件　／　CASE No. 1</div><h2 id="op-letter-t">委託信</h2><div class="letter-copy">${LETTER}</div>
        <footer class="paper-footer"><img src="assets/img/camellia.svg" alt="" aria-hidden="true"><button type="button" class="ornate" id="letter-ok">開始遊戲 <b aria-hidden="true">›</b></button></footer></article>`;
      document.body.appendChild(d);
      const done = v => { d.classList.add('out'); setTimeout(() => d.remove(), reduced() ? 0 : 220); res(v); };
      d.querySelector('.op-x').onclick = () => done(false);
      d.querySelector('#letter-ok').onclick = () => done(true);
      d.querySelector('#letter-ok').focus({ preventScroll: true });
    });
  }

  window.Opening = { menu, desk, reduced, paper };
})();
