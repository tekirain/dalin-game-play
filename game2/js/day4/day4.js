/* 黃昏事務所 2.0｜第四日「被時間掩埋的地方」（R2.1 探索體驗改善）
   核心體驗：知道調查目標 → 自由探索事務所與地圖室 → 發現物件與線索 → 自己選工具 → 分析證據 → 在推理板上自主推理。
   - 不用固定順序或發亮指引帶路；只有玩家按「問小蘭」才依卡關原因給三級提示（js/hints.js）。
   - 保留必要的證據相依：底片 → 透視鏡（E10）→ 判讀＋描圖（E11）→ 燈箱（E12）→ 推理（E13）；判讀與描圖可在透視鏡之前先做，透視鏡完成後自動重算。
   - 試玩滿意的五項 GIS 操作（地圖室、總量陷阱、土地判讀、描圖筆、時光燈箱）運算與操作不變。
   - 底片影像是「由測試幾何生成的虛構合成影像」：每一塊顏色都由 js/gis/casedata.js 的多邊形畫出。
   - 候選地點來自第三日證據（G2Stubs.candidates），判定由 Day4.analyze／judgeBoard 運算，不寫死答案。
   - 真實照片（地方文獻抽屜）只作地方背景參考，標示清楚，不當作案件證據。 */
