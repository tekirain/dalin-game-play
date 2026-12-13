/* 角色名冊與立繪（2026-11-30 統一）：所有場景的角色台詞都從這裡依「角色 ID」取名字和立繪，
   不靠顯示名稱比對。只有 Sammi 提供正式立繪的角色（小蘭 alan、偵探 me）有圖；
   其他角色（林伯、陳小姐、黃阿姨）只顯示名牌，不用別人的圖代替。圖片載入失敗時也不顯示任何圖。 */
(function () {
  'use strict';
  const CH = 'assets/art/characters/';
  const CAST = {
    alan: { name: '小蘭', role: '助手', art: { Normal: 'Alan_Normal', Curious: 'Alan_Curious', Thinking: 'Alan_Thinking', Surprised: 'Alan_Surprised' } },
    me: { name: '偵探', role: '你', art: { Normal: 'Detective_Normal', Curious: 'Detective_Curious', Thinking: 'Detective_Thinking', Surprised: 'Detective_Surprised', Smile: 'Detective_Smile' } },
    lin: { name: '林伯', role: '虛構角色' },
    chen: { name: '陳小姐', role: '虛構角色' },
    huang: { name: '黃阿姨', role: '虛構角色' },
    narr: { name: '', role: '' }
  };
  Object.values(CAST).forEach(c => { if (c.art) Object.keys(c.art).forEach(k => { c.art[k] = CH + c.art[k] + '.webp'; }); });
  // 先把圖都載進來：說話時直接顯示，不會因為圖還在下載而空一下或錯位；載入失敗的圖記下來，之後不用
  const bad = new Set();
  Object.values(CAST).forEach(c => c.art && Object.values(c.art).forEach(src => { const im = new Image(); im.onerror = () => bad.add(src); im.src = src; }));

  /** 舊資料裡有的地方寫顯示名稱（例如「小蘭」），轉回角色 ID；找不到就當成旁白 */
  function id(who) {
    if (CAST[who]) return who;
    const hit = Object.keys(CAST).find(k => CAST[k].name && CAST[k].name === who);
    return hit || (who ? 'narr' : 'narr');
  }
  function name(who) { const c = CAST[id(who)]; return c ? [c.name, c.role] : ['', '']; }
  /** 依角色 ID 與台詞挑表情；第四欄可以直接指定表情。沒有正式立繪就回傳 null */
  function art(who, text, mood) {
    const c = CAST[id(who)]; if (!c || !c.art) return null;
    const A = c.art, t = String(text || '');
    const src = (mood && A[mood]) || (/？|\?/.test(t) ? A.Curious : /！|!/.test(t) ? A.Surprised : /……|想想|好像|也許/.test(t) ? A.Thinking : A.Normal) || A.Normal;
    return bad.has(src) ? null : src;
  }
  /** 立繪框只放一張圖：換人或換表情時，舊圖立刻拿掉，新圖淡入。沒有圖就把框收起來 */
  function portrait(por, who, src) {
    const k = id(who);
    por.className = 'por por-art por-' + k;
    if (!src) { por.hidden = true; por.innerHTML = ''; delete por.dataset.who; delete por.dataset.src; return; }
    por.hidden = false;
    if (por.dataset.src === src && por.querySelector('img')) return;
    por.innerHTML = '';
    const im = new Image(); im.alt = ''; im.dataset.who = k;
    im.onerror = () => { bad.add(src); if (im.isConnected) { im.remove(); if (por.dataset.src === src) { por.hidden = true; delete por.dataset.src; } } };
    im.src = src; por.appendChild(im); por.dataset.who = k; por.dataset.src = src;
  }
  /** 場景裡的角色台詞（資料室、地圖室）：同一套名牌、紙張對話框與小頭像 */
  function line(box, who, text, mood) {
    const k = id(who), [n, r] = name(k), src = art(k, text, mood);
    box.dataset.who = k;
    box.innerHTML = `<span class="por" hidden></span>${n ? `<b class="who-n">${Game.esc(n)}<small>${Game.esc(r)}</small></b>` : ''}<span class="say-tx">${Game.esc(text)}</span>`;
    portrait(box.querySelector('.por'), k, src);
    box.classList.toggle('has-por', !!src);
  }
  /** 劇情對話框開著時，場景小對話框先等一下，對話結束才出現（兩個對話框不疊在一起） */
  function whenFree(fn) {
    const busy = () => { const v = document.getElementById('vn'); return v && !v.hidden && v.getClientRects().length; };
    if (!busy()) return fn();
    const t = setInterval(() => { if (!busy()) { clearInterval(t); fn(); } }, 200);
  }
  window.Cast = { CAST, id, name, art, portrait, line, whenFree };
})();
