/* 黃昏事務所 2.0｜共用場景互動（G2Scene；R3.1 GDD V0.3.4 D02／D08、UX01／UX03）
   - 工具取得（D02）：場景拾取 pick、探索發現（抽屜等容器內）take、劇情交付 give。三者都經過 acquire()：
     檢視工具 → 玩家按「收下」→ unlockTool（存檔沿用 tools[id].got，不改格式）→ 工具列出現。已取得的不再出現、不重複發放。
   - 地圖室 V2（D08）：母圖 MR-V2.webp（美術原始素材/01_場景/地圖室/地圖室.png）＋五層抽屜「開啟」局部差分 MR-V2-D1～D5.webp
     （由同名「…抽屜開啟.png」裁切、羽化；母圖與開啟圖整張重繪色差約 6/255，整張切換會閃，所以只疊局部）。
     同時最多開一層；開啟的抽屜擋住下一層（下一層熱點停用、不可穿透點擊）；再點開著的抽屜就關上。標籤已畫在美術上，不疊字。
   - 觀察場景（UX01 手機）：短暫標出所有可互動物件。 */
(function (root) {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sfx = n => root.Sfx && root.Sfx.play(n);
  const tool = id => (root.G2_TOOLS || []).find(t => t.id === id) || { id, name: id, term: '', use: '' };

  // ---------- 工具取得 ----------
  /** 取得演出：顯示工具與用途，玩家按「收下」才放進工具列。回傳 Promise<boolean>（是否收下）。已取得 → 直接 false */
  async function acquire(S, id, day, opt = {}) {
    if (S.tools[id] && S.tools[id].got) return false;
    const t = tool(id);
    const r = await root.G2View.open({ kind: 'prop', img: `art/tools/${id}.webp`, alt: t.name, kicker: (opt.kicker || '找到調查工具') + (t.short ? `・${t.short}` : ''),
      title: t.name, html: `${opt.lead ? `<p>${opt.lead}</p>` : ''}<p>${esc(t.use)}</p><p class="small tool-later">它在 GIS 裡的正式術語，第一次用成功後會記在黃昏手帖裡。</p>`,
      note: opt.note || '收下後，工具會出現在下方的工具列。', actions: [{ id: 'take', label: opt.take || '收下', primary: true }, { id: 'later', label: '先不用' }] });
    if (r !== 'take') return false;
    root.G2State.unlockTool(S, id, day); sfx('item');
    document.dispatchEvent(new CustomEvent('g2:tool', { detail: { id } }));
    if (opt.save) opt.save();
    if (opt.after) await opt.after(t);
    return true;
  }
  /** 場景上的拾取物（獨立圖層）：items [{ tool, x, y, w, h, label, rot }]，只畫還沒取得、when() 成立的 */
  function picksHtml(S, items) {
    return items.filter(it => !(S.tools[it.tool] && S.tools[it.tool].got) && (!it.when || it.when())).map(it =>
      `<button type="button" class="arc-hot sc-pick" id="pick-${it.tool}" data-pick="${it.tool}" data-tip="${esc(it.label || tool(it.tool).name)}" aria-label="拾取：${esc(tool(it.tool).name)}"
        style="left:${it.x}%;top:${it.y}%;width:${it.w}%;height:${it.h}%"><img src="art/tools/${it.tool}.webp" alt="" draggable="false" style="${it.rot ? `transform:rotate(${it.rot}deg)` : ''}"></button>`).join('');
  }
  /** 綁定拾取物；opt：{ S, day, items, save, busy, after(id) } */
  function bindPicks(el, opt) {
    el.querySelectorAll('[data-pick]').forEach(b => b.onclick = async () => {
      if (opt.busy && opt.busy()) return;
      const id = b.dataset.pick, it = opt.items.find(x => x.tool === id) || {};
      const ok = await acquire(opt.S, id, opt.day, { kicker: '場景拾取', lead: it.lead, save: opt.save });
      if (ok) { b.remove(); if (opt.after) opt.after(id); }
    });
  }

  /** UR-048 A（P2-2）：工具的統一寫法「名稱・用途」 */
  const toolTag = id => { const t = tool(id); return t ? (t.short ? `${t.name}・${t.short}` : t.name) : id; };
  /** 必要工具保底（R3.1 階段 3）：玩家要做的事需要某件工具、卻還沒取得時——
      第一次：小蘭說明工具在哪裡（不給）；第二次起：小蘭把工具拿來，玩家按「收下」。回傳是否已有工具。
      o：{ where（地點說明）, save, force（直接交付） }。次數記在 S.flags.need_<id>（選填，不改格式）。 */
  async function needTool(S, id, day, o = {}) {
    if (S.tools[id] && S.tools[id].got) return true;
    const t = tool(id), k = 'need_' + id, n = S.flags[k] = (S.flags[k] || 0) + 1; if (o.save) o.save();
    const say = l => root.G2Vn.say(l, { kind: 'guide' });
    if (!o.force && n < 2) { await say([['alan', `這一步要用「${t.name}」${t.short ? `（${t.short}）` : ''}。${o.where ? `它在${o.where}。` : ''}找到後點一下，把它收下。`, 'Curious']]); return false; }
    await say([['alan', `${o.where ? `${t.name}在${o.where}——` : ''}我去幫你拿過來！`, 'Surprised']]);
    return acquire(S, id, day, { kicker: '小蘭幫你拿來', lead: o.where ? `小蘭從${o.where}拿來了${t.name}。` : '', save: o.save });
  }

  // ---------- 地圖室 V2：五層抽屜 ----------
  const MAPROOM = {
    bg: 'art/scenes/MR-V2.webp', alt: '地圖室（插畫，不代表特定建築）',
    drawers: [
      { n: 1, name: '歷史地圖', tag: 'R-' }, { n: 2, name: '航照影像', tag: 'K-' }, { n: 3, name: '土地利用', tag: 'K-' },
      { n: 4, name: '交通路網', tag: 'K-' }, { n: 5, name: '地方文獻', tag: 'R-' },
    ],
    // 關閉時的抽屜面板（母圖實量，%）
    front: [[4.4, 50.9, 30.0, 6.6], [4.4, 58.3, 30.0, 6.5], [4.4, 65.5, 30.0, 6.6], [4.4, 72.8, 30.0, 6.4], [4.4, 80.0, 30.0, 6.5]],
    // 開啟差分的位置（%，對應 MR-V2-Dn.webp）
    patch: [[1.556, 46.971, 35.667, 21.679], [0.598, 55.473, 36.625, 23.379], [0.598, 62.274, 36.625, 24.23], [0.598, 69.926, 37.104, 21.679], [2.035, 76.727, 34.71, 22.529]],
  };
  /** 抽屜熱點與開啟差分。open：目前開著的層（0＝都關）；seen：{n:true} 已看過 */
  function drawersHtml(open, seen) {
    const M = MAPROOM, o = open || 0;
    const patch = o ? (() => { const p = M.patch[o - 1]; return `<img class="mr2-open" id="mr2-open" src="art/scenes/MR-V2-D${o}.webp" alt="" aria-hidden="true" draggable="false" style="left:${p[0]}%;top:${p[1]}%;width:${p[2]}%;height:${p[3]}%">`; })() : '';
    return patch + M.drawers.map((d, i) => {
      const hid = o && d.n === o + 1, isOpen = d.n === o;   // 開著的抽屜擋住下一層
      const r = isOpen ? [M.patch[i][0] + 1, M.patch[i][1] + 4, M.patch[i][2] - 2, M.patch[i][3] - 8] : M.front[i];
      return `<button type="button" class="arc-hot m2-drawer mr2-drawer ${seen && seen[d.n] ? 'seen' : ''} ${isOpen ? 'open' : ''}" id="dr-${d.n}" data-dr="${d.n}"
        data-tip="${isOpen ? '關上抽屜' : d.name}" ${hid ? 'disabled aria-disabled="true" tabindex="-1" data-blocked="1"' : ''}
        style="left:${r[0]}%;top:${r[1]}%;width:${r[2]}%;height:${r[3]}%" aria-label="收納櫃第 ${d.n} 層：${d.name}${isOpen ? '（開著，按一下關上）' : hid ? '（被上一層擋住）' : ''}"></button>`;
    }).join('');
  }
  /** 綁定抽屜：opt { get(), set(n), onOpen(n)（開啟後顯示內容）, busy(), redraw() } */
  function bindDrawers(el, opt) {
    el.querySelectorAll('[data-dr]').forEach(b => b.onclick = async () => {
      if (b.disabled || (opt.busy && opt.busy())) return;
      const n = +b.dataset.dr;
      if (opt.get() === n) { opt.set(0); sfx('drawer'); opt.redraw(); return; }
      opt.set(n); sfx('drawer'); opt.redraw();
      if (opt.onOpen) await opt.onOpen(n);
    });
  }

  // ---------- 觀察場景（UX01） ----------
  function observe(scope) {
    const list = [...(scope || document).querySelectorAll('.arc-hot:not([disabled]),.fx-spot')];
    list.forEach(e => { e.classList.remove('sc-observe'); void e.offsetWidth; e.classList.add('sc-observe'); });
    setTimeout(() => list.forEach(e => e.classList.remove('sc-observe')), 2600);
    return list.length;
  }
  // ---------- R3.1 共用場景互動（UR-007、010）：物件本身的動作；觸控裝置進場「呼吸」提示（UR-003、009，取代顯示可調查／觀察場景按鈕） ----------
  const touch = () => { try { return matchMedia('(hover: none)').matches; } catch (e) { return false; } };
  let lastBreathe = null;
  /** 可調查物件依序柔光一次。只在觸控裝置、且同一個場景（key）進入時跑一次；force＝不論裝置都跑（測試用） */
  function breathe(scope, key, force) {
    if (!force && (!touch() || key === lastBreathe)) return 0; lastBreathe = key;
    const list = [...(scope || document).querySelectorAll('.hot,.arc-hot:not([disabled]),.fx-spot')];
    list.forEach((e, i) => setTimeout(() => { e.classList.remove('sc-breathe'); void e.offsetWidth; e.classList.add('sc-breathe'); setTimeout(() => e.classList.remove('sc-breathe'), 1800); }, i * 120));
    return list.length;
  }
  /** 事務所（序章～第四日共用）：門扇、木箱、窗、黑板的局部圖層（css/roomfx.css），加上懸停／鍵盤焦點時的物件動作與名牌。手機按下由各日的 data-press 觸發同一組動作 */
  function roomFx(room, opt) {
    if (!room) return;
    // 木箱三凹槽：依三枚印記（歷史、地景、變遷）亮起；第一次看到新亮起的那格時亮一下（記在 dalin2-socklit，不進存檔）
    const lit = (() => { const EV = root.G2Evidence, s = opt && opt.S; if (!EV || !s || !s.evidence) return []; const DAYOF = { history: 1, landscape: 3, change: 4 }, done = s.daysDone || [];   // 印記在當日結算時才「取得」：推理完成但還沒結算，凹槽不先亮（UR-025 正常流程驗收發現）
      return ['history', 'landscape', 'change'].filter(id => { try { return EV.sealOk(s, id) && done.includes(DAYOF[id]); } catch (e) { return false; } }); })();
    let seenLit = ''; try { seenLit = localStorage.getItem('dalin2-socklit') || ''; } catch (e) { /* 無痕模式 */ }
    const fresh = lit.filter(id => !seenLit.split(',').includes(id)); if (fresh.length) setTimeout(() => { if (room.isConnected) try { localStorage.setItem('dalin2-socklit', lit.join(',')); } catch (e) { /* 無痕模式 */ } }, 2800);   // 播完亮一下才記（畫面重繪時不吃掉）
    const box = room.querySelector('.box'), bg = box && box.querySelector('.bgimg');
    if (bg && !box.querySelector('.fx-door')) bg.insertAdjacentHTML('afterend', '<div class="fx-obj fx-board" aria-hidden="true"></div><div class="fx-obj fx-window" aria-hidden="true"></div><div class="fx-obj fx-chest" aria-hidden="true"><i class="shadow"></i><div class="wrap"><i class="body"></i><i class="sock s1"></i><i class="sock s2"></i><i class="sock s3"></i><i class="lock"></i><i class="glint"></i></div></div><div class="fx-obj fx-flower" aria-hidden="true"><i></i></div><div class="fx-obj fx-lens" aria-hidden="true"><i></i></div><div class="fx-obj fx-door" aria-hidden="true"><i class="gap"></i><i class="spill"></i><i class="leaf"></i></div>');
    // 舊信、調查日誌：同一張 SVG 拆成可動圖層（ART props ENV-B／F、JRN-P／C），包在原本的 .desk-item 位置裡；懸停時封口掀起、封面以書脊為軸打開一點
    const env = room.querySelector('img.desk-item.denv');
    if (env) { const w = document.createElement('span'); w.className = env.className + ' dk-wrap'; w.setAttribute('aria-hidden', 'true'); if (env.dataset.art) w.dataset.art = env.dataset.art; w.innerHTML = '<img src="art/props/ENV-B.svg" alt="" draggable="false"><img class="dk-flap" src="art/props/ENV-F.svg" alt="" draggable="false">'; env.replaceWith(w); }
    const jrn = room.querySelector('img.desk-item.jrn');
    if (jrn) { const mk = room.querySelector('img.desk-item.jrn-mark'), w = document.createElement('span'); w.className = jrn.className + ' dk-wrap'; w.setAttribute('aria-hidden', 'true'); if (jrn.dataset.art) w.dataset.art = jrn.dataset.art; w.innerHTML = `<img src="art/props/JRN-P.svg" alt="" draggable="false"><span class="dk-cover"><img src="art/props/JRN-C.svg" alt="" draggable="false">${mk ? `<img src="${mk.getAttribute('src')}" alt="" draggable="false">` : ''}</span>`; jrn.replaceWith(w); if (mk) mk.remove(); }
    ['history', 'landscape', 'change'].forEach((id, i) => { const k = room.querySelector('.fx-chest .s' + (i + 1)); if (k) { k.classList.toggle('lit', lit.includes(id)); k.classList.toggle('new', fresh.includes(id)); } });
    room.querySelectorAll('.hot[data-tag]').forEach(h => {
      const t = room.querySelector(`.tag[data-for="${h.dataset.tag}"]`);
      const on = () => { if (t) t.classList.add('show'); room.dataset.hover = h.dataset.tag; }, off = () => { if (t) t.classList.remove('show'); if (room.dataset.hover === h.dataset.tag) delete room.dataset.hover; };
      h.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') on(); }); h.addEventListener('pointerleave', off); h.addEventListener('focus', on); h.addEventListener('blur', off);
    });
  }
  // ---------- 場景物件動作（UR-007、UR-010；不需新美術）----------
  /* 從場景原圖切出物件本身（書脊、抽屜面、櫃門、書頁、羅盤）做動作，或在物件上加光影（窗光、紙面反光、燈光、花瓣）。
     r：原圖像素 [x, y, 寬, 高]；on：對應的熱點（資料室 #ar-、地圖室 #mr-／#dr-、外勤 .fx-spot[data-spot]）。
     只疊圖層、不動熱點，點擊範圍與判定不變；書架每層用同樣的動作，不暗示哪一層有東西。 */
  const OFX_LIB = [
    { k: 'slide', r: [150, 285, 22, 74], on: '#ar-shelfL,.fx-spot[data-spot=shelf],.fx-spot[data-spot=l1]' },
    { k: 'slide', r: [198, 475, 20, 71], on: '.fx-spot[data-spot=l2]' },
    { k: 'slide', r: [1391, 285, 23, 74], on: '#ar-shelfR,.fx-spot[data-spot=shelfR],.fx-spot[data-spot=r1]' },
    { k: 'slide', r: [1334, 474, 18, 72], on: '.fx-spot[data-spot=r2]' },
    { k: 'pull', r: [684, 771, 302, 51], on: '#ar-drawer' },
    { k: 'swing', r: [54, 577, 94, 123], on: '#ar-cab' },
    { k: 'flip', r: [814, 582, 198, 132], on: '#ar-book,.fx-spot[data-spot=book],.fx-spot[data-spot=cards]' },
    { k: 'glint', r: [1073, 612, 257, 108], on: '#ar-map,.fx-spot[data-spot=map]' },
    { k: 'glint', r: [680, 92, 320, 428], on: '#ar-window' },
    { k: 'petal', r: [1060, 492, 52, 52], on: '#ar-flower' },
  ];
  const OFX = {
    'library.jpg': { W: 1672, H: 941, s: OFX_LIB },
    'MR-V2.webp': { W: 1671, H: 941, s: [
      { k: 'spin', r: [191, 123, 186, 186], on: '#mr-compass' },
      ...MAPROOM.front.map((f, i) => ({ k: 'pull', pct: f, on: `#dr-${i + 1}:not(.open)` })),
      { k: 'grow', r: [1137, 145, 215, 300], on: '#mr-scrolls' },
      { k: 'glint', r: [655, 62, 355, 415], on: '#mr-window' },
      { k: 'glow', r: [680, 400, 170, 190], on: '#mr-lamp,#mr-desk' },
      { k: 'glint', r: [770, 528, 680, 122], on: '#mr-desk' },
      { k: 'petal', r: [445, 250, 110, 90], on: '#mr-vase' },
    ] },
    'SC-06A.webp': { W: 1672, H: 941, s: [{ k: 'pull', r: [205, 405, 1265, 66], on: '.fx-spot[data-spot=drawer]' }] },
    'SC-11.webp': { W: 1672, H: 941, s: [
      { k: 'slide', r: [127, 359, 21, 103], on: '.fx-spot[data-spot=shelf]' },
      { k: 'pull', r: [486, 540, 72, 41], on: '.fx-spot[data-spot=cabinet]' },
      // AN-38：展示板上的照片與便條被風掀一下（以上緣圖釘為軸），桌上紙張反光
      { k: 'flutter', r: [624, 208, 118, 90], on: '.fx-spot[data-spot=board]' },
      { k: 'flutter f2', r: [624, 304, 120, 88], on: '.fx-spot[data-spot=board]' },
      { k: 'flutter f3', r: [1112, 354, 126, 92], on: '.fx-spot[data-spot=board]' },
      { k: 'flutter f2', r: [1102, 192, 80, 110], on: '.fx-spot[data-spot=board]' },
      { k: 'lift', r: [826, 722, 160, 64], on: '.fx-spot[data-spot=desk]' },
    ] },
    // AN-33：三堆文具，懸停時那一堆被拿起一點（每堆動作相同）
    'SC-06B.webp': { W: 1672, H: 941, s: [
      { k: 'lift', r: [234, 376, 301, 207], on: '.fx-spot[data-spot=books]' },
      { k: 'lift', r: [552, 376, 401, 207], on: '.fx-spot[data-spot=papers]' },
      { k: 'lift', r: [953, 376, 502, 207], on: '.fx-spot[data-spot=tools]' },
    ] },
    // AN-34：抽屜底板四周的縫透出光；布拉環被拉起一下
    'SC-06C.webp': { W: 1671, H: 941, s: [
      { k: 'seam', r: [256, 506, 1160, 188], on: '.fx-spot[data-spot=board],.fx-spot[data-spot=ring]' },
      { k: 'sway', r: [758, 528, 150, 108], on: '.fx-spot[data-spot=ring]' },
    ] },
  };
  /** stage：含 .arc-bg 或 .fx-bg 的場景容器；依背景檔名找動作表。重繪後再呼叫一次即可 */
  function objFx(stage) {
    const bg = stage && stage.querySelector('.arc-bg,.fx-bg'); if (!bg) return;
    const src = bg.getAttribute('src'), T = OFX[src.split('/').pop()]; if (!T) return;
    if (!stage.querySelector('.ofx')) {
      const P = n => +n.toFixed(3);
      bg.insertAdjacentHTML('afterend', T.s.map(s => {
        const [x, y, w, h] = s.pct ? [s.pct[0] * T.W / 100, s.pct[1] * T.H / 100, s.pct[2] * T.W / 100, s.pct[3] * T.H / 100] : s.r;
        const crop = `background-image:url(${src});background-size:${P(T.W / w * 100)}% ${P(T.H / h * 100)}%;background-position:${P(x / (T.W - w) * 100)}% ${P(y / (T.H - h) * 100)}%`;
        return `<div class="ofx ${s.k.split(' ').map(c => /^f\d$/.test(c) ? c : 'ofx-' + c).join(' ')}" data-on="${esc(s.on)}" aria-hidden="true" style="left:${P(x / T.W * 100)}%;top:${P(y / T.H * 100)}%;width:${P(w / T.W * 100)}%;height:${P(h / T.H * 100)}%"><i class="gap"></i><i class="pc" style="${crop}"></i></div>`;
      }).join(''));
    }
    if (stage._ofx) return; stage._ofx = true;
    const HOT = '.arc-hot,.fx-spot';
    const set = h => stage.querySelectorAll('.ofx').forEach(l => {
      let m = false; try { m = !!h && !h.disabled && h.matches(l.dataset.on); } catch (e) { /* 選擇器錯誤時不動 */ }
      if (m && !l.classList.contains('on')) { l.classList.remove('on'); void l.offsetWidth; }
      l.classList.toggle('on', m);
    });
    let cur = null; const to = h => { if (h !== cur) { cur = h; set(h); } };
    stage.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') to(e.target.closest(HOT)); });
    stage.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && !(e.relatedTarget && cur && cur.contains(e.relatedTarget))) to(e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest(HOT) : null); });
    stage.addEventListener('focusin', e => to(e.target.closest(HOT)));
    stage.addEventListener('focusout', () => to(null));
    // 觸控點擊：先播 0.26 秒動作再開啟（同事務所的 data-press；R3.1 §3）。減少動態時不延遲
    stage.addEventListener('click', e => {
      const h = e.target.closest(HOT); if (!h || h._ofxReplay || Date.now() - (stage._ofxTouch || 0) > 800) return;
      const red = root.G2Front && root.G2Front.reduced && root.G2Front.reduced();
      const has = [...stage.querySelectorAll('.ofx')].some(l => { try { return h.matches(l.dataset.on); } catch (x) { return false; } });
      if (!has || red) return;
      e.stopPropagation(); e.preventDefault(); stage._ofxTouch = 0;
      setTimeout(() => { if (!h.isConnected) return; h._ofxReplay = true; h.click(); h._ofxReplay = false; }, 260);
    }, true);
    stage.addEventListener('click', () => { if (Date.now() - (stage._ofxTouch || 0) < 800) return; setTimeout(() => { cur = null; set(null); }, 0); });   // 點下後畫面多半重繪（抽屜開關、彈窗），先收回
    // 觸控：按下就播一次（點擊照常開啟），放開後收回
    stage.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const h = e.target.closest(HOT); if (!h) return; stage._ofxTouch = Date.now(); to(h); clearTimeout(stage._ofxT); stage._ofxT = setTimeout(() => to(null), 700); });
  }
  // ---------- 沉浸式目標面板（UX02）＋觀察場景按鈕（UX01） ----------
  /** 左上角今日目標：點目標開筆記本；可收合（偏好存在 dalin2-goal-min，不進存檔）；「觀察場景」短暫標出可互動物件 */
  /** moves：快速移動（UX09）[{ id, label, go() }]；只放「去過、且目前不在」的地點，由呼叫端判斷不能跳過劇情 */
  // 常駐 UI 讓位（R3.1 UI 安全區，46 號文件）：滑鼠移到某個可調查物件、而目標便箋或工具列蓋住它的一部分時，
  // 那塊 UI 淡到幾乎透明、可點穿，物件整個露出來；移開後恢復。鍵盤聚焦同樣處理。不改熱點、不改判定
  const YIELD_UI = '.goal-wrap,.toolbar', YIELD_HOT = '.room .hot,.arc-hot,.fx-spot,.sc-pick';
  function uiYield(h) {
    const hb = h && h.getBoundingClientRect();
    if (hb && h.matches('.arc-hot,.fx-spot')) h.classList.toggle('tip-below', hb.top < 44);   // 名牌放不下就改到物件下方
    document.querySelectorAll(YIELD_UI).forEach(u => { const b = u.getBoundingClientRect();
      const hit = !!hb && b.width > 0 && hb.left < b.right && hb.right > b.left && hb.top < b.bottom && hb.bottom > b.top;
      if (hit) { clearTimeout(u._yt); u.classList.add('ui-yield'); } else if (u.classList.contains('ui-yield')) { clearTimeout(u._yt); u._yt = setTimeout(() => u.classList.remove('ui-yield'), 350); } });
  }
  if (typeof document !== 'undefined' && !root._g2Yield) { root._g2Yield = true;
    document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') uiYield(e.target.closest ? e.target.closest(YIELD_HOT) : null); });
    document.addEventListener('focusin', e => uiYield(e.target.closest ? e.target.closest(YIELD_HOT) : null));
  }
  /** UR-048 A（P2-1）：存檔後重畫目前的目標便箋（彈窗、抽屜裡推進時「下一步」也立即更新；P16-R2 #11、#52） */
  function goalSync(active, fn) {
    let t = 0;
    document.addEventListener('g2:saved', () => { clearTimeout(t); t = setTimeout(() => { const w = document.querySelector('#scene #goal-wrap'); try { if (w && active()) fn(); } catch (e) { /* 便箋重畫失敗不影響遊戲 */ } }, 60); });
  }
  function goalPanel(scene, html, onOpen, moves) {
    if (!scene) return null;
    let w = scene.querySelector('#goal-wrap');
    if (!w) {
      w = document.createElement('div'); w.id = 'goal-wrap'; w.className = 'goal-wrap';
      w.innerHTML = `<button type="button" id="d4-goal" class="d4-goal"></button><div class="goal-ops"><button type="button" class="goal-op" id="goal-tg"></button><span class="goal-moves"></span></div>`;
      scene.insertBefore(w, scene.firstChild);   // 手機版是一般排版：放在場景最上方，不被底部工具列蓋住
    }
    let min = false; try { const v = localStorage.getItem('dalin2-goal-min'); min = v === '1' || (v == null && matchMedia('(hover: none) and (max-height: 560px) and (min-width: 761px)').matches); } catch (e) { /* 無痕模式 */ }   // 手機橫放沒有懸停讓位：沒選過就先收起
    const g = w.querySelector('#d4-goal'), tg = w.querySelector('#goal-tg');
    // UR-008：內容一變（下一步更新），便箋輕抖、下一步畫上螢光筆；第一次顯示不播
    const prev = g.dataset.h; if (prev !== html) { g.innerHTML = html; g.dataset.h = html; g.classList.add('fresh'); clearTimeout(g._f); g._f = setTimeout(() => g.classList.remove('fresh'), 9000);   // UR-037 COVER：剛更新的目標完整展開 9 秒，之後（桌機房間畫面）折成只剩「下一步」
      if (prev) { g.classList.remove('upd'); void g.offsetWidth; g.classList.add('upd'); clearTimeout(g._u); g._u = setTimeout(() => g.classList.remove('upd'), 1600); } }
    g.classList.toggle('min', min); g.onclick = onOpen;
    tg.textContent = min ? '目標 ▾' : '▴'; tg.setAttribute('aria-label', min ? '展開今日目標' : '收起今日目標'); tg.setAttribute('aria-expanded', String(!min)); tg.setAttribute('aria-controls', 'd4-goal');
    tg.onclick = () => { try { localStorage.setItem('dalin2-goal-min', min ? '0' : '1'); } catch (e) { /* 無痕模式 */ } goalPanel(scene, html, onOpen, moves); };
    const mv = w.querySelector('.goal-moves'); mv.innerHTML = (moves || []).map(m => `<button type="button" class="goal-op goal-move" data-move="${esc(m.id)}" title="快速移動">→ ${esc(m.label)}</button>`).join('');
    mv.querySelectorAll('[data-move]').forEach(b => b.onclick = () => { const m = moves.find(x => x.id === b.dataset.move); if (m && !(root.G2Vn && root.G2Vn.busy())) m.go(); });
    return g;
  }
  // ---------- 人物訪談：出示證據（UX05） ----------
  /** 可出示的東西：場景道具 extra [{k,name}] ＋已取得的有效案件證據（K-）。研究紀錄 R- 不列入 */
  function showItems(S, extra) {
    const EV = root.G2Evidence; const ev = EV ? EV.ORDER.filter(k => EV.status(S, k) === '有效').map(k => ({ k, name: EV.NODES[k].name })) : [];
    return (extra || []).concat(ev);
  }
  function showHtml(items, shown) {
    if (!items.length) return '';
    return `<h3>出示證據</h3><div class="fx-q fx-show">${items.map(it => `<button type="button" data-show="${esc(it.k)}" class="${shown && shown[it.k] ? 'done' : ''}">出示「${esc(it.name)}」${shown && shown[it.k] ? ' ✓' : ''}</button>`).join('')}</div>`;
  }
  /** 回應：react[k] 有專屬台詞就用；否則用人物的自然回應 fallback(name)。必要證詞不綁在出示上，不會因順序錯過 */
  function showLines(items, k, react, fallback) {
    const it = items.find(x => x.k === k) || { k, name: k };
    return [['me', `請看看這個——「${it.name}」。`, 'Thinking']].concat(react[k] || fallback(it.name));
  }
  root.G2Scene = { toolTag, goalSync, acquire, needTool, picksHtml, bindPicks, MAPROOM, drawersHtml, bindDrawers, observe, breathe, roomFx, objFx, goalPanel, showItems, showHtml, showLines };
})(typeof window !== 'undefined' ? window : globalThis);