(function () {
  'use strict';
  const D = window.Day4, G = window.GIS, C = window.CASE, EV = window.G2Evidence, GS = window.G2State, ST = window.G2Stubs;
  const $ = s => document.querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n0 = v => Math.round(v).toLocaleString('en-US'), p1 = v => (Math.round(v * 1000) / 10).toFixed(1) + '%';
  const IMG = '../assets/img/', ART = 'art/', PROP = ART + 'props/';   // PROP：第一批正式道具美術（素材 ID 命名，見總表 23）
  let X = null;   // game.js 提供的介面
  const S = () => X.S;
  const d4 = () => S().d4;
  const sfx = n => window.Sfx && Sfx.play(n);
  const say = (lines, opt) => window.G2Vn.say(lines, opt);
  const fresh = sc => ({ v: 1, sc: sc || 'standard', step: 'office', room: 'office', seen: {}, record: false, noted: false, films: [], spots: {}, trap: { q1: null, done: false },
    cls: null, cut: D.startCut(sc || 'standard'), cutLog: [], pen: false, editing: false, lb: { placed: [], aligned: false, off: [16, -10] }, place: null, reason: null, pins: [], rechecks: 0, wrong: 0, hints: {},
    drawers: {}, legend: false, env: {} });
  /** 讀檔補齊：R2 存檔沒有 room／pins／drawers 等欄位（選填、向後相容，不升版） */
  function ensure() {
    const s = S(); if (!s.d4 || s.d4.v !== 1) s.d4 = fresh();
    const q = s.d4, f = fresh(q.sc); Object.keys(f).forEach(k => { if (q[k] === undefined) q[k] = f[k]; });
    if (!['office', 'maproom'].includes(q.room)) q.room = ['office', 'closed'].includes(q.step) ? 'office' : 'maproom';
    if (q.step !== 'reason' && ['lens', 'desk', 'light'].includes(q.step)) q.room = 'maproom';
    return q;
  }
  const cands = () => ST.candidates(S()) || [];
  const st = k => EV.status(S(), k);
  const ok = k => st(k) === '有效';
  const an = () => D.analyze(d4().sc, { cut: d4().cut, cls: d4().cls }, cands());
  const save = () => X.save();
  const listJoin = a => a.join('、');
  const cueTool = () => null;   // R2.1：不再持續發亮指示下一步；工具提示只在玩家詢問時短暫出現（G2Hints）

  // ---------- 證據：玩家完成計算時寫入；自動重算用同一套運算 ----------
  const roundZ = A => Object.fromEntries(A.cands.map(z => [z, { conv: Math.round(A.zones[z].conv), base: Math.round(A.zones[z].base) }]));
  const COMP = {
    E10: s => { const q = s.d4, found = {}; cands().forEach(z => { found[z] = (q.spots[z] || []).filter(p => D.spotAt(q.sc, z, p.xy).changed).map(p => D.spotAt(q.sc, z, p.xy).key); });
      const kinds = Object.fromEntries(cands().map(z => [z, [...new Set(found[z])].sort()]));
      return { result: { sc: q.sc, kinds, card: { rows: cands().map(z => [`${z} 地找到的變化`, `${kinds[z].length} 種`]) } }, conclusion: { kinds } }; },
    E11: s => { const q = s.d4; if (q.editing) throw new Error('描圖修改中，等玩家描好'); if (!q.cls) throw new Error('尚未判讀');
      const aligned = D.imageEdges(q.sc).includes(q.cut);
      return { result: { cls: q.cls, cut: q.cut, aligned, card: { rows: [['「？」地塊判讀', q.cls], ['描圖邊界', `${q.cut} m${aligned ? '（貼齊影像）' : ''}`]] } }, conclusion: { cls: q.cls, cut: q.cut } }; },
    E12: s => { const A = D.analyze(s.d4.sc, { cut: s.d4.cut, cls: s.d4.cls }, cands()); if (!A.ok) throw new Error(A.why);
      return { result: { zones: roundZ(A), card: { rows: A.cands.map(z => [`${z} 地 建物→空地`, `${n0(A.zones[z].conv)} m²`]) } }, conclusion: { zones: roundZ(A) } }; },
    E13: s => { const A = D.analyze(s.d4.sc, { cut: s.d4.cut, cls: s.d4.cls }, cands()); if (!A.ok) throw new Error(A.why);
      return { result: { verdict: A.verdict, answer: A.answer, card: { rows: A.cands.map(z => [`${z} 地 建物→空地 ÷ 早期建物`, p1(A.zones[z].ratio)]).concat([['判定', A.verdict === 'unique' ? `${A.answer} 地符合紀錄` : A.verdict === 'both' ? '兩處都符合' : '兩處都不符合']]) } }, conclusion: { verdict: A.verdict, answer: A.answer } }; },
  };
  const put = k => { const out = COMP[k](S()); EV.put(S(), k, out); if (typeof document !== 'undefined' && document.querySelector('#scene')) goalChip(); return out; };   // N1：完成步驟時「下一步」立即更新
  /** 跨日或資料改變時自動重算；結論不變的結案快照以「重建」更新（沒有結案時間） */
  function recompute() {
    const s = S(); if (!s.d4) return null;
    const rep = EV.autoRecompute(s, COMP);
    if (rep.recomputed.includes('E13') && ok('E13') && s.closure && EV.closureStatus(s) !== '有效') {
      const A = an(); if (A.ok) GS.setClosure(s, D.snapshot(A, endingOf(A), d4()), 'rebuilt');
    }
    return rep;
  }
  const endingOf = A => ({ unique: 'solved', both: 'insufficient', neither: 'none' })[A.verdict];
  /** 玩家修改判讀或描圖：已完成的 E11 之後的成果全部過期（墨水暈開），要重新點燈與推理 */
  function edited() {
    const q = d4(); if (q.editing) return; q.editing = true;
    if (S().evidence.results.E11) EV.bump(S(), 'in_landuse');
  }

  // ---------- 影像與底片（虛構合成影像：每一塊都由案件多邊形畫出） ----------
  const PAT = `<defs>
    <pattern id="p-建物" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#9a9590"/><rect x=".6" y=".6" width="2.4" height="2" fill="#6e6862"/><rect x="3.4" y="3.3" width="2.2" height="2.2" fill="#b5afa8"/></pattern>
    <pattern id="p-空地" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#cdb07c"/><circle cx="1.2" cy="1.5" r=".5" fill="#a88b58"/><circle cx="3.6" cy="3.4" r=".4" fill="#e4cc9b"/></pattern>
    <pattern id="p-其他" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#7c9d5f"/><rect width="4" height="1.2" fill="#6a8a4f"/></pattern>
    <filter id="sepia"><feColorMatrix type="matrix" values=".39 .77 .19 0 0 .35 .69 .17 0 0 .27 .53 .13 0 0 0 0 0 1 0"/></filter>
    <filter id="gl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  const COL = { 建物: '#7d7f86', 空地: '#e0b45c', 其他: '#5f9a54', 未判讀: '#ffffff' };
  const tr = (z, ox, oy) => p => { const o = C.zones[z].origin; return [ox + (p[0] - o[0]), oy + 100 - (p[1] - o[1])]; };
  const untr = (z, q) => { const o = C.zones[z].origin; return [o[0] + q[0], o[1] + 100 - q[1]]; };
  const poly = (pts, f, a) => `<polygon points="${pts.map(f).map(q => q.map(v => +v.toFixed(3)).join(',')).join(' ')}" ${a || ''}/>`;
  const zoneImg = (layer, z, ox, oy, extra) => layer.map(t => poly(t.poly, tr(z, ox, oy), `fill="url(#p-${t.cls})"${extra || ''}`)).join('');
  const FIC = '<span class="fic" title="由案件資料畫出的虛構合成影像">虛構</span>';   // UR-011：一般畫面只留「※虛構」小註記，完整說明在 title 與手帖

  // ---------- 畫面框架：房間（事務所／地圖室）＋疊在上面的工作畫面 ----------
  const PLACE = { office: '事務所', maproom: '地圖室', lens: '地圖室・時空透視鏡', desk: '地圖室・調查桌', light: '地圖室・時光燈箱', reason: '推理板', closed: '事務所' };
  function render() {
    const q = ensure();
    if (q.step === 'light' && !(ok('E10') && ok('E11') && !q.editing)) q.step = q.room;
    if (['lens', 'desk', 'light'].includes(q.step) && q.films.length < 2) q.step = q.room;
    X.place(PLACE[q.step]);
    const el = $('#scene'); el.className = 'scene-wrap'; delete el.dataset.view;
    (q.room === 'office' ? rOffice : rMap)(el);
    if (['lens', 'desk', 'light', 'reason'].includes(q.step)) rWork(q.step);
    goalChip();
  }
  /** 換房間（淡出淡入）或開關工作畫面 */
  function go(step, opt = {}) {
    const q = d4(), fromRoom = q.room;
    q.visited = Object.assign({ office: true }, q.visited, fromRoom ? { [fromRoom]: true } : {});
    if (step === 'office' || step === 'closed') q.room = 'office'; else if (step === 'maproom' || ['lens', 'desk', 'light'].includes(step)) q.room = 'maproom';
    q.step = step; save();
    if (q.room !== fromRoom && !opt.now && !(window.G2Front && G2Front.reduced())) { const f = document.createElement('div'); f.className = 'd4-fade'; document.body.appendChild(f); sfx('drawerClose'); setTimeout(() => { render(); f.classList.add('out'); setTimeout(() => f.remove(), 420); }, 380); }
    else render();
  }
  const leave = () => go(d4().step === 'closed' ? 'closed' : d4().room);
  /** 左上角的今日目標（點開筆記本）；R3.1 UX02 加「下一步」（取自提示規則第二級） */
  /** R3.1 UX09 快速移動：只在房間畫面出現，只去「去過」的房間（不跳過劇情） */
  function moves() { const q = d4(); if (q.step !== q.room || q.step === 'closed') return []; const v = Object.assign({ office: true }, q.visited);
    return [['office', '事務所'], ['maproom', '地圖室']].filter(([k]) => k !== q.room && v[k]).map(([k, label]) => ({ id: k, label, go: () => go(k) })); }
  window.G2Scene && window.G2Scene.goalSync && window.G2Scene.goalSync(() => S().day === 4, () => goalChip());   // UR-048 A（P2-1）
  function goalChip() {
    window.G2Scene.goalPanel($('#scene'), `<small>今日目標</small>${d4().step === 'closed' ? '今天的調查已經結案' : `${listJoin(cands()) || '候選地點'}，哪一處是會合棚的原址？` + window.G2Hints.nextHtml(RULES())}`, () => X.openNotebook('goal'), moves());
  }
  const wait = ms => new Promise(r => setTimeout(r, window.G2Front && G2Front.reduced() ? 0 : ms));
  /** 環境小互動：同一物件重複點，台詞輪替 */
  function flavor(key, lines) { const q = d4(), n = q.env[key] = (q.env[key] || 0) + 1; save(); return say([lines[(n - 1) % lines.length]]); }

  // ---------- 事務所（舊版房間美術與熱點；加入非必要的生活物件） ----------
  function rOffice(el) {
    const q = d4(), closed = q.step === 'closed', unread = q.record && !q.noted;
    const HOT = [
      ['window', 'hot', 'left:6%;top:9%;width:18.5%;height:46%', '窗外', '窗外'],
      ['board', 'hot', 'left:31%;top:9%;width:38%;height:39%', '推理板：整理證據與結論', '推理板'],
      ['lamp', 'hot desk', 'left:27%;top:46%;width:9%;height:19%', '桌燈', '桌燈'],
      ['flower', 'hot desk', 'left:62%;top:50.5%;width:6%;height:8.5%', '山茶花', '山茶花'],
      ['lens', 'hot desk', 'left:69.6%;top:53.5%;width:3.8%;height:12%', '放大鏡座', '放大鏡'],
      ['letter', 'hot desk', 'left:47.5%;top:59.5%;width:10%;height:7.5%', '舊信', '舊信'],
      ['plan', 'hot desk', 'left:58.5%;top:59%;width:11%;height:9.5%', '調查日誌：安排今天的行程', '調查日誌'],
      ['chest', 'hot', 'left:2%;top:58%;width:22.5%;height:37%', '木箱：三枚黃銅印記', '木箱'],
      ['door', 'hot door', 'left:78%;top:12%;width:16.5%;height:76%', doorLabel(), doorLabel()],
    ];
    const TAGPOS = { window: 'left:15%;top:5%', board: 'left:50%;top:48.5%', lamp: 'left:31.5%;top:42%', flower: 'left:65%;top:46.5%', lens: 'left:71.5%;top:49.5%', letter: 'left:51%;top:53.4%', plan: 'left:64%;top:69.5%', chest: 'left:13%;top:52%', door: 'left:87%;top:7.5%', record: 'left:40.5%;top:54%' };
    el.innerHTML = `<section class="room d4-office ${q.env.lampOff ? 'lamp-off' : ''}" data-view="office"><div class="box">
      <img class="bgimg" src="${ART}scenes/OFFICE-0.webp" alt="" aria-hidden="true">
      <img class="desk-item denv" data-art="letter" src="${IMG}envelope.svg" alt="" aria-hidden="true"><img class="desk-item jrn" data-art="plan" src="${IMG}journal.svg" alt="" aria-hidden="true"><img class="desk-item jrn-mark" src="${IMG}jrn_mark.svg" alt="" aria-hidden="true">
      <div class="lamp-glow" aria-hidden="true"></div>
      ${q.record ? `<button type="button" class="hot today-obj k-files ${unread ? 'unread' : ''}" id="today-obj" data-go="record" data-tag="record" aria-label="拆除整地紀錄"><img src="${PROP}PR-06A.webp" alt="" aria-hidden="true"></button>` : ''}
      <div class="vignette" aria-hidden="true"></div>
      ${HOT.map(([k, c, pos, aria]) => `<button type="button" class="${c}" data-go="${k}" data-tag="${k}" id="hot-${k}" style="${pos}" aria-label="${aria}"></button>`).join('')}
      ${HOT.map(([k, , , , tag]) => `<span class="tag" data-for="${k}" style="${TAGPOS[k]}">${tag}</span>`).join('')}${q.record ? `<span class="tag" data-for="record" style="${TAGPOS.record}">拆除整地紀錄</span>` : ''}
    </div>
    <div class="room-dock" aria-label="事務所的物件"><div class="dock-main">
      ${q.record ? `<button type="button" data-go="record" class="dk today" id="dk-record"><img src="${PROP}PR-06A.webp" alt="" aria-hidden="true"><span>拆除整地紀錄</span></button>` : ''}
      <button type="button" data-go="board" class="dk" id="dk-board"><span>推理板</span></button>
      <button type="button" data-go="door" class="dk door" id="dk-door"><svg viewBox="0 0 40 48" aria-hidden="true"><rect x="6" y="3" width="28" height="42" rx="2" fill="#8a5232" stroke="#4a2617" stroke-width="2"/><rect x="11" y="8" width="18" height="14" fill="#f2c56a"/><circle cx="28" cy="28" r="2" fill="#d4a24b"/></svg><span>${doorLabel()}</span></button></div>
      <nav class="dock-more" style="display:flex" aria-label="其他物件">${[['plan', '調查日誌'], ['letter', '舊信'], ['chest', '木箱'], ['window', '窗外'], ['lamp', '桌燈'], ['flower', '山茶花'], ['lens', '放大鏡']].map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join('')}</nav></div></section>`;
    const room = el.querySelector('.room');
    window.G2Scene.roomFx(room, { S: S() }); window.G2Scene.breathe(room, 'office4');
    room.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => { if (room.dataset.press || window.G2Vn.busy()) return; room.dataset.press = b.dataset.go;   /* UR-048 A：連點不重複觸發 */ sfx('place'); await wait(260); delete room.dataset.press; OFFICE[b.dataset.go](); });
    if (!q.seen.intro) { q.seen.intro = true; save(); intro(); }
  }
  const doorLabel = () => { const q = d4(); return q.step === 'closed' ? '今天的調查結束' : !q.record ? (q.seen.knock ? '有人敲門' : '門') : '前往地圖室'; };
  async function intro() {
    await (window.G2Chapter ? window.G2Chapter.idle() : null);   // 章節轉場（第四日・被時間掩埋的地方）播完才開始
    const c = cands();
    await say([['alan', `早安！昨天用車站、鐵道和舊路篩過一遍，符合信上距離的，只剩 ${listJoin(c)}。`, 'Normal'],
      ['alan', '外婆晚年在信旁補了一句：會合的棚子「後來拆去、變成空地」。', 'Thinking'],
      ['me', '可是現在去看，兩處都是空地。光看現在的樣子，分不出來。', 'Thinking'],
      ['alan', '那就得知道，以前和後來，各是什麼樣子……', 'Thinking'],
      ['narr', '（叩、叩。有人敲門。）']]);
    d4().seen.knock = true; save(); sfx('drawer'); render();
  }
  /** 黃阿姨（R2.1 對話草稿）：先打招呼閒聊、問起案件，聽到「糖廠附近的土地變化」才想起自己有紀錄。不指派任務。 */
  async function huang() {
    const q = d4(), c = cands();
    await say([['huang', '打擾了～我是住在後面宿舍區的，大家都叫我黃阿姨。剛好散步經過，看到你們的燈還亮著。'],
      ['alan', '黃阿姨好！請進請進，要不要喝杯茶？', 'Surprised'],
      ['huang', '不用忙不用忙。你們這間事務所，最近好像常常忙到很晚？在查什麼案子呀？'],
      ['me', '在找一個舊地方。委託人的外婆留下一封信，約好會合的棚子，後來拆掉、變成了空地。', 'Normal'],
      ['alan', `就在糖廠附近！我們查到最後剩下 ${listJoin(c)}，可是兩邊現在都是空地……`, 'Thinking'],
      ['huang', '糖廠附近的棚子啊……以前那一帶，一排一排的，很熱鬧呢。'],
      ['huang', '啊，說到這個——前陣子我整理家裡的舊東西，翻出一本《拆除整地紀錄》，想說說不定誰用得到，就順手帶著了。上面寫什麼，我也看不太懂，就放在你們桌上吧。'],
      ['huang', '我只記得，那一片的棚子後來幾乎全拆了……不過是哪一處，我也說不準了。'],
      ['narr', '（「謝謝阿姨！」黃阿姨把一本泛黃的紀錄放在書桌上，揮揮手離開了。）']]);
    q.record = true; q.seen.huang = true; save(); sfx('paper'); render();
  }
  const OFFICE = {
    door: async () => {
      const q = d4();
      if (q.step === 'closed') return X.askEnd();   // R2.3：核心完成後由門口結束今天（行程上有未去外勤時先提醒）
      if (!q.record) { if (!q.seen.knock) return say([['alan', '偵探，先別急著出門，好像有人要來。', 'Curious']]); return huang(); }
      go('maproom');
    },
    record: () => openRecord(),
    letter: () => openLetter(),
    chest: () => openChest(),
    plan: () => X.openSched(),   // R2.3：桌上的日誌＝調查日誌（排行程），筆記本在右上角
    board: () => { if (d4().step === 'closed') return X.openNotebook('goal'); go('reason'); },
    window: () => flavor('window', [['me', '窗外是對面的紅磚樓。傍晚的光照在牆上，顏色像舊照片。', 'Normal'], ['alan', '以前從這扇窗，應該看得到更多屋頂吧？', 'Curious'], ['me', '街景一直在變。我們能做的，是把每個年代留下的紀錄對齊。', 'Thinking']]),
    lamp: () => { const q = d4(); q.env.lampOff = !q.env.lampOff; save(); sfx('place'); $('.d4-office').classList.toggle('lamp-off', q.env.lampOff);
      if (!q.env.lampTalk) { q.env.lampTalk = 1; save(); say([['alan', q.env.lampOff ? '關燈了……好暗喔，偵探還要看資料耶。' : '燈亮了！這盞綠燈罩的燈，是事務所最老的家具。', 'Normal']]); } },
    flower: () => flavor('flower', [['alan', '這是我早上換的山茶花！事務所總要有點顏色嘛。', 'Normal'], ['alan', '花瓶是在舊貨攤找到的，上面的圓點是手畫的喔。', 'Curious']]),
    lens: () => flavor('lens', [['me', '桌上的小放大鏡。看細字還行，但要比兩個年代的影像，得用更特別的鏡子。', 'Thinking'], ['alan', '偵探的放大鏡擦得好亮！', 'Normal']]),
  };
  function openRecord() {
    const q = d4(); sfx('paper');
    const lines = ['本區舊棚舍陸續拆除，原址改作他用。', '拆除前，棚舍與附屬建物占用相當面積。', '會合棚所在建物區拆除後，<b>原建物用地超過三分之二</b>整理為空地。', '（本紀錄未載明地點。）'];
    X.modal(`<div class="paper-kicker">黃阿姨帶來的舊紀錄・<span class="fic">虛構案件文件，非史料</span></div><h2>拆除整地紀錄</h2>
      <p class="small">${q.noted ? '已抄進筆記本的句子以紅框標示。' : '紙頁泛黃，字跡還算清楚。有哪一句值得抄下來嗎？'}</p>
      <div class="doc rec-paper">${lines.map((l, i) => `<p class="ln ${q.noted && i === 2 ? 'hit' : ''}" data-l="${i}">${l}</p>`).join('')}</div>`, () => {
      if (q.noted) return;
      document.querySelectorAll('.doc .ln').forEach(p => p.onclick = () => {
        if (+p.dataset.l !== 2) { p.classList.add('miss'); setTimeout(() => p.classList.remove('miss'), 500); X.toast(+p.dataset.l === 3 ? '這句告訴我們：紀錄沒寫是哪裡，要自己找。' : '這句是背景，沒有說要怎麼判斷。'); return; }
        p.classList.add('hit'); q.noted = true; save(); sfx('pencil');
        setTimeout(async () => { X.closeModal(); render();
          await say([['alan', '「超過三分之二」！只要知道每一處原本的建物，有幾成變成了空地，就能拿來比對。', 'Surprised'],
            ['me', '這句抄進筆記本了。它是判斷的標準。', 'Thinking']]); }, 600);
      }); });
  }
  function openLetter() {
    sfx('paper');
    const L = X.LETTER, done = S().daysDone;
    const lines = L.slice(0, 4).map((t, i) => ({ t, i })).filter(x => done.includes(x.i));
    // PR-01A 信封＋信紙（插畫，不含文字）；PR-01B 空白便箋：晚年附註寫在便箋上，和原信分開
    const orig = lines.filter(x => x.i !== 3), late = lines.find(x => x.i === 3);
    X.modal(`<div class="paper-kicker">林月琴的舊信（虛構）</div><h2>沒有寄出的信</h2>
      <div class="letter-wrap"><img class="letter-art" src="${PROP}PR-01A.webp" alt="褪色的信封與信紙（插畫）">
      <div class="letter-copy">${orig.map(x => `<p>「${esc(x.t)}」</p>`).join('') || '<p>信上的字還看不清楚。</p>'}<p class="letter-sign">民國七十九年　母 月琴</p></div></div>
      ${late ? `<div class="late-card"><small>晚年附註（筆跡較新）</small><p class="late-note">「${esc(late.t)}」</p></div>` : ''}
      <p class="small">信件內容為虛構故事。第四句是寫信之後才補上的附註（會合棚拆除後）。</p>`);
  }
  const SEAL_ID = { history: 'SE-S1', landscape: 'SE-S2', change: 'SE-S3' };   // R3.1 4D：新版木柄印章（黃銅徽章 SE-B 屬階段 5）
  function openChest() {
    sfx('drawer');
    const seals = Object.entries(EV.SEALS).map(([k, v]) => { const stub = v.need.some(e => EV.isStub(S(), e)), on = EV.sealOk(S(), k);
      return `<li class="seal-i ${on ? 'on' : ''}"><img src="${PROP}${SEAL_ID[k]}.webp" alt="" aria-hidden="true"><b>${v.name}</b><span>${on ? (stub ? '已嵌上（暫代）' : '已嵌上') : '還沒有形成'}</span></li>`; }).join('');
    X.modal(`<div class="paper-kicker">委託人留下的木箱</div><h2>三枚黃銅印記</h2><ul class="seal-list">${seals}</ul>
      <p class="small">三枚印記都形成、所有證據有效，終章才能開箱。變遷之印需要推理指出唯一的地點。標「暫代」的印記來自尚未實作的日子，正式版會由玩家的調查成果取代。</p>`);
  }

  // ---------- 地圖室（正式背景 art/scenes/maproom.webp；左側五層收納櫃依實際抽屜位置設熱點） ----------
  /** 五層抽屜（由上到下）。R-＝真實研究資料、K-＝虛構案件資料；不同日程的資料各放一層，未到的日子不提前透露內容 */
  const DRAWERS = [
    { n: 1, name: '歷史地圖', tag: 'R-' },
    { n: 2, name: '航照影像', tag: 'K-' },
    { n: 3, name: '土地利用', tag: 'K-' },
    { n: 4, name: '交通路網', tag: 'K-' },
    { n: 5, name: '地方文獻', tag: 'R-' },
  ];
  const DR_TOP = [50.8, 58.2, 65.6, 72.9, 79.9], DR_H = [6.9, 6.6, 6.5, 6.4, 6.7];
  // 銅牌內框中心（maproom.webp 圖片百分比，逐層量測；五層間距不等）：x 19.6%，y 53.95／61.3／68.6／75.85／82.9%。換算成抽屜熱點內的相對位置
  // 垂直位移以舞台寬度換算（舞台 16:9，高＝56.25cqw），不受手機上按鈕最小高度 44px 影響
  const PLATE = [53.95, 61.3, 68.6, 75.85, 82.9].map((y, i) => [((19.6 - 4.5) / 29.6 * 100).toFixed(1), ((y - DR_TOP[i]) * .5625).toFixed(3)]);
  // R3.1：地圖室 V2 抽屜（js/scene.js）；開著的層只在內容面板打開時存在，一次最多一層，開著時擋住下一層
  let mrOpen = 0;
  function bindDr() { const w = $('#mr2-dr'); if (!w) return; w.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => { if (b.disabled || window.G2Vn.busy()) return; const n = +b.dataset.dr; if (mrOpen === n) return X.closeModal(); openDrawer(n); }); }
  function drawDr() { const w = $('#mr2-dr'); if (w) { w.innerHTML = window.G2Scene.drawersHtml(mrOpen, d4().drawers); bindDr(); } }
  function rMap(el) {
    const q = d4();
    el.innerHTML = `<section class="d4-map m2 ${q.env.mlampOff ? 'lamp-off' : ''}" data-view="maproom"><div class="arc mr"><div class="arc-stage mr-stage" id="mr-stage">
        <img class="arc-bg" src="${ART}scenes/MR-V2.webp" alt="地圖室（插畫，不代表特定建築）">
        <div class="lamp-glow m2-glow" aria-hidden="true"></div>
        <div class="mr2-dr" id="mr2-dr">${window.G2Scene.drawersHtml(mrOpen, q.drawers)}</div>
        <button type="button" class="arc-hot m2-hot" id="mr-top" data-tip="櫃頂的地圖捲" style="left:4%;top:37.5%;width:16%;height:9%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-vase" data-tip="花瓶" style="left:26%;top:27%;width:7.8%;height:18.5%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-compass" data-tip="羅盤框畫" style="left:9.4%;top:11.2%;width:15.2%;height:23.7%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-window" data-tip="彩繪玻璃窗" style="left:39.2%;top:5.8%;width:21.2%;height:37%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-lamp" data-tip="桌燈" style="left:41.3%;top:43.6%;width:8.9%;height:18%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-scrolls" data-tip="掛著的地圖" style="left:67%;top:14.9%;width:13.7%;height:32%"></button>
        <button type="button" class="arc-hot m2-hot m2-log" id="mr-log" data-tip="土地統計" style="left:84%;top:14.3%;width:11.4%;height:31.4%"><span class="m2-logpaper"><b>土地統計</b><i>兩期・各類面積</i><i class="m2-led">${q.trap.done ? '✓ 已看過' : ''}</i></span></button>
        <button type="button" class="arc-hot m2-hot" id="mr-desk" data-tip="調查桌" style="left:50.5%;top:55.3%;width:47%;height:19.5%"><span class="m2-pile">${q.films.map(k => `<i class="${k}"></i>`).join('')}</span></button>
      </div></div><button type="button" class="d4-back" id="mr-back">回事務所</button>
      <nav class="d4-dock" aria-label="地圖室的物件">${[['m-cab', '收納櫃（五層）'], ['mr-desk', '調查桌'], ['mr-log', '土地統計'], ['mr-back', '回事務所'], ['mr-scrolls', '掛著的地圖'], ['mr-window', '窗'], ['mr-compass', '羅盤框畫'], ['mr-lamp', '桌燈']].map(([id, t]) => `<button type="button" data-for="${id}" id="dk-${id}">${t}</button>`).join('')}</nav></section>`;
    el.querySelectorAll('.d4-dock [data-for]').forEach(b => b.onclick = () => b.dataset.for === 'm-cab' ? cabinetList() : $('#' + b.dataset.for).click());
    window.G2Scene.objFx(el.querySelector('.arc-stage'));
    bindDr();
    const busyGuard = fn => () => { if (!window.G2Vn.busy()) fn(); };
    $('#mr-desk').onclick = busyGuard(openDesk);
    $('#mr-log').onclick = busyGuard(openLedger);
    $('#mr-back').onclick = () => go('office');
    $('#mr-top').onclick = busyGuard(() => flavor('mtop', [['alan', '櫃頂的地圖捲，是還沒歸檔的複製圖。真正要用的資料，都分層收在抽屜裡。', 'Normal']]));
    $('#mr-vase').onclick = busyGuard(() => flavor('mvase', [['alan', '這裡也有山茶花！是我放的，地圖室太嚴肅了嘛。', 'Normal']]));
    $('#mr-compass').onclick = busyGuard(() => flavor('mcomp', [['me', '羅盤框畫。看地圖之前，先確認哪邊是北。', 'Normal'], ['alan', '八個尖角……我每次都數錯是哪個方位。', 'Curious']]));
    $('#mr-window').onclick = busyGuard(() => flavor('mwin', [['alan', '彩繪玻璃的光，落在桌上的地圖上，好漂亮。', 'Normal'], ['me', '光線也會讓影像看起來不一樣。判讀的時候要小心。', 'Thinking']]));
    $('#mr-lamp').onclick = busyGuard(() => { q.env.mlampOff = !q.env.mlampOff; save(); sfx('place'); $('.m2').classList.toggle('lamp-off', q.env.mlampOff); });
    $('#mr-scrolls').onclick = busyGuard(() => flavor('mscroll', [['alan', '牆上掛的是不同年代的地圖複製品。這些是之前案子留下來的。', 'Normal'], ['me', '年代不同，畫法和名稱都不同。用之前，要先查它的來源。', 'Thinking']]));
    if (!q.seen.map) { q.seen.map = true; save(); say([['alan', '這裡是地圖室！各種地圖和資料，都分門別類收在這裡。', 'Curious'], ['me', '要比以前和後來，得先找到那兩個年代留下的東西。', 'Thinking']]); }
  }
  /** 手機：收納櫃（MR-01 櫃體插畫，關閉狀態）；點抽屜 → MR-02 面板往前拉出 → 打開抽屜。名稱由程式寫在銅牌位置 */
  const CAB_Y = [15.0, 29.6, 44.0, 58.3, 72.4], CAB_H = 12.6;   // MR-01（1000×845 顯示比例）五層抽屜面板的上緣與高度（%）
  function cabinetList() {
    sfx('drawer');
    X.modal(`<div class="paper-kicker">地圖收納櫃</div><h2>五層抽屜</h2><div class="cab-art"><img src="${PROP}MR-01.webp" alt="五層的地圖收納櫃" draggable="false">
      ${DRAWERS.map((d, i) => `<button type="button" class="cab-dr ${d4().drawers[d.n] ? 'seen' : ''}" data-drl="${d.n}" style="top:${CAB_Y[i]}%;height:${CAB_H}%" aria-label="第 ${d.n} 層・${d.name}${d4().drawers[d.n] ? '（看過）' : ''}"><img class="m2-front" src="${PROP}MR-02.webp" alt="" aria-hidden="true"><span class="cab-lbl">${d.name}${d4().drawers[d.n] ? ' ✓' : ''}</span></button>`).join('')}</div>`, () => {
      document.querySelectorAll('[data-drl]').forEach(b => b.onclick = () => { b.classList.add('open'); sfx('drawer'); setTimeout(() => { X.closeModal(); openDrawer(+b.dataset.drl); }, motionMs(260)); });
    });
  }
  const motionMs = ms => (document.documentElement.dataset.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches) ? 0 : ms;
  /** 抽屜內容（依層）：上方是 MR-03 抽屜內部插畫，依抽屜類型由程式放入文件、地圖或底片封套（內容物不畫死在背景）；下方紙面寫說明 */
  const tray = (n, items) => `<div class="dr-tray t${n}"><img class="dr-bg" src="${PROP}MR-03.webp" alt="" aria-hidden="true"><div class="dr-items">${items}</div></div>`;
  const card = (t, s, cls = '') => `<span class="dr-card ${cls}"><b>${t}</b><small>${s}</small></span>`;
  function drawerBody(n) {
    const q = d4(), R = S().evidence.results;
    if (n === 1) return tray(1, card('舊地形圖', '索引卡', 'r1') + card('糖廠周邊舊圖', '索引卡', 'r2')) + `<p class="small"><span class="tag">真實研究資料</span> 1966 年 Corona 衛星影像與現代正射影像（線上圖磚；來源列在主選單「製作團隊」）。這是真實調查，和案件分開記錄。</p>
      <div class="row"><button type="button" class="primary" id="b-desk">打開 GIS 調查台（選做）</button></div>
      <ul class="dr-list"><li>舊地形圖索引卡：年代、出處<b>待查證</b></li><li>糖廠周邊舊圖索引卡：原圖<b>尚未取得</b>，只有索引</li></ul>
      <p class="small">真實的地圖，用來了解地方的過去；它不是虛構案件的證據。</p>`;
    if (n === 2) return tray(2, `<span class="film-row">${['early', 'late'].map(k => `<button type="button" class="film-env ${q.films.includes(k) ? 'got' : ''}" data-film="${k}" ${q.films.includes(k) ? 'disabled' : ''} aria-label="${FILMS[k].name}">
      ${sleeve(k)}<b class="vh">${FILMS[k].name}</b><small>${q.films.includes(k) ? '已放到調查桌' : '取出'}</small></button>`).join('')}</span>`) + (S().tools.T08.got ? '' : `<button type="button" class="ghost dr-tool" id="b-take-T08"><img src="${ART}tools/T08.webp" alt="" aria-hidden="true"><span>封套後面立著一只木盒……打開看看<small>（${window.G2Scene.toolTag('T08')}）</small></span></button>`) + `<p class="small">${FIC} 案件用的影像依虛構案件圖的地塊幾何繪製，和真實大林無關。點封套取出底片。</p>`;
    if (n === 3) return tray(3, `<span class="dr-card legend-mini">${['建物', '空地', '其他'].map(c => `<i class="lg p-${c}"></i>`).join('')}<small>圖例卡</small></span>`) + `<p class="small"><span class="fic" title="虛構案件資料">虛構</span> 兩期影像共用的土地分類圖例卡。</p>
      <div class="legend-card">${[['建物', '灰色屋頂，一格一格'], ['空地', '黃土色，有小石子'], ['其他', '綠色條紋的田']].map(([c, t]) => `<p><i class="lg p-${c}"></i><b>${c}</b>　${t}</p>`).join('')}</div>
      <div class="row">${q.legend ? '<span class="small">✓ 已夾進筆記本</span>' : '<button type="button" id="b-legend">把圖例卡夾進筆記本</button>'}</div>`;
    if (n === 4) { const stub = ['E08', 'E09'].some(k => R[k] && R[k].stub);
      return tray(4, card('路網篩選紀錄', '第三日的紀錄', 'k4') + card('距離圈量測表', '第三日的紀錄', 'k4b')) + `<p class="small"><span class="fic" title="虛構案件資料">虛構</span> 第三日的路網與環域篩選紀錄${stub ? '　<span class="tag tmp">暫代</span>' : ''}</p>
      <div class="legend-card"><p>離車站 400 m、離鐵道 100 m 內，沿 1966 年的路走不超過 600 m：</p><p><b>符合的候選地點：${listJoin(cands()) || '（尚無）'}</b></p></div>
      ${stub ? '<p class="small">第三日關卡尚未實作；這份紀錄由案件資料實際運算產生，標「暫代」。</p>' : ''}`; }
    return tray(5, `<span class="photo-row"><img src="${ART}photos/IMG_3112.webp" alt="門柱上的字牌照片" loading="lazy"><img src="${ART}photos/IMG_3085.webp" alt="空地上的舊鐵軌照片" loading="lazy"></span>`) + `<p class="small"><span class="tag">真實照片</span> 大林糖廠周邊的現況照片（拍攝日期<b>未經核對</b>）。只作地方背景參考，<b>不是案件證據</b>。</p>
      <ul class="dr-list"><li>左：門柱上的「虎尾糖廠 大林工場」字牌</li><li>右：廠區空地上留下的舊鐵軌</li></ul>
      <p class="small">小蘭：「真的地方，也一直在變呢。」</p>`;
  }
  /** 底片封套（PR-07A 早期／PR-07B 後期）：插畫不含文字，年代與資料類別由程式寫在封套標籤上 */
  const sleeve = k => `<span class="sleeve ${k}"><img src="${PROP}${k === 'early' ? 'PR-07A' : 'PR-07B'}.webp" alt="" aria-hidden="true"><span class="sl-lbl">${k === 'early' ? '早期' : '後期'}<small>虛構案件影像</small></span></span>`;
  const FILMS = { early: { name: '早期影像底片', say: '早期的底片！那時候的棚子應該都還在。' },
    late: { name: '後期影像底片', say: '後期的底片。上面還留著之前有人描過的邊界線。' } };
  /** 打開抽屜：抽屜往外拉（CSS），內容在紙面面板中查看；關上時滑回 */
  function openDrawer(n) {
    if (window.G2Vn.busy()) return;
    const q = d4(), d = DRAWERS[n - 1], hot = $('#dr-' + n);
    q.drawers[n] = true; save(); sfx('drawer');
    mrOpen = n; drawDr();
    const close = () => { mrOpen = 0; drawDr(); $('#modal').classList.remove('m-drawer'); sfx('drawerClose'); };
    X.modal(`<div class="paper-kicker drawer-kick">地圖收納櫃・第 ${n} 層　<span class="dr-tag">${d.tag === 'R-' ? '真實研究資料' : '虛構案件資料'}</span></div><h2>${d.name}</h2><div class="drawer-in has-tray" id="drawer-in">${drawerBody(n)}</div>
      <div class="row"><button type="button" class="ghost" id="b-drclose">關上抽屜</button></div>`, () => bindDrawer(n), close);
    $('#modal').classList.add('m-drawer');   // 桌機：面板靠右，讓左邊拉開的抽屜看得見
  }
  function bindDrawer(n) {
    const q = d4();
    $('#b-drclose').onclick = () => X.closeModal();
    const tk = $('#b-take-T08'); if (tk) tk.onclick = async () => { X.closeModal(); if (await window.G2Scene.acquire(S(), 'T08', 4, { kicker: '探索發現', lead: '航照影像櫃的深處，收著一只能從底下打光的木盒。', save })) render(); };
    const bd = $('#b-desk'); if (bd) bd.onclick = () => { X.closeModal(); if (window.G2KDay) window.G2KDay.openGis(4).then(() => render()); };   // V0.3.3 R-D4（研究紀錄，不碰 E10–E13）
    const lg = $('#b-legend'); if (lg) lg.onclick = () => { q.legend = true; save(); sfx('pencil'); X.toast('圖例卡夾進筆記本了'); $('#drawer-in').innerHTML = drawerBody(3); bindDrawer(3); };
    // R2.5：點封套 → 共用物件檢視放大閱讀（標籤文字由程式疊上）→「開封取出」才把底片放到調查桌
    document.querySelectorAll('[data-film]').forEach(b => b.onclick = async () => { const k = b.dataset.film; if (q.films.includes(k) || window.G2Vn.busy()) return;
      const act = await window.G2View.open({ kind: 'prop', img: `${PROP}${k === 'early' ? 'PR-07A' : 'PR-07B'}.webp`, alt: FILMS[k].name + '的封套', kicker: FIC, title: FILMS[k].name,
        label: `<b>${k === 'early' ? '早期' : '後期'}</b>`,
        html: `<dl class="ov-dl"><dt>年代</dt><dd>${k === 'early' ? '早期（棚舍拆除前）' : '後期（拆除整地後）'}</dd><dt>資料類別</dt><dd>航照影像底片（虛構案件圖）</dd><dt>來源</dt><dd>依虛構案件圖的地塊幾何繪製，和真實大林無關</dd></dl>`,
        actions: [{ id: 'open', label: '開封取出底片', primary: true }, { id: 'back', label: '放回抽屜' }] });
      if (act !== 'open') return;
      q.films.push(k); save(); sfx('item'); b.classList.add('taking', 'got'); b.disabled = true; b.querySelector('small').textContent = '已放到調查桌';
      const both = q.films.length === 2;
      await say([['alan', FILMS[k].say, 'Surprised']].concat(both ? [['me', '兩個年代都到齊了。先放到調查桌上。', 'Normal']] : []), { kind: 'guide' });
      if (both) { X.closeModal(); render(); } });
  }
  function openDesk() {
    const q = d4();
    if (q.films.length < 2) return say([['me', q.films.length ? '桌上只有一張底片。要比較，得有兩個年代。' : '桌上只有放大鏡、圓規和一張全島地圖。要比較以前和後來，得先有那兩個年代的影像。', 'Thinking']]);
    go('desk');
  }

  // ---------- 地圖室牆上的土地統計（總量陷阱；試玩滿意，運算不變） ----------
  function openLedger() {
    const q = d4(), c = cands(), L = D.ledger(q.sc, c), cls = C.CLASSES, eq = D.totalsEqual(L, c); sfx('paper');
    const tbl = z => `<table class="led"><tr><th>${z} 地（${n0(L[z].area)} m²）</th>${cls.map(k => `<th>${k}</th>`).join('')}</tr><tr><td>早期</td>${cls.map(k => `<td>${n0(L[z].early[k] || 0)}</td>`).join('')}</tr><tr><td>後期</td>${cls.map(k => `<td>${n0(L[z].late[k] || 0)}</td>`).join('')}</tr></table>`;
    X.modal(`<div class="paper-kicker">土地分類圖冊・統計帳 <span class="fic" title="虛構案件資料">虛構</span></div><h2>土地統計</h2><p class="small">單位：平方公尺。由兩期分類圖層的面積計算。</p>${c.map(tbl).join('<br>')}<div id="trapq"></div>`, () => {
      const box = $('#trapq');
      if (q.trap.done) { box.innerHTML = '<p class="small">筆記：只看總量分不出來，要比的是「同一塊地，以前是什麼、後來變成什麼」。</p>'; return; }
      if (!eq) { q.trap.done = true; save(); box.innerHTML = '<p class="small">各地總量不一樣，但總量只說「多少」，沒說「哪一塊地」。</p>'; return; }
      const ask1 = () => { box.innerHTML = `<p><b>小蘭：只看這張統計，看得出是哪一處嗎？</b></p><div class="choice">${c.map(z => `<button type="button" data-a="${z}">${z} 地</button>`).join('')}<button type="button" data-a="no">看不出來</button></div>`;
        box.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { q.trap.q1 = b.dataset.a; save();
          if (b.dataset.a !== 'no') { sfx('card'); X.toast('小蘭：可是每一格數字都一樣耶……'); } else { sfx('place'); ask2(); } }); };
      const ask2 = () => { box.innerHTML = `<p>小蘭：「後期都是 ${n0(L[c[0]].late['空地'] || 0)} m² 空地，一模一樣耶……<b>那我們還能比較什麼？</b>」</p><div class="choice"><button type="button" data-b="0">哪一區的總面積比較大</button><button type="button" data-b="1">同一塊地，以前是什麼、後來變成什麼</button><button type="button" data-b="2">哪一張照片拍得比較清楚</button></div>`;
        box.querySelectorAll('[data-b]').forEach(b => b.onclick = async () => { if (b.dataset.b !== '1') { sfx('card'); return X.toast(b.dataset.b === '0' ? `每一區都是 ${n0(L[c[0]].area)} m²，一樣大喔。` : '照片清不清楚，不會改變土地怎麼變的。'); }
          q.trap.done = true; save(); sfx('stamp'); X.closeModal(); render();
          await say([['alan', '對！要看「位置」：以前是建物的那塊地，後來是不是變成了空地。', 'Surprised'],
            ['me', '要一塊一塊比兩個年代……得找個能把兩張底片疊在一起看的方法。', 'Thinking']]); }); };
      ask1(); });
  }

  // ---------- 工作畫面（透視鏡、調查桌、燈箱、推理板）：疊在房間上的紙面 ----------
  function rWork(step) {
    const w = document.createElement('div'); w.className = 'd4-workwrap'; w.innerHTML = `<div class="d4-work" id="work" data-step="${step}"><div class="board" id="board"></div><div class="side" id="side"></div><button type="button" class="op-x w-x" id="w-x" aria-label="關閉，回到房間">×</button></div>`;
    $('#scene').appendChild(w);
    $('#w-x').onclick = leave;
    ({ lens: wLens, desk: wDesk, light: wLight, reason: wReason })[step]();
  }

  // 1. 時空透視鏡：找不同（E10）
  let lensZ = null, lensC = [50, 50], lensZoom = null;   // UR-048 C：lensZoom＝放大檢視的中心（null＝整張）
  function wLens() {
    const q = d4(), c = cands(); if (!lensZ || !c.includes(lensZ)) lensZ = c[0];
    const d = C.scenarioData(q.sc)[lensZ], need = D.changeKinds(q.sc, lensZ), got = [...new Set((q.spots[lensZ] || []).map(p => p.key))];
    const R = lensZoom ? 9 : 17;   // 放大時鏡片同比例縮小，螢幕上大小不變（只是裝飾與視野；判定只看點擊位置）
    $('#board').innerHTML = `<svg viewBox="${lensZoom ? `${lensZoom[0] - 30} ${lensZoom[1] - 30} 60 60` : '-6 -10 112 116'}" id="lens-svg" role="img" aria-label="${lensZ} 地的後期底片，透視鏡裡是早期底片">${PAT}
      <clipPath id="lens-clip"><circle id="lens-cc" cx="${lensC[0]}" cy="${lensC[1]}" r="${R}"/></clipPath>
      <rect x="-6" y="-10" width="112" height="116" fill="#2a2a2a"/><g>${zoneImg(d.truthLate, lensZ, 0, 0)}</g>
      <g clip-path="url(#lens-clip)" filter="url(#sepia)">${zoneImg(d.early, lensZ, 0, 0)}</g>
      <circle id="lens-ring" cx="${lensC[0]}" cy="${lensC[1]}" r="${R}" fill="none" stroke="#e1a75d" stroke-width="1.6"/>${lensArt(lensC, R)}<circle id="lens-ring2" cx="${lensC[0]}" cy="${lensC[1]}" r="${R + 1.2}" fill="none" stroke="#6b4a22" stroke-width=".6"/>
      ${(q.spots[lensZ] || []).map(p => { const v = tr(lensZ, 0, 0)(p.xy); return `<g class="spot"><circle cx="${v[0]}" cy="${v[1]}" r="2.6" fill="#ad454c" stroke="#fff" stroke-width=".6"/></g>`; }).join('')}
      <text x="0" y="-4" font-size="3.6" fill="#f6ecd6">${lensZ} 地：外面是後期，透視鏡裡是早期</text></svg>`;
    $('#side').innerHTML = `<h2>時空透視鏡</h2><p>移動透視鏡，比一比<b>同一個位置</b>以前和後來的樣子。看到不一樣的地方，就<b>點一下</b>做記號。</p>
      <div class="row">${c.map(z => { const n = D.changeKinds(q.sc, z).length, g = new Set((q.spots[z] || []).map(p => p.key)).size; return `<button type="button" class="sw ${z === lensZ ? 'sel' : ''}" data-z="${z}"><span>${z} 地<br><span class="small">找到 ${g}／${n} 種變化</span></span></button>`; }).join('')}</div>
      <ul class="found">${need.map(k => `<li class="${got.includes(k) ? 'on' : ''}">${got.includes(k) ? '✓ ' + esc(k.replace('→', ' → ')) : '？ 還有一種變化'}</li>`).join('')}</ul>
      <p class="small">影像圖例：${C.CLASSES.map(k => `<i class="lg p-${k}"></i>${k}`).join('　')}</p>
      <div class="row lens-aid"><button type="button" class="ghost" id="b-lens-zoom" aria-pressed="${!!lensZoom}">${lensZoom ? '看整張' : '放大檢視（2×）'}</button><button type="button" class="ghost" id="b-lens-hint">需要提示嗎？</button></div>
      ${allFound() ? '<div class="row"><button type="button" class="primary" id="b-lens-ok">記進筆記本</button></div>' : ''}`;
    const bz = $('#b-lens-zoom'); if (bz) bz.onclick = () => { lensZoom = lensZoom ? null : lensC.slice(); sfx('card'); wLens(); };   // 放大透視鏡所在的位置；判定只看點下去的位置，不受放大影響
    const bh = $('#b-lens-hint'); if (bh) bh.onclick = () => hint();   // 和「問小蘭」同一套漸進提示（玩家自己決定要不要看）
    document.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { lensZ = b.dataset.z; lensZoom = null; sfx('card'); wLens(); });
    const okb = $('#b-lens-ok'); if (okb) okb.onclick = lensDone;
    const svg = $('#lens-svg'); let down = null;
    const pt = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const r = p.matrixTransform(svg.getScreenCTM().inverse()); return [r.x, r.y]; };
    const moveLens = v => { lensC = [Math.max(0, Math.min(100, v[0])), Math.max(0, Math.min(100, v[1]))]; ['lens-cc', 'lens-ring', 'lens-ring2'].forEach(i => { const e = $('#' + i); e.setAttribute('cx', lensC[0]); e.setAttribute('cy', lensC[1]); }); lensPos(lensC, R); };
    svg.addEventListener('pointerdown', e => { down = { p: pt(e), moved: false }; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* 無 */ } moveLens(down.p); e.preventDefault(); });
    svg.addEventListener('pointermove', e => { const v = pt(e); if (down) { if (Math.hypot(v[0] - down.p[0], v[1] - down.p[1]) > 4) down.moved = true; moveLens(v); } else if (e.pointerType === 'mouse') moveLens(v); });
    const up = e => { if (!down) return; const v = pt(e), was = down; down = null; if (!was.moved) mark(v); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', () => { down = null; });
  }
  // TL-03 鏡框（裁切後 1226×1070；鏡片透明圓心 426,424、半徑 291）：只是跟著透視鏡走的裝飾，判定仍以 lens-clip 圓為準
  const LA = { w: 1226, h: 1070, cx: 426, cy: 424, r: 291 };
  const lensBox = (c, R) => { const k = R / LA.r; return { x: c[0] - LA.cx * k, y: c[1] - LA.cy * k, w: LA.w * k, h: LA.h * k }; };
  const lensArt = (c, R) => { const b = lensBox(c, R); return `<image id="lens-img" href="${PROP}TL-03.webp" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" pointer-events="none" preserveAspectRatio="none"/>`; };
  const lensPos = (c, R) => { const e = $('#lens-img'); if (!e) return; const b = lensBox(c, R); e.setAttribute('x', b.x); e.setAttribute('y', b.y); };
  const allFound = () => { const q = d4(); return cands().every(z => { const need = D.changeKinds(q.sc, z), got = new Set((q.spots[z] || []).map(p => p.key)); return need.every(k => got.has(k)); }); };
  function mark(v) {
    const q = d4(); if (v[0] < 0 || v[0] > 100 || v[1] < 0 || v[1] > 100) return;
    const xy = untr(lensZ, v), r = D.spotAt(q.sc, lensZ, xy);
    if (!r.changed) { sfx('card'); return X.toast(r.from ? `這裡以前是${r.from}，後來也是${r.to}，沒有變。` : '這裡在研究範圍外。'); }
    const L = q.spots[lensZ] = q.spots[lensZ] || [];
    if (L.some(p => p.key === r.key)) { sfx('card'); return X.toast(`「${r.from}→${r.to}」這種變化已經記過了，找找別種。`); }
    L.push({ xy, key: r.key }); save(); sfx('pencil'); X.toast(`找到了：以前是${r.from}，後來變成${r.to}。`); wLens();
    if (allFound()) say([['alan', '每一處的變化都找到了！可以記進筆記本了。', 'Surprised']], { kind: 'guide' });
  }
  async function lensDone() {
    const q = d4(); put('E10'); GS.markFirstUse(S(), 'T03', 4); recompute(); save(); sfx('stamp');
    go('maproom');
    await say([['alan', `${listJoin(cands())}，後來都多了一大片空地……`, 'Thinking'], ['me', '光知道「有變」還不夠。哪一處才是棚子拆掉的地方？', 'Thinking']], { kind: 'guide' });
  }

  // 2. 調查桌：判讀「？」＋描圖筆（E11）
  let view = { img: false, zoom: false };
  function wDesk() {
    const q = d4(), z = D.TRACE_ZONE, L = D.layers(q.sc, { cut: q.cut, cls: q.cls }, [z])[z], f = tr(z, 0, 0);
    // U2b：放大時鏡頭以進入當下的紅線為中心並固定，紅線離開畫面（留 2 m 邊）才平移
    if (view.zoom && (view.cx == null || q.cut < view.cx - 16 || q.cut > view.cx + 16)) view.cx = q.cut;
    const vb = view.zoom ? `${view.cx - 18} 25 36 50` : '-6 -10 112 116';
    const snapFx = view.snap; view.snap = null;   // 吸附回饋：{ from, edge }，只播一次
    const img = L.truth.map(t => poly(t.poly, f, `fill="url(#p-${t.cls})"`)).join('');
    // U2b：描成「建物」的範圍用和影像相同的格子紋理（原本是 50% 灰色平塗，偏差帶看起來是一片灰黃、讀不出是建物）
    const trace = L.late.map(t => poly(t.poly, f, `fill="${t.ask && !q.cls ? '#fff' : t.cls === '建物' ? 'url(#p-建物)' : COL[t.cls]}" fill-opacity="${view.img ? 0.08 : (t.ask && !q.cls ? 0.12 : 0.5)}" stroke="${t.ask && !q.cls ? '#ad454c' : '#3a2a1e'}" stroke-width="${t.ask && !q.cls ? 1 : .5}" ${t.ask && !q.cls ? 'stroke-dasharray="3 2" data-ask="1"' : ''}`)).join('');
    const ask = L.late.find(t => t.ask), qx = ask ? (ask.poly[0][0] + ask.poly[1][0]) / 2 - C.zones[z].origin[0] : 40;
    $('#board').innerHTML = `<svg viewBox="${vb}" id="desk">${PAT}<rect x="-6" y="-10" width="112" height="116" fill="#2a2a2a"/>${img}${trace}
      ${!q.cls ? `<text x="${qx}" y="56" text-anchor="middle" font-size="16" fill="#ad454c" font-weight="700" data-ask="1">？</text>` : ''}
      ${snapFx ? `<line class="d4-edgeflash" x1="${snapFx.edge}" y1="0" x2="${snapFx.edge}" y2="100" stroke="#fff4c8" stroke-width="${view.zoom ? 1.2 : 2.6}"/>` : ''}
      ${q.cls ? `<g class="d4-cut${q.pen ? ' pen' : ''}" style="transform:translateX(${snapFx ? snapFx.from : q.cut}px)"${q.pen ? ` data-drag="1" tabindex="0" role="slider" aria-label="描圖筆紅線（←→ 每次 1 公尺）" aria-valuemin="${D.cutRange(q.sc)[0]}" aria-valuemax="${D.cutRange(q.sc)[1]}" aria-valuenow="${q.cut}" aria-valuetext="${q.cut} 公尺"` : ''}><line x1="0" y1="0" x2="0" y2="100" stroke="#ff3d2e" stroke-width="${view.zoom ? .6 : 1.4}" stroke-dasharray="3 2"/>${q.pen ? `<rect class="hit" x="-4" y="0" width="8" height="100" fill="transparent"/><circle cx="0" cy="50" r="${view.zoom ? 2.2 : 4}" fill="#fff" stroke="#ff3d2e" stroke-width="${view.zoom ? .5 : 1.2}"/>` : ''}</g>` : ''}
      <text x="0" y="-4" font-size="3.6" fill="#f6ecd6">${z} 地・後期底片＋之前描的邊界</text></svg>`;
    $('#side').innerHTML = !q.cls ? `<h2>判讀：「？」是什麼地？</h2><p>後期底片上，有一塊地沒有標類別。看影像的紋理，它是什麼地？</p>
        <div class="choice2">${[['建物', '灰色屋頂、一格一格'], ['空地', '黃土色、有小石子'], ['其他', '綠色田地條紋']].map(([c, t]) => `<button type="button" class="sw" data-cls="${c}"><i class="lg p-${c}"></i><span>${c}${q.legend ? `<br><span class="small">${t}</span>` : ''}</span></button>`).join('')}${q.legend ? '<p class="small">✓ 對照筆記本裡的圖例卡</p>' : ''}</div>
        <div class="row"><button type="button" class="ghost" id="b-img">${view.img ? '看描圖' : '只看影像'}</button></div>`
      : `<h2>描圖筆：修正這條線</h2><p>紅線是之前描的「建物｜${esc(q.cls)}」邊界。它有貼在影像上兩種顏色的交界嗎？</p>
        ${q.pen ? `<div class="row"><button type="button" id="b-l" aria-label="往左">◀</button><button type="button" id="b-r" aria-label="往右">▶</button><button type="button" class="ghost" id="b-img">${view.img ? '看描圖' : '只看影像'}</button><button type="button" class="ghost" id="b-zoom">${view.zoom ? '縮回' : '放大'}</button></div>
          <p class="small">直接拖動紅線，或按 ◀ ▶（每次 1 公尺，按住會連續移動）；點一下紅線後也能用鍵盤 ← →。靠近影像上的交界會「喀」一聲對齊；對齊哪裡由你決定。${D.imageEdges(q.sc).includes(q.cut) ? '<br><b>已貼齊影像上的交界</b>' : ''}</p>
          <div class="row"><button type="button" class="primary" id="b-done">描好了</button></div>`
        : `<p class="hintline">這條線，要用描邊界的工具才能移動。</p><div class="row"><button type="button" class="ghost" id="b-img">${view.img ? '看描圖' : '只看影像'}</button></div>`}
        <div class="d4-legend" aria-label="地類圖例">${[['建物', '灰色屋頂，一格一格（窄長的灰色條也是建物）'], ['空地', '黃土色、有小石子'], ['其他', '綠色田地條紋']].map(([c, t]) => `<span><i class="lg p-${c}"></i><b>${c}</b>${t}</span>`).join('')}</div>
        <p class="small">判讀：「？」＝${esc(q.cls)}　<button type="button" class="ghost mini" id="b-recls">改判讀</button></p>`;
    $('#desk').querySelectorAll('[data-ask]').forEach(e => e.onclick = () => X.toast('對照圖例，從右邊選它的類別。'));
    document.querySelectorAll('[data-cls]').forEach(b => b.onclick = async () => { edited(); q.cls = b.dataset.cls; save(); sfx('pencil'); X.toast(`已記下：「？」＝${q.cls}`); wDesk(); X.toolbarCue(cueTool());
      if (!q.seen.trace) { q.seen.trace = true; save(); await say([['alan', D.imageEdges(q.sc).includes(q.cut) ? '記下來了！這條紅線看起來貼在影像的交界上，用描圖筆確認一下就好，不一定要移動。' : '記下來了！咦……這條紅線，好像沒有貼在影像的交界上？', 'Thinking']], { kind: 'guide' }); } });
    const bi = $('#b-img'); if (bi) bi.onclick = () => { view.img = !view.img; wDesk(); };
    const bz = $('#b-zoom'); if (bz) bz.onclick = () => { view.zoom = !view.zoom; view.cx = null; wDesk(); };
    const br = $('#b-recls'); if (br) br.onclick = () => { edited(); q.cls = null; save(); wDesk(); };
    const step = dx => () => { if (hold.fired) { hold.fired = false; return; } const from = q.cut; if (setCut(stepFrom(q.cut, dx))) { logCut(from); wDesk(); } };
    const l = $('#b-l'), r = $('#b-r'); if (l) l.onclick = step(-1); if (r) r.onclick = step(1);
    // 長按 ◀▶：400ms 後每 120ms 移動 1 m；按住期間只移動紅線，放開才重畫面板與記錄
    [[l, -1], [r, 1]].forEach(([b, dx]) => { if (!b) return; b.addEventListener('pointerdown', e => { if (e.button > 0) return; holdStop(); hold.from = q.cut; hold.fired = false;
      hold.t = setTimeout(() => { hold.fired = true; hold.iv = setInterval(() => { const was = q.cut; if (!setCut(stepFrom(q.cut, dx), { quiet: true })) return holdStop(); moveLine(); if (D.imageEdges(q.sc).includes(q.cut) && q.cut !== was) holdStop(); }, 120);   /* 碰到交界就停（喀），再按一次才離開 */ }, 400);
      const end = () => { document.removeEventListener('pointerup', end); document.removeEventListener('pointercancel', end); const was = hold.fired; holdStop(); if (was) { logCut(hold.from); wDesk(); setTimeout(() => { hold.fired = false; }, 0); } };
      document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end); }); });
    const dn = $('#b-done'); if (dn) dn.onclick = traceDone;
    const svg = $('#desk'), h = svg.querySelector('[data-drag]'); if (!h) return;
    svg.style.touchAction = 'none';   // 拖曳時頁面不捲動
    if (snapFx) requestAnimationFrame(() => requestAnimationFrame(() => { h.style.transform = `translateX(${q.cut}px)`; }));
    if (view.focus) { view.focus = false; h.focus({ preventScroll: true }); }
    // 鍵盤：←→ 每次 1 m（不提供 Home／End，避免跳到答案）
    h.addEventListener('keydown', e => { const dx = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!dx) return; e.preventDefault(); const from = q.cut; if (setCut(stepFrom(q.cut, dx))) { logCut(from); view.focus = true; wDesk(); } });
    // 直接拖曳：滑鼠在紅線 ±12px、觸控 ±22px（命中寬 ≥44px）內按下就能拖
    let from = null, off = 0;
    const sx = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()).x; };
    const ppu = () => { const m = svg.getScreenCTM(); return m ? m.a : 1; };
    h.querySelector('.hit').setAttribute('x', -22 / ppu()); h.querySelector('.hit').setAttribute('width', 44 / ppu());
    svg.addEventListener('pointerdown', e => { const tol = e.pointerType === 'mouse' ? 12 : 22; if (Math.abs(sx(e) - q.cut) * ppu() > tol) return;
      from = q.cut; off = sx(e) - q.cut; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* 無 */ } h.classList.add('dragging'); e.preventDefault(); });
    svg.addEventListener('pointermove', e => { if (from == null) return; const x = Math.round((sx(e) - off) * 2) / 2; if (!D.checkCut(q.sc, x).ok) return; q.cut = x; moveLine(); });   // 保留按下時與紅線的距離，紅線不會跳到指標下
    const up = () => { if (from == null) return; const x = q.cut; q.cut = from; if (setCut(x)) logCut(from); from = null; wDesk(); };
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }
  const hold = { t: 0, iv: 0, fired: false, from: null };
  function holdStop() { clearTimeout(hold.t); clearInterval(hold.iv); hold.t = hold.iv = 0; }
  // 從交界往外按一格：吸附會把線拉回同一條交界，所以按鈕／鍵盤從交界出發時跳過吸附範圍（只是讓線離得開；不改 2 m 吸附容差）
  function stepFrom(cut, dx) { const q = d4(), E = D.imageEdges(q.sc); let x = cut + dx; if (E.includes(cut)) while (E.includes(D.snapCut(q.sc, x)) && D.snapCut(q.sc, x) === cut && Math.abs(x - cut) <= D.SNAP + 1) x += dx; return x; }
  function moveLine() { const q = d4(), g = document.querySelector('#desk .d4-cut'); if (!g) return; g.style.transform = `translateX(${q.cut}px)`; g.setAttribute('aria-valuenow', q.cut); g.setAttribute('aria-valuetext', q.cut + ' 公尺'); }
  function setCut(x, o = {}) {
    const q = d4(), c = D.checkCut(q.sc, x); if (!c.ok) { X.toast(c.why); return false; }
    const snapped = D.snapCut(q.sc, x), was = q.cut; if (snapped === was) return true;
    edited(); q.cut = snapped;
    if (D.imageEdges(q.sc).includes(snapped) && !D.imageEdges(q.sc).includes(was)) { sfx('place'); if (!o.quiet) X.toast('喀！貼齊影像上的交界'); view.snap = { from: x, edge: snapped }; if (o.quiet) flashEdge(snapped); }
    return true;
  }
  function flashEdge(x) { const svg = document.querySelector('#desk'); if (!svg) return; svg.insertAdjacentHTML('beforeend', `<line class="d4-edgeflash" x1="${x}" y1="0" x2="${x}" y2="100" stroke="#fff4c8" stroke-width="${view.zoom ? 1.2 : 2.6}"/>`); view.snap = null; }
  function logCut(from) { const q = d4(); if (from === q.cut) return; q.cutLog.push({ from, to: q.cut, at: new Date().toISOString() }); save(); }
  async function traceDone() {
    const q = d4();
    if (!D.imageEdges(q.sc).includes(q.cut)) {   // 4C／N8：只提醒「沒貼在交界上」，不說哪一條才對
      const r = await window.G2View.open({ kind: 'paper', kicker: '描圖筆', title: '紅線還沒貼在影像的交界上', html: '<p>影像上兩種顏色交界的地方，紅線靠近時會「喀」一聲對齊。現在紅線停在一塊顏色的中間。</p><p class="small">也可以就這樣記下；如果描錯了，之後比面積時會對不起來。</p>',
        actions: [{ id: 'adj', label: '再調整' }, { id: 'keep', label: '就這樣記下' }] });
      if (r !== 'keep') return wDesk();
    }
    q.editing = false; put('E11'); GS.markFirstUse(S(), 'T05', 4); save(); sfx('stamp'); view = { img: false, zoom: false };
    wDesk(); X.toolbarCue(cueTool());
    await say([['alan', '描好了！這張後期底片，現在可以信任了。', 'Normal'], ['me', ok('E10') ? '接下來，要一塊一塊比兩個年代。' : '不過兩個年代的影像，我們還沒仔細比過。', 'Thinking']], { kind: 'result' });
  }

  // 3. 時光燈箱：兩期相交（E12）
  const FW = 115;
  function wLight() {
    const q = d4(), c = cands(), L = D.layers(q.sc, { cut: q.cut, cls: q.cls }, c), lb = q.lb, lit = ok('E12'), A = lit ? an() : null;
    const W = FW * c.length, off = lb.aligned ? [0, 0] : lb.off;
    const film = (kind, dx, dy) => `<g transform="translate(${dx} ${dy})" class="film ${kind}" ${kind === 'late' && !lb.aligned ? 'data-drag="film" style="cursor:move"' : ''}>
      <rect x="2" y="12" width="${W - 4}" height="118" fill="${kind === 'early' ? '#3a2a1a' : '#1d2a36'}" opacity="${kind === 'late' ? .55 : 1}"/>
      <g opacity="${kind === 'late' ? .62 : 1}">${c.map((z, i) => zoneImg(kind === 'early' ? L[z].early : L[z].truth, z, 8 + i * FW, 22) + (kind === 'late' ? L[z].late.map(t => poly(t.poly, tr(z, 8 + i * FW, 22), 'fill="none" stroke="#ff3d2e" stroke-width=".5" stroke-dasharray="2 1"')).join('') : '') + `<text x="${10 + i * FW}" y="20" font-size="5" fill="#f6ecd6">${z} 地</text>`).join('')}</g>
      ${[[4.5, 15], [W - 4.5, 127]].map(([x, y]) => `<path d="M${x - 6} ${y}h12M${x} ${y - 6}v12" stroke="${kind === 'early' ? '#ffd76a' : '#7fd3ff'}" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="3.6" fill="none" stroke="${kind === 'early' ? '#ffd76a' : '#7fd3ff'}" stroke-width=".9"/>`).join('')}</g>`;
    const reveal = A && A.ok ? c.map((z, i) => { const f = tr(z, 8 + i * FW, 22); return `<g class="reveal"><g opacity=".35">${A.zones[z].other.map(p => poly(p, f, 'fill="#ffb347"')).join('')}</g></g><g class="reveal" filter="url(#gl)">${A.zones[z].reveal.map(p => poly(p, f, 'fill="#ff5a3c" stroke="#ff5a3c" stroke-width=".4"')).join('')}</g>`; }).join('') : '';
    const lbOn = lit && !$('#work').classList.contains('lit') && $('#board').querySelector('.lb-frame');   // AN-42：剛點亮的那一刻才播漸亮
    $('#work').classList.toggle('lit', lit); goalChip();   // 點燈後「下一步」跟著進度更新（2026-12-10）
    // TL-04 燈箱外框只是裝飾圖層：GIS 的 SVG 原封不動放進外框的螢幕區，幾何、判定與操作不變
    $('#board').innerHTML = `<div class="lb-frame${lbOn ? ' lb-on' : ''}"><img class="lb-art" src="${PROP}TL-04.webp" alt="" aria-hidden="true"><div class="lb-screen"><svg viewBox="0 0 ${W} 140" id="lbox">${PAT}<rect x="0" y="8" width="${W}" height="126" rx="6" fill="${lit ? '#fffbe8' : '#4a3424'}" stroke="#2b1a10" stroke-width="2"/>
      ${lb.placed.includes('early') ? film('early', 0, 0) : ''}${lb.placed.includes('late') ? film('late', off[0], off[1]) : ''}<g id="rv">${reveal}</g>
      ${!lb.placed.length ? `<text x="${W / 2}" y="75" text-anchor="middle" font-size="7" fill="#e9d2a0">把底片放上燈箱</text>` : ''}</svg></div></div>`;
    const gauges = A && A.ok ? c.map(z => gauge(z, A.zones[z])).join('') : '';
    $('#side').innerHTML = lb.placed.length < 2 ? `<h2>時光燈箱</h2><p>先放<b>早期</b>底片，再把<b>後期</b>底片疊上去。</p><div class="row">
        <button type="button" class="film-env" id="f-early" ${lb.placed.includes('early') ? 'disabled' : ''}>${sleeve('early')}<b>早期底片</b></button>
        <button type="button" class="film-env" id="f-late" ${lb.placed.includes('late') || !lb.placed.includes('early') ? 'disabled' : ''}>${sleeve('late')}<b>後期底片</b></button></div>`
      : !lb.aligned ? `<h2>對準十字</h2><p>兩張底片角落的十字記號要重合，比的才是同一塊地。</p><div class="pad"><span></span><button type="button" data-mv="0,-2" aria-label="上">▲</button><span></span><button type="button" data-mv="-2,0" aria-label="左">◀</button><span></span><button type="button" data-mv="2,0" aria-label="右">▶</button><span></span><button type="button" data-mv="0,2" aria-label="下">▼</button><span></span></div><p class="small">也可以直接在燈箱上按住拖動。</p>`
      : !lit ? `<h2>準備好了</h2>${S().evidence.results.E12 ? '<p class="stale">描圖或判讀改過了，燈箱的結果要重新點亮。</p>' : ''}<p>從下面打光，兩個年代會一起透出來。</p><div class="row"><button type="button" class="primary big" id="b-light">打開燈箱</button></div>`
      : `<h2>亮起來了！</h2><p><span style="color:#ff5a3c">■</span> 紅光＝以前是<b>建物</b>、後來變成<b>空地</b>的地方（兩期多邊形實際相交）。<span style="color:#ffb347">■</span> 淡橘＝其他變化。</p>${gauges}
        <p class="small">量尺上的線＝紀錄說的「三分之二」。</p><div class="row"><button type="button" class="primary" id="b-reason">整理推理（推理板）</button><button type="button" class="ghost" id="b-book">詳細分析帳本</button></div>`;
    if (lit) setTimeout(() => { document.querySelectorAll('#rv .reveal').forEach((e, i) => setTimeout(() => e.classList.add('on'), 400 * i)); document.querySelectorAll('.gauge .fill').forEach(e => { e.style.width = Math.min(100, e.dataset.w) + '%'; }); }, 60);
    const fe = $('#f-early'), fl = $('#f-late');
    if (fe) fe.onclick = () => { lb.placed.push('early'); save(); sfx('place'); wLight(); };
    if (fl) fl.onclick = async () => { lb.placed.push('late'); save(); sfx('place'); wLight(); if (!q.seen.align) { q.seen.align = true; save(); await say([['alan', '咦，上面那張歪了一點，十字記號沒對上。', 'Curious']], { kind: 'guide' }); } };
    const nudge = (dx, dy) => { lb.off = [lb.off[0] + dx, lb.off[1] + dy]; if (Math.abs(lb.off[0]) <= 2.5 && Math.abs(lb.off[1]) <= 2.5) { lb.aligned = true; lb.off = [0, 0]; sfx('place'); X.toast('喀！對準了'); } save(); wLight(); };
    document.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const [dx, dy] = b.dataset.mv.split(',').map(Number); nudge(dx, dy); });
    const bl = $('#b-light'); if (bl) bl.onclick = lightOn;
    const brs = $('#b-reason'); if (brs) brs.onclick = () => go('reason');
    const bb = $('#b-book'); if (bb) bb.onclick = openBook;
    const svg = $('#lbox'), g = svg.querySelector('[data-drag="film"]'); if (!g) return;
    let s0 = null; const pt = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const r = p.matrixTransform(svg.getScreenCTM().inverse()); return [r.x, r.y]; };
    // UR-048 C：整個燈箱畫面都能拖（不必剛好按在底片上）；十字接近時變綠。對準判定仍是 nudge() 的 ±2.5（不變）
    svg.addEventListener('pointerdown', e => { s0 = { p: pt(e), o: lb.off.slice() }; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* 無 */ } e.preventDefault(); });
    svg.addEventListener('pointermove', e => { if (!s0) return; const v = pt(e); lb.off = [s0.o[0] + v[0] - s0.p[0], s0.o[1] + v[1] - s0.p[1]]; g.setAttribute('transform', `translate(${lb.off[0]} ${lb.off[1]})`); g.classList.toggle('near', Math.hypot(lb.off[0], lb.off[1]) <= 8); });
    const up = () => { if (!s0) return; s0 = null; nudge(0, 0); }; svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  }
  function gauge(z, Z) { return `<div class="gauge ${Z.pass ? 'pass' : ''}"><div class="num"><span>${z} 地：原本建物 ${n0(Z.base)} m²，變成空地 ${n0(Z.conv)} m²</span><b>${p1(Z.ratio)}</b></div>
      <div class="bar"><div class="fill" data-w="${Z.ratio * 100}"></div><div class="mark"></div></div><div class="mkrow"><span class="mk">三分之二</span></div></div>`; }
  async function lightOn() {
    const A = an();
    if (!A.ok) { sfx('card'); return say([['alan', A.why, 'Thinking']], { kind: 'guide' }); }
    put('E12'); GS.markFirstUse(S(), 'T08', 4); save(); sfx('item'); wLight(); X.toolbarCue(null);
    await wait(1300);
    await say([['alan', '亮起來了！紅色的地方，就是「以前是建物、後來變成空地」的地方。', 'Surprised'], ['me', '空地一樣多，可是空地是從哪裡來的，就不一樣了。', 'Thinking'], d4().noted ? ['alan', '看量尺！拆除紀錄說要「超過三分之二」……', 'Curious'] : ['alan', '兩邊的量尺不一樣長耶……可是要多少，才算「符合」呢？', 'Curious']], { kind: 'result' });   // UR-034 ⑤：燈箱剛亮，先看清楚
  }
  function openBook() {
    const K = S().closure && EV.closureStatus(S()) === '有效' ? S().closure : an(); if (K.ok === false) return X.toast(K.why);
    const cls = C.CLASSES, m = z => `<table class="led"><tr><th>${z}：以前＼後來</th>${cls.map(c => `<th>${c}</th>`).join('')}</tr>${cls.map(a => `<tr><td>${a}</td>${cls.map(b => `<td ${a === '建物' && b === '空地' ? 'class="hl"' : ''}>${n0(K.zones[z].matrix[a][b])}</td>`).join('')}</tr>`).join('')}</table>`;
    X.modal(`<div class="paper-kicker">時光燈箱・轉換矩陣 <span class="fic" title="虛構案件資料">虛構</span></div><h2>詳細分析帳本</h2><p class="small">每一格是「以前是左邊的類別、後來變成上面的類別」的面積（m²），由兩期多邊形實際相交算出。</p>${(K.cands || cands()).map(m).join('<br>')}`);
  }

  // 4. 推理板（E13、結案快照）：回顧手上的證據，選結論、釘上支持的證據
  /** 玩家手上的證據卡（只列已取得的；不顯示內部證據編號） */
  function boardCards() {
    const q = d4(), c = cands(), E = S().evidence.results, A = ok('E12') && !q.editing ? an() : null, L = q.trap.done ? D.ledger(q.sc, c) : null;
    const out = [{ k: 'now', t: '現在的樣子', b: `${listJoin(c)} 現在都是空地。`, src: '昨天的現場觀察' }];
    if (q.record) out.push(q.noted ? { k: 'rec', t: '拆除整地紀錄', b: '會合棚所在建物區拆除後，<b>原建物用地超過三分之二</b>整理為空地。（未載明地點）', src: '黃阿姨帶來的紀錄 <span class="fic">虛構</span>' }
      : { k: 'rec', t: '拆除整地紀錄', b: '還沒細讀。紀錄裡的哪一句，能當判斷的標準？', src: '放在事務所的桌上', locked: true });
    if (q.seen.huang) out.push({ k: 'huang', t: '黃阿姨的回憶', b: '「那一片的棚子後來幾乎全拆了……不過是哪一處，我也說不準了。」', src: '黃阿姨' });
    if (E.E10) out.push({ k: 'lens', t: '透視鏡的觀察', b: `${c.map(z => `${z} 地找到 ${(E.E10.result.kinds[z] || []).length} 種變化`).join('；')}；兩地後來都多了空地。`, src: '時空透視鏡' });
    if (L) out.push({ k: 'total', t: '土地統計', b: D.totalsEqual(L, c) ? '兩地各類土地的總面積，早期、後期都一模一樣。' : '兩地的各類總量不同，但總量沒說是「哪一塊地」變了。', src: '地圖室牆上的統計' });
    if (A && A.ok) out.push({ k: 'light', t: '時光燈箱的量尺', b: c.map(z => gauge(z, A.zones[z])).join(''), src: '兩期多邊形實際相交', wide: true });
    return out;
  }
  function wReason() {
    const q = d4(), c = cands(), cards = boardCards(), have = new Set(cards.filter(x => !x.locked).map(x => x.k));
    q.pins = (q.pins || []).filter(k => have.has(k));
    const closed = q.step === 'closed', A = have.has('light') ? an() : null;
    const opts = c.map(z => [z, `${z} 地`]).concat(c.length > 1 ? [['both', '都符合'], ['neither', '都不符合']] : []);
    $('#board').innerHTML = `<div class="pages rboard"><p class="small">點證據卡，把它<b>釘上</b>（再點一次取下）。釘上的卡，是你用來支持結論的證據。</p>
      <div class="rcards">${cards.map(x => `<button type="button" class="rcard ${x.wide ? 'wide' : ''} ${q.pins.includes(x.k) ? 'pin' : ''} ${x.locked ? 'locked' : ''}" data-pin="${x.k}" aria-pressed="${q.pins.includes(x.k)}">
        <span class="rpin" aria-hidden="true"></span><b>${x.t}</b><span class="rb">${x.b}</span><small>${x.src}</small></button>`).join('')}</div></div>`;
    document.querySelectorAll('.rcard .fill').forEach(e => { e.style.transition = 'none'; e.style.width = Math.min(100, e.dataset.w) + '%'; });
    $('#side').innerHTML = `<h2>推理板</h2><p class="small">問題：${listJoin(c)}，哪一處是會合棚的原址？</p>
      <h3 class="rh">1. 你的結論</h3><div class="choice">${opts.map(([k, t]) => `<button type="button" data-pl="${k}" class="${q.place === k ? 'sel' : ''}">${t}</button>`).join('')}</div>
      <h3 class="rh">2. 釘上的證據（${q.pins.length}）</h3><p class="small">${q.pins.length ? q.pins.map(k => cards.find(x => x.k === k).t).join('、') : '還沒有釘上任何證據。'}</p>
      <div class="row"><button type="button" class="primary" id="b-judge" ${q.place && q.pins.length ? '' : 'disabled'}>提出推理</button></div>
      ${slip && !closed ? `<div class="rslip" role="status"><span class="rslip-st" aria-hidden="true">退件</span><b>第 ${slip.n} 次提出・未通過</b><p>${esc(slip.t)}</p></div>` : ''}
      ${!A ? '<p class="small">（還沒有「量出來」的結果。能比較兩個年代每一塊地的工具，還沒用上。）</p>' : ''}`;
    document.querySelectorAll('[data-pin]').forEach(b => b.onclick = () => { const k = b.dataset.pin, x = cards.find(y => y.k === k);
      if (x.locked) { sfx('card'); return X.toast('這份紀錄還沒細讀。它放在事務所的桌上。'); }
      q.pins = q.pins.includes(k) ? q.pins.filter(y => y !== k) : q.pins.concat(k); save(); sfx('pencil'); G2KeepScroll(wReason); });
    document.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { q.place = b.dataset.pl; save(); sfx('card'); G2KeepScroll(wReason); });
    const bj = $('#b-judge'); if (bj) bj.onclick = () => judge();
    if (!q.seen.board) { q.seen.board = true; save(); say([['alan', '推理板！把手上的證據攤開來，想想哪些真的能「分出」兩個地方。', 'Curious']], { kind: 'guide' }); }
  }
  const CASE_CLS = '空地';   // 「？」地塊的案件判讀（與 devFill、回頭機制同一個值）
  // UR-048 D：退件條＝當次回饋留在板上可回看（文字就是小蘭剛說的那句，不另寫提示、不預告後續）；只存在畫面上，不寫入存檔
  let slip = null;
  async function judge() {
    const q = d4(), A = an();
    const r = D.judgeBoard(A.ok && ok('E12') ? A : { ok: false }, q.place, q.pins);
    // UR-048 D：和第二、三日相同的回饋層級——資料或結論還沒準備好（tier data／未選地點）照常立即說；
    // 真正提出推理卻不成立時，第一次只給整體回饋，第二次起才說是哪裡不對（judgeBoard 判定本身不變）
    if (!r.ok) { q.wrong++; const pre = r.tier === 'data' || !q.place; if (!pre) q.btries = (q.btries || 0) + 1; save(); sfx('card');
      const t = pre || q.btries > 1 ? r.say : '結論和釘上的證據還對不起來。看看每張卡能不能「分出」兩個地方，再想想。';
      if (!pre) { slip = { n: q.btries, t }; G2KeepScroll(wReason); setTimeout(() => { const e = document.querySelector('.rslip'); if (e) e.scrollIntoView({ block: 'nearest' }); }, 80); }
      return say([['alan', t, 'Thinking']], { kind: 'guide' }); }
    slip = null;
    q.reason = r.reason;
    // 兩處都不符合：若是描圖或判讀造成的，回去複查；資料本身就是這樣才結案（後續劇情企劃待定）
    if (A.verdict === 'neither') {
      const truth = D.analyze(q.sc, { cut: D.truthCut(q.sc), cls: CASE_CLS }, cands());
      if (truth.ok && truth.verdict !== 'neither') { q.rechecks++; q.place = null; q.pins = []; save();
        const clsBad = q.cls !== CASE_CLS, cutBad = q.cut !== D.truthCut(q.sc), what = clsBad && cutBad ? '「？」的判讀和描圖的紅線，兩個都' : clsBad ? '「？」地塊的判讀' : cutBad ? '描圖的紅線' : '判讀或描圖';
        await say([['alan', `都沒超過……可是紀錄明明說，有一處超過了。我再對一次調查桌——是${what}要重看。`, 'Thinking'], ['me', '回調查桌，再檢查一次後期底片。', 'Thinking']]);
        return go('desk'); }
    }
    put('E13'); const ending = endingOf(A);
    GS.setClosure(S(), D.snapshot(A, ending, q), 'closed'); q.step = 'closed'; q.room = 'office'; save(); sfx('stamp');
    X.closeModal();
    const lines = ending === 'solved'
      ? [['alan', `是 ${A.answer} 地！原本的建物用地，有 ${p1(A.zones[A.answer].ratio)} 變成了空地。`, 'Surprised'], ['me', '紀錄寫的條件，和量出來的結果對上了。會合棚，就在這裡。', 'Smile']]
      : ending === 'insufficient' ? [['alan', '兩處都超過三分之二……光靠這份紀錄，分不出是哪一處。', 'Thinking'], ['me', '分析沒有錯。只是證據還不夠指出唯一的地點。', 'Thinking']]
      : [['alan', '複查過了，兩處都不符合紀錄。這份資料指不出會合棚。', 'Thinking']];
    render();
    await say(lines);
    await say([['alan', '天都黑了，今天就到這裡吧。', 'Normal']]);
    X.finish();
  }

  // ---------- 工具列：玩家自己選工具；用錯時小蘭說明原因（不替玩家操作） ----------
  function useTool(id) {
    const q = d4(), t = window.G2_TOOLS.find(x => x.id === id);
    if (q.step === 'closed') { X.toast('今天的調查已經結案了。'); return true; }
    const needFilms = () => q.films.length < 2 ? (say([['alan', `${t.name}要對著影像用……可是手上還沒有兩個年代的影像。`, 'Curious']], { kind: 'guide' }), true) : false;
    const inMap = () => q.room === 'maproom' ? false : (say([['alan', '底片都放在地圖室的調查桌上喔。', 'Curious']], { kind: 'guide' }), true);
    if (id === 'T03') { if (needFilms() || inMap()) return true; sfx('card'); go('lens'); return true; }
    if (id === 'T05') {
      if (needFilms() || inMap()) return true;
      if (!q.cls) { if (q.step !== 'desk') go('desk'); return say([['alan', '先看看「？」那塊是什麼地，才知道這條線分開的是什麼。', 'Curious']], { kind: 'guide' }), true; }
      q.pen = true; save(); sfx('pencil'); X.toast('描圖筆：拖動紅線，或用 ◀ ▶'); if (q.step !== 'desk') go('desk'); else wDesk(); return true;
    }
    if (id === 'T08') {
      if (needFilms() || inMap()) return true;
      { const e11 = !!S().evidence.results.E11 && !q.editing, e10 = ok('E10');   // 4C／N2：前置條件一次列出，做完的打勾
        if (!e11 || !e10) return say([['alan', `燈箱開燈前，還差這些：${!e10 ? '<br>□ 用時空透視鏡，先用眼睛比過兩個年代' : '<br>✓ 兩個年代已比過'}${!e11 ? '<br>□ 在調查桌確認後期底片（判讀「？」、用描圖筆修正紅線）' : '<br>✓ 後期底片已確認'}`, 'Curious']], { kind: 'guide' }), true; }
      sfx('drawer'); go('light'); return true;
    }
    if (id === 'T01') return false;   // 黃昏手帖＝調查筆記本，由 game.js 打開
    const why = { T02: '今天的底片已經是同一套座標了，不用換尺。', T04: '候選地點已經釘好了，今天要比的是那裡的土地怎麼變。', T06: '距離的條件昨天已經量過了。', T07: '路線昨天也走過了。', T09: '黃昏圖譜還沒到手喔。' }[id] || '';
    say([['alan', `${t.name}是用來「${t.use.replace(/。$/, '')}」的。${why}`, 'Thinking']], { kind: 'guide' });
    return true;
  }

  // ---------- 小蘭的情境式提示（三級；只在玩家詢問時給；不直接說出案件答案） ----------
  const where = (office, map) => () => d4().room === 'office' ? office : map;
  const RULES = () => { const q = d4(); return [
    { key: 'knock', when: () => !q.record && q.seen.knock, spot: '#hot-door',
      lv: ['好像有人在門口？', '是右邊那扇門，剛剛有人敲門。', '點右邊的門，開門看看是誰來了。'] },
    { key: 'record', when: () => q.room === 'office' && q.step === 'office' && q.record && !q.noted, spot: '#today-obj,#dk-record',
      lv: ['黃阿姨留下的紀錄，還沒細看呢。', '紀錄放在桌上。裡面應該有一句話，能當作判斷的標準。', '點桌上的《拆除整地紀錄》，找出寫著「多少」的那一句，點它抄進筆記本。'] },
    { key: 'films', when: () => q.films.length < 2, spot: where('#hot-door', '#dr-2,#dk-m-cab'),
      lv: ['要比較以前和後來，得先有兩個年代的影像。', '地圖室的收納櫃，資料分層收著。找找放「影像」的那一層。', '到地圖室，打開收納櫃第二層「航照影像」的抽屜，早期、後期兩個封套都拿出來。'] },
    { key: 'lens', when: () => !ok('E10'), tool: 'T03', spot: where('#hot-door', '#mr-desk,#dk-mr-desk'),
      lv: ['兩張底片都有了。同一個位置，以前和後來長得一樣嗎？', '能同時看見兩個年代的工具……是時空透視鏡。', '在地圖室選工具列的「時空透視鏡」，移動鏡片，在前後不一樣的地方點一下；每一區的每一種變化都要找到。'] },
    { key: 'classify', when: () => !q.cls, spot: where('#hot-door', '#dr-3,#mr-desk,#dk-m-cab'),
      lv: ['後期底片上，有一塊地還沒標類別。', q.legend ? '圖例卡已經夾在筆記本裡了。到調查桌看後期底片上的「？」，對照紋理。' : '看那塊地的紋理，再對照土地分類的圖例——收納櫃「土地利用」那層有圖例卡。', '到調查桌看後期底片上的「？」：灰色格子是建物、黃土色帶小石子是空地、綠色條紋是田。對照紋理選一個。'] },
    { key: q.rechecks ? 'recheck' : 'trace', when: () => !ok('E11') || q.editing, tool: 'T05', spot: where('#hot-door', '#mr-desk,#dk-mr-desk'),
      lv: q.rechecks ? recheckLv() : traceLv() },
    { key: 'getlight', give: 'T08', when: () => ok('E11') && !S().tools.T08.got, spot: where('#hot-door', '#dr-2,#dk-m-cab'), lv: ['要一塊一塊比兩個年代，需要能從底下打光的工具。', '放底片的那層抽屜深處，好像還收著一只木盒。', '到地圖室，打開收納櫃第二層「航照影像」，打開封套後面的木盒。'] },
    { key: 'light', when: () => !ok('E12'), tool: 'T08',
      lv: ['判讀和描圖都好了。接下來，要「一塊一塊」比兩個年代。', '把兩張底片疊起來、從下面打光的工具……時光燈箱。', '選工具列的「時光燈箱」：先放早期、再放後期，對準角落的十字，按「打開燈箱」。'] },
    { key: 'standard', when: () => !q.noted, spot: where('#today-obj,#dk-record', '#mr-back,#dk-mr-back'),
      lv: ['量出來的數字有了，可是要多少才「算數」呢？', '黃阿姨的紀錄裡，有一句寫著標準。紀錄在事務所的桌上。', '回事務所，點桌上的《拆除整地紀錄》，把寫著「三分之二」的那一句抄進筆記本。'] },
    { key: 'reason', when: () => q.step !== 'closed', spot: where('#hot-board,#dk-board', '#mr-back,#dk-mr-back'),
      lv: ['證據都齊了。哪些證據，真的能「分出」兩個地方？', '到推理板：先選結論，再釘上「判斷的標準」和「量出來的結果」。', '看燈箱的量尺，超過三分之二那條線的才符合紀錄。把《拆除整地紀錄》和「時光燈箱的量尺」釘上，選結論後提出推理。'] },
  ]; };
  // U2b 描圖筆三級提示（R3.1 §2.4）：①看兩邊紋理 ②窄條是屋頂還是黃土 ③只指方向；都不說出公尺數
  function traceLv() {
    const q = d4(), t = D.truthCut(q.sc), dir = q.cut > t ? '左' : '右';
    return ['看看紅線兩邊，各是什麼紋理。', '紅線旁邊那條窄窄的，是屋頂還是黃土？',
      q.cut === t ? '用工具列的「描圖筆」確認紅線兩邊：一邊灰色屋頂、一邊黃土的話，就按「描好了」。' : `用工具列的「描圖筆」，往${dir}邊找下一條交界（靠近時會「喀」一聲），再按「描好了」。`];
  }
  // 回頭複查：只說確定出錯的那一步（判讀、描圖或兩者），不說正確答案
  function recheckLv() {
    const q = d4(), clsBad = q.cls !== CASE_CLS, cutBad = q.cut !== D.truthCut(q.sc);
    const what = clsBad && cutBad ? '判讀和描圖' : clsBad ? '「？」地塊的判讀' : cutBad ? '描圖的紅線' : '判讀和描圖';
    return [`結果說都沒超過……問題出在${what}。`, clsBad && cutBad ? '「？」地塊的判讀，再看一次透視鏡；紅線貼的那條交界，兩邊是你要分開的那兩種地嗎？' : clsBad ? '「？」地塊的判讀，再看一次透視鏡。' : D.imageEdges(q.sc).includes(q.cut) ? '紅線貼在一條交界上了。這條交界兩邊，是你要分開的那兩種地嗎？' : '紅線停在一塊顏色的中間。',
      clsBad && cutBad ? '對照圖例重看「？」的紋理，再用描圖筆檢查紅線，按「描好了」。' : clsBad ? '對照圖例重看「？」的紋理，選好後到描圖步驟按「描好了」。' : traceLv()[2]];
  }
  function hint() {
    if (window.G2Vn.busy()) return;
    return window.G2Hints.ask({ rules: RULES(), store: d4().hints, say, save, toolbarCue: X.toolbarCue, give: async id => { await window.G2Scene.needTool(S(), id, 4, { force: true, where: '收納櫃第二層「航照影像」抽屜裡', save }); render(); }, done: '今天的調查已經完成了！要不要翻翻筆記本，回顧一下？' });
  }
  const hintNow = () => window.G2Hints.current(RULES(), d4().hints);

  // ---------- 筆記本「調查目標」頁 ----------
  function goalHTML() {
    const q = d4(), E = S().evidence.results, blur = E.E12 && !ok('E12');
    const pages = [`<div class="page"><h3>今天的問題</h3><p>${listJoin(cands())}，哪一處是會合棚的原址？（外婆的附註：會合棚「後來拆去、變成空地」）</p></div>`];
    if (q.noted) pages.push(`<div class="page"><h3>拆除整地紀錄 <span class="fic">虛構</span></h3><p>原建物用地<b>超過三分之二</b>整理為空地。（未載明地點）</p></div>`);
    if (q.legend) pages.push(`<div class="page"><h3>土地分類圖例</h3><p>建物：灰色屋頂，一格一格；空地：黃土色，有小石子；其他：綠色條紋的田。</p></div>`);
    if (E.E10) pages.push(`<div class="page"><h3>時空透視鏡</h3><p>${cands().map(z => `${z} 地找到 ${(E.E10.result.kinds[z] || []).length} 種變化`).join('；')}。</p></div>`);
    if (q.trap.done) pages.push(`<div class="page"><h3>土地統計</h3><p>各類總量相同 → 要比「哪一塊地變成什麼」。</p></div>`);
    if (q.cls) pages.push(`<div class="page"><h3>判讀與描圖</h3><p>「？」地塊判為：${esc(q.cls)}${q.cutLog.length ? `；邊界 ${q.cutLog[0].from} m → ${q.cut} m（修正 ${q.cutLog.length} 次，修改前後都記錄著）` : ''}</p></div>`);
    if (E.E12) { const A = an(); pages.push(`<div class="page ${blur ? 'blur' : ''}">${blur ? '<p class="stale">描圖或判讀改過了，這頁墨水暈開了：請回燈箱重新點燈。</p>' : ''}<h3>時光燈箱</h3><p>${A.ok ? cands().map(z => `${z}：${p1(A.zones[z].ratio)}`).join('　') : ''}（門檻：超過三分之二）</p></div>`); }
    const K = S().closure; if (K && K.day === 4) pages.push(`<div class="page"><h3>推理</h3>${EV.closureStatus(S()) !== '有效' ? '<p class="stale">結案後資料改過了：這是結案當時的推理，需要重新推理。</p>' : ''}<p>${K.ending === 'solved' ? `${K.place} 地符合紀錄：原建物用地 ${p1(K.zones[K.place].ratio)} 變成空地。` : K.ending === 'insufficient' ? '兩處都符合，紀錄分不出是哪一處。' : '兩處都不符合紀錄。'}</p></div>`);
    if (q.noted || q.trap.done || E.E12) pages.push(`<div class="row">${q.noted ? '<button type="button" class="ghost" id="nb-rec">重看拆除紀錄</button>' : ''}${q.trap.done ? '<button type="button" class="ghost" id="nb-led">重看土地統計</button>' : ''}${E.E12 ? '<button type="button" class="ghost" id="nb-book">詳細分析帳本</button>' : ''}</div>`);
    return pages.join('');
  }
  function bindGoal() { const r = $('#nb-rec'); if (r) r.onclick = openRecord; const l = $('#nb-led'); if (l) l.onclick = openLedger; const b = $('#nb-book'); if (b) b.onclick = openBook; }

  // ---------- 晚報與每日結算資料（讀結案快照，不現場重算；與印記、終章條件同一來源） ----------
  function news() {
    const K = S().closure; if (!K || K.day !== 4) return null;
    const e = K.ending, staleK = EV.closureStatus(S()) !== '有效';
    return { stale: staleK, solved: e === 'solved' && !staleK,
      head: { solved: '找回會合處，卻還缺一句話', insufficient: '兩處都像，紀錄說不清', none: '紀錄與地景對不上' }[e],
      body: { solved: `偵探與小蘭比對兩個年代的底片，在 ${K.place} 地找到「原建物用地超過三分之二整理為空地」的痕跡。棚子雖然不在了，土地記得它。`,
        insufficient: '兩處都有超過三分之二的建物用地變成空地，拆除紀錄無法指出唯一地點。偵探決定另找線索。', none: '複查後兩處都不符合紀錄。資料或許另有缺漏，調查暫告一段落。' }[e],
      seal: EV.sealOk(S(), 'change'), pending: e !== 'solved' };
  }
  /** 結算演出的內容（G2Settle 播放）。依實際成果決定播哪些段落；證據不足時不宣稱破案、不給印記與信件 */
  function settleData(firstUsed, newTools) {
    const N = news(); if (!N) return null;
    const K = S().closure, c = K.cands, z = K.zones;
    const talk = N.stale ? [['alan', '咦……結案以後，資料又改過了。晚報寫的，已經是過去的結論了。', 'Thinking'], ['me', '那就重新推理一次。結論要跟著證據走。', 'Thinking']]
      : N.solved ? [['narr', '黃昏。事務所的燈又亮了起來。'], ['alan', '今天真的好忙！黃阿姨的紀錄、兩個年代的底片，還有那個會發光的燈箱……', 'Normal'], ['me', '每一樣單獨看都分不出來。疊在一起，才看出差別。', 'Smile'], ['alan', '我來把今天的線索整理一下！', 'Surprised']]
      : [['narr', '黃昏。事務所的燈又亮了起來。'], ['alan', '今天查了好多……結果卻分不出是哪一處。', 'Thinking'], ['me', '沒有找到答案，也是一種結果。先把確定的事整理下來。', 'Thinking']];
    const others = c.filter(k => k !== K.place);
    const clue = N.stale ? null : N.solved
      ? { title: '今日線索：會合棚的位置', lines: [`兩期影像疊在一起後，<b>${esc(K.place)} 地</b>原本的建物用地，有 <b>${p1(z[K.place].ratio)}</b> 變成了空地。`, others.length ? `${others.map(k => `${esc(k)} 地只有 ${p1(z[k].ratio)}`).join('，')}。` : '', '超過三分之二——正是黃阿姨那份紀錄寫的樣子。'].filter(Boolean), sign: '棚子不在了，土地還記得它。' }
      : { title: '今日線索（尚未解決）', unsolved: true, lines: [c.map(k => `${esc(k)} 地：${p1(z[k].ratio)}`).join('　'), K.ending === 'insufficient' ? '兩處都超過三分之二。紀錄說的情況，兩處都符合——光靠它，還指不出會合棚。' : '兩處都沒有超過三分之二。這份紀錄，指不出會合棚。'], sign: '分析成果已記進筆記本。' };
    return { stale: N.stale, talk, clue,
      seal: N.seal ? { name: '變遷之印', why: '兩個年代的土地，指出了同一個地方。' } : null,
      firstUsed: N.stale ? [] : firstUsed, newTools,
      news: { head: N.head, body: N.body, staleNote: '結案之後，資料又改過了。這份晚報是結案當時的紀錄，已過期，需要重新推理。',
        note: N.pending ? '<span class="tag tmp">待定</span> 「都符合／都不符合」的後續劇情企劃待定；分析成果與工具紀錄照常保存，但不形成變遷之印、不顯影信件。' : '' },
      letter: N.seal ? X.LETTER[4] : null,
      hook: N.stale ? [] : N.seal ? [['alan', '「等我」……那是地址，還是約定？', 'Thinking'], ['me', '明天，回頭看看外婆畫的那張圖吧。', 'Thinking']]
        : [['alan', '紀錄分不出來的話……明天，得找找別的線索了。', 'Thinking']] };
  }
  /** 結案過期後重新推理：回到第一個失效的步驟（透視鏡／調查桌／燈箱） */
  function reopen() { const q = d4();
    if (!ok('E10')) { q.spots = {}; q.step = 'maproom'; q.room = 'maproom'; }   // 影像資料變了：重新找不同
    else { q.step = ok('E11') ? 'light' : 'desk'; q.room = 'maproom'; }
    q.place = q.reason = null; q.pins = []; save(); }

  // ---------- 開發者（只在 ?dev 測試存檔） ----------
  function devSetScenario(sc) { const q = d4(); q.sc = sc; EV.bump(S(), 'in_image'); const rep = recompute(); save(); return rep; }
  function devFill(step) {
    const q = ensure(); q.seen = Object.assign(q.seen, { intro: true, knock: true, map: true, trace: true, align: true, huang: true, board: true }); q.record = true;
    if (step === 'office') { q.step = 'office'; q.room = 'office'; return; }
    q.noted = true; if (step === 'maproom') { q.step = 'maproom'; q.room = 'maproom'; return; }
    q.films = ['early', 'late']; GS.unlockTool(S(), 'T08', 4);   // R3.1：燈箱和底片收在同一層抽屜；快轉視同一起取得
    cands().forEach(z => { q.spots[z] = D.changeKinds(q.sc, z).map(k => ({ xy: findSpot(q.sc, z, k), key: k })); }); put('E10'); q.trap.done = true; q.room = 'maproom';
    if (step === 'desk') { q.step = 'desk'; return; }
    q.cls = q.cls || '空地'; q.cut = D.truthCut(q.sc); q.pen = true; q.editing = false; put('E11');
    if (step === 'light') { q.step = 'light'; return; }
    q.lb = { placed: ['early', 'late'], aligned: true, off: [0, 0] }; put('E12'); q.step = 'reason';
  }
  function findSpot(sc, z, key) { const o = C.zones[z].origin; for (let x = 1; x < 100; x += 2) { const p = [o[0] + x, o[1] + 50], r = D.spotAt(sc, z, p); if (r.key === key) return p; } return [o[0] + 50, o[1] + 50]; }

  window.G2Day4 = { init: ctx => { X = ctx; }, ensure, fresh, render, useTool, hint, hintNow, goalHTML, bindGoal, news, settleData, reopen, recompute, COMP, boardCards, hintRules: () => RULES(),
    dev: { setScenario: devSetScenario, fill: devFill, fixCut: () => { d4().cut = D.truthCut(d4().sc); } }, cands };
})();
