/* 黃昏事務所 2.0｜劇情對話框與立繪。
   移植自舊版 js/ui.js 的 say()（對話圖層、模糊層、立繪站在對話框上緣、點任一處繼續）與 js/cast.js（角色名冊、表情、預載）。
   外觀：../css/talk.css（直接引用）＋ css/vn.css（舊版多個樣式檔疊加後的結果）。
   角色規則同舊版：只有小蘭（alan）、偵探（me）有正式立繪；黃阿姨等只顯示名牌，不拿別人的圖代替。 */
(function () {
  'use strict';
  const CH = '../assets/art/characters/';
  const CAST = {
    alan: { name: '小蘭', role: '助手', art: { Normal: 'Alan_Normal', Curious: 'Alan_Curious', Thinking: 'Alan_Thinking', Surprised: 'Alan_Surprised' } },
    me: { name: '偵探', role: '你', art: { Normal: 'Detective_Normal', Curious: 'Detective_Curious', Thinking: 'Detective_Thinking', Surprised: 'Detective_Surprised', Smile: 'Detective_Smile' } },
    huang: { name: '黃阿姨', role: '虛構角色' },
    lin: { name: '林伯', role: '虛構角色' },
    chen: { name: '陳小姐', role: '虛構角色' },
    narr: { name: '', role: '' }
  };
  Object.values(CAST).forEach(c => { if (c.art) Object.keys(c.art).forEach(k => { c.art[k] = CH + c.art[k] + '.webp'; }); });
  const bad = new Set();
  Object.values(CAST).forEach(c => c.art && Object.values(c.art).forEach(src => { const im = new Image(); im.onerror = () => bad.add(src); im.src = src; }));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const id = w => CAST[w] ? w : 'narr';
  function art(who, text, mood) {
    const c = CAST[id(who)]; if (!c || !c.art) return null;
    const A = c.art, t = String(text || '');
    const src = (mood && A[mood]) || (/？|\?/.test(t) ? A.Curious : /！|!/.test(t) ? A.Surprised : /……|想想|好像|也許/.test(t) ? A.Thinking : A.Normal) || A.Normal;
    return bad.has(src) ? null : src;
  }
  function portrait(por, who, src) {
    por.className = 'por por-art por-' + who;
    if (!src) { por.hidden = true; por.innerHTML = ''; delete por.dataset.src; return; }
    por.hidden = false;
    if (por.dataset.src === src && por.querySelector('img')) return;
    por.innerHTML = '';
    const im = new Image(); im.alt = ''; im.onerror = () => { bad.add(src); im.remove(); por.hidden = true; delete por.dataset.src; };
    im.src = src; por.appendChild(im); por.dataset.src = src;
  }

  // 圖層（同舊版 index.html 的 #talk、#vn）
  function ensure() {
    if (document.getElementById('vn')) return;
    document.body.insertAdjacentHTML('beforeend', `<div id="talk" class="talk-layer" hidden aria-hidden="true"><div class="talk-veil"></div><div class="por" hidden></div></div>
      <div id="vn" class="vn" hidden tabindex="-1" role="dialog" aria-label="對話"><div class="who"></div><div class="tx"></div><button type="button" class="nx" aria-label="繼續對話">點擊任一處繼續</button></div>`);
  }
  const STEP_MS = 180;
  let now = null;
  /** lines：[[角色, 文字, 表情?]]；opt.kind：'story'（背景模糊、立繪大）或 'guide'（操作說明：不模糊、立繪小）。回傳 Promise。 */
  function say(lines, opt = {}) {
    ensure();
    lines = (lines || []).filter(Boolean); if (!lines.length) return Promise.resolve();
    const kind = opt.kind || 'story';
    if (now) { now.lines.push(...lines.map(l => Object.assign(l.slice(), { kind }))); return new Promise(r => now.done.push(r)); }
    const vn = document.getElementById('vn'), talk = document.getElementById('talk'), tpor = talk.querySelector('.por');
    const T = now = { lines: lines.map(l => Object.assign(l.slice(), { kind })), done: [], i: 0, last: 0 };
    return new Promise(resolve => {
      T.done.push(resolve);
      const show = () => {
        const L = T.lines[T.i], who = id(L[0]), c = CAST[who], w = vn.querySelector('.who');
        const side = who === 'me' ? 'left' : 'right';
        if (talk.dataset.side !== side) { tpor.hidden = true; tpor.innerHTML = ''; delete tpor.dataset.src; }
        talk.dataset.side = side; vn.dataset.side = side; talk.dataset.kind = L.kind; vn.dataset.kind = L.kind; vn.dataset.who = who;
        document.body.classList.toggle('talk-keep', L.kind !== 'story');
        portrait(tpor, who, art(who, L[1], L[2]));
        w.innerHTML = c.name ? `${esc(c.name)}<small>${esc(c.role)}</small>` : ''; w.hidden = !c.name;
        vn.classList.toggle('narr', !c.name);
        vn.querySelector('.tx').innerHTML = L[1];   // 台詞由程式內文提供（可含 <b>），不放玩家輸入
        vn.querySelector('.nx').setAttribute('aria-label', T.i < T.lines.length - 1 ? '繼續對話' : '結束對話');
        const im = tpor.querySelector('img'); if (im && !im.complete) im.addEventListener('load', () => { if (now === T) place(); }, { once: true });
        place();
      };
      // 立繪：站在對話框上緣、在對話框左右兩端範圍內；太矮就只留名牌（舊版 11-30 指示）
      const place = () => {
        const W = innerWidth, H = innerHeight, side = talk.dataset.side, L = T.lines[T.i] || {};
        tpor.style.height = tpor.style.left = tpor.style.right = tpor.style.bottom = ''; talk.classList.remove('no-por');
        if (tpor.hidden || vn.hidden) return;
        const v = vn.getBoundingClientRect(), im = tpor.querySelector('img');
        const ar = im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : .62, mob = W <= 760, story = L.kind === 'story';
        const cap = story ? (mob ? Math.min(H * .44, 400) : Math.min(H * .64, 640)) : (mob ? Math.min(H * .3, 260) : Math.min(H * .42, 420));
        const hgt = Math.min(cap, v.top - (mob ? 56 : 24), (v.width * .45) / ar);
        if (hgt < 140) { talk.classList.add('no-por'); return; }
        const inset = mob ? 4 : 18;
        tpor.style.height = hgt + 'px'; tpor.style.bottom = (H - v.top) + 'px';
        tpor.style[side === 'left' ? 'left' : 'right'] = (side === 'left' ? v.left + inset : W - v.right + inset) + 'px';
      };
      let gone = false;
      const end = () => {
        if (gone) return; gone = true;
        vn.hidden = true;
        vn.removeEventListener('click', next); document.removeEventListener('keydown', next); talk.removeEventListener('click', next);
        window.removeEventListener('resize', place);
        document.body.classList.remove('talking', 'talk-keep');
        talk.classList.add('out');
        setTimeout(() => { if (now) return; talk.hidden = true; talk.classList.remove('out', 'no-por'); tpor.hidden = true; tpor.innerHTML = ''; delete tpor.dataset.src; delete talk.dataset.side; }, 200);
        now = null; T.done.forEach(r => r());
      };
      const next = e => {
        if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
        if (e.type === 'keydown' && e.repeat) { e.preventDefault(); return; }
        e.preventDefault(); e.stopPropagation();
        const t = performance.now(); if (t - T.last < STEP_MS) return; T.last = t;
        T.i++; if (T.i >= T.lines.length) end(); else show();
      };
      T.end = end;
      talk.hidden = false; talk.classList.remove('out'); vn.hidden = false; document.body.classList.add('talking');
      vn.addEventListener('click', next); talk.addEventListener('click', next); document.addEventListener('keydown', next);
      window.addEventListener('resize', place);
      show(); vn.focus({ preventScroll: true });
    });
  }
  const busy = () => !!now;
  /** 略過演出：立刻結束目前的對話（等待中的 Promise 照常完成） */
  const cancel = () => { if (now && now.end) now.end(); };
  window.G2Vn = { say, busy, cancel, CAST };
})();
