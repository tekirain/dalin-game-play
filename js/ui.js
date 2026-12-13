/* 畫面（v5：四階段事件、道具箱與重看、提示、證據關聯網、新寶箱）。原 v3 說明：封面、事務所（A 大正浪漫）、證據板與推理（B 調查檔案）、行程表與調查日報（B）、
   糖廠探索（C 文藝懸疑）、寶箱觀察、挑戰與開箱（A 黃銅）、原型結束畫面。規則都交給 Engine，這裡只負責畫和接按鈕。 */
(function () {
  'use strict';
  const E = Engine, esc = s => Game.esc(s);
  const $ = s => document.querySelector(s);
  // 角色名字與立繪統一由 js/cast.js 管（依角色 ID，不靠顯示名稱）
  const NAMES = new Proxy({}, { get: (_, k) => Cast.name(k) });
  const ctx = (o) => Object.assign({ say: actSay(actGen), toast, peekBoard, hintLine: h => hintLine(h) }, o || {});
  const actName = a => a.title;
  const cName = id => (E.D.clues.find(c => c.id === id) || {}).name || id;
  /** 機關答案的短寫：年份照寫，其他（第三道的土地類別）寫「今日」 */
  const sealOf = id => (E.D.chest.locks.find(l => l.id === id) || {}).seal || '';

  // ---------- 小工具 ----------
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), 2600);
  }
  /** 角色對話（2026-11-30 全遊戲統一；12-01 最後優化）：進入對話 → 場景柔化（獨立的模糊層，不動場景本身）→ 說話角色的立繪滑入 → 對話框（名牌、台詞、繼續）
      → 對話結束 → 立繪淡出、模糊移除，回到原本的操作。
      圖層由下到上：遊戲場景（#view、#panel）→ 模糊層 #talk .talk-veil（backdrop-filter，不會讓場景重畫，A02 地圖不會重建）
      → 立繪 #talk .por → 對話框 #vn。
      推進（11-30 最終指示）：點擊畫面任一處（含對話框）、或按 Enter／空白鍵；點擊不會傳給場景物件；一次動作只推進一句（250ms 內的重複觸發不算）。
      對話框右下角只有一行小字「點擊任一處繼續」，沒有大的下一步按鈕。
      偵探站左邊，其他角色站右邊；一次只顯示正在說話的那一位。沒有正式立繪的角色只有名牌。
      對話進行中又有新的台詞：接在後面說，不會開第二個對話框。
      opt.scope：台詞屬於哪個活動。換活動、回主選單、讀檔時，舊活動排隊中的台詞會被取消（hush），不會跑到新場景。
      opt.focus：要邊聽邊看的元素（A01 結論時的筆記本）。只模糊周圍環境，元素本身清楚；立繪只在旁邊放得下時出現，不壓住它。
      opt.keep：場景內容要邊聽邊看，不模糊。 */
  let talkNow = null, actGen = 0;
  const STEP_MS = 250;
  function say(lines, opt = {}) {
    // 對話第三欄可以放條件：玩家還沒經歷過的事，不讓角色當成已知（不同遊玩順序換不同說法）
    lines = (lines || []).filter(l => l[2] == null || E.cond(l[2]));
    if (!lines.length) return Promise.resolve();
    const scope = opt.scope || '', kind = opt.kind || (opt.keep ? 'keep' : 'story');
    lines = lines.map(l => Object.assign(l.slice(), { scope, kind }));
    if (talkNow) { talkNow.lines.push(...lines); return new Promise(r => talkNow.done.push(r)); }
    const vn = $('#vn'), talk = $('#talk'), tpor = talk.querySelector('.por'), veil = talk.querySelector('.talk-veil');
    const T = talkNow = { lines, done: [], i: 0, last: 0 };
    clearTimeout(say._out);
    return new Promise(resolve => {
      T.done.push(resolve);
      const show = () => {
        const L = T.lines[T.i], who = Cast.id(L[0]), text = L[1], n = Cast.name(who);
        const w = vn.querySelector('.who');
        const side = who === 'me' ? 'left' : 'right';
        if (talk.dataset.side !== side) { tpor.hidden = true; tpor.innerHTML = ''; delete tpor.dataset.src; }   // 換邊：先清掉上一位
        talk.dataset.side = side; vn.dataset.side = side;
        Cast.portrait(tpor, who, Cast.art(who, text, L[3]));   // 只有發話角色的圖；沒有正式立繪就收起，只留名牌
        // 兩種對話（11-30 最終指示）：劇情對話＝背景稍微模糊、立繪正式出場；教學提示／操作說明＝背景不模糊、立繪較小，玩家看得到操作物件
        talk.dataset.kind = L.kind; vn.dataset.kind = L.kind;
        document.body.classList.toggle('talk-keep', L.kind !== 'story');
        vn.dataset.who = who; vn.classList.toggle('has-por', !tpor.hidden); talk.classList.toggle('has-por', !tpor.hidden);
        w.innerHTML = n[0] ? `${esc(n[0])}<small>${esc(n[1])}</small>` : ''; w.hidden = !n[0];
        vn.classList.toggle('narr', !n[0]);
        vn.querySelector('.tx').textContent = text;
        vn.querySelector('.nx').setAttribute('aria-label', T.i < T.lines.length - 1 ? '繼續對話' : '結束對話');
        const im = tpor.querySelector('img'); if (im && !im.complete) im.addEventListener('load', () => { if (talkNow === T) place(); }, { once: true });
      };
      // 在近景場景裡說話：場景底部留出對話框的高度，要邊聽邊看的內容（data-vnkeep）捲到對話框上方
      let padded = null;
      const fit = () => {
        const ov = [...document.querySelectorAll('.arc-ov.scene')].find(x => !x.hidden);
        document.body.classList.toggle('vn-scene', !!ov);
        if (ov) {
          if (padded !== ov) { unfit(); padded = ov; ov.dataset.pb = ov.style.paddingBottom; }
          ov.style.paddingBottom = ov.dataset.pb;
          const base = parseFloat(getComputedStyle(ov).paddingBottom) || 0, over = ov.getBoundingClientRect().bottom - vn.getBoundingClientRect().top;
          if (over > 0) { ov.style.paddingBottom = base + over + 10 + 'px'; window.dispatchEvent(new Event('resize')); }
          const keep = ov.querySelector('[data-vnkeep]');
          if (keep) { const k = keep.getBoundingClientRect(), lim = vn.getBoundingClientRect().top - 10; if (k.bottom > lim) ov.scrollTop += Math.min(k.bottom - lim, k.top - ov.getBoundingClientRect().top - 50); }
        }
        hole();
      };
      const unfit = () => { if (padded) { padded.style.paddingBottom = padded.dataset.pb || ''; delete padded.dataset.pb; padded = null; window.dispatchEvent(new Event('resize')); } };
      // 立繪的位置（11-30 最終指示）：立繪站在對話框上緣、在對話框左右兩端的範圍內，不跑到對話框外，也不和文字區重疊。
      //  ・劇情對話：立繪大；教學提示：立繪小，擋到場景裡的操作（按鈕、可放置的格子）就只留名牌。
      //  ・聚焦模式（opt.focus，A01 結論）：模糊層在筆記本位置挖空；立繪會壓到筆記本就只留名牌。
      const CTRL = '#panel button, #panel [data-drop], #panel .hot, #panel input, #panel select, .arc-ov:not([hidden]) button, .arc-ov:not([hidden]) [data-drop]';
      const place = () => {
        const f = opt.focus && opt.focus.isConnected && !opt.focus.closest('[hidden]') ? opt.focus : null;
        const W = innerWidth, H = innerHeight, side = talk.dataset.side, L = T.lines[T.i] || {};
        tpor.style.height = tpor.style.left = tpor.style.right = tpor.style.bottom = ''; talk.classList.remove('no-por');
        talk.classList.toggle('focus', !!f);
        if (f) {
          const r = f.getBoundingClientRect(), p = 6, l = Math.max(0, r.left - p), t = Math.max(0, r.top - p), rr = Math.min(W, r.right + p), b = Math.min(H, r.bottom + p);
          const cp = rr > l && b > t ? `path(evenodd, "M0 0H${W}V${H}H0Z M${l} ${t}H${rr}V${b}H${l}Z")` : '';
          veil.style.clipPath = cp; veil.style.webkitClipPath = cp;
        } else { veil.style.clipPath = ''; veil.style.webkitClipPath = ''; }
        if (tpor.hidden || vn.hidden) return;
        const v = vn.getBoundingClientRect(), im = tpor.querySelector('img');
        const ar = im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : .62;
        const mob = W <= 760, story = L.kind === 'story';
        const cap = story ? (mob ? Math.min(H * .44, 400) : Math.min(H * .64, 640)) : (mob ? Math.min(H * .3, 260) : Math.min(H * .42, 420));
        let hgt = Math.min(cap, v.top - (mob ? 56 : 24), (v.width * .45) / ar);
        if (hgt < 140) { talk.classList.add('no-por'); return; }
        const inset = mob ? 4 : 18, pw = hgt * ar;
        const left = side === 'left' ? v.left + inset : v.right - inset - pw;
        const pr = { left, right: left + pw, top: v.top - hgt, bottom: v.top };
        tpor.style.height = hgt + 'px'; tpor.style.bottom = (H - v.top) + 'px';
        tpor.style[side === 'left' ? 'left' : 'right'] = (side === 'left' ? v.left + inset : W - v.right + inset) + 'px';
        if (story && !f) return;
        const rects = f ? [f.getBoundingClientRect()] : [...document.querySelectorAll(CTRL)].filter(x => !x.closest('#vn,#talk') && x.getClientRects().length).map(x => x.getBoundingClientRect()).filter(r => r.width > 4 && r.height > 4 && r.width < W * .7 && r.bottom > 0 && r.top < H);
        if (rects.some(r => r.left < pr.right && pr.left < r.right && r.top < pr.bottom && pr.top < r.bottom)) talk.classList.add('no-por');
      };
      const hole = place;
      let gone = false;
      const end = (now) => {
        if (gone) return; gone = true;
        vn.hidden = true; unfit();
        vn.removeEventListener('click', next); document.removeEventListener('keydown', next);
        talk.removeEventListener('click', next); talk.removeEventListener('pointerdown', block, true);
        window.removeEventListener('resize', hole); document.removeEventListener('scroll', hole, true);
        document.body.classList.remove('vn-scene', 'talking', 'talk-keep');
        const clear = () => { talk.hidden = true; talk.classList.remove('out', 'has-por', 'focus', 'no-por'); veil.style.clipPath = ''; veil.style.webkitClipPath = ''; tpor.style.height = tpor.style.left = tpor.style.right = tpor.style.bottom = ''; tpor.hidden = true; tpor.innerHTML = ''; delete tpor.dataset.src; delete tpor.dataset.who; delete talk.dataset.side; delete talk.dataset.kind; };
        clearTimeout(say._out);
        if (now) clear();
        else { talk.classList.add('out'); say._out = setTimeout(() => { if (!talkNow) clear(); }, 200); }   // 立繪淡出；新的對話馬上開始的話會取消這一步
        talkNow = null; T.done.forEach(r => r());
      };
      const step = () => { T.i++; if (T.i >= T.lines.length) end(); else { show(); fit(); } };
      const next = e => {
        if (e.type === 'keydown' && !['Enter', ' '].includes(e.key)) return;
        // 設置選單或確認框打開時：Enter／空白鍵屬於設置裡的按鈕，不推進對話（電腦版第二輪 R2-15）
        if (e.type === 'keydown' && ((window.Hud && Hud.open) || (e.target && e.target.closest && e.target.closest('#set-btn, #set-menu, #set-confirm')))) return;
        if (e.type === 'keydown' && e.repeat) { e.preventDefault(); return; }   // 按住不放不會連跳
        if (e.type === 'keydown' && e.target && e.target.closest && e.target.closest('#vn .nx')) return;   // 按鈕自己的 click 會處理，不要算兩次
        e.preventDefault(); e.stopPropagation();
        const t = performance.now(); if (t - T.last < STEP_MS) return;   // 連點、觸控的重複事件：一次只推進一句
        T.last = t; step();
      };
      // 點擊任一處繼續（11-30 最終指示）：對話框或畫面任何地方都能推進；點擊不會傳給場景裡的物件
      const block = e => { e.stopPropagation(); };
      T.hush = (keep) => {   // 取消不屬於目前活動的台詞；目前這句也過期就立刻收掉（不留立繪、模糊、對話框）
        const cur = T.lines[T.i], rest = T.lines.slice(T.i + 1).filter(keep);
        if (cur && keep(cur)) { T.lines = T.lines.slice(0, T.i + 1).concat(rest); return; }
        T.lines = T.lines.slice(0, T.i).concat(rest);
        if (T.i < T.lines.length) { show(); fit(); } else end(true);
      };
      // 上一段剛結束、立繪還在淡出：直接沿用，不重複淡入
      talk.classList.remove('out'); talk.hidden = false;
      document.body.classList.add('talking');
      vn.hidden = false; show(); fit(); vn.focus();
      T.last = performance.now() - STEP_MS + 120;   // 剛出現的對話框：同一次點擊的殘餘事件不會直接跳過第一句
      vn.addEventListener('click', next); document.addEventListener('keydown', next);
      talk.addEventListener('click', next); talk.addEventListener('pointerdown', block, true);
      window.addEventListener('resize', hole); document.addEventListener('scroll', hole, true);
    });
  }
  /** 取消排隊中的舊台詞。scope 省略＝全部（回主選單、讀檔）；'act'＝所有活動裡的台詞（換活動、關面板） */
  function hush(scope) {
    if (!talkNow) return;
    talkNow.hush(l => scope ? !String(l.scope).startsWith(scope) : false);
  }
  /** 活動裡的台詞都帶著活動代號；活動結束後才觸發的台詞（計時器、動畫結束）直接丟掉 */
  function actSay(gen) {
    return (lines, opt = {}) => gen === actGen ? say(lines, Object.assign({ scope: 'act:' + gen }, opt)) : Promise.resolve();
  }
  window.Talk = { hush, active: () => !!talkNow };
  /** 「提示」：由角色親自說；資料裡寫成「小蘭：「……」」的就交給那個角色，其他寫法當旁白 */
  function hintLine(h) {
    const m = String(h || '').match(/^([^：「]{1,6})：「([\s\S]+)」$/);
    return m ? [Cast.id(m[1]), m[2]] : ['narr', String(h || '').replace(/^（(.*)）$/, '$1')];
  }
  /** 換活動：舊活動的台詞失效 */
  function leaveAct() { actGen++; hush('act'); if (window.Guide) Guide.hide(); }   // 換畫面：上一個畫面的操作光圈也一起收掉
  /** 設置選單的位置與選項（電腦版第二輪）：事務所的面板可以返回事務所、回主選單、看案件進度；
      活動中的面板只顯示目前位置，結束的方式由 runEvent／玩法另外設定（Hud.exit） */
  const toMenu = () => { E.save(); showTitle(); };
  const PANEL_NAME = { book: '調查日誌', pin: '證據板', brass: '寶箱', letterp: '委託信' };
  function officeCtx(name) { return { where: name ? `事務所・${name}` : '事務所', office: () => { const x = $('#panel-x'); if (x && !x.hidden) x.click(); else { closePanel(); showRoom(); } }, menu: toMenu, progress: true }; }
  function openPanel(title, sub, closable = true, skin = '') {
    leaveAct();
    if (window.Hud) { const k = (skin.split(' ').find(c => PANEL_NAME[c]) || ''); Hud.set(closable ? officeCtx(PANEL_NAME[k] || title) : { where: title }); }
    const p = $('#panel');
    p.hidden = false; p.className = 'panel ' + skin; document.body.classList.add('has-panel');
    $('#panel-t').innerHTML = esc(title) + (sub ? `<small>${esc(sub)}</small>` : '');
    $('#panel-x').hidden = !closable;
    $('#panel-x').onclick = () => { closePanel(); showRoom(); };
    const b = $('#panel-b'); b.innerHTML = ''; b.scrollTop = 0;
    return b;
  }
  function closePanel() { leaveAct(); $('#panel').hidden = true; document.body.classList.remove('has-panel'); $('#panel-b').innerHTML = ''; }

  /** 電腦版第二輪：拿掉上方整條深色資訊列。左上角只留輕量文字「塵封的財富　第 N 日」（事務所才出現、不能點）；
      回主選單、案件進度（原本的「案件資訊」）收進右上角的「設置」（js/hud.js） */
  function renderBar() {
    const S = E.S;
    if (window.Hud) Hud.title(S ? S.day : null);
  }

  // ---------- 封面 ----------
  let mapSVG = '';
  async function ensureMap() {
    if (!mapSVG) { try { const g = await GameSVGMap.load(); mapSVG = GameSVGMap.render(g.rail, g.boundary, g.places, { extent: { lon0: 120.40, lon1: 120.52, lat0: 23.565, lat1: 23.665 } }); } catch (e) { mapSVG = ''; } }
    return mapSVG;
  }
  // 主選單：美術原型的置中選單（js/opening.js）；舊的地圖封面保留在 showTitleOld，不再使用
  function showTitle() { if (window.Hud) { Hud.reset(); Hud.exit(null); Hud.set({}); } hush(); closePanel(); closePeek(); $('#vn').hidden = true; $('#talk').hidden = true; talkNow = null; document.body.classList.remove('talking', 'talk-keep', 'vn-scene'); Opening.menu({ resume, showRoom }); }
  async function showTitleOld() {
    closePanel(); renderBar();
    const has = E.hasSave();
    $('#view').innerHTML = `<section class="cover">
      <div class="cover-bg" aria-hidden="true"><img src="assets/img/room.jpg" alt=""><div class="vignette"></div></div>
      <header class="cover-title"><div class="case"><i></i>大林糖廠事件<i></i></div><h1>塵封的財富</h1><div class="issue">CASE No. 1</div></header>
      <figure class="arch"><div class="frame">${await ensureMap()}</div>
        <figcaption>拱窗裡是組員依歷史地圖數化的真實圖資：1939 年（紅）與 1953 年（墨）的鐵路、大林鎮界、糖廠與車站。</figcaption></figure>
      <div class="side">
        <div class="no">No. 1<span>案件第一號・可玩原型 v5.1</span></div>
        <h2>一只打不開的箱子，<br>和一座工場留下的記憶。</h2>
        <p>委託人沒有留下名字，只留下一封信與一只上了三道鎖的木箱。第一個答案在地圖裡，第二個在建築裡，第三個在變化的土地裡。</p>
        ${has ? '<button type="button" class="plate" id="go-cont">繼續調查<small>從上次的進度接著玩</small></button>' : ''}
        <button type="button" class="plate ${has ? 'alt' : ''}" id="go-new">${has ? '重新開始' : '接受委託'}<small>${has ? '再按一次確認，會清除進度' : '進入偵探事務所'}</small></button>
        <p class="note">人物與劇情為虛構；史料與圖資標示驗證狀態。</p>
      </div></section>`;
    if (has) $('#go-cont').onclick = () => { E.load(); resume(); };
    let armed = !has;
    $('#go-new').onclick = e => {
      if (!armed) { armed = true; e.currentTarget.querySelector('small').textContent = '確定要清除進度？再按一次'; return; }
      E.reset(); showRoom();
    };
  }
  function resume() { hush(); if (E.S.phase === 'running') runField(true); else showRoom(); }

  // ---------- 事務所（A：大正浪漫，側面的沉浸場景） ----------
  // v4：房間改用美術素材 assets/img/room.jpg；會隨進度變化的東西（線索紙卡、紅線、鎖上的數字、開箱光）疊在上面
  const BOARD = { x0: 530, dx: 110, y0: 126, dy: 142, w: 86, h: 112 };
  const LOCKPOS = { frame: [121, 690], chimney: [212, 722], field: [304, 690] };
  function roomOverlay(S) {
    const ids = E.D.clues.map(c => c.id);
    const at = k => [BOARD.x0 + (k % 5) * BOARD.dx, BOARD.y0 + Math.floor(k / 5) * BOARD.dy];
    let anim = false;
    const cards = ids.map((id, k) => {
      const [x, y] = at(k), rot = [-3, 2, -1, 3, -2][k % 5];
      if (!S.clues.includes(id)) return '';   // 空格與問號只在點進證據板後才顯示
      const first = !S.flags['pinned_' + id]; if (first) { S.flags['pinned_' + id] = true; anim = true; }   // 新證據：只在第一次回到事務所時貼上去
      return `<g transform="rotate(${rot} ${x + BOARD.w / 2} ${y + BOARD.h / 2})"><g class="bcard${first ? ' pin-in' : ''}" data-k="${THUMB[id] || 'card'}" style="animation-delay:${first ? 0.25 + 0.2 * k : 0}s">${clueThumb(id, x, y)}<circle cx="${x + BOARD.w / 2}" cy="${y + 5}" r="6" fill="#b3503c" stroke="#78402f" stroke-width="1.5"/></g></g>`;
    }).join('');
    if (anim) E.save();
    const pin = id => { const [x, y] = at(ids.indexOf(id)); return [x + BOARD.w / 2, y + 4]; };
    const strings = S.deds.map(d => { const p = E.ded(d).set.slice(0, 2).map(pin); return `<path d="M${p[0][0]} ${p[0][1]}Q${(p[0][0] + p[1][0]) / 2} ${Math.max(p[0][1], p[1][1]) + 46} ${p[1][0]} ${p[1][1]}" stroke="#c74037" stroke-width="3" fill="none" stroke-linecap="round"/>`; }).join('');
    const locks = E.D.chest.locks.map(l => {
      const st = S.locks[l.id], [cx, cy] = LOCKPOS[l.id] || [0, 0];
      return st && st.solved ? `<g><circle cx="${cx}" cy="${cy + 58}" r="19" fill="#ad454c" stroke="#ffe1a0" stroke-width="2.5"/><text x="${cx}" y="${cy + 67}" text-anchor="middle" font-family="ThenKhung,Georgia,serif" font-weight="700" font-size="24" fill="#fff1d2">${esc(sealOf(l.id))}</text></g>` : '';
    }).join('');
    // 紅線只在有意義時出現：推理完成 → 兩張證據之間的真正紅線（strings）；
    // 有證據可以拉紅線但還沒推理 → 只在那幾張證據的圖釘上垂下一小段線頭；都沒有 → 不畫任何紅線
    const ready = new Set(E.D.deds.deductions.filter(d => !S.deds.includes(d.id) && d.set.every(c => S.clues.includes(c))).flatMap(d => d.set));
    const loose = [...ready].map(id => { const [x, y] = pin(id); return `<path class="thread-end" d="M${x} ${y}q-6 18 3 34" stroke="#c74037" stroke-width="2.6" fill="none" stroke-linecap="round"/>`; }).join('');
    // 門：門縫下一道暖光（平常就在，不閃）；滑鼠移入時門縫光灑到地板上
    const door = `<g class="door-light"><path d="M1282 786h232" stroke="#ffd98a" stroke-width="5" opacity=".55" stroke-linecap="round"/><path d="M1282 787h232" stroke="#fff1c4" stroke-width="2" opacity=".8"/>
      <path class="door-spill" d="M1282 788h232l-60 96H1180z" fill="url(#spill)"/><rect class="door-glass" x="1308" y="194" width="180" height="186" rx="4" fill="#ffe7a8"/></g>`;
    const glow = S.opened ? '<ellipse cx="190" cy="660" rx="150" ry="40" fill="#ffe1a0" opacity=".55"><animate attributeName="opacity" values=".35;.7;.35" dur="3s" repeatCount="indefinite"/></ellipse>' : '';
    return `<svg class="ov" viewBox="0 0 1600 900" aria-hidden="true"><defs><linearGradient id="spill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".75"/><stop offset="1" stop-color="#ffe2a0" stop-opacity="0"/></linearGradient></defs>${door}${glow}${cards}${strings}${loose}${locks}</svg>`;
  }
  /** 證據板上的縮圖：依證據種類（剪報、地圖、調查卡、路線圖、訪談筆記、航照、分類圖、報告、大事紀、手稿）畫成不同外觀 */
  const THUMB = { C01: 'news', C02: 'map', C03: 'card', C04: 'rail', C05: 'notes', C06: 'aerial', C07: 'landuse', C08: 'report', C09: 'timeline', C10: 'manu' };
  function clueThumb(id, x, y) {
    const W = BOARD.w, H = BOARD.h, k = THUMB[id] || 'card', R = (c, s = '#a46d48') => `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="${c}" stroke="${s}" stroke-width="1.5"/>`;
    const sh = `<rect x="${x + 3}" y="${y + 5}" width="${W}" height="${H}" fill="#24301f" opacity=".5"/>`;
    const L = (y0, n, x0 = 12, x1 = W - 12, c = '#8a6448', g = 8) => Array.from({ length: n }, (_, i) => `<path d="M${x + x0} ${y + y0 + i * g}H${x + x1 - (i % 3) * 8}" stroke="${c}" stroke-width="1.6" opacity=".6"/>`).join('');
    const body = {
      news: R('#efe0b8') + `<rect x="${x + 8}" y="${y + 12}" width="${W - 16}" height="12" fill="#5a3a2a" opacity=".75"/>` + L(34, 8, 10, 40) + L(34, 8, 46, W - 8) + `<ellipse cx="${x + 62}" cy="${y + 52}" rx="15" ry="8" fill="none" stroke="#b3332a" stroke-width="2"/>`,
      map: R('#f1e6c8') + `<path d="M${x} ${y + 30}H${x + W}M${x} ${y + 60}H${x + W}M${x} ${y + 90}H${x + W}M${x + 28} ${y}V${y + H}M${x + 58} ${y}V${y + H}" stroke="#b9a27c" stroke-width="1"/><path d="M${x + 6} ${y + 96}C${x + 30} ${y + 70} ${x + 40} ${y + 84} ${x + 80} ${y + 40}" stroke="#5f8fa0" stroke-width="3" fill="none"/><rect x="${x + 44}" y="${y + 44}" width="14" height="11" fill="#8a3a2a"/>`,
      card: R('#f6ecd2') + `<path d="M${x + 18} ${y + 62}V${y + 40}L${x + 43} ${y + 24}L${x + 68} ${y + 40}V${y + 62}Z" fill="none" stroke="#6b4a36" stroke-width="2"/><rect x="${x + 37}" y="${y + 46}" width="12" height="16" fill="none" stroke="#6b4a36" stroke-width="1.6"/>` + L(76, 3),
      rail: R('#efe3c4') + `<path d="M${x + 8} ${y + 92}L${x + 34} ${y + 60}L${x + 50} ${y + 54}L${x + 80} ${y + 20}" stroke="#3d2a20" stroke-width="2.5" fill="none" stroke-dasharray="7 4"/><text x="${x + 54}" y="${y + 86}" font-family="Georgia,serif" font-weight="700" font-size="20" fill="#b3332a">?</text>`,
      notes: R('#f8efcf') + `<path d="M${x + 10} ${y + 6}V${y + H - 4}" stroke="#c76b5e" stroke-width="1.4"/>` + Array.from({ length: 6 }, (_, i) => `<path d="M${x + 16} ${y + 30 + i * 12}q8 -4 16 0t16 0 16 0 14 0" stroke="#4a3a5a" stroke-width="1.4" fill="none" opacity=".7"/>`).join(''),
      aerial: `<rect x="${x}" y="${y}" width="${W}" height="${H}" fill="#f4efe4" stroke="#a49a88" stroke-width="1.5"/><rect x="${x + 7}" y="${y + 7}" width="${W - 14}" height="${H - 30}" fill="#5c5a52"/><path d="M${x + 7} ${y + 40}l30 -10 42 8V${y + 7}H${x + 7}z" fill="#7b786c"/><path d="M${x + 20} ${y + 82}l20 -30 39 6" stroke="#a9a596" stroke-width="2" fill="none"/><rect x="${x + 44}" y="${y + 50}" width="14" height="12" fill="#bdb8a8"/>`,
      landuse: R('#f2e8cc') + `<rect x="${x + 8}" y="${y + 12}" width="44" height="40" fill="#b8c98a" stroke="#6b4a36"/><rect x="${x + 30}" y="${y + 30}" width="22" height="22" fill="#e0b56a"/><rect x="${x + 34}" y="${y + 58}" width="44" height="40" fill="#9fb6c2" stroke="#6b4a36"/><rect x="${x + 34}" y="${y + 58}" width="20" height="18" fill="#d78f6a"/>`,
      report: R('#f8f1df') + `<rect x="${x + 10}" y="${y + 10}" width="${W - 20}" height="8" fill="#6b4a36" opacity=".7"/>` + [30, 46, 22, 56].map((h, i) => `<rect x="${x + 16 + i * 15}" y="${y + 88 - h}" width="10" height="${h}" fill="${['#8aa66a', '#d1a05a', '#8aa66a', '#b8553f'][i]}"/>`).join('') + `<path d="M${x + 10} ${y + 88}H${x + W - 10}" stroke="#6b4a36" stroke-width="1.5"/>`,
      timeline: R('#ecdcb2') + `<rect x="${x + 8}" y="${y + 10}" width="${W - 16}" height="10" fill="#5a3a2a" opacity=".7"/><path d="M${x + 18} ${y + 30}V${y + 100}" stroke="#6b4a36" stroke-width="2"/>` + [34, 54, 74, 94].map((t, i) => `<circle cx="${x + 18}" cy="${y + t}" r="4" fill="${i === 3 ? '#b3332a' : '#6b4a36'}"/><path d="M${x + 28} ${y + t}H${x + 70 - i * 4}" stroke="#8a6448" stroke-width="1.6" opacity=".6"/>`).join(''),
      manu: R('#fbf4e2') + Array.from({ length: 6 }, (_, i) => `<path d="M${x + 12} ${y + 22 + i * 12}q10 -5 20 0t20 0 20 0" stroke="#3a2a4a" stroke-width="1.5" fill="none" opacity=".75"/>`).join('') + `<path d="M${x + 44} ${y + 98}q8 -10 16 0t14 -4" stroke="#b3332a" stroke-width="1.8" fill="none"/>` }[k];
    return sh + body;
  }
  function roomArt(S) {
    return `<img class="bgimg" src="assets/img/room.jpg" alt="" aria-hidden="true">${roomOverlay(S)}
      <img class="desk-item denv" data-art="letter" src="assets/img/envelope.svg" alt="" aria-hidden="true"><img class="desk-item jrn" data-art="plan" src="assets/img/journal.svg" alt="" aria-hidden="true"><img class="desk-item jrn-mark" data-art="plan" src="assets/img/jrn_mark.svg" alt="" aria-hidden="true">
      <img class="desk-item drawer-open" data-art="catalog" src="assets/img/drawer_open.svg" alt="" aria-hidden="true"><img class="desk-item drawer-label" src="assets/img/drawer_label.svg" alt="" aria-hidden="true">
      <img class="desk-item tbag" data-art="items" src="assets/img/toolbag.svg" alt="" aria-hidden="true">
      <div class="vignette" aria-hidden="true"></div>`;
  }
  const planLabel = st => ({ A: '排行程', B: '先整理證據', C: '今天沒有新調查', D: '寶箱最終階段', E: '原型內容已完成' })[st];
  /** 新的一天：簡短劇情開場，說明為什麼出現新的調查方向（每天一次） */
  /** 每日開場：事務所桌上出現一件當天的物件（新送來的資料袋、待查文件、小蘭的便條…），點它才展開當天的劇情。
      物件與對話都只依玩家實際持有的證據切換，不假設做過哪個可選事件；看過之後物件仍在桌上，可以再看一次。 */
  const todayStory = () => { const d = (E.D.days.days || []).find(x => x.day === E.S.day); return d && d.story; };
  const OBJ_IMG = { card: 'day_card', envelope: 'day_bag', files: 'day_files', note: 'day_note', list: 'day_list' };
  async function dayStory(day) {
    const S = E.S, replay = day != null && day !== S.day, d = (E.D.days.days || []).find(x => x.day === (replay ? day : S.day)), st = d && d.story;
    if (!st || S.phase !== 'room') return;
    if (replay) return say([['', st.title]].concat(st.lines));
    const first = !S.flags['story_day_' + S.day];
    S.flags['story_day_' + S.day] = true; E.save();
    const o = $('#today-obj'); if (o) o.classList.remove('fresh', 'cue');
    await say([['', st.title]].concat(st.lines));
    if (!first || !o || !o.isConnected) return;
    // 讀完：物件收進調查日誌（飛到日誌上淡出），之後可以從日誌的「每日資料」重看
    o.classList.add('stash'); o.disabled = true;
    await new Promise(r => setTimeout(r, 650)); o.remove();
    const t = document.querySelector('.room .tag[data-for="today"]'); if (t) t.remove();
    const m = document.querySelector('.room-dock [data-go="today"]'); if (m) m.remove();
    if (!S.flags.guide_room_plan) {   // 第一次：讀完資料後，小蘭提醒翻開日誌（學會後不再重播）
      await say([['alan', '今天有幾個地方值得調查。我們可以先翻開日誌，決定要去哪裡。']]);
      S.flags.guide_room_plan = true; E.save();
      cue('plan');
    }
  }
  /** 提示光：只亮一次，不持續閃爍 */
  function cue(what) {
    const room = $('.room'); if (!room) return;
    room.querySelectorAll(`[data-art="${what}"], .hot[data-go="${what}"]:not(.door), .room-dock [data-go="${what}"]`).forEach(e => { e.classList.remove('cue'); void e.offsetWidth; e.classList.add('cue'); });
  }
  function todayObjHTML(S) {
    const st = todayStory(); if (!st || !st.obj || S.flags['story_day_' + S.day]) return '';   // 讀過就已經收進日誌
    const k = 'obj_glow_' + S.day, fresh = !S.flags[k];   // 只在第一次出現時發光一次；沒讀之前一直留在桌上（輕微的未讀光暈）
    if (fresh) { S.flags[k] = true; E.save(); }
    const kind = st.obj.kind;
    return `<button type="button" class="hot today-obj unread k-${esc(kind)}${fresh ? ' fresh' : ''}" id="today-obj" data-go="today" data-tag="today" data-art="today" aria-label="${esc(st.obj.name)}（還沒看）"><img src="assets/img/${OBJ_IMG[kind] || 'day_card'}.svg" alt="" aria-hidden="true"></button>
      <span class="tag" data-for="today" style="left:${kind === 'list' ? 73.5 : 41}%;top:${kind === 'list' ? 19 : 56}%">${esc(st.obj.name)}</span>`;
  }
  async function showRoom() {
    closePanel(); closePeek();
    const S = E.S; renderBar();
    if (window.Hud) { Hud.exit(null); Hud.set({ where: '事務所', menu: toMenu, progress: true }); }   // 事務所本身：不顯示「返回事務所」
    const st = E.schedState();
    const ts = todayStory(), unread = ts && ts.obj && !S.flags['story_day_' + S.day];
    $('#view').innerHTML = `<section class="room"><div class="box">${roomArt(S)}
      <button class="hot" data-go="board" data-tag="board" style="left:31%;top:9%;width:38%;height:39%" aria-label="證據板：整理與比對線索"></button>
      <button class="hot desk" data-go="letter" data-tag="letter" style="left:47.5%;top:59.5%;width:10%;height:7.5%" aria-label="委託信"></button>
      <button class="hot desk main" data-go="plan" data-tag="plan" style="left:58.5%;top:59%;width:12%;height:9.5%" aria-label="調查日誌：安排今日行程"></button>
      <button class="hot" data-go="chest" data-tag="chest" style="left:5.5%;top:57%;width:17.8%;height:33%" aria-label="寶箱：觀察機關"></button>
      <button class="hot door main" data-go="plan" data-tag="door" style="left:78%;top:12%;width:16.5%;height:76%" aria-label="門：排好行程後出發調查"></button>
      <button class="hot" data-go="items" data-tag="items" style="left:32%;top:76%;width:12%;height:14%" aria-label="道具箱：查看道具、重看做過的調查"></button>
      <button class="hot" data-go="catalog" data-tag="catalog" style="left:30%;top:68.5%;width:10%;height:7.5%" aria-label="資料目錄（書桌左邊的抽屜）：查閱過的資料"></button>
      <span class="tag" data-for="board" style="left:50%;top:48.5%">證據板</span>
      <span class="tag" data-for="letter" style="left:51%;top:53.4%">委託信</span>
      <span class="tag" data-for="plan" style="left:66%;top:53.4%">調查日誌</span>
      <span class="tag" data-for="chest" style="left:13%;top:52%">寶箱</span>
      <span class="tag" data-for="door" style="left:87%;top:7.5%">出門調查</span>
      <span class="tag" data-for="items" style="left:38%;top:72%">道具箱</span>
      <span class="tag" data-for="catalog" style="left:35%;top:63.5%">資料目錄</span>
      ${todayObjHTML(S)}
      <button type="button" class="hot-help" id="hot-help" aria-pressed="false" aria-controls="objlist"><span aria-hidden="true">✦</span> 互動提示</button>
    </div>
    <div class="room-dock" id="objlist" aria-label="事務所的操作">
      <div class="dock-main">
        ${unread ? `<button type="button" data-go="today" class="dk today"><img src="assets/img/${OBJ_IMG[ts.obj.kind] || 'day_card'}.svg" alt="" aria-hidden="true"><span>${esc(ts.obj.name)}</span></button>` : ''}
        <button type="button" data-go="plan" class="dk plan"><img src="assets/img/journal.svg" alt="" aria-hidden="true"><span>調查日誌</span></button>
        <button type="button" data-go="plan" data-door="1" class="dk door"><svg viewBox="0 0 40 48" aria-hidden="true"><rect x="6" y="3" width="28" height="42" rx="2" fill="#8a5232" stroke="#4a2617" stroke-width="2"/><rect x="11" y="8" width="18" height="14" fill="#f2c56a"/><circle cx="28" cy="28" r="2" fill="#d4a24b"/><path d="M4 46h32" stroke="#ffd98a" stroke-width="3"/></svg><span>出門調查</span></button>
      </div>
      <button type="button" class="dock-help" id="dock-help" aria-pressed="false"><span aria-hidden="true">✦</span> 房間裡還有什麼？</button>
      <nav class="dock-more" aria-label="其他物件">
        <button type="button" data-go="board">證據板</button><button type="button" data-go="chest">寶箱</button><button type="button" data-go="items">道具箱</button><button type="button" data-go="catalog">資料目錄</button><button type="button" data-go="letter">委託信</button>
      </nav>
    </div></section>`;
    // 名稱：滑鼠移入或鍵盤聚焦才出現；同時對應的物件有局部動態（日誌、信、抽屜、提包浮起或拉開，門縫透光）
    const room = $('.room');
    room.querySelectorAll('.hot[data-tag]').forEach(h => {
      const t = room.querySelector(`.tag[data-for="${h.dataset.tag}"]`);
      const on = () => { if (t) t.classList.add('show'); room.dataset.hover = h.dataset.tag; }, off = () => { if (t) t.classList.remove('show'); if (room.dataset.hover === h.dataset.tag) delete room.dataset.hover; };
      h.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') on(); }); h.addEventListener('pointerleave', off);
      h.addEventListener('focus', () => { if (h.matches(':focus-visible')) on(); }); h.addEventListener('blur', off);
    });
    const help = on => { room.classList.toggle('reveal', on); for (const b of [$('#hot-help'), $('#dock-help')]) { b.setAttribute('aria-pressed', on); } $('#hot-help').lastChild.textContent = on ? ' 收起提示' : ' 互動提示'; $('#dock-help').lastChild.textContent = on ? ' 收起提示' : ' 房間裡還有什麼？'; };
    $('#hot-help').onclick = () => help(!room.classList.contains('reveal'));
    $('#dock-help').onclick = () => help(!room.classList.contains('reveal'));
    const GO = { board: openBoard, letter: openLetter, plan: openSchedule, chest: openChest, items: openItems, catalog: openCatalog, today: () => dayStory() };
    room.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => {   // 按下：物件本身有回饋，再打開
      const k = b.dataset.door ? 'door' : b.dataset.tag || b.dataset.go;
      if (k === 'catalog' && !S.flags.drawer_seen) {   // 第一次：抽屜拉出的短動畫，讓玩家知道這是個可以拉開的抽屜
        S.flags.drawer_seen = true; E.save(); room.dataset.pull = '1'; await new Promise(r => setTimeout(r, 650)); delete room.dataset.pull;
      } else { room.dataset.press = k; await new Promise(r => setTimeout(r, 140)); delete room.dataset.press; }
      GO[b.dataset.go]();
    });
    if (S.flags.opening === 'desk') await Opening.desk($('.room'));   // 新遊戲開場：書桌近景與委託信，再拉遠進事務所
    await runEvents();
    // 第一次進事務所、桌上有還沒看的資料：小蘭提醒一次，資料短暫發光（學會後不再重播；跳過也可以自由點任何物件）
    if (unread && !S.flags.guide_room_obj && S.phase === 'room' && $('#today-obj')) {
      await say([['alan', '偵探，今天桌上好像多了一份資料。要不要先看看？']]);
      S.flags.guide_room_obj = true; E.save(); cue('today');
    }
  }
  async function runEvents() {
    let ev, any = false;
    while ((ev = E.pendingEvent('room'))) {
      E.markEvent(ev.id); any = true;
      await say(ev.lines);
      if (ev.letter) { if (!E.S.flags.letter_read) await openLetter(true); await say(ev.after || []); }   // 開場已經在書桌上讀過信，就不再打開一次
      renderBar();
    }
    if (any) { const box = $('.room .box'); if (box) { const S = E.S; box.querySelector('svg.ov').outerHTML = roomOverlay(S); } }
    const S = E.S;
    void S;
  }

  // ---------- 委託信 ----------
  function openLetter(wait) {
    const b = openPanel('委託信', '劇情文件', true, 'doc letterp');
    b.innerHTML = `<article class="letter"><div class="paper-kicker">大林糖廠事件　／　CASE No. 1</div><p>致願意追尋真相的人：</p><p>這只箱子裡收藏著我留下的財富。<br>但開啟它的人，必須先理解一座工廠留下的記憶。</p>
      <p>三道鎖分別藏著三個答案。<br>第一個答案在地圖裡。<br>第二個答案在建築裡。<br>第三個答案，在變化的土地裡。</p><p>從嘉義的大林糖廠開始吧。</p>
      <p class="sign">一位不願署名的委託人</p><p class="fic">這封信是遊戲劇情，委託人為虛構角色，身分與箱中財富尚未定稿。</p>
      <footer class="paper-footer"><img src="assets/img/camellia.svg" alt="" aria-hidden="true">${wait ? '<button type="button" class="plate" id="letter-ok">收起信<small>打開調查日誌</small></button>' : ''}</footer></article>`;
    if (!wait) return Promise.resolve();
    return new Promise(r => { $('#letter-ok').onclick = () => { closePanel(); r(); }; $('#panel-x').onclick = () => { closePanel(); r(); }; });
  }

  /** 證據的調查紀錄：每個取得途徑一筆，累加、不覆蓋 */
  function recsHTML(list) {
    if (!list || !list.length) return '';
    return `<ol class="recs" aria-label="調查紀錄">${list.map(r => `<li data-act="${esc(r.act)}"><b>${r.day ? `第 ${r.day} 天｜` : ''}${esc(r.title)}</b>${r.status ? `<i class="st st-${esc(r.status)}">${esc(r.status)}</i>` : ''}
      <span class="r-did">${esc(r.did)}</span><span class="r-data">資料：${esc(r.data)}</span><span class="r-find">${esc(r.finding)}</span></li>`).join('')}</ol>`;
  }
  // ---------- 證據板（B：調查檔案）＋證據關聯網：選 2–3 份 → 拉紅線 → 選關係 → 選結論 ----------
  function boardHTML(S) {
    const D = E.D;
    const cards = D.clues.map(c => {
      const got = S.clues.includes(c.id), isNew = S.fresh.includes(c.id), v = got ? E.clueView(c.id) : c;
      return got ? `<button type="button" class="card got ${isNew ? 'new' : ''}" data-id="${c.id}" aria-pressed="false"><span class="hd"><span class="form">${esc(c.form)}</span>${isNew ? '<span class="stamp">新</span>' : ''}</span>
          <b class="nm">${esc(c.name)}</b>${v.status ? `<i class="st st-${v.status}">${esc(v.status)}</i>` : ''}<span class="tx">${esc(v.claim || v.text)}</span>
          <details class="more" onclick="event.stopPropagation()"><summary>來源</summary><dl class="rec">${v.topic ? `<dt>主題</dt><dd>${esc(v.topic)}</dd>` : ''}<dt>年代</dt><dd>${esc(v.year || '—')}</dd><dt>位置</dt><dd>${esc(v.place || '—')}</dd><dt>來源</dt><dd>${esc(c.source)}</dd>${v.verify ? `<dt>驗證</dt><dd>${Object.entries(v.verify).map(([k, x]) => `${esc(k)} ${esc(x)}`).join('｜')}</dd>` : ''}</dl>${recsHTML(v.records)}</details></button>`
        : `<div class="card empty"><span class="hd"><span class="form">${esc(c.form)}</span></span><b class="nm">？</b></div>`;
    }).join('');
    const deds = D.deds.deductions.map(d0 => { let d = d0;
      const got = S.deds.includes(d.id), isNew = S.freshDeds.includes(d.id);
      const tag = '';
      d = E.ded(d.id);
      return got ? `<li class="ded got ${isNew ? 'new' : ''}">${tag}<span class="rel rel-${d.relation}">${esc(d.relation)}</span><b>${esc(d.title)}</b><p>${esc(d.conclusion)}</p><span class="pair">${d.set.map(cName).join(' — ')}</span>${isNew ? '<span class="stamp">成立</span>' : ''}</li>`
        : `<li class="ded open"><b>？</b></li>`;
    }).join('');
    return `<div class="board2">
      <section class="files"><h3>證據<span>${S.clues.length}／10</span></h3><div class="cards">${cards}</div></section>
      <section class="reason"><h3>證據關聯網<span>${S.deds.length}／${D.deds.deductions.length}</span></h3>
        <div class="compare"><div class="sel" id="sel"></div><button type="button" class="plate" id="cmp" disabled>拉紅線<small></small></button><p class="fb" id="cfb" role="status"></p><div class="relbox" id="rel"></div><div class="qbox dq" id="dq"></div></div>
        <ol class="deds">${deds}</ol></section></div>`;
  }
  function wireBoard(root, after) {
    let pick = [];
    const sel = root.querySelector('#sel'), cmp = root.querySelector('#cmp'), fb = root.querySelector('#cfb'), dq = root.querySelector('#dq'), rel = root.querySelector('#rel');
    const draw = () => {
      root.querySelectorAll('.card.got').forEach(c => { const on = pick.includes(c.dataset.id); c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
      sel.innerHTML = [0, 1, 2].map(i => `<span class="${i === 2 ? 'opt3' : ''}">${pick[i] ? esc(cName(pick[i])) : (i === 2 ? '（可選）' : '－')}</span>`).join('<span class="x">—</span>');
      cmp.disabled = pick.length < 2; cmp.querySelector('small').textContent = '';
    };
    root.querySelectorAll('.card.got').forEach(c => c.onclick = () => {
      const id = c.dataset.id;
      pick = pick.includes(id) ? pick.filter(x => x !== id) : pick.concat(id).slice(-3);
      fb.textContent = ''; dq.innerHTML = ''; rel.innerHTML = ''; draw();
    });
    const conclude = async d => {
      const q = await Games.dedQuestion(d);
      Games.quiz(dq, { q: q.question, options: q.options, answer: q.answer, why: '', wrong: '這個說法超出了證據能證明的範圍。再讀一次這幾份證據。' }, async () => {
        E.answerDed(d.id, true);
        renderBar();
        const pt = $('#panel-t small'); if (pt && root.id === 'panel-b') pt.textContent = `證據 ${E.S.clues.length}／10・推理 ${E.S.deds.length}`;
        root.innerHTML = boardHTML(E.S); wireBoard(root, after);
        const nf = root.querySelector('#cfb'); nf.textContent = '推理成立'; nf.className = 'fb ok';
        await say([['alan', d.conclusion]]);
        if (after) after();
      });
      dq.querySelectorAll('.opt').forEach(b => b.addEventListener('click', () => { if (+b.dataset.i !== q.answer) E.answerDed(d.id, false); }));
    };
    cmp.onclick = () => {
      const r = E.combine(pick.slice());
      dq.innerHTML = ''; rel.innerHTML = '';
      if (r.type === 'question') {
        const keep = pick.slice(), d = r.ded; pick = []; draw();
        fb.textContent = ''; fb.className = 'fb';
        rel.innerHTML = `<p class="q">這幾份證據是什麼關係？</p><div class="opts rels">${E.D.deds.relations.map(x => `<button type="button" class="opt rel-${x}" data-r="${x}">${x}</button>`).join('')}</div>`;
        rel.dataset.answer = d.relation;   // 給自動測試用
        rel.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
          if (E.checkRelation(d.id, b.dataset.r)) {
            b.classList.add('right'); rel.querySelectorAll('[data-r]').forEach(x => x.disabled = true);
            fb.textContent = ''; fb.className = 'fb ok';
            conclude(d);
          } else { b.classList.add('wrong'); b.disabled = true; fb.textContent = E.D.deds.wrong_relation; fb.className = 'fb no'; }
        });
        return;
      }
      fb.className = r.type === 'known' ? 'fb' : 'fb no';
      fb.textContent = r.type === 'known' ? '已經拉過了。' : r.type === 'miss' ? '看不出關聯。' : r.text;
      pick = []; draw();
    };
    draw();
  }
  function openBoard() {
    const S = E.S;
    const b = openPanel('證據板', '', true, 'doc archive pin');
    b.innerHTML = boardHTML(S);
    wireBoard(b);
    S.fresh = []; S.freshDeds = []; E.save(); renderBar();
  }
  function peekBoard() {
    return new Promise(resolve => {
      const p = $('#peek'); p.hidden = false;
      p.querySelector('.peek-b').innerHTML = boardHTML(E.S);
      wireBoard(p.querySelector('.peek-b'));
      p.querySelector('.peek-x').onclick = () => { closePeek(); resolve(); };
    });
  }
  function closePeek() { const p = $('#peek'); if (p) { p.hidden = true; p.querySelector('.peek-b').innerHTML = ''; } }

  // ---------- 行程表（B：調查日誌）：狀態 A～E，沒有事件時不會讓日期空轉 ----------
  function openSchedule() {
    const S = E.S;
    if (S.phase === 'running') return runField(true);
    const st = E.schedState(), n = E.slotsFor(S.day);
    if (st.state === 'E') return showEnd();
    const b = openPanel(`第 ${S.day} 日`, '', true, 'book');
    let plan = [];
    const banner = {
      A: '',
      B: `<div class="state st-b"><b>今天沒有可排的調查。</b><button type="button" class="plate" id="go-board">${st.canCombine ? '去證據板比對' : '回到事務所'}<small>日期不會往前走</small></button></div>`,
      C: `<div class="state st-c"><b>調查池空了。</b><button type="button" class="plate" id="skip">直接到第 ${S.day + 1} 日<small>今天先休息</small></button></div>`,
      D: `<div class="state st-d"><b>九份證據齊了。</b><button type="button" class="plate" id="go-final">${E.S.clues.includes('C10') ? '去看寶箱' : '去證據板整理'}<small>日期不會往前走</small></button></div>` }[st.state];
    const draw = () => {
      // 11-30：清單只列到今天為止開放的事件（第 1 天只有第 1 天的，之後每天新增一批），不再像總表一次攤開 24 個；今天新增的放最上面
      const all = E.D.acts.filter(a => a.day <= S.day).sort((x, y) => (y.day - x.day) || (E.exhausted(x) - E.exhausted(y)));
      const avail = all.filter(a => E.isOpen(a) && !E.exhausted(a) && !plan.includes(a.id)).length;   // 可選＝今天開放、還沒完成、也還沒排入（R2-10）
      let lastDay = null;
      const dayHead = a => { if (a.day === lastDay) return ''; lastDay = a.day; return `<li class="day-h" aria-hidden="true">${a.day === S.day ? (S.day === 1 ? '第 1 天' : `第 ${a.day} 天・今天新增`) : `第 ${a.day} 天`}</li>`; };
      b.innerHTML = `<div class="sched">${banner}
        <section class="acts"><p class="today">今日可安排<b>${n}</b>個・已排<b>${plan.length}</b>個・可選事件<b>${avail}</b>個</p><h3>調查事件</h3><ul>${all.map(a => dayHead(a) + (() => {
          const open = E.isOpen(a), done = E.exhausted(a), used = plan.includes(a.id);
          const ok = open && !done && !used;
          return `<li title="${esc(a.desc)}" class="act ${!open ? 'off' : ''} ${done ? 'done' : ''} ${used ? 'used' : ''}" draggable="${ok}" data-id="${a.id}">
            <div><b>${esc(actName(a))}</b><span class="meta"><span class="kind">${esc(E.place(a.place).name)}</span>${a.demo ? `<span class="demo">${/示範資料/.test(a.demo) ? '示範資料' : 'DEMO'}</span>` : ''}</span>${!open && !done ? `<p class="when">第 ${a.day} 天開放</p>` : ''}</div>
            <button type="button" class="b add" data-id="${a.id}" ${!ok || plan.length >= n ? 'disabled' : ''}>${used ? '已排' : done ? '完成' : !open ? '—' : '排入'}</button></li>`; })()).join('')}</ul></section>
        <section class="slots"><h3>今日行程<span>${plan.length}／${n}</span></h3><ol>${Array.from({ length: n }, (_, i) => {
          const a = plan[i] && E.act(plan[i]);
          return a ? `<li class="slot full" data-i="${i}"><span class="no">${i + 1}</span><b>${esc(actName(a))}</b><span class="pl">${esc(E.place(a.place).name)}</span><span class="mv">
            <button type="button" data-mv="${i}" data-d="-1" aria-label="上移" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-mv="${i}" data-d="1" aria-label="下移" ${i === plan.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-rm="${i}" aria-label="移除">✕</button></span></li>`
            : `<li class="slot" data-i="${i}"><span class="no">${i + 1}</span><span class="empty">空位</span></li>`; }).join('')}</ol>
          ${st.avail.length ? `<button type="button" class="plate" id="depart" ${plan.length ? '' : 'disabled'}>出發調查<small></small></button>` : ''}
          ${(() => { const read = (E.D.days.days || []).filter(d => d.story && d.story.obj && S.flags['story_day_' + d.day]); return read.length ? `<details class="more day-files"><summary>夾在日誌裡的每日資料</summary>${read.map(d => `<button type="button" class="b ghost" data-story="${d.day}">第 ${d.day} 日：${esc(d.story.obj.name)}</button>`).join('')}</details>` : ''; })()}</section></div>`;
      b.querySelectorAll('[data-story]').forEach(x => x.onclick = async () => { closePanel(); await dayStory(+x.dataset.story); openSchedule(); });
      b.querySelectorAll('.add').forEach(x => x.onclick = () => { plan.push(x.dataset.id); draw(); });
      b.querySelectorAll('[data-mv]').forEach(x => x.onclick = () => { const i = +x.dataset.mv, j = i + +x.dataset.d; [plan[i], plan[j]] = [plan[j], plan[i]]; draw(); });
      b.querySelectorAll('[data-rm]').forEach(x => x.onclick = () => { plan.splice(+x.dataset.rm, 1); draw(); });
      b.querySelectorAll('.act[draggable="true"]').forEach(li => li.ondragstart = e => e.dataTransfer.setData('text/plain', 'add:' + li.dataset.id));
      b.querySelectorAll('.slot.full').forEach(li => { li.draggable = true; li.ondragstart = e => e.dataTransfer.setData('text/plain', 'mv:' + li.dataset.i); });
      b.querySelectorAll('.slot').forEach(li => {
        li.ondragover = e => { e.preventDefault(); li.classList.add('over'); };
        li.ondragleave = () => li.classList.remove('over');
        li.ondrop = e => {
          e.preventDefault(); const [k, v] = e.dataTransfer.getData('text/plain').split(':'), to = Math.min(+li.dataset.i, plan.length);
          if (k === 'add' && !plan.includes(v) && plan.length < n) plan.splice(to, 0, v);
          if (k === 'mv') { const [x] = plan.splice(+v, 1); plan.splice(Math.min(to, plan.length), 0, x); }
          draw();
        };
      });
      const dep = b.querySelector('#depart'); if (dep) dep.onclick = () => { E.startDay(plan); runField(false); };
      const gb = b.querySelector('#go-board'); if (gb) gb.onclick = () => st.canCombine ? openBoard() : showRoom();
      const gf = b.querySelector('#go-final'); if (gf) gf.onclick = () => E.S.clues.includes('C10') ? openChest() : openBoard();
      const sk = b.querySelector('#skip'); if (sk) sk.onclick = () => { E.skipDay(); showRoom(); };
    };
    draw();
  }

  /** 行程表上的小標：這個事件給什麼（已經有的話標「補充」） */
  function giveLabel(a) {
    const S = E.S;
    if (a.gives === 'theme') return '補查';
    if (a.gives === 'choice') return 'C03／C09';
    const c = E.intended(a);
    if (!c) return '補充';
    if (a.part_of) return `${c} 片段`;
    return S.clues.includes(c) ? `${c}（已有）` : c;
  }

  // ---------- 糖廠探索（C：文藝懸疑的黃昏場景） ----------
  function fieldSVG(a) {
    const pl = a ? E.place(a.place) : { name: '大林', scene: 'out' }, kind = pl.scene;
    // v4：室內的地點用美術素材（事務所書桌用房間圖，其他室內地點用圖書室圖）；戶外與榕樹下還沒有素材，維持程式畫的剪影
    if (kind === 'archive') {
      const img = pl.id === 'desk' ? ['room.jpg', '56% 70%'] : ['library.jpg', '50% 60%'];
      return `<img class="scene-img" src="assets/img/${img[0]}" style="object-position:${img[1]}" alt="${esc(pl.name)}（插畫，不代表特定建築）">
      <div class="vignette" aria-hidden="true"></div><div class="place"><span>現在位置</span><b>${esc(pl.name)}</b></div><p class="cap">插畫示意，不代表特定建築</p>`;
    }
    const sky = `<rect width="1600" height="700" fill="#e6ad62"/><rect y="300" width="1600" height="400" fill="#d0844a"/><rect y="460" width="1600" height="240" fill="#9a5236"/>`;
    const far = `<path d="M0 520H120V470L190 430V470L260 430V470L330 430V520H470V460H600V520H760V480H980V520H1110V170H1150V520H1260V470H1400V430H1600V700H0Z" fill="#2a1d19"/>`;
    const smoke = `<path d="M1130 150Q1100 100 1140 66Q1180 32 1150 0" fill="none" stroke="#2a1d19" stroke-opacity=".3" stroke-width="22" stroke-linecap="round"/>`;
    let art, fx;
    if (kind === 'archive') {
      fx = '50%';
      art = `<rect width="1600" height="700" fill="#2a1d19"/>
        <svg x="520" y="110" width="560" height="450" viewBox="700 0 900 700" preserveAspectRatio="xMidYMax slice">${sky}<circle cx="900" cy="470" r="80" fill="#f3d79a"/>${smoke}${far}</svg>
        <path d="M520 335H1080M800 110V560" stroke="#2a1d19" stroke-width="14"/><rect x="505" y="560" width="590" height="18" fill="#4a3329"/>
        <g fill="#3a2a22"><rect x="60" y="90" width="360" height="560"/><rect x="1180" y="90" width="360" height="560"/></g>
        <g fill="#6b2430">${[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => `<rect x="${78 + c * 42}" y="${122 + r * 136 + (c + r) % 3 * 10}" width="${28 + (c * 7 + r) % 9}" height="${86 - (c + r) % 3 * 10}"/>`).join('')).join('')}</g>
        <g fill="#a98a4e" opacity=".8">${[0, 1, 2, 3].map(r => [0, 1, 2, 3, 4, 5, 6, 7].map(c => `<rect x="${1198 + c * 42}" y="${122 + r * 136 + (c * 3 + r) % 4 * 6}" width="30" height="${86 - (c * 3 + r) % 4 * 6}"/>`).join('')).join('')}</g>
        <g stroke="#a98a4e" stroke-width="6">${[0, 1, 2, 3].map(r => `<path d="M60 ${218 + r * 136}H420M1180 ${218 + r * 136}H1540"/>`).join('')}</g>
        <rect x="380" y="600" width="840" height="22" fill="#4a3329"/><path d="M600 600l30-26h170l26 26z" fill="#efe6d3"/><path d="M713 574v26" stroke="#2a1d19" stroke-width="3"/>`;
    } else if (kind === 'talk') {
      fx = '24%';
      art = `${sky}<circle cx="1220" cy="470" r="80" fill="#f3d79a"/>${smoke}${far}
        <g fill="#2a1d19">${[[90, 60, 150], [260, 40, 140], [420, 90, 120], [150, 200, 130], [340, 190, 120], [40, 240, 90], [500, 200, 80]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
        <path d="M270 700V330M270 420Q210 380 170 300M280 380Q340 330 380 270" stroke="#2a1d19" stroke-width="40" fill="none" stroke-linecap="round"/>
        <g stroke="#2a1d19" stroke-width="4">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<path d="M${120 + i * 38} 280V${380 + (i * 37) % 90}"/>`).join('')}</g>`;
    } else {
      fx = '68%';
      art = `${sky}<circle cx="420" cy="460" r="90" fill="#f3d79a"/>${smoke}${far}
        <g fill="#2a1d19">${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 100 + 20}" y="540" width="10" height="60"/>`).join('')}</g><path d="M0 552H1600M0 580H1600" stroke="#2a1d19" stroke-width="5"/>
        <g fill="none" stroke="#2a1d19" stroke-width="6" stroke-linecap="round"><path d="M40 700Q50 630 20 590M40 700Q80 640 130 620M100 700Q110 650 170 630M1480 700Q1500 640 1570 610M1540 700Q1540 640 1510 600M1580 700Q1600 660 1600 650"/></g>`;
    }
    return `<svg viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" style="--fx:${fx}" aria-label="${esc(pl.name)}（插畫，不代表特定建築）" role="img">${art}</svg>
      <div class="place"><span>現在位置</span><b>${esc(pl.name)}</b></div><p class="cap">插畫示意，不代表特定建築</p>`;
  }
  async function runField(resumed) {
    closePanel(); renderBar();
    const S = E.S;
    const draw = () => {
      const a = E.currentAct();
      if (window.Hud) Hud.set({ where: a ? E.place(a.place).name : '' });
      $('#view').innerHTML = `<section class="field"><div class="scene">${fieldSVG(a)}</div>
        <aside class="ticket"><h3>第 ${S.day} 日行程</h3><ol>${S.plan.map((id, i) => `<li class="${i < S.run ? 'done' : i === S.run ? 'now' : ''}">${esc(actName(E.act(id)))}</li>`).join('')}</ol></aside></section>`;
      renderBar();
    };
    draw();
    if (resumed && S.run > 0 && !E.dayOver()) toast(`從第 ${S.run + 1} 個行程繼續`);
    while (!E.dayOver()) {
      const a = E.currentAct();
      draw();
      const res = await runEvent(a, `行程 ${S.run + 1}／${S.plan.length}`);
      const r = E.finishActivity(a.id, res.facts, res.extra, res.done, res.give);
      await showResult(a, r, res);
    }
    const d = S.day;
    E.endDay();
    showReport(d);
  }
  /** 四階段事件：① 發現疑問（對話）→ ② 前置查找（三張資料卡選一張）→ ③ 正式操作（一個主要玩法）→ ④ 保存成果（自動）。
      replay＝從道具箱重看：一樣四階段，但不給獎勵。 */
  const STAGES = ['發現疑問', '前置查找', '正式操作', '保存成果'];
  function stageBar(a, k, replay) {
    const used = E.S.hintLog[a.id] || 0;
    return `<div class="stagebar"><ol class="stages">${STAGES.map((t, i) => `<li class="${i < k ? 'done' : i === k ? 'now' : ''}"><i>${i + 1}</i>${t}</li>`).join('')}</ol>
      ${replay ? '<span class="replay-tag">重看</span>' : ''}
      ${k < 3 ? Hud.hint('ev-hint', used) : ''}</div>`;   // 電腦版第二輪：「提示」移到左下角的銘牌，三個小點表示用了幾級
  }
  function wireHint(root, a) {
    const b = root.querySelector('#ev-hint'); if (!b) return;
    let lv = E.S.hintLog[a.id] || 0;
    // 按「提示」：角色依目前的提示等級親自說明（分級不變，不直接給答案）；說完回到原本的操作。三級都用過：再按一次重聽全部
    b.onclick = async () => {
      if (lv >= 3) { await say(a.hints.map(hintLine), { kind: 'guide' }); return; }
      const cost = (E.D.rules.hint_cost || 0);
      lv++; const r = E.useHint(a.id, lv);
      Hud.dots(b, lv);
      if (cost) toast(`${E.D.rules.hint_cost_label} −${cost}，目前 ${r.score}`);
      await say([hintLine(a.hints[lv - 1])], { kind: 'guide' });
    };
  }
  async function runEvent(a, where, replay) {
    const sub = E.place(a.place).name;
    // A02 地圖室：小蘭要拿方框刻紋當理由，玩家得先親眼看過刻紋
    if (a.play === 'maproom' && !E.S.flags.seen_glyphs) await showGlyphs([['alan', '出發前，再看一眼箱子上的刻紋。']]);
    // ① 發現疑問
    // 人物第一次見面：不論先玩哪一關，第一次遇到陳小姐都先自我介紹（之後不再播）
    const chenHere = /"chen"|陳小姐/.test(JSON.stringify([a.intro, a.hints, a.doc && E.D.docs[a.doc]]));
    const meet = chenHere && !E.S.flags.met_chen ? ((E.D.inter.people.chen || {}).first_meet || []) : [];
    if (meet.length) { E.S.flags.met_chen = true; E.save(); }
    await say(meet.concat(a.intro && a.intro.length ? a.intro : [['alan', a.desc]]));
    if (a.play === 'archive' || a.play === 'maproom') {   // A01 資料室、A02 地圖室：查找、閱讀、操作都在同一個場景裡，不分階段
      const box = openPanel(actName(a), '', false, 'doc arc-panel');
      Hud.set({ where: a.play === 'archive' ? '資料室' : '地圖室' });   // 結束本次調查由玩法自己設定（草稿保留版）
      const res = await Games[a.play](box, ctx({ replay }), a);
      Hud.exit(null);
      if (res.done && a.outro && !res.saidOutro) await say(a.outro);   // A01 已在筆記本還打開時說過
      return res;
    }
    // ② 前置查找（v5.1 三種形式）：深度探索＝打開幾個地方翻找；圖資查找＝從圖資目錄調出需要的；快速準備＝三選一。可以操作很多次，選錯不扣分。
    let el = openPanel(actName(a), sub, false, 'doc');
    const lk = a.lookup, uses = (a.uses || []).filter(i => E.S.items.includes(i));
    const ent = c => { if (c.cat) { const x = E.source(c.cat); return { key: c.cat, cat: c.cat, title: x.title, kind: x.kind, desc: x.desc, status: x.status, year: x.year }; } return { key: c.t, title: c.t, kind: c.k, desc: c.d, ok: c.ok }; };
    let entries, need;
    if (lk.form === '圖資查找') { entries = lk.options.map(id => ent({ cat: id })); need = lk.need; }
    else if (lk.form === '深度探索') { entries = lk.groups.flatMap((g, gi) => g.cards.map(c => Object.assign(ent(c), { g: gi }))); need = lk.need; }
    else { entries = lk.cards.map((c, i) => Object.assign(ent(c), { key: 'q' + i })); need = ['q' + lk.answer]; }
    const card = (x) => `<button type="button" class="lk-card" data-k="${esc(x.key)}"><span class="kind">${esc(x.kind)}${x.status ? `・<i class="st st-${x.status}">${esc(x.status)}</i>` : ''}${x.cat && E.S.catalog.includes(x.cat) ? '<i class="have">已查過</i>' : ''}</span><b>${esc(x.title)}</b><small>${esc(x.year && x.year !== '—' ? x.year : x.desc)}</small></button>`;
    const body = lk.form === '深度探索'
      ? `<div class="drawers">${lk.groups.map((g, gi) => `<section class="drawer" data-g="${gi}"><button type="button" class="drawer-h" data-open="${gi}" aria-expanded="false">${esc(g.name)}</button><div class="lk-cards" hidden>${entries.filter(x => x.g === gi).map(card).join('')}</div></section>`).join('')}</div>`
      : lk.form === '圖資查找' ? `<div class="lk-cards maplist">${entries.map(card).join('')}</div>` : `<div class="lk-cards">${entries.map(card).join('')}</div>`;
    el.innerHTML = `${stageBar(a, 1, replay)}<div class="lookup form-${lk.form}"><p class="q">${esc(lk.q)}</p>
      ${uses.length ? `<p class="carry">${uses.map(i => `<span class="chip">${esc(E.item(i).name)}</span>`).join('')}</p>` : ''}
      ${body}<p class="lk-need"><b id="lk-n">0</b>／${need.length}</p>
      <p class="fb" id="lk-fb" role="status"></p><button type="button" class="plate hud-act" id="lk-go" hidden>開始調查<small></small></button></div>`;
    const lkEl = el.querySelector('.lookup');
    lkEl.dataset.need = JSON.stringify(need);   // 給自動測試用
    wireHint(el, a);
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const box = b.nextElementSibling; box.hidden = !box.hidden; b.setAttribute('aria-expanded', !box.hidden); });
    // 前置查找也能從設置結束（R2-07）：結果和第③階段中途結束一樣，算未完成、用掉這一格
    const how = await new Promise(res => {
      Hud.exit({ keep: false, replay, fn: () => res('exit') });
      const fb = el.querySelector('#lk-fb'), found = new Set();
      el.querySelectorAll('.lk-card').forEach(b => b.onclick = () => {
        const x = entries.find(e => e.key === b.dataset.k);
        if (need.includes(x.key)) {
          b.classList.add('right'); b.disabled = true; found.add(x.key);
          const saved = x.cat && E.addCatalog(x.cat);
          el.querySelector('#lk-n').textContent = found.size;
          if (found.size >= need.length) {
            fb.textContent = ''; fb.className = 'fb ok';
            const go = el.querySelector('#lk-go'); go.hidden = false; go.onclick = () => res('go');
          } else { void saved; fb.textContent = ''; }
        } else {
          b.classList.add('wrong');
          fb.textContent = '用不上。'; fb.className = 'fb no';
        }
      });
    });
    Hud.exit(null);
    if (how === 'exit') return { facts: [], done: false };
    // ③ 正式操作
    el = openPanel(actName(a), sub, false, 'doc');
    el.innerHTML = `${stageBar(a, 2, replay)}<div class="stage-b"></div>`;
    wireHint(el, a);
    const sb = el.querySelector('.stage-b');
    // 設置的「結束本次調查」＝按下玩法自己的結束鈕（完成判定照舊由玩法決定）；已經達成、畫面上出現「完成」時就不顯示
    const lvBtn = () => sb.querySelector('#leave');
    Hud.exit({ keep: false, replay, fn: () => { const lv = lvBtn(); if (lv) lv.click(); }, when: () => { const lv = lvBtn(); return !!lv && (lv.hidden || lv.classList.contains('ghost')); } });
    const res = await Games[a.play](sb, ctx({ replay }), a);
    Hud.exit(null);
    if (res.done && a.outro) await say(a.outro);
    return res;
  }
  function showResult(a, r, res) {
    const last = E.dayOver();
    const b = openPanel(actName(a), '', false, 'doc');
    const clues = r.newClues.map(id => E.clue(id));
    const items = r.newItems.map(id => E.item(id)), pages = r.done ? a.items.filter(i => !r.newItems.includes(i)) : [];
    b.innerHTML = `${stageBar(a, 3)}<div class="result">
      ${r.done ? '' : res && res.demo ? '<p class="lead"><i class="demo">DEMO 練習</i>沒有顯示史料圖磚，這次不取得證據；之後可以再排一次。</p>' : '<p class="lead">未完成，留在日誌裡。</p>'}
      ${clues.map(c => `<article class="card got new drop"><span class="hd"><span class="form">${esc(c.form)}</span><span class="stamp">新</span></span><b class="nm">${esc(c.name)}</b>${c.status ? `<i class="st st-${c.status}">${esc(c.status)}</i>` : ''}<span class="tx">${esc(E.clueView(c.id).claim || c.text)}</span></article>`).join('')}
      ${r.supplement ? (() => { const rec = E.records(r.supplement).find(x => x.act === a.id); return `<p class="small sup">${esc(cName(r.supplement))}：已經有這份證據，這次新增一筆調查紀錄${rec ? `。${esc(rec.finding)}` : ''}</p>`; })() : ''}
      ${r.partial ? `<p class="small sup">${esc(cName(r.partial.clue))}：還差一部分（${r.partial.need.map(x => esc(E.act(x) ? E.act(x).title : x)).join('、')}）</p>` : ''}
      ${items.length || pages.length ? `<div class="items-got">${items.map(i => `<span class="chip new">${esc(i.name)}</span>`).join('')}${pages.map(i => `<span class="chip">${esc(E.item(i).name)} ＋1 頁</span>`).join('')}</div>` : ''}

      <button type="button" class="plate hud-act" id="next">${last ? '結束今天的調查' : '前往下一站'}<small></small></button></div>`;
    return new Promise(res => $('#next').onclick = res);
  }
  /** 每日調查結算：B 的報紙版面「調查日報」 */
  function showReport(day) {
    const logs = E.dayLog(day), S = E.S;
    const b = openPanel(`第 ${day} 日・日報`, '', false, 'doc');
    const newClues = logs.flatMap(l => l.clues);
    const ready = E.D.deds.deductions.filter(d => !S.deds.includes(d.id) && d.set.every(c => S.clues.includes(c)));
    const st = E.schedState();
    const newToday = E.D.acts.filter(a => a.day === S.day).length;
    const next = { A: `明天有 ${st.avail.length} 個調查可以排${newToday ? `（其中 ${newToday} 個是新加入的）` : ''}，可以排 ${E.slotsFor(S.day)} 格。`, B: '明天沒有新的調查可排，先回事務所整理證據。', C: '調查池暫時空了，之後幾天還有新的調查。', D: '九份核心證據齊了，進入寶箱最終階段。', E: '原型的調查內容都完成了。' }[st.state];
    b.innerHTML = `<article class="report">
      <header class="rp-mast"><b>調查日報</b><span>第 ${day} 日・大林</span></header>
      <ul class="rp-list">${logs.map(l => `<li><b>${esc(actName(E.act(l.act)))}</b>${l.clues.length ? ` → ${l.clues.map(x => esc(cName(x))).join('、')}` : l.supplement ? `（補充${esc(cName(l.supplement))}）` : l.done ? '' : '（未完成）'}</li>`).join('')}</ul>
      <div class="rp-sum"><div><span>完成事件</span><b>${S.done.length}</b>／${E.D.acts.length}</div><div><span>新證據</span><b>${newClues.length}</b></div><div><span>證據合計</span><b>${S.clues.length}</b>／10</div><div><span>推理</span><b>${S.deds.length}</b>／${E.D.deds.deductions.length}</div></div>

      ${ready.length ? '<p class="next">證據板上可以拉紅線了。</p>' : ''}
      <button type="button" class="plate hud-act" id="home">回到事務所<small></small></button></article>`;
    $('#home').onclick = () => showRoom();
  }

  // ---------- 資料目錄（v5.1）：查閱過的資料與驗證狀態 ----------
  function openCatalog() {
    const S = E.S, all = E.D.catalog.sources;
    const b = openPanel('資料目錄', `${S.catalog.length}／${all.length}`, true, 'doc archive');
    b.innerHTML = `<div class="itembox"><p class="how">${E.D.catalog.statuses.map(x => `<i class="st st-${x}">${x}</i>`).join(' ')}</p>
      <ul class="items cat">${all.map(x => S.catalog.includes(x.id) ? `<li class="item got"><span class="kind">${esc(x.kind)}・<i class="st st-${x.status}">${esc(x.status)}</i></span><b>${esc(x.title)}</b>
        <p class="small">${esc(x.year)}</p><details class="more"><summary>說明</summary><p class="itx">${esc(x.desc)}</p><p class="small">來源：${esc(x.source)}${x.url ? `　<a href="${esc(x.url)}" target="_blank" rel="noopener">開啟出處</a>` : ''}<button type="button" class="copy-src" data-copy="${esc(x.source + (x.url ? ' ' + x.url : ''))}">複製來源</button></p></details></li>`
        : `<li class="item off"><span class="kind">${esc(x.kind)}</span><b>尚未查閱</b></li>`).join('')}</ul></div>`;
    wireCopy(b);
  }
  /** 文字不能反白，所以來源要用專用按鈕複製 */
  function wireCopy(root) {
    root.querySelectorAll('[data-copy]').forEach(c => c.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      const t = c.dataset.copy; let ok = false;
      try { await navigator.clipboard.writeText(t); ok = true; } catch (err) {
        const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
        try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove();
      }
      c.textContent = ok ? '已複製' : '無法複製'; c.classList.toggle('ok', ok); setTimeout(() => { c.textContent = '複製來源'; c.classList.remove('ok'); }, 1600);
    });
  }

  // ---------- 道具箱：道具 I01–I12（文字由 Sammi 撰寫）＋重看做過的調查（不占行程格、不給獎勵） ----------
  function openItems() {
    const S = E.S;
    const b = openPanel('道具箱', `${S.items.length}／${E.D.items.length}`, true, 'doc archive');
    b.innerHTML = `<div class="itembox">
      <ul class="items">${E.D.items.map(it => {
        const got = S.items.includes(it.id), pages = S.pages[it.id] || [];
        return got ? `<li class="item got"><b>${esc(it.name)}</b>
          ${it.text ? `<p class="itx">${esc(it.text)}</p>` : ''}
          <ol class="pages">${pages.map(id => `<li><span>${esc(actName(E.act(id)))}</span><button type="button" class="b ghost" data-replay="${id}">重看</button></li>`).join('')}</ol>
          ${Games._records && Games._records(it.id).length ? `<button type="button" class="b" data-records="${it.id}">展開地圖紀錄（${Games._records(it.id).length}）</button>` : ''}</li>`
          : `<li class="item off"><b>？</b>${Games._records && Games._records(it.id).length ? `<button type="button" class="b ghost" data-records="${it.id}" data-practice="1">DEMO 練習紀錄（${Games._records(it.id).length}）</button>` : ''}</li>`;   // 還沒正式取得道具，但有 DEMO 練習紀錄：可以看，標明是練習
      }).join('')}</ul></div>`;
    b.querySelectorAll('[data-records]').forEach(x => x.onclick = async () => {
      const it = E.item(x.dataset.records), r = openPanel(x.dataset.practice ? 'DEMO 練習紀錄' : it.name, '地圖調查紀錄', false, 'doc');
      r.innerHTML = '<div id="rec-box"></div><div class="result"><button type="button" class="plate" id="back-items">回到道具箱<small></small></button></div>';
      $('#back-items').onclick = openItems;
      await Games.i02View(r.querySelector('#rec-box'));
    });
    b.querySelectorAll('[data-replay]').forEach(x => x.onclick = async () => {
      const a = E.act(x.dataset.replay);
      await runEvent(a, '重看', true);
      const r = openPanel('重看結束', actName(a), false, 'doc');
      r.innerHTML = `<div class="result"><button type="button" class="plate" id="back-items">回到道具箱<small></small></button></div>`;
      $('#back-items').onclick = openItems;
    });
  }

  // ---------- 寶箱（A：黃銅機關）：觀察、正式挑戰、排出密碼、開箱 ----------
  function openChest() {
    const S = E.S;
    const b = openPanel('上鎖的木箱', S.opened ? '已打開' : `機關 ${E.solvedCount()}／3`, true, 'brass');
    const known = !!S.flags.engraving;   // ev_engraving 之前，只看得到刻紋，還不知道各自的意義
    const rows = E.D.chest.locks.map(l => {
      const i = E.lockInfo(l.id);
      if (!known) l = Object.assign({}, l, { name: Glyphs.name(l.id) + '刻紋', subtitle: '' });
      const head = { solved: `已取得<b class="digit">${esc(i.label || i.digit)}</b>`, ready: `可以正式挑戰${i.step ? `（已解 ${i.step}／${l.steps.length} 題）` : ''}`, observe: '尚未鬆動' }[i.state];
      return `<li class="lock ${i.state}"><div class="lk-h"><span class="nm">${esc(l.name)}<small>${esc(l.subtitle)}</small></span><span class="st">${head}</span>${i.state === 'ready' ? `<button type="button" class="plate" data-lock="${l.id}">挑戰<small></small></button>` : ''}</div>
        
        <ul class="need">${i.checks.map(c => `<li class="${c.ok ? 'ok' : ''}">${c.ok ? '✓' : '○'} ${esc(c.name)}</li>`).join('')}</ul>
        ${l.note ? `<details class="more"><summary>資料狀態</summary><p class="small">${esc(l.note)}</p></details>` : ''}</li>`;
    }).join('');
    const code = E.allSolved() && !S.opened;
    const pic = `<div class="chest-pic" aria-hidden="true">${E.D.chest.locks.map(l => { const st = S.locks[l.id]; return `<span class="lk lk-${l.id} ${st && st.solved ? 'on' : ''}">${st && st.solved ? esc(sealOf(l.id)) : Glyphs.svg(l.id, 'engraved')}</span>`; }).join('')}${S.opened ? '<span class="lit"></span>' : ''}</div>`;
    b.innerHTML = `<div class="chest">${pic}
      <ul class="locks">${rows}</ul>
      ${code ? '<section class="code" id="code"></section>' : ''}
      ${S.opened ? '<button type="button" class="plate" id="see-end">看箱子裡的東西<small>結局尚未定稿</small></button>' : ''}</div>`;
    b.querySelectorAll('[data-lock]').forEach(x => x.onclick = async () => {
      const l = E.D.chest.locks.find(k => k.id === x.dataset.lock);
      const el = openPanel(`${l.name}機關`, '正式挑戰', false, 'doc');
      Hud.set(Object.assign(officeCtx('寶箱'), { office: () => { const bk = el.querySelector('#back'); if (bk) bk.click(); } }));   // 返回事務所＝「先回事務所」（進度保留）
      const r = await Games.lockChallenge(el, ctx(), l.id);
      renderBar();
      if (r === 'solved') {
        openChest();
        await say([['alan', `開了一道！我們拿到「${E.S.locks[l.id].label}」。`]].concat(E.allSolved() ? [['alan', '三枚印記都到手了。最後的調查手稿寫著順序：歷史之印、地景之印、變遷之印。']] : []));
      }
      else { await showRoom(); toast('進度已保留，想好再回來挑戰。'); }
    });
    if (code) codePanel(b.querySelector('#code'));
    const se = b.querySelector('#see-end'); if (se) se.onclick = showEnd;
    if (!S.flags.seen_glyphs) glyphCloseup(b, [['me', '三道鎖上各刻著一個圖案：方框、煙囪、田字格。'], ['alan', '看不出是什麼意思……先記下來吧。']]);
  }
  /** 第一次看寶箱：刻紋特寫。只給看，不解釋意義（意義留給 ev_engraving） */
  async function glyphCloseup(box, lines) {
    E.S.flags.seen_glyphs = true; E.save();
    box.insertAdjacentHTML('afterbegin', `<div class="glyph-close" id="glyph-close">${E.D.chest.locks.map(l => `<figure>${Glyphs.svg(l.id, 'engraved big')}<figcaption>${esc(Glyphs.name(l.id))}</figcaption></figure>`).join('')}</div>`);
    await say(lines);
    const g = box.querySelector('#glyph-close'); if (g) g.classList.add('small');
  }
  async function showGlyphs(lines) {
    const b = openPanel('上鎖的木箱', '刻紋', false, 'brass');
    b.innerHTML = '<div class="chest"></div>';
    await glyphCloseup(b.querySelector('.chest'), lines);
    closePanel();
  }
  function codePanel(box) {
    const locks = E.D.chest.locks;
    let order = locks.map(l => l.id).reverse();
    const draw = (msg, cls) => {
      box.innerHTML = `<h3>放入印記</h3>
        <ol class="order dial">${order.map((id, i) => { const l = locks.find(k => k.id === id); return `<li><span class="yr seal">${esc(sealOf(id))}</span><span class="tx">${esc(E.S.locks[id].label)}</span><span class="mv"><button type="button" data-i="${i}" data-d="-1" aria-label="上移" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-i="${i}" data-d="1" aria-label="下移" ${i === order.length - 1 ? 'disabled' : ''}>↓</button></span></li>`; }).join('')}</ol>
        <p class="fb ${cls || ''}" id="codefb" role="status">${msg || ''}</p><button type="button" class="plate" id="open-box">按下凹槽<small></small></button>`;
      box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, j = i + +b.dataset.d; [order[i], order[j]] = [order[j], order[i]]; draw(); });
      box.querySelector('#open-box').onclick = async () => {
        if (E.tryOpen(order)) { await say([['narr', '喀。三枚印記嵌進凹槽的瞬間，箱蓋鬆開了。']]); showEnd(); }
        else draw('凹槽沒有反應。再翻開最後的調查手稿，看看印記的順序。', 'no');
      };
    };
    draw();
  }

  // ---------- 原型結束畫面（企劃 E 狀態）：不讓玩家無限推進空白的日期 ----------
  function showEnd() {
    const S = E.S, end = E.D.chest.ending;
    const b = openPanel(S.opened ? '箱子打開了' : '原型內容到這裡', '原型結束', true, 'doc');
    const missing = E.D.clues.filter(c => !S.clues.includes(c.id));
    b.innerHTML = `<article class="report ending">
      <header class="rp-mast"><b>${S.opened ? '結案報告' : '調查暫停'}</b><span>第 ${S.day} 日</span></header>
      ${S.opened ? `<div class="end-slot"><p class="tag2">結局：${esc(end.status)}</p><p>${end.text ? esc(end.text) : '箱子裡的財富、委託人的身分與結局文字，依企劃保留為可修改內容，尚未定稿。'}</p><p class="small">${esc(end.note)}</p></div>`
        : '<p>原型目前能玩的調查都做完了。完整版的後續內容還沒有製作，所以日期不會再往前推。</p>'}
      <div class="rp-sum"><div><span>完成事件</span><b>${S.done.length}</b>／${E.D.acts.length}</div><div><span>證據</span><b>${S.clues.length}</b>／10</div><div><span>推理</span><b>${S.deds.length}</b>／${E.D.deds.deductions.length}</div><div><span>道具</span><b>${S.items.length}</b>／${E.D.items.length}</div><div><span>資料目錄</span><b>${S.catalog.length}</b>／${E.D.catalog.sources.length}</div><div><span>調查天數</span><b>${S.day - (S.phase === 'room' ? 1 : 0)}</b></div><div><span>看過提示</span><b>${S.hints}</b> 次</div></div>
      ${missing.length ? `<p><b>還沒取得：</b>${missing.map(c => esc(c.name)).join('、')}</p>` : ''}
      <details class="more"><summary>資料狀態</summary><p class="small">仍是 DEMO 或待補：C07、C08 的土地利用資料；A03、A10、A14、A20 的實景照片（11/28 拍攝）；1939／1953 鐵路是否為糖鐵；第二道機關的目標（待核對）；道具說明文字；人物立繪；圖磚的公開展示授權。</p></details>
      <button type="button" class="plate" id="home">回到事務所<small></small></button></article>`;
    $('#home').onclick = () => showRoom();
  }

  async function boot() {
    try { await E.loadData(); }
    catch (e) {
      $('#view').innerHTML = `<p class="err">資料讀取失敗：${esc(e.message)}<br>請用本機伺服器開啟（在這個資料夾執行 <code>python3 -m http.server 8769</code>，再打開 http://localhost:8769/）。直接雙擊 HTML 檔，瀏覽器會擋住資料讀取。</p>`;
      return;
    }
    E.load(); showTitle();
  }
  window.UI = { say, toast, showRoom, showTitle, openBoard, openSchedule, openChest, showEnd, openItems };
  document.addEventListener('DOMContentLoaded', boot);
})();
