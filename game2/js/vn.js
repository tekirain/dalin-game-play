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
    huang: { name: '黃阿姨', role: '宿舍區住戶', art: { Normal: 'art/characters/Huang.webp' } },   // R3.1 4D：NPC 立繪（各一張，表情不分）
    lin: { name: '林伯', role: '來訪的長輩', art: { Normal: 'art/characters/Lin.webp' } },
    chen: { name: '陳小姐', role: '文史工作室', art: { Normal: 'art/characters/Chen.webp' } },
    yian: { name: '林以安', role: '委託人', art: { Normal: 'art/characters/LinYian.webp', Smile: 'art/characters/LinYian_Smile.webp', Tear: 'art/characters/LinYian_Tear.webp' } },   // 第五日起（UR-029）；UR-032 表情差分：Smile 懷念的微笑、Tear 含淚釋懷（只換臉，身體像素與 Normal 相同）
    narr: { name: '', role: '' }
  };
  Object.values(CAST).forEach(c => { if (c.art) Object.keys(c.art).forEach(k => { c.art[k] = c.art[k].includes('/') ? c.art[k] : CH + c.art[k] + '.webp'; }); });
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
    if (!src) { por.hidden = true; por.innerHTML = ''; delete por.dataset.src; delete por.dataset.who; return; }
    por.hidden = false;
    if (por.dataset.src === src && por.querySelector('img')) return;
    // 同一個人換表情（UR-032）：新圖疊在舊圖正上方淡入，再移除舊圖——不重播進場位移，人物不跳動、不閃爍
    const old = por.dataset.who === who && por.querySelector('img:last-of-type');
    por.dataset.who = who;
    if (old) { const im = new Image(); im.alt = ''; im.className = 'por-swap'; por.dataset.src = src;
      im.onload = () => { if (por.dataset.src !== src) return; por.appendChild(im); setTimeout(() => { [...por.querySelectorAll('img')].filter(x => x !== im).forEach(x => x.remove()); }, 320); };
      im.onerror = () => { bad.add(src); }; im.src = src; return; }
    por.innerHTML = '';
    const im = new Image(); im.alt = ''; im.onerror = () => { bad.add(src); im.remove(); por.hidden = true; delete por.dataset.src; };
    im.src = src; por.appendChild(im); por.dataset.src = src;
  }

  // 圖層（同舊版 index.html 的 #talk、#vn）
  function ensure() {
    if (document.getElementById('vn')) return;
    document.body.insertAdjacentHTML('beforeend', `<div id="talk" class="talk-layer" hidden aria-hidden="true"><div class="talk-veil"></div><div class="por" hidden></div></div>
      <div id="vn" class="vn" hidden tabindex="-1" role="dialog" aria-label="對話"><div class="who"></div><div class="tx"></div><button type="button" class="nx" aria-label="繼續對話">點擊任一處繼續</button>
      <div class="vn-ops"><button type="button" class="vn-op" data-op="auto" aria-pressed="false" title="自動播放下一句">自動</button><button type="button" class="vn-op" data-op="skip" title="快轉看過的對話，停在沒看過的句子">快轉已讀</button><button type="button" class="vn-op" data-op="log" aria-haspopup="dialog" title="看前面說過的話">對話紀錄</button></div></div>
      <div id="vn-log" class="vn-log" hidden role="dialog" aria-modal="true" aria-label="對話紀錄"><div class="vn-log-hd"><b>對話紀錄</b><button type="button" class="vn-log-x" aria-label="關閉對話紀錄">×</button></div><ol></ol></div>`);
  }
  const STEP_MS = 180;
  const WORK = '.d4-work, .b5, #modal:not([hidden]), .ov-layer, .gd, #d5-cv, .fx-main';   // UR-048 B：工作畫面
  let now = null;
  /* 3F-3：自動播放、已讀快轉、對話紀錄。自動播放偏好放 sessionStorage；已讀紀錄見下方（存檔選填欄位） */
  const LOG = [], READ_KEY = 'dalin2-vn-read', AUTO_KEY = 'dalin2-vn-auto';
  let readSet = null, auto = false;
  try { auto = sessionStorage.getItem(AUTO_KEY) === '1'; } catch (e) { /* 無痕模式 */ }
  function setAuto(v) { auto = !!v; try { sessionStorage.setItem(AUTO_KEY, auto ? '1' : '0'); } catch (e) { /* 無痕模式 */ } if (now && now.tick) now.tick(); }
  const hash = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); };
  /* R3.1 待決 3：已讀改記在目前存檔的選填 flags.vnRead（句子雜湊陣列），跨工作階段保留、隨存檔走；新遊戲從空白開始，不會把沒讀過的句子當已讀。
     未接上存檔時（標題畫面前）才退回 sessionStorage。 */
  let ST = null; const READ_MAX = 2500;
  const store = () => { const S = ST && ST.S; if (!S || !S.flags) return null; if (!Array.isArray(S.flags.vnRead)) S.flags.vnRead = []; return S.flags.vnRead; };
  let memoArr = null, memoSet = null;
  const rs = () => { const a = store(); if (a) { if (a !== memoArr) { memoArr = a; memoSet = new Set(a); } return memoSet; }
    if (!readSet) { try { readSet = new Set(JSON.parse(sessionStorage.getItem(READ_KEY) || '[]')); } catch (e) { readSet = new Set(); } } return readSet; };
  const isRead = t => rs().has(hash(t));
  const markRead = t => { const s = rs(), h = hash(t); if (s.has(h)) return; s.add(h); const a = store();
    if (a) { a.push(h); if (a.length > READ_MAX) { a.splice(0, a.length - READ_MAX); memoSet = new Set(a); } return; }
    try { sessionStorage.setItem(READ_KEY, JSON.stringify([...s].slice(-3000))); } catch (e) { /* 滿了就不記 */ } };
  function useStore(o) { ST = o; memoArr = null; }
  const plain = t => String(t).replace(/<[^>]*>/g, '');
  function logOpen(open) {
    const p = document.getElementById('vn-log'); if (!p) return;
    if (open) {
      p.querySelector('ol').innerHTML = LOG.map(l => `<li>${l.who ? `<b>${esc(l.who)}</b>` : ''}<span>${l.tx}</span></li>`).join('') || '<li><span>還沒有對話。</span></li>';
      p.hidden = false; const ol = p.querySelector('ol'); ol.scrollTop = ol.scrollHeight; p.querySelector('.vn-log-x').focus({ preventScroll: true });
    } else if (!p.hidden) { p.hidden = true; const v = document.getElementById('vn'); if (v && !v.hidden) v.focus({ preventScroll: true }); }
    if (now && now.tick) now.tick();
  }
  const logShown = () => { const p = document.getElementById('vn-log'); return !!p && !p.hidden; };
  /** lines：[[角色, 文字, 表情?]]；opt.kind：'story'（背景模糊、立繪大）或 'guide'（操作說明：不模糊、立繪小）。回傳 Promise。 */
  /** UR-050：對話旁的重點紙條。m＝{ t: 標題, li: [已經說出口的原句…] }；不擋點擊，讀屏由對話本身提供 */
  function memo(m) {
    let e = document.getElementById('vn-memo');
    if (!m) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'vn-memo'; e.className = 'vn-memo'; e.setAttribute('aria-hidden', 'true'); document.body.appendChild(e); }
    const old = e.querySelectorAll('li').length;
    e.innerHTML = `<h4>${m.t}</h4><ul>${m.li.map((x, i) => `<li class="${i >= old ? 'new' : ''}">${x}</li>`).join('')}</ul>`;
  }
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
        // UR-048 B：工作畫面（工作台、彈窗、檢視層、推理板、製圖桌）開著時，操作說明與結果對話改成「小蘭便條」：
        // 移到上方、縮小，立繪改成框內頭像徽章，不蓋住工具、地圖與結果。劇情對話與房間裡的對話不變。
        const src = art(who, L[1], L[2]), note = L.kind !== 'story' && !!document.querySelector(WORK);
        const was = vn.classList.contains('vn-note'); vn.classList.toggle('vn-note', note); talk.classList.toggle('note', note);
        if (note) { vn.style.setProperty('--face', src ? `url("${new URL(src, location.href).href}")` : 'none'); vn.classList.toggle('has-face', !!src); }   // --face 用絕對網址：CSS 變數裡的相對路徑會以樣式表位置解析
        // 結果對話：便條晚 0.6 秒出現，先讓玩家看清剛出現的結果；這段時間點擊不會跳過（只在剛進入便條時）
        if (note && L.kind === 'result' && !was) { vn.classList.add('vn-wait'); T.last = performance.now() + 600; clearTimeout(T.wt); T.wt = setTimeout(() => vn.classList.remove('vn-wait'), 600); }
        portrait(tpor, who, src);
        w.innerHTML = c.name ? `${esc(c.name)}<small>${esc(c.role)}</small>` : ''; w.hidden = !c.name;
        vn.classList.toggle('narr', !c.name);
        vn.querySelector('.tx').innerHTML = L[1];   // 台詞由程式內文提供（可含 <b>），不放玩家輸入
        vn.querySelector('.nx').setAttribute('aria-label', T.i < T.lines.length - 1 ? '繼續對話' : '結束對話');
        memo(L.kind === 'story' && L[3] && L[3].memo);   // UR-050：旁邊並列顯示已說過的重點（不需點擊、不改台詞）
        LOG.push({ who: c.name || '', tx: L[1] }); if (LOG.length > 200) LOG.shift();
        markRead(L[1]); ops(); tick();
        const im = tpor.querySelector('img'); if (im && !im.complete) im.addEventListener('load', () => { if (now === T) place(); }, { once: true });
        place();
      };
      // 立繪：站在對話框上緣、在對話框左右兩端範圍內；太矮就只留名牌（舊版 11-30 指示）
      const who0 = () => id((T.lines[T.i] || [])[0]);
      const place = () => {
        const W = innerWidth, H = innerHeight, side = talk.dataset.side, L = T.lines[T.i] || {};
        tpor.style.height = tpor.style.width = tpor.style.left = tpor.style.right = tpor.style.bottom = ''; tpor.classList.remove('crop'); talk.classList.remove('no-por');
        if (vn.classList.contains('vn-note')) { talk.classList.add('no-por'); return; }   // UR-048 B：便條用框內頭像，不放站立立繪
        if (tpor.hidden || vn.hidden) return;
        const v = vn.getBoundingClientRect(), im = tpor.querySelector('img');
        // UR-033 ②：立繪的落腳點只看「一行字時的對話框上緣」，和這句有幾行無關——句子變長時對話框往上蓋住裙襬，人物本身不動
        const tx = vn.querySelector('.tx'), cs = getComputedStyle(tx), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.8 || 32;
        const top = Math.max(v.top, v.bottom - (v.height - tx.getBoundingClientRect().height + lh));
        const ar = im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : .62, mob = W <= 760, story = L.kind === 'story';
        const cap = story ? (mob ? Math.min(H * .44, 400) : Math.min(H * .64, 640)) : L.kind === 'result' ? (mob ? Math.min(H * .2, 170) : Math.min(H * .28, 290)) : (mob ? Math.min(H * .3, 260) : Math.min(H * .42, 420));   // 成果對話：立繪更小，不蓋住剛揭曉的東西
        // UR-034 ④ 人物構圖：劇情對話＝膝上（裁到 78%）、操作／成果對話＝半身（52%）、情感台詞（含淚、林以安懷念微笑）＝胸像特寫（38%）。
        // 只裁既有立繪的下方，不換圖；落腳點與高度規則不變，所以換句時人物不跳動。
        const fr = (L[2] === 'Tear' || (who0() === 'yian' && L[2] === 'Smile')) ? .38 : story ? .78 : .52;
        const hgt = Math.min(fr < .5 ? Math.min(cap, mob ? H * .3 : H * .42) : cap, top - (mob ? 56 : 24), (v.width * .45) * fr / ar);
        if (hgt < (L.kind === 'result' ? 110 : 140)) { talk.classList.add('no-por'); return; }
        const inset = mob ? 4 : 18;
        tpor.style.height = hgt + 'px'; tpor.style.bottom = (H - top) + 'px';
        tpor.classList.add('crop'); tpor.style.setProperty('--fr', fr); tpor.style.width = (hgt / fr * ar) + 'px';
        tpor.style[side === 'left' ? 'left' : 'right'] = (side === 'left' ? v.left + inset : W - v.right + inset) + 'px';
      };
      let gone = false, timer = 0;
      const skipBtn = vn.querySelector('[data-op=skip]'), autoBtn = vn.querySelector('[data-op=auto]');
      const ops = () => { const n = T.lines[T.i + 1]; skipBtn.disabled = !(n && isRead(n[1])); autoBtn.setAttribute('aria-pressed', String(auto)); autoBtn.classList.toggle('on', auto); };
      const tick = () => {   // 自動播放：每句依字數停留；看紀錄時暫停
        clearTimeout(timer); if (!auto || gone || logShown()) return;
        const L = T.lines[T.i]; timer = setTimeout(() => { if (!gone && now === T && !logShown()) step(); }, Math.min(7000, 1500 + 75 * plain(L ? L[1] : '').length));
      };
      T.tick = tick;
      const step = () => { T.last = performance.now(); T.i++; if (T.i >= T.lines.length) end(); else show(); };
      const skipRead = () => {   // 快轉：跳過看過的句子（仍寫進對話紀錄），停在第一句沒看過的；全看過就結束
        while (T.i < T.lines.length - 1 && isRead(T.lines[T.i + 1][1])) { T.i++; const L = T.lines[T.i], c = CAST[id(L[0])]; LOG.push({ who: c.name || '', tx: L[1] }); }
        T.last = performance.now(); T.i++; if (T.i >= T.lines.length) end(); else show();
      };
      const op = e => {
        const b = e.target.closest('.vn-op'); if (!b) return; e.preventDefault(); e.stopPropagation();
        if (b.disabled) return;
        if (b.dataset.op === 'auto') { setAuto(!auto); ops(); tick(); }
        else if (b.dataset.op === 'skip') skipRead();
        else if (b.dataset.op === 'log') logOpen(true);
      };
      const wheel = e => { if (e.deltaY < 0 && !logShown()) logOpen(true); };   // 滾輪往上＝看對話紀錄
      // 觸控與滑鼠：按住對話框 0.55 秒＝快轉看過的句子；往上滑＝看對話紀錄（和滾輪往上一致；手機沒有 Ctrl、L 與滾輪）
      let hold = null, eat = false;
      const pdown = e => { if (logShown() || (e.button && e.button !== 0)) return; const y0 = e.clientY; clearTimeout(hold && hold.t);
        hold = { y0, t: setTimeout(() => { eat = true; const n = T.lines[T.i + 1]; if (n && isRead(n[1])) skipRead(); }, 550) }; };   // 按住就不算點一下：沒看過的句子按住也不會往下
      const pmove = e => { if (!hold) return; if (hold.y0 - e.clientY > 40) { clearTimeout(hold.t); hold = null; eat = true; if (!logShown()) logOpen(true); } };
      const pup = () => { if (hold) { clearTimeout(hold.t); hold = null; } };
      const pons = [['pointerdown', pdown], ['pointermove', pmove], ['pointerup', pup], ['pointercancel', pup]];
      const end = () => {
        if (gone) return; gone = true; clearTimeout(timer); logOpen(false);
        if (ST && ST.save && ST.S && ST.S.scene !== 'title' && store()) ST.save();   // 已讀隨存檔保存（標題畫面不寫存檔）
        vn.querySelector('.vn-ops').removeEventListener('click', op); vn.removeEventListener('wheel', wheel); pup(); [vn, talk].forEach(x => pons.forEach(([n, f]) => x.removeEventListener(n, f)));
        memo(null); vn.hidden = true; vn.classList.remove('vn-note', 'vn-wait'); talk.classList.remove('note');
        vn.removeEventListener('click', next); document.removeEventListener('keydown', next); talk.removeEventListener('click', next);
        window.removeEventListener('resize', place);
        document.body.classList.remove('talking', 'talk-keep');
        talk.classList.add('out');
        setTimeout(() => { if (now) return; talk.hidden = true; talk.classList.remove('out', 'no-por'); tpor.hidden = true; tpor.innerHTML = ''; delete tpor.dataset.src; delete talk.dataset.side; }, 200);
        now = null; T.done.forEach(r => r());
      };
      const next = e => {
        if (logShown()) return;   // 看對話紀錄時不往下
        if (e.type === 'click' && eat) { eat = false; e.preventDefault(); e.stopPropagation(); return; }   // 長按／下滑之後的那一下 click 不算「下一句」
        if (e.target && e.target.closest && e.target.closest('.vn-ops')) return;   // 自動／快轉／紀錄按鈕自己處理
        // UR-004：常駐按鈕移除後的替代操作——按住 Ctrl 快轉已讀、L 看紀錄、A 切換自動播放（設定面板也可切換）
        if (e.type === 'keydown' && !e.repeat) {
          if (e.key === 'Control') { const n = T.lines[T.i + 1]; if (n && isRead(n[1])) { e.preventDefault(); skipRead(); } return; }
          if (e.key === 'l' || e.key === 'L') { e.preventDefault(); logOpen(true); return; }
          if (e.key === 'a' || e.key === 'A') { e.preventDefault(); setAuto(!auto); ops(); tick(); return; }
        }
        if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
        if (e.type === 'keydown' && e.repeat) { e.preventDefault(); return; }
        e.preventDefault(); e.stopPropagation();
        const t = performance.now(); if (t - T.last < STEP_MS) return; T.last = t;
        T.i++; if (T.i >= T.lines.length) end(); else show();
      };
      T.end = end;
      vn.querySelector('.vn-ops').addEventListener('click', op); vn.addEventListener('wheel', wheel, { passive: true }); [vn, talk].forEach(x => pons.forEach(([n, f]) => x.addEventListener(n, f)));
      talk.hidden = false; talk.classList.remove('out'); vn.hidden = false; document.body.classList.add('talking');
      vn.addEventListener('click', next); talk.addEventListener('click', next); document.addEventListener('keydown', next);
      window.addEventListener('resize', place);
      show(); vn.focus({ preventScroll: true });
    });
  }
  // 對話紀錄：× 或 Esc 關閉（Esc 只關紀錄，不結束對話）
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.vn-log-x')) { e.stopPropagation(); logOpen(false); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && logShown()) { e.preventDefault(); e.stopPropagation(); logOpen(false); } }, true);
  // UR-048 A（P1-4）：對話進行中，場景按鈕會忽略點擊，玩家以為當機（P16-R2 #48、#52、#58）。
  // 只在「當下這次點擊」被擋下時（window.event 是點擊、且不在對話框內）讓對話框閃一下並提示，不改任何流程；計時器裡的呼叫不受影響。
  let nudgeT = 0;
  function nudge() {
    const vn = document.getElementById('vn'); if (!vn || vn.hidden || performance.now() - nudgeT < 700) return;
    nudgeT = performance.now(); vn.classList.remove('vn-nudge'); void vn.offsetWidth; vn.classList.add('vn-nudge');
    const nx = vn.querySelector('.nx'); if (nx) { nx.dataset.tip = '先看完這段對話'; clearTimeout(nudge.t); nudge.t = setTimeout(() => { delete nx.dataset.tip; vn.classList.remove('vn-nudge'); }, 1400); }
  }
  // 根因：對話時全畫面的 .talk-layer 背景罩擋住場景（只推進對話、不開物件），玩家以為點了沒反應 → 點到背景罩時同樣給提示
  document.addEventListener('click', e => { if (now && e.target && e.target.closest && e.target.closest('.talk-layer') && !e.target.closest('#vn,#vn-log')) nudge(); }, true);
  const busy = () => { if (now) { const e = typeof window !== 'undefined' && window.event; if (e && (e.type === 'click' || e.type === 'pointerup') && !(e.target && e.target.closest && e.target.closest('#vn,#vn-log'))) nudge(); } return !!now; };
  /** 略過演出：立刻結束目前的對話（等待中的 Promise 照常完成） */
  const cancel = () => { if (now && now.end) now.end(); };
  window.G2Vn = { say, busy, cancel, CAST, log: () => LOG.slice(), useStore, auto: v => { if (v !== undefined) setAuto(v); return auto; } };
})();
