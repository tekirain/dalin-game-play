/* 黃昏事務所 2.0｜序章「一封沒有寄出的信」與第一日「神祕檔案室」（R3.1 階段 3；GDD V0.3 第 02、04 節＋V0.3.3＋V0.3.4）
   序章（day 0）：開場漫畫 → 事務所半自由探索：舊信與委託人便條、木箱（三個印記凹槽，D10）、殘缺手繪圖 →
     桌上拾取黃昏手帖（T01）→ 打開手帖 → 接受委託 → 結算（顯影第一句）。
   第一日（day 1）：事務所 → 資料室（library.jpg）。
     K-（案件證據）：E01 名稱與年代（真實文獻引文＋虛構信件排年表、判斷 1966 年的名稱）；
       E02 圖資來源（選案件底圖：真實研究圖與虛構案件圖分開）；E03 座標系統（用黃銅經緯尺讀案件圖圖說）。
     R-（真實研究紀錄，不寫 E 證據）：R-D1-01 點位屬性表與文獻比對；R-D1-02 兩張座標卡（WGS84 ↔ TWD97 實算，js/gis/crs.js）。
     推理桌（UX08 第一日引導版）：確認問題 → 三個主張各選一張證據 → 結論 → 歷史之印。
   工具：T01 序章桌上拾取；T02 資料室閱讀桌抽屜（探索發現）；T03 改在第二日地圖室「歷史地圖」抽屜（V0.3.4 第 5 節）。
   史料：只引用報告 13 已查證的台糖官方頁面原句；「1966 年稱大林糖廠」標為推論。信件、委託人為虛構。
   存檔：選填 d0／d1（v:1，向後相容、不升版）。 */
(function () {
  'use strict';
  const EV = window.G2Evidence, GS = window.G2State, RS = window.G2Research, CRS = window.G2CRS;
  const $ = s => document.querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const IMG = '../assets/img/', ART = 'art/', PROP = ART + 'props/';
  const FIC = '<span class="fic">虛構</span>', REAL = '<span class="tag">真實文獻・引文</span>', INF = '<span class="tag tmp">推論</span>';
  const sfx = n => window.Sfx && Sfx.play(n);
  const say = (l, o) => window.G2Vn.say(l, o);
  const guide = (t, m) => say([['alan', t, m || 'Thinking']], { kind: 'guide' });
  const view = o => window.G2View.open(o);
  let X = null;
  const S = () => X.S, save = () => X.save(), day = () => S().day, Q = () => S()['d' + day()];
  const ok = k => EV.status(S(), k) === '有效';
  const wait = ms => new Promise(r => setTimeout(r, window.G2Front && G2Front.reduced() ? 0 : ms));
  const got = id => !!(S().tools[id] && S().tools[id].got);

  const FRESH = {
    0: () => ({ v: 1, step: 'office', room: 'office', seen: {}, hints: {}, env: {}, accepted: false }),
    1: () => ({ v: 1, step: 'office', room: 'office', seen: {}, hints: {}, env: {}, docs: {}, idx: null, order: [], name: null, base: null, crs: null, card: null, attr: null, board: {}, wrong: 0 }),
  };
  function ensure(d) {
    d = d == null ? day() : d; const s = S(), k = 'd' + d;
    if (!s[k] || s[k].v !== 1) s[k] = FRESH[d]();
    const q = s[k], f = FRESH[d](); Object.keys(f).forEach(x => { if (q[x] === undefined) q[x] = f[x]; });
    if (!['office', 'archive'].includes(q.room)) q.room = 'office';
    return q;
  }
  const handles = d => d === 0 || d === 1;
  const closed = d => { const q = S()['d' + d]; return !!(q && q.step === 'closed'); };

  // ---------- 史料（只用報告 13 已查證的原句；出處常駐） ----------
  const SRC = {
    A: { id: 'A', title: '台糖〈虎尾糖廠大林工場〉', url: 'https://www.taisugar.com.tw/sugar/CP2.aspx?n=11812', where: '左邊書架',
      quotes: ['「大林工場前身為大林糖廠，設立於民國前3年」', '「原隸屬大日本製糖株式會社」', '「103年3月因組織整併，改為虎尾糖廠大林工場」'] },
    B: { id: 'B', title: '台糖〈歷史沿革〉1972 年條', url: 'https://www.taisugar.com.tw/chinese/history.aspx?n=11591', where: '右邊書架',
      quotes: ['「嘉義總廠撤銷…大林糖廠則改隸虎尾總廠」'] },
  };
  // 年表卡：玩家依年代排序（卡上保留原文紀年，民國年要自己換算）
  const EVENTS = [
    { id: 'found', t: '設立', when: '民國前3年', y: 1909, src: 'A' },
    { id: 'memo', t: '手繪記憶圖的邊註：「那是我記憶中，最熟悉的大林」', when: '民國五十五年', y: 1966, src: 'M' },
    { id: 'move', t: '改隸虎尾總廠，名稱仍是「大林糖廠」', when: '1972 年', y: 1972, src: 'B' },
    { id: 'letter', t: '林月琴寫下「那座舊工場」的信，給女兒，沒有寄出', when: '民國七十九年', y: 1990, src: 'L' },
    { id: 'rename', t: '改為「虎尾糖廠大林工場」', when: '民國103年', y: 2014, src: 'A' },
  ];
  // 卡片顯示順序固定打散（3F-2：不得預先照正確時序排列）；判定仍依 y 值
  const CARD_ORDER = ['letter', 'found', 'rename', 'memo', 'move'];
  const NAMES = [
    { id: 'nippon', t: '大日本製糖株式會社（的工場）', why: '文獻一只說它「原隸屬」大日本製糖，那是更早的事。1972 年的沿革裡，它已經叫「大林糖廠」了。' },
    { id: 'dalin', t: '大林糖廠', ok: true },
    { id: 'kohbi', t: '虎尾糖廠大林工場', why: '這個名字是民國 103 年（2014 年）才有的，比記憶圖上的年代晚了快五十年。' },
  ];
  // 圖資目錄（E02）：真實研究圖與虛構案件圖分開
  const MAPS = [
    { id: 'case66', t: '案件參考圖（1966 年設定）', tag: 'K-', note: '虛構案件資料；圖說與來源卡齊全', ok: true },
    { id: 'jm1921', t: '1921 年臺灣堡圖', tag: 'R-', note: '真實研究圖（線上圖磚）', why: '這是真實的研究圖，用來做真實調查；案件要用案件自己的圖，兩邊分開記。' },
    { id: 'rail85', t: '1985 年重繪的交通圖', tag: 'K-', note: '練習資料', why: '這張圖畫的是 1985 年的交通，不能直接代表 1966 年的路網；中間路網可能已經改過。' },
  ];
  const CRS_OPT = [
    { id: 'wgs', t: 'WGS84 經緯度（單位：度）', why: '圖說寫的單位是「公尺」，經緯度的單位是「度」。' },
    { id: 'tm2', t: 'TWD97／TM2 121（單位：公尺）', why: '單位對了，可是圖說寫的原點是「車站」，不是臺灣的投影原點；這不是 TWD97。' },
    { id: 'local', t: '獨立平面座標（原點：車站，單位：公尺）', ok: true },
  ];
  const LEGEND = '案件參考圖（1966 年設定）｜圖說：座標為獨立平面座標，原點設在車站，單位公尺，y 軸朝北。非真實地理位置，不可直接套經緯度底圖。｜來源：案件資料（虛構）';

  // ---------- K- 證據 ----------
  const COMP = {
    E01: s => ({ result: { docs: ['A', 'B'], order: s.d1.order.slice(), name: '大林糖廠', card: { rows: [['文獻一', SRC.A.title], ['文獻二', SRC.B.title], ['記憶中 1966 年的名稱', '大林糖廠（推論：1972 年條目仍用此名）']] } }, conclusion: { name: 'dalin' } }),
    E02: () => ({ result: { base: 'case66', card: { rows: [['案件底圖', '案件參考圖（1966 年設定，虛構）'], ['真實研究圖', '另做研究紀錄，不判案件']] } }, conclusion: { base: 'case66' } }),
    E03: () => ({ result: { crs: 'local', card: { rows: [['案件圖座標', '獨立平面座標（原點車站，公尺）'], ['注意', '不能直接套經緯度底圖']] } }, conclusion: { crs: 'local' } }),
  };
  const put = k => { const out = COMP[k](S()); EV.put(S(), k, out); if (typeof document !== 'undefined' && document.querySelector('#scene')) goalChip(); return out; };   // N1：完成步驟時「下一步」立即更新

  // ---------- 畫面框架 ----------
  const PLACE = { office: '事務所', archive: '資料室', reason: '推理板', closed: '事務所' };
  function render() {
    const q = ensure(); X.place(PLACE[q.step] || PLACE[q.room]);
    const el = $('#scene'); el.className = 'scene-wrap'; delete el.dataset.view;
    (q.room === 'office' ? rOffice : rArchive)(el);
    if (q.step === 'reason') rReason();
    goalChip();
  }
  function go(step) {
    const q = Q(), from = q.room;
    q.visited = Object.assign({ office: true }, q.visited, from ? { [from]: true } : {});
    if (step === 'office' || step === 'closed') q.room = 'office'; else if (step === 'archive') q.room = 'archive';
    q.step = step; save();
    if (q.room !== from && !(window.G2Front && G2Front.reduced())) { const f = document.createElement('div'); f.className = 'd4-fade'; document.body.appendChild(f); sfx('drawerClose'); setTimeout(() => { render(); f.classList.add('out'); setTimeout(() => f.remove(), 400); }, 260); }
    else render();
  }
  const GOAL = { 0: '看看委託人留下的東西，決定要不要接下這個案子。', 1: '信上的「那座舊工場」是哪裡？在林月琴記憶的年代叫什麼？案件要用哪張圖來找？' };
  function moves() { const q = Q(); if (day() !== 1 || q.step !== q.room || closed(1)) return []; const v = Object.assign({ office: true }, q.visited);
    return [['office', '事務所'], ['archive', '資料室']].filter(([k]) => k !== q.room && v[k]).map(([k, label]) => ({ id: k, label, go: () => go(k) })); }
  window.G2Scene && window.G2Scene.goalSync && window.G2Scene.goalSync(() => day() <= 1, () => goalChip());   // UR-048 A（P2-1）
  function goalChip() { window.G2Scene.goalPanel($('#scene'), `<small>今日目標</small>${closed(day()) ? (day() ? '今天的調查已經結案' : '已經接下委託') : GOAL[day()] + window.G2Hints.nextHtml(RULES())}`, () => X.openNotebook('goal'), moves()); }
  function flavor(key, lines) { const q = Q(), n = q.env[key] = (q.env[key] || 0) + 1; save(); return say([lines[(n - 1) % lines.length]]); }

  // ---------- 事務所（序章與第一日共用） ----------
  const PICK0 = () => [{ tool: 'T01', x: 36.5, y: 55, w: 8.5, h: 9, rot: -8, label: '桌上的手帖', when: () => day() === 0 }];
  function rOffice(el) {
    const q = Q(), d = day(), done = closed(d);
    const HOT = [['window', 'hot', 'left:6%;top:9%;width:18.5%;height:46%', '窗外'], ['board', 'hot', 'left:31%;top:9%;width:38%;height:39%', '推理板'], ['lamp', 'hot desk', 'left:27%;top:46%;width:9%;height:19%', '桌燈'],
      ['letter', 'hot desk', 'left:47.5%;top:59.5%;width:10%;height:7.5%', '舊信'], ['plan', 'hot desk', 'left:58.5%;top:59%;width:11%;height:9.5%', '調查日誌'], ['chest', 'hot', 'left:2%;top:58%;width:22.5%;height:37%', '木箱'],
      ['door', 'hot door', 'left:78%;top:12%;width:16.5%;height:76%', doorLabel()]];
    const TAG = { window: 'left:15%;top:5%', board: 'left:50%;top:48.5%', lamp: 'left:31.5%;top:42%', letter: 'left:51%;top:53.4%', plan: 'left:64%;top:69.5%', chest: 'left:13%;top:52%', door: 'left:87%;top:7.5%' };
    const more = [['letter', '舊信'], ['chest', '木箱']].concat(q.seen.sketch ? [['sketch', '殘缺的手繪圖']] : []).concat([['plan', '調查日誌'], ['window', '窗外'], ['lamp', '桌燈']]);
    el.innerHTML = `<section class="room d4-office ${q.env.lampOff ? 'lamp-off' : ''}" data-view="office"><div class="box">
      <img class="bgimg" src="${ART}scenes/OFFICE-0.webp" alt="黃昏事務所（插畫）">
      <img class="desk-item denv" src="${IMG}envelope.svg" alt="" aria-hidden="true"><img class="desk-item jrn" src="${IMG}journal.svg" alt="" aria-hidden="true"><img class="desk-item jrn-mark" src="${IMG}jrn_mark.svg" alt="" aria-hidden="true">
      <div class="lamp-glow" aria-hidden="true"></div><div class="vignette" aria-hidden="true"></div>
      ${HOT.map(([k, c, pos, t]) => `<button type="button" class="${c} ${k === 'letter' && !q.seen.letter ? 'unread' : ''}" data-go="${k}" data-tag="${k}" id="hot-${k}" style="${pos}" aria-label="${t}"></button>`).join('')}
      ${window.G2Scene.picksHtml(S(), PICK0())}
      ${HOT.map(([k, , , t]) => `<span class="tag" data-for="${k}" style="${TAG[k]}">${t}</span>`).join('')}
</div>
    <div class="room-dock" aria-label="事務所的物件"><div class="dock-main">
      ${S().tools.T01.got ? '' : '<button type="button" data-for="pick-T01" class="dk today" id="dk-pick-T01"><span>拾取：黃昏手帖</span></button>'}
      <button type="button" data-go="board" class="dk" id="dk-board"><span>${d === 0 ? '接受委託' : '推理板'}</span></button>
      <button type="button" data-go="door" class="dk door" id="dk-door"><svg viewBox="0 0 40 48" aria-hidden="true"><rect x="6" y="3" width="28" height="42" rx="2" fill="#8a5232" stroke="#4a2617" stroke-width="2"/><rect x="11" y="8" width="18" height="14" fill="#f2c56a"/><circle cx="28" cy="28" r="2" fill="#d4a24b"/></svg><span>${doorLabel()}</span></button></div>
      <nav class="dock-more" style="display:flex" aria-label="其他物件">${more.map(([k, t]) => `<button type="button" data-go="${k}" ${k === 'comic' ? 'id="dk-comic"' : ''}>${t}</button>`).join('')}</nav></div></section>`;
    const room = el.querySelector('.room');
    window.G2Scene.roomFx(room, { S: S() }); window.G2Scene.breathe(room, 'office' + d);
    room.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => { if (room.dataset.press || window.G2Vn.busy()) return; room.dataset.press = b.dataset.go;   /* UR-048 A：連點不重複觸發 */ sfx('place'); await wait(260); delete room.dataset.press; OFFICE[b.dataset.go](); });
    room.querySelectorAll('.dock-main [data-for]').forEach(b => b.onclick = () => { const t = $('#' + b.dataset.for); if (t) t.click(); });
    window.G2Scene.bindPicks(el, { S: S(), day: d, items: PICK0(), save, busy: () => window.G2Vn.busy(), after: () => { render(); afterNotebook(); } });
    if (!q.seen.intro) { q.seen.intro = true; save(); INTRO[d](); }
    if (done && d === 1) room.querySelector('#hot-door').setAttribute('aria-label', '今天的調查結束');
  }
  const doorLabel = () => closed(day()) ? '今天的調查結束' : day() === 0 ? '門' : '前往資料室';
  const OFFICE = {
    door: () => { if (closed(day())) return X.askEnd();
      if (day() === 0) return say([['alan', '委託人說五天後才會來。我們先把桌上的東西看一看吧。', 'Normal']]);
      go('archive'); },
    letter: () => openLetter(),
    sketch: () => openSketch(),
    chest: () => openChest(),
    plan: () => X.openSched(),
    board: () => day() === 0 ? accept() : closed(1) ? X.openNotebook('goal') : go('reason'),
    window: () => flavor('window', [['me', '窗外的街道，和舊地圖上的樣子已經不一樣了。', 'Normal'], ['alan', '可是路口的位置，好像還留著以前的影子。', 'Curious']]),
    lamp: () => { const q = Q(); q.env.lampOff = !q.env.lampOff; save(); sfx('place'); $('.d4-office').classList.toggle('lamp-off', q.env.lampOff); },
    comic: () => X.opening(true),
  };
  const INTRO = {
    0: async () => { await (window.G2Chapter ? G2Chapter.idle() : null); if (day() !== 0 || !document.querySelector('.d4-office')) return;   // 轉場期間已離開這一天 → 不補播
      await say([['alan', '門口那只木箱和那封信，我先搬進來了！', 'Surprised'], ['me', '沒有寄件人。信封很舊，像是放了很多年。', 'Thinking'],
        ['alan', '桌上、地上的東西都可以點來看看。看完再決定要不要接吧！', 'Curious']]); },
    1: async () => { await (window.G2Chapter ? G2Chapter.idle() : null); if (day() !== 1 || !document.querySelector('.d4-office')) return;   // 轉場期間已離開這一天 → 不補播
      await say([['alan', '信上第一句：「在那座舊工場附近……」', 'Thinking'], ['alan', '信上說「那座舊工場」……「舊」，是指哪一年的工場？現在還是同一個名字嗎？', 'Curious'],
        ['me', '名字會跟著年代改變。去資料室，先看看文件的年代和來源。', 'Thinking']]); },
  };
  function openLetter() {
    const q = Q(); sfx('paper'); q.seen.letter = true; save();
    const dd = S().daysDone, L = X.LETTER, shown = L.slice(0, 4).map((t, i) => ({ t, i })).filter(x => dd.includes(x.i) && x.i !== 3);
    X.modal(`<div class="paper-kicker">林月琴的舊信 ${FIC}</div><h2>沒有寄出的信</h2>
      <div class="letter-wrap"><img class="letter-art" src="${PROP}PR-01A.webp" alt="褪色的信封與信紙（插畫）"><div class="letter-copy">${shown.map(x => `<p>「${esc(x.t)}」</p>`).join('') || '<p>信紙褪色得很厲害，字幾乎看不清楚。</p>'}<p class="letter-sign">民國七十九年　母 月琴</p></div></div>
      <div class="late-card"><small>夾在信封裡的便條（委託人，筆跡很新）${FIC}</small><p class="late-note">「家人留下了一張我看不懂的地圖。信上寫的地方，現在似乎已經找不到了。五日後，我會來看您找到的答案。請不要只相信一張地圖，或一個人的記憶。」</p></div>
      <button type="button" class="d1-attach" id="b-sketch"><span aria-hidden="true">✉</span> ${q.seen.sketch ? '再看一次信封裡的手繪圖' : '信封裡還夾著一張折起來的紙……'}</button>
      <p class="small">信件與委託人為虛構故事。</p>`, () => { const b = $('#b-sketch'); if (b) b.onclick = () => { q.env.goSketch = true; X.closeModal(); }; },
      () => { if (q.env.goSketch) { delete q.env.goSketch; render(); return openSketch(); } render(); if (day() === 0) afterLook('letter'); });
  }
  function openSketch() {
    const q = Q(); sfx('paper'); q.seen.sketch = true; save();
    const KD = window.G2KDay;
    X.modal(KD.sketchView(), KD.bindSketchView, () => { render(); if (day() === 0) afterLook('sketch'); });
  }
  async function openChest() {
    const q = Q(); q.seen.chest = true; save(); sfx('drawer');
    // UR-006／M02：木箱特寫改用完整的寶箱插畫 BOX-01（原本從事務所背景裁切，被裁成正方形、看不到地圖框與凹槽）
    await view({ kind: 'prop', img: `${PROP}BOX-01.webp`, alt: '委託人留下的木箱：箱蓋上的小地圖框、中央鎖孔、正面三個空凹槽（插畫）',
      html: `<p>漫畫裡看到的那個鎖孔還在。箱蓋上鑲著一個小小的地圖框，正面並排著<b>三個空著的黃銅凹槽</b>。</p><p>凹槽旁刻著小字：「歷史」「地景」「變遷」。</p>`,
      note: '三枚印記要靠調查一枚一枚取得；不必猜密碼。' });
    render(); if (day() === 0) afterLook('chest'); else await say([['alan', '三個凹槽……「歷史」那一格，今天會不會有著落？', 'Curious']]);
  }
  /** 序章：每看完一樣東西，小蘭接一句；三樣都看過 → 提示桌上的手帖 */
  async function afterLook(k) {
    const q = Q(); if (q.env['said_' + k]) return; q.env['said_' + k] = true; save();
    const L = { letter: [['alan', '「請不要只相信一張地圖，或一個人的記憶」……好奇怪的委託。', 'Thinking'], ['me', '信末的落款還看得清楚：「民國七十九年　母 月琴」。是母親寫給女兒的信。', 'Thinking'], ['alan', '委託人說是「家人」留下的……那委託人，會不會是月琴女士的外孫？', 'Curious'], ['me', '有可能。見到委託人之前，就先叫寫信的人「外婆」吧。', 'Smile']],
      sketch: [['alan', '信封裡夾的是一張手繪地圖！車站、鐵道、廟……還有三個紅色的 ✕。', 'Surprised'], ['me', '✕ 大概就是信上說的地方。可是這是憑記憶畫的，比例和方向都不一定準。', 'Thinking']],
      chest: [['alan', '三個凹槽，好像要我們找到三樣東西才打得開。', 'Curious']] }[k];
    await say(L);
    if (q.seen.letter && q.seen.sketch && q.seen.chest && !got('T01')) await say([['alan', '要接這種案子，得有本好筆記。你的手帖就放在桌燈旁邊！', 'Surprised']], { kind: 'guide' });
  }
  /** 手帖收下後：教「打開手帖」（工具列第一格），首次使用由 game.js 記錄 */
  async function afterNotebook() { if (!got('T01') || day() !== 0) return; X.toolbarCue('T01'); await say([['alan', '手帖會自動記下找到的證據和線索。點下面工具列的「黃昏手帖」打開看看！', 'Curious']], { kind: 'guide' }); X.toolbarCue(null); }
  async function accept() {
    const q = Q(); if (q.accepted) return X.askEnd();
    const miss = ['letter', 'sketch', 'chest'].filter(k => !q.seen[k]);
    if (miss.length) return guide(`先看看${miss.map(k => ({ letter: '舊信', sketch: '手繪圖', chest: '木箱' })[k]).join('、')}，才知道是什麼樣的委託。`, 'Curious');
    if (!await window.G2Scene.needTool(S(), 'T01', 0, { where: '桌燈旁邊', save })) return render();
    render();
    const r = await view({ kind: 'paper', kicker: '序章・一封沒有寄出的信', title: '要接下這個委託嗎？', html: '<p>一封民國七十九年寫給女兒、沒有寄出的信、一張憑記憶畫的地圖、一只要三枚印記才打得開的木箱。</p><p>委託人五日後來訪。</p>',
      actions: [{ id: 'yes', label: '接下委託', primary: true }, { id: 'no', label: '再看看' }] });
    if (r !== 'yes') return;
    await say([['me', '接下吧。五天，把信上的地方找出來。', 'Smile'], ['alan', '好！明天先去資料室，查查信上的「舊工場」。', 'Surprised']]);
    q.accepted = true; q.step = 'closed'; save(); sfx('stamp'); render(); X.askEnd();
  }

  // ---------- 資料室（第一日） ----------
  function rArchive(el) {
    const q = Q();
    const H = [['shelfL', '左邊書架', 'left:2%;top:12%;width:25%;height:46%'], ['shelfR', '右邊書架', 'left:73%;top:12%;width:25%;height:46%'],
      ['book', '閱讀桌上的圖資目錄', 'left:33%;top:60%;width:31%;height:18%'], ['map', '桌上的點位圖（選做）', 'left:64.5%;top:64%;width:15%;height:12%'],
      ['drawer', '閱讀桌的抽屜', 'left:42%;top:80%;width:16%;height:9%'], ['cab', '左下的檔案櫃', 'left:2%;top:59%;width:22%;height:19%'],
      ['window', '窗外的紅磚建築', 'left:40%;top:14%;width:20%;height:40%'], ['flower', '山茶花', 'left:62%;top:55%;width:5%;height:8%']];
    el.innerHTML = `<section class="d4-map d1-arc" data-view="archive"><div class="arc"><div class="arc-stage" id="ar-stage">
        <img class="arc-bg" src="${IMG}library.jpg" alt="資料室（插畫，沿用原版場景）">
        ${H.map(([k, t, pos]) => `<button type="button" class="arc-hot ${docDone(k) ? 'seen' : ''}" id="ar-${k}" data-ar="${k}" data-tip="${t}" style="${pos}" aria-label="${t}"></button>`).join('')}
      </div></div><button type="button" class="d4-back" id="ar-back">回事務所</button>
      <nav class="d4-dock" aria-label="資料室的物件">${H.filter(h => !['window', 'flower'].includes(h[0])).map(([k, t]) => `<button type="button" data-for="ar-${k}" id="dk-ar-${k}">${t}</button>`).join('')}<button type="button" data-for="ar-back" id="dk-ar-back">回事務所</button></nav></section>`;
    el.querySelectorAll('.d4-dock [data-for]').forEach(b => b.onclick = () => $('#' + b.dataset.for).click());
    window.G2Scene.objFx(el.querySelector('.arc-stage'));
    el.querySelectorAll('[data-ar]').forEach(b => b.onclick = async () => { if (window.G2Vn.busy()) return; sfx('place'); await ARCH[b.dataset.ar](); });
    $('#ar-back').onclick = () => go('office');
    if (!q.seen.archive) { q.seen.archive = true; save();
      say([['narr', '（資料室。兩排高高的書架，中間是一張大閱讀桌。陳小姐抬起頭。）'], ['chen', '你們要查的，是那封信上的「舊工場」吧？'],
        ['chen', '先看看文件的年代和來源。書架上有台糖的沿革資料；閱讀桌的抽屜裡有索引卡。'], ['alan', '我們分頭找找看！', 'Curious']]); }
  }
  const docDone = k => { const q = Q(); return k === 'shelfL' ? !!q.docs.A : k === 'shelfR' ? !!q.docs.B : k === 'book' ? ok('E02') : k === 'drawer' ? got('T02') : k === 'map' ? !!(RS.get(S(), 'R-D1-01') || {}).status : false; };
  const ARCH = {
    shelfL: () => readSrc('A'), shelfR: () => readSrc('B'),
    drawer: () => openDrawer(), book: () => openCatalog(), map: () => openPoints(), cab: () => openCabinet(),
    window: () => flavor('awin', [['alan', '窗外那棟紅磚建築好漂亮。是什麼時候蓋的呢？', 'Curious'], ['me', '光看外觀猜不出年代。要查文件。', 'Thinking']]),
    flower: () => flavor('aflw', [['chen', '山茶花是我早上帶來的。資料室太安靜了，放點顏色。']]),
  };
  async function readSrc(k) {
    const q = Q(), s = SRC[k]; const first = !q.docs[k]; q.docs[k] = true; save(); sfx('paper');
    await view({ kind: 'paper', kicker: `${s.where}・真實文獻（引文）`, title: s.title,
      html: `<p>${REAL}</p>${s.quotes.map(t => `<p class="d1-quote">${esc(t)}</p>`).join('')}<p class="small">出處：<a href="${s.url}" target="_blank" rel="noopener" title="在新分頁開啟，遊戲畫面不會離開">${esc(s.url)}</a>（另開分頁；引用原句，未改寫）</p>`,
      note: k === 'A' ? '注意紀年：這份資料用民國紀年（民國元年＝1912 年）。' : '這一條講的是 1972 年的事；它告訴我們當時用的名字。' });
    render();
    if (first) await say(k === 'A' ? [['alan', '「前身為大林糖廠」、「改為虎尾糖廠大林工場」……同一座工場，換過好幾個名字！', 'Surprised']] : [['me', '1972 年，它還叫「大林糖廠」。那 1966 年呢？', 'Thinking']]);
    if (q.docs.A && q.docs.B && !ok('E01')) { await wait(200); return openTimeline(); }
  }
  /** 閱讀桌抽屜：索引卡箱（依名稱查詢）＋黃銅經緯尺（T02 探索發現） */
  async function openDrawer() {
    const q = Q(); sfx('drawer');
    const r = await view({ kind: 'paper', kicker: '閱讀桌的抽屜', title: '索引卡箱',
      html: `<p>抽屜裡是一盒索引卡，照名稱排好。選一個名稱，就能查到資料放在哪裡。</p><div class="d1-idx">${['大林糖廠', '大林工場', '大日本製糖'].map(n => `<button type="button" data-idx="${n}" class="${q.idx === n ? 'on' : ''}">查「${n}」</button>`).join('')}</div>
        <p class="small" id="d1-idx-out">${q.idx ? idxOut(q.idx) : '（選一個名稱查查看）'}</p>${got('T02') ? '' : '<p>卡片盒後面，還躺著一把<b>黃銅的尺</b>。</p>'}`,
      bind: el => el.querySelectorAll('[data-idx]').forEach(b => b.onclick = () => { q.idx = b.dataset.idx; save(); sfx('card'); el.querySelectorAll('[data-idx]').forEach(x => x.classList.toggle('on', x === b)); el.querySelector('#d1-idx-out').innerHTML = idxOut(q.idx); }),
      actions: got('T02') ? [{ id: 'close', label: '關上抽屜' }] : [{ id: 'take', label: '拿起黃銅的尺', primary: true }, { id: 'close', label: '關上抽屜' }] });
    if (r === 'take') { const t = await window.G2Scene.acquire(S(), 'T02', 1, { kicker: '探索發現', lead: '抽屜深處的黃銅尺，刻著經緯度與公尺兩種刻度。', save });
      if (t) { render(); await say([['alan', '黃銅經緯尺！可以看地圖用的是哪一種座標，還能換算。', 'Surprised']]); return; } }
    render();
  }
  const idxOut = n => ({ 大林糖廠: '→ 左邊書架〈虎尾糖廠大林工場〉；右邊書架〈歷史沿革〉1972 年條。', 大林工場: '→ 左邊書架〈虎尾糖廠大林工場〉（現在的名稱）。', 大日本製糖: '→ 左邊書架〈虎尾糖廠大林工場〉提到「原隸屬」。' })[n] + '　<span class="tag">真實文獻</span>';
  async function openCabinet() { await say([['narr', '（檔案櫃裡是一疊疊空白的借閱單。）'], ['chen', '那是借閱單，不是史料喔。']]); }

  // ---------- E01：年表與名稱 ----------
  async function openTimeline() {
    const q = Q(); if (!(q.docs.A && q.docs.B)) return guide(`先把書架上的${q.docs.A ? '右邊' : q.docs.B ? '左邊' : '兩份'}文獻找出來。`, 'Curious');
    q.order = (q.order || []).filter(id => EVENTS.some(e => e.id === id));   // 已排好的卡保留（N03）
    if (q.order.length === EVENTS.length) { save(); await twoYears(); return askName(); }
    save();
    X.modal(`<div class="paper-kicker">閱讀桌・年表</div><h2>名字與年代</h2><p>把五張卡<b>依發生的先後</b>點一次排進年表。卡上保留原文的紀年。</p>
      <div class="d1-tl" id="d1-tl"></div><div class="d1-cards" id="d1-cards"></div><p class="small" id="d1-tl-say"></p>`, () => drawTl());
    $('#modal').classList.add('m-wide');
  }
  function drawTl() {
    const q = Q(), tl = $('#d1-tl'), cs = $('#d1-cards'); if (!tl) return;
    tl.innerHTML = q.order.map((id, i) => { const e = EVENTS.find(x => x.id === id); return `<div class="d1-slot"><b>${i + 1}</b> ${esc(e.when)}・${esc(e.t)} ${e.src === 'L' || e.src === 'M' ? FIC : `<span class="tag">文獻${e.src === 'A' ? '一' : '二'}</span>`}</div>`; }).join('') || '<p class="small">（年表還是空的）</p>';
    cs.innerHTML = CARD_ORDER.map(id => EVENTS.find(e => e.id === id)).filter(e => !q.order.includes(e.id)).map(e => `<button type="button" class="d1-card" data-ev="${e.id}"><small>${esc(e.when)}</small>${esc(e.t)}</button>`).join('');
    cs.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => pickEv(b.dataset.ev));
  }
  async function pickEv(id) {
    const q = Q(), e = EVENTS.find(x => x.id === id), first = EVENTS.filter(x => !q.order.includes(x.id)).sort((a, b) => a.y - b.y)[0];
    if (e.id !== first.id) { q.wrong++; save(); sfx('card'); const t = $('#d1-tl-say'); if (t) t.innerHTML = `還有比「${esc(e.when)}」更早的事。${/民國/.test(e.when + first.when) ? '民國 N 年＝西元 1911＋N 年；民國前 N 年＝西元 1912－N 年。' : ''}`; return; }   // 只接受剩下最早的一張，避免跳號後卡關
    q.order.push(id); save(); sfx('pencil'); drawTl();
    if (q.order.length === EVENTS.length) { await wait(300); X.closeModal(); await twoYears(); return askName(); }
  }
  /** Y-09（報告 44）：年表排完、問名稱之前，說明寫信年代≠記錄年代；只播一次（q.seen.twoYears，選填欄位） */
  async function twoYears() {
    const q = Q(); if (q.seen.twoYears) return; q.seen.twoYears = true; save();
    await say([['alan', '偵探，這封信明明是民國七十九年寫的，為什麼我們要找民國五十五年的地圖呢？', 'Curious'],
      ['me', '信件寫成的時間，和它所記錄的事情，不一定是同一個年代。', 'Thinking'],
      ['alan', '我懂了！我們要找的是林月琴記憶中的大林，而不是她寫信時的大林！', 'Surprised']]);
  }
  async function askName() {
    const q = Q();
    const r = await view({ kind: 'paper', kicker: '年表接起來了', title: '記憶中的 1966 年，它叫什麼？',
      html: `<p>林月琴記憶中的大林是民國五十五年（1966）。那時候，信上的「舊工場」叫什麼名字？</p><p class="small">年表：民國前3年（1909）設立 → <b>民國五十五年（1966）記憶圖邊註</b> → 1972 年仍稱「大林糖廠」→ 民國七十九年（1990）寫信 → 民國103年（2014）改名。</p>`,
      actions: NAMES.map(n => ({ id: n.id, label: n.t })) });
    const n = NAMES.find(x => x.id === r); if (!n) return render();
    if (!n.ok) { q.wrong++; save(); sfx('card'); await say([['alan', n.why, 'Thinking']], { kind: 'guide' }); return askName(); }
    q.name = 'dalin'; put('E01'); save(); sfx('stamp'); render();
    await say([['me', '1972 年它叫「大林糖廠」，再往前的 1966 年，最可能也是這個名字。', 'Thinking'], ['alan', '可是文獻沒有直接寫「1966 年」……', 'Curious'],
      ['me', '對，所以這是推論，要標清楚。名字會變，找地方的時候不能只認一個名字。', 'Smile']]);
  }

  // ---------- E02：圖資目錄（K-／R- 分開） ----------
  async function openCatalog() {
    const q = Q();
    if (ok('E02')) return openLegend();
    const r = await view({ kind: 'paper', kicker: '閱讀桌・圖資目錄', title: '要用哪一張圖找？',
      html: `<p>目錄上列著三張圖，各附一張來源卡。要找的是信中<b>記憶的</b> 1966 年的大林；要在<b>案件</b>裡找那個地方，該用哪一張當底圖？</p>
        <div class="d1-maps">${MAPS.map(m => `<div class="d1-map"><b>${esc(m.t)}</b> <span class="tag">${m.tag === 'R-' ? '真實研究圖' : '案件資料'}</span><small>${esc(m.note)}</small></div>`).join('')}</div>`,
      actions: MAPS.map(m => ({ id: m.id, label: m.t })) });
    const m = MAPS.find(x => x.id === r); if (!m) return render();
    if (!m.ok) { q.wrong++; save(); sfx('card'); await say([['alan', m.why, 'Thinking']], { kind: 'guide' }); return openCatalog(); }   // F9：答錯後留在圖資目錄
    q.base = m.id; EV.bump(S(), 'in_maps'); put('E02'); save(); sfx('stamp'); render();
    await say([['alan', '案件參考圖，1966 年設定！圖下面還有一段圖說。', 'Surprised'], ['me', '圖說會寫這張圖用的是哪一種座標。用黃銅經緯尺看看。', 'Thinking']]);
    return openLegend();
  }
  /** E03：用黃銅經緯尺（T02）讀案件圖的圖說 */
  async function openLegend() {
    const q = Q(); if (!ok('E02')) return openCatalog();
    if (ok('E03')) return view({ kind: 'paper', kicker: '案件參考圖・圖說', title: '座標系統', html: `<p>${FIC} ${esc(LEGEND)}</p><p>✓ 已記錄：獨立平面座標（原點車站，公尺）。</p>` });
    if (!await window.G2Scene.needTool(S(), 'T02', 1, { where: '閱讀桌的抽屜裡', save })) return render();
    render(); GS.markFirstUse(S(), 'T02', 1); save();
    const r = await view({ kind: 'paper', kicker: '黃銅經緯尺・讀圖說', title: '這張圖用的是哪一種座標？', html: `<p class="d1-legend">${FIC} ${esc(LEGEND)}</p><p>對照圖說的「原點」和「單位」：</p>`,
      actions: CRS_OPT.map(c => ({ id: c.id, label: c.t })) });
    const c = CRS_OPT.find(x => x.id === r); if (!c) return render();
    if (!c.ok) { q.wrong++; save(); sfx('card'); await say([['alan', c.why, 'Thinking']], { kind: 'guide' }); return openLegend(); }
    q.crs = 'local'; EV.bump(S(), 'in_crs'); put('E03'); save(); sfx('stamp'); render();
    await say([['me', '案件圖是自己一套平面座標，不能直接疊到經緯度的真實地圖上。', 'Thinking'], ['alan', '那真實的地圖要怎麼對？', 'Curious'],
      ['me', '桌上那張點位圖就是真實資料。用黃銅經緯尺，換算看看兩張座標卡。', 'Smile']]);
  }

  // ---------- R-：點位屬性表＋兩張座標卡（真實資料，研究紀錄） ----------
  const PT = { station: { name: '臺鐵大林站', ll: [120.455844, 23.601096], src: '臺鐵車站點位圖層（民國 114 年整理）', status: '位置已確認' },
    factory: { name: '大林糖廠', ll: [120.4560635, 23.6122451], start: 1913, src: '1939 年糖廠圖層（研究小組數化）；台灣糖業公司各糖廠歷史整理表', status: '點位待驗證' } };
  async function openPoints() {
    const rec1 = RS.get(S(), 'R-D1-01'), rec2 = RS.get(S(), 'R-D1-02');
    const r = await view({ kind: 'paper', kicker: '桌上的點位圖・真實研究資料（R-）・選做', title: '大林的兩個點位',
      html: `<p class="small">選做：和案件分開記錄，做不做都不影響案件判定。</p>
        <table class="d1-attr"><thead><tr><th>名稱</th><th>設立年（屬性）</th><th>來源</th><th>位置狀態</th></tr></thead><tbody>
        <tr><td>${PT.factory.name}</td><td>${PT.factory.start}</td><td>${esc(PT.factory.src)}</td><td>${PT.factory.status}</td></tr>
        <tr><td>${PT.station.name}</td><td>—</td><td>${esc(PT.station.src)}</td><td>${PT.station.status}</td></tr></tbody></table>
        <p>${rec1 && rec1.status === 'done' ? `✓ 屬性比對：${esc(rec1.obs)}` : '屬性表上糖廠的「設立年」，和書架上的文獻一樣嗎？'}</p><p>${rec2 && rec2.status === 'done' ? `✓ 座標卡：${esc(rec2.obs)}` : '旁邊夾著兩張座標卡，數字完全不一樣。'}</p>`,
      actions: [{ id: 'attr', label: '比對設立年', primary: !(rec1 && rec1.status === 'done') }, { id: 'card', label: '看兩張座標卡', primary: !!(rec1 && rec1.status === 'done') }, { id: 'close', label: '放回去' }] });
    if (r === 'attr') return attrCheck(); if (r === 'card') return coordCards(); render();
  }
  async function attrCheck() {
    const q = Q();
    if (!q.docs.A) return guide('先到左邊書架，看看台糖的資料怎麼寫設立年。', 'Curious');
    const r = await view({ kind: 'paper', kicker: '桌上的點位圖・屬性與文獻', title: '設立年一樣嗎？', html: `<p>屬性表：<b>1913</b>（來源：組員圖層）。</p><p>文獻一：「設立於<b>民國前3年</b>」（＝1909 年）。</p>`,
      actions: [{ id: 'same', label: '一樣' }, { id: 'diff', label: '不一樣：兩種說法都記下來，待考證', primary: true }, { id: 'pick', label: '不一樣：以文獻為準，改掉屬性' }] });
    if (!r || r === 'close') return render();
    if (r === 'same') { await guide('民國前3年是 1909 年，屬性表寫 1913，差了四年喔。', 'Thinking'); return attrCheck(); }
    if (r === 'pick') { await guide('官方網頁也可能有它自己的依據。兩個說法都有出處，先並列，不擅自改掉其中一個。', 'Thinking'); return attrCheck(); }
    RS.put(S(), 'R-D1-01', { mode: 'real', status: 'done', verify: 'observe', judge: 'observe', src: ['places.geojson', SRC.A.url], obs: '設立年兩說並列：屬性表 1913、台糖網頁民國前3年（1909）；待考證', at: new Date().toISOString() });
    save(); sfx('stamp'); render();
    await say([['me', '資料互相矛盾的時候，把兩邊和出處都留著。這也是研究成果。', 'Smile']]);
  }
  /** R-D1-02：卡 A＝車站 WGS84；卡 B＝同一車站 TWD97（由 G2CRS 從卡 A 正算，等同 QGIS 的 EPSG:4326→3826）。玩家選卡 B 的座標系統換回經緯度，兩枚圖釘重合 */
  async function coordCards() {
    if (!await window.G2Scene.needTool(S(), 'T02', 1, { where: '閱讀桌的抽屜裡', save })) return render();
    GS.markFirstUse(S(), 'T02', 1); save();
    const A = PT.station.ll, B = CRS.convert(A, 'EPSG:4326', 'EPSG:3826').xy.map(v => Math.round(v * 100) / 100);
    const r = await view({ kind: 'paper', kicker: '黃銅經緯尺・兩張座標卡', title: '兩張座標卡',
      html: `<div class="d1-cc">${ccCard('A', '經緯度', [['經度', A[0] + '°'], ['緯度', A[1] + '°']], 'WGS84 經緯度')}${ccCard('B', '平面座標', [['X', B[0].toLocaleString('en-US') + ' m'], ['Y', B[1].toLocaleString('en-US') + ' m']], '卡上沒寫座標系統')}</div>
        <p>兩張卡寫的是同一個地方嗎？把卡 B <b>換算成經緯度</b>，看兩枚圖釘會不會重合。卡 B 用的是哪一種座標？</p>`,
      actions: Object.values(CRS.SYS).map(s => ({ id: s.id.replace(/\W/g, '_'), label: s.name })).concat([{ id: 'close', label: '先不換' }]) });   // 按鈕 id 不能有冒號（querySelector）
    if (!r || r === 'close') return render();
    const sys = r.replace('_', ':'), out = CRS.convert(B, sys, 'EPSG:4326'), q = Q();
    if (!out.ok) { q.wrong++; save(); await view({ kind: 'paper', kicker: '換算失敗', title: '這樣解讀不通', html: `<p>${esc(out.why)}</p>` }); return coordCards(); }
    const d = CRS.dist(A, out.xy), hit = d < 1;
    await view({ kind: 'paper', kicker: `換算結果（${esc(CRS.SYS[sys].name)} → WGS84）`, title: hit ? '兩枚圖釘重合了！' : '圖釘差得很遠',
      paper: pinSvg(A, out.xy, d), html: `<p>卡 B 換算後：經度 ${out.xy[0].toFixed(6)}、緯度 ${out.xy[1].toFixed(6)}；和卡 A 相距 <b>${d < 1 ? d.toFixed(3) + ' m' : d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d.toFixed(1) + ' m'}</b>。</p>
        <p class="small">${hit ? '同一個地方，用兩種座標系統寫出來，數字才會不一樣。卡 A、卡 B 的原始數值都沒有改。（TWD97 與 WGS84 在這個尺度視為同一基準。）' : '選錯座標系統，換算出來的位置就會跑掉。中央經線差兩度，大約差兩百公里。'}</p>` });
    if (!hit) { q.wrong++; save(); return coordCards(); }
    RS.put(S(), 'R-D1-02', { mode: 'real', status: 'done', verify: 'confirmed', judge: 'ok', src: ['places.geojson', 'EPSG:3826'], obs: `卡 B 是 TWD97／TM2 121；換算後與卡 A 相距 ${d.toFixed(3)} m（同一點）`, geom: { type: 'Point', coordinates: A }, at: new Date().toISOString() });
    save(); sfx('stamp'); render();
    await say([['alan', '同一個車站，兩種寫法！', 'Surprised'], ['me', '所以拿到一組座標，先問它是哪一種座標系統。這就是座標轉換。', 'Smile']]);
  }
  /** ART-I07 兩張座標卡：紙卡是美術圖（CARD-A／B），卡名、欄名、數值全由程式疊上（數值來自 PT 與 G2CRS，不改） */
  function ccCard(k, name, rows, foot) {
    return `<figure class="cc-card cc-${k.toLowerCase()}" aria-label="卡 ${k}：${esc(name)}，${rows.map(r => esc(r[0] + ' ' + r[1])).join('，')}"><img src="${PROP}CARD-${k}.webp" alt="" aria-hidden="true">
      <figcaption class="cc-title"><b>卡 ${k}</b>${esc(name)}</figcaption>${rows.map((r, i) => `<div class="cc-row cc-r${i + 1}"><small>${esc(r[0])}</small><span>${esc(r[1])}</span></div>`).join('')}<p class="cc-foot">${esc(foot)}</p></figure>`;
  }
  function pinSvg(a, b, d) {
    const k = d < 1 ? 1 : Math.min(1, 120 / Math.max(1, d)), dx = (b[0] - a[0]) * 101000, dy = (b[1] - a[1]) * 111000, L = Math.hypot(dx, dy) || 1;
    const bx = d < 1 ? 150 : 150 + Math.max(-120, Math.min(120, dx / L * 110)), by = d < 1 ? 70 : 70 - Math.max(-55, Math.min(55, dy / L * 50));
    return `<svg class="d1-pins" viewBox="0 0 300 140" role="img" aria-label="${d < 1 ? '兩枚圖釘重合' : '兩枚圖釘分開'}"><rect x="1" y="1" width="298" height="138" rx="6" fill="#f6ecd5" stroke="#b98a55"/>
      <circle cx="150" cy="70" r="9" fill="#ad454c"/><text x="150" y="98" text-anchor="middle" font-size="11" fill="#5a2f20">卡 A</text>
      <circle class="${d < 1 ? 'pin-hit' : 'pin-miss'}" cx="${bx}" cy="${by}" r="${d < 1 ? 5 : 9}" fill="#2f6b6a" ${d < 1 ? 'stroke="#fff" stroke-width="2"' : ''}/>${d < 1 ? '' : `<text x="${bx}" y="${by - 14}" text-anchor="middle" font-size="11" fill="#2f4b4a">卡 B${k < 1 ? '（實際更遠）' : ''}</text><line x1="150" y1="70" x2="${bx}" y2="${by}" stroke="#6d5440" stroke-dasharray="4 3"/>`}</svg>`;
  }

  // ---------- 推理板（UX08 第一日引導版） ----------
  const CLAIMS = [
    { id: 'name', t: '信上的「舊工場」，在記憶中的 1966 年叫「大林糖廠」；名字會隨年代改變。', need: 'E01' },
    { id: 'base', t: '案件要用「1966 年設定的案件參考圖」來找，不拿真實研究圖判案件。', need: 'E02' },
    { id: 'crs', t: '案件圖是獨立平面座標，不能直接疊到經緯度的地圖上。', need: 'E03' },
  ];
  // 3F-2：證據卡不照編號排、加兩張干擾卡（都是玩家看過的東西）；主張順序也打散
  const BCARDS = () => [
    { k: 'L1', name: '舊信第一句', b: '「在那座舊工場附近……」', ok: true },
    { k: 'E03', name: EV.NODES.E03.name, b: '案件參考圖的圖說：獨立平面座標，原點在車站，單位公尺', ok: ok('E03') },
    { k: 'SK', name: '記憶手繪圖', b: '車站、鐵道、廟，三個紅色 ✕；沒有比例尺和方位', ok: true },
    { k: 'E01', name: EV.NODES.E01.name, b: '兩份台糖文獻排成年表：1972 年仍稱「大林糖廠」', ok: ok('E01') },
    { k: 'E02', name: EV.NODES.E02.name, b: '圖資目錄：案件參考圖（1966 年設定）和真實研究圖分開記', ok: ok('E02') },
  ];
  const CLAIM_ORDER = ['crs', 'name', 'base'];
  const ASK = { name: '名稱和年代', base: '用哪一張圖', crs: '座標系統' };
  function rReason() {
    const q = Q(), w = document.createElement('div'); w.className = 'd4-workwrap'; w.id = 'd1-reason';
    const cards = BCARDS();
    const all = CLAIMS.every(c => q.board[c.id]);
    w.innerHTML = `<section class="d4-work d1-board" data-step="reason"><header class="top"><h2>推理板・第一日</h2><button type="button" class="x" id="w-x" aria-label="關閉，回到事務所">×</button></header>
      <div class="d1-steps"><b>① 確認問題</b>：信上的「舊工場」是什麼地方、要用什麼圖找？　<b>② 選證據</b>：每個主張，選一張能支持它的證據。　<b>③ 一起提出</b></div>
      <div class="d1-ev">${cards.map(x => `<div class="d1-evc ${x.ok ? '' : 'locked'}"><b>${esc(x.name)}</b><small>${x.ok ? esc(x.b) : '（還沒取得）'}</small></div>`).join('')}</div>
      ${CLAIM_ORDER.map(id => CLAIMS.find(c => c.id === id)).map(c => `<div class="d1-claim"><p>${esc(c.t)}</p><div class="d1-pick">${cards.map(x => `<button type="button" data-cl="${c.id}" data-ev="${x.k}" ${x.ok ? '' : 'disabled'} class="${q.board[c.id] === x.k ? 'on' : ''}" aria-pressed="${q.board[c.id] === x.k}">${esc(x.name)}</button>`).join('')}</div></div>`).join('')}
      ${q.bfb ? `<p class="d1-fb" role="status">${esc(q.bfb)}</p>` : ''}
      <p class="small">真實研究紀錄（R-）不放在這裡：它們幫助了解大林，但不拿來判定案件。</p>
      <div class="row"><button type="button" class="primary" id="b-judge" ${all ? '' : 'disabled'}>提出結論</button></div></section>`;
    $('#scene').appendChild(w);
    $('#w-x').onclick = () => go('office');
    w.querySelectorAll('[data-cl]').forEach(b => b.onclick = async () => { const c = CLAIMS.find(x => x.id === b.dataset.cl), k = b.dataset.ev;
      q.board[c.id] = k; save(); sfx('pencil'); G2KeepScroll(render); });   // 3F-2：選了不立即判對錯
    const bj = $('#b-judge'); if (bj) bj.onclick = judge;
    if (!q.seen.board) { q.seen.board = true; save(); say([['alan', '推理板！先看上面的證據卡，再替每個主張選一張能支持它的。三個都選好，再一起提出。', 'Curious']], { kind: 'guide' }); }
  }
  async function judge() {
    const q = Q(); if (!CLAIMS.every(c => q.board[c.id])) return;
    // 3F-2：整體回饋，答錯越多次越具體（第 1 次只說幾項、第 2 次指出哪一項、第 3 次起說需要哪一類證據）；不直接說答案
    const bad = CLAIM_ORDER.map(id => CLAIMS.find(c => c.id === id)).filter(c => q.board[c.id] !== c.need);
    if (bad.length) { const c = bad[0], s = c.t.split('；')[0].replace(/。$/, ''); q.wrong++; q.btries = (q.btries || 0) + 1;
      q.bfb = q.btries === 1 ? `有 ${bad.length} 個主張，選的證據撐不起它。看看每張證據實際說了什麼。`
        : q.btries === 2 ? `「${s}」這一項，還站不住。` : `「${s}」需要的是說明「${ASK[c.id]}」的證據。`;
      save(); sfx('card'); G2KeepScroll(render); return guide(q.bfb, 'Thinking'); }
    delete q.bfb;
    q.step = 'closed'; q.room = 'office'; save(); sfx('stamp'); render();
    await say([['me', '舊工場是「大林糖廠」；案件用記憶年代 1966 年的案件參考圖；座標要先弄清楚是哪一種。', 'Smile'], ['alan', '箱子上的「歷史」凹槽……好像亮了一下！', 'Surprised'],
      ['alan', '明天要把外婆的手繪圖對到案件圖上。地圖室收納櫃的「歷史地圖」那層，好像收著一面透視鏡。', 'Curious']]);
    X.askEnd();
  }

  // ---------- 工具列 ----------
  function useTool(id) {
    const d = day();
    if (id === 'T01') return false;
    if (d === 1 && id === 'T02') { if (Q().room !== 'archive') return guide('黃銅經緯尺要對著圖說或座標卡用。它們都在資料室。', 'Curious'), true; if (ok('E02') && !ok('E03')) openLegend(); else openPoints(); return true; }
    const t = window.G2_TOOLS.find(x => x.id === id); guide(`${t.name}是用來「${t.use.replace(/。$/, '')}」的。今天還用不到它。`); return true;
  }

  // ---------- 提示（三級＋第四次問就交付必要工具） ----------
  const where = (o, a) => () => Q().room === 'office' ? o : a;
  const RULES = () => { const q = Q(); return day() === 0 ? [
    { key: 'letter', when: () => !q.seen.letter, spot: '#hot-letter', lv: ['委託人留了一封信。', '信就在桌上。', '點桌子中間的「舊信」。'] },
    { key: 'sketch', when: () => !q.seen.sketch, spot: '#hot-letter', lv: ['信封裡好像還夾著東西。', '再打開舊信，看看信封裡還有什麼。', '點桌上的「舊信」，再按「信封裡還夾著一張折起來的紙」。'] },
    { key: 'chest', when: () => !q.seen.chest, spot: '#hot-chest', lv: ['門口搬進來的木箱，還沒仔細看過。', '木箱在房間左邊。', '點左邊的木箱，看看箱蓋。'] },
    { key: 'note', when: () => !got('T01'), give: 'T01', spot: '#pick-T01,#dk-pick-T01', lv: ['接案子之前，得有本筆記。', '你的手帖放在桌燈旁邊。', '點桌燈旁邊的手帖，按「收下」。'] },
    { key: 'open', when: () => !(S().tools.T01.firstUse), tool: 'T01', lv: ['手帖收下了，打開看看裡面有什麼。', '手帖在下方的工具列。', '點工具列第一格的「黃昏手帖」。'] },
    { key: 'accept', when: () => !q.accepted, spot: '#hot-board,#dk-board', lv: ['東西都看過了。要接下這個委託嗎？', '在推理板前做決定。', '點「接受委託」。'] },
  ] : [
    { key: 'go', when: () => q.room === 'office' && !q.seen.archive, spot: '#hot-door,#dk-door', lv: ['要查名稱和年代，得去有文件的地方。', '去資料室。', '點右邊的門，前往資料室。'] },
    { key: 'docs', when: () => !(q.docs.A && q.docs.B), spot: where('#hot-door', '#ar-shelfL,#ar-shelfR,#ar-drawer'), lv: ['工場的名字，文件上怎麼寫？', '書架上有台糖的沿革資料；不知道在哪，可以先查閱讀桌抽屜裡的索引卡。', '點左邊和右邊的書架，各讀一份文獻。'] },
    { key: 'askname', when: () => !ok('E01') && (q.order || []).length === EVENTS.length, spot: where('#hot-door', '#ar-shelfL'), lv: ['年表排好了。1966 年，它叫什麼名字？', '回書架再讀一次文獻，就能回答名稱的問題。', '點左邊書架，回答「記憶中的 1966 年，它叫什麼？」'] },
    { key: 'name', when: () => !ok('E01'), spot: where('#hot-door', '#ar-shelfL'), lv: ['兩份文獻的年代，接得起來嗎？', '把它們和信、手繪圖的邊註一起排成年表。民國 N 年＝西元 1911＋N 年；民國前 N 年＝西元 1912－N 年。', '再讀一次書架上的文獻，就會打開年表；依先後點卡片。'] },
    { key: 'base', when: () => !ok('E02'), spot: where('#hot-door', '#ar-book'), lv: ['知道名字了。案件要用哪一張圖來找？', '閱讀桌上有圖資目錄。', '點閱讀桌上的圖資目錄，選一張和信同年代、屬於案件的圖。'] },
    { key: 'getruler', when: () => !got('T02'), give: 'T02', spot: where('#hot-door', '#ar-drawer'), lv: ['要讀圖說上的座標，需要一把專門的尺。', '閱讀桌的抽屜裡，好像有東西。', '點閱讀桌的抽屜，拿起黃銅的尺。'] },
    { key: 'crs', when: () => !ok('E03'), tool: 'T02', spot: where('#hot-door', '#ar-book'), lv: ['這張案件圖，用的是哪一種座標？', '用黃銅經緯尺讀案件圖的圖說。', '點閱讀桌上的圖資目錄，對照圖說的「原點」和「單位」。'] },
    { key: 'reason', when: () => q.step !== 'closed', spot: where('#hot-board,#dk-board', '#ar-back,#dk-ar-back'), lv: ['三件事都查清楚了。可以整理成結論了嗎？', '回事務所的推理板。', '在推理板替三個主張各選一張證據，按「提出結論」。'] },
  ]; };
  function hint() {
    if (window.G2Vn.busy()) return;
    return window.G2Hints.ask({ rules: RULES(), store: Q().hints, say, save, toolbarCue: X.toolbarCue,
      give: async id => { const ok2 = await window.G2Scene.needTool(S(), id, day(), { force: true, where: id === 'T01' ? '桌燈旁邊' : '閱讀桌的抽屜裡', save }); render(); if (ok2 && id === 'T01') afterNotebook(); },
      done: day() === 0 ? '委託接下了！' : '今天的調查已經完成了！還可以到資料室看看真實的點位資料。' });
  }

  // ---------- 手帖、結算 ----------
  function goalHTML() {
    const d = day(), q = Q(), pages = [`<div class="page"><h3>${d ? '今天的問題' : '委託'}</h3><p>${GOAL[d]}</p></div>`];
    if (d === 0) { const seen = [['letter', '舊信與委託人的便條'], ['sketch', '殘缺的手繪圖'], ['chest', '三個凹槽的木箱']]; pages.push(`<div class="page"><h3>看過的東西</h3>${seen.map(([k, t]) => `<p>${q.seen[k] ? '✓' : '・'} ${t}</p>`).join('')}</div>`); }
    if (S().d0 && S().d0.seen.sketch) pages.push(`<div class="page"><h3>殘缺的手繪圖 ${FIC}</h3><p>夾在林月琴舊信信封裡。憑記憶畫的生活圈：車站、鐵道、廟、橋，三個紅色 ✕；邊角缺損，沒有比例尺、方位和年代。</p><p class="small">原稿只看不改；要比對位置，第二日在地圖室做「配準副本」。</p></div>`);
    if (d === 1) {
      if (q.docs.A || q.docs.B) pages.push(`<div class="page"><h3>找到的文獻 <span class="tag">真實・引文</span></h3>${['A', 'B'].filter(k => q.docs[k]).map(k => `<p>${esc(SRC[k].title)}：${SRC[k].quotes.map(esc).join(' ')}</p>`).join('')}</div>`);
      ['E01', 'E02', 'E03'].filter(ok).forEach(k => pages.push(`<div class="page"><h3>${EV.NODES[k].name} ${k === 'E01' ? INF : ''}</h3><p>${S().evidence.results[k].result.card.rows.map(r => `${esc(r[0])}：${esc(r[1])}`).join('；')}</p></div>`));
      const rs = RS.summary(S(), 1).filter(r => r.label.k !== 'pending');
      if (rs.length) pages.push(`<div class="page"><h3>真實調查（研究紀錄）</h3>${rs.map(r => `<p><span class="tag">${r.label.t}</span> ${esc(r.name)}：${esc(r.obs)}</p>`).join('')}</div>`);
    }
    return pages.join('');
  }
  function settleData(firstUsed, newTools) {
    const d = day(); if (!closed(d)) return null;
    if (d === 0) return { talk: [['narr', '黃昏。事務所的燈亮了起來。'], ['alan', '接下來五天，要把信上的地方找出來！', 'Normal'], ['me', '先從信的第一句開始。', 'Smile']],
      clue: { title: '委託', lines: ['一封民國七十九年寫給女兒、沒有寄出的信、一張憑記憶畫的地圖、一只有三個凹槽的木箱。', '委託人五日後來訪。'], sign: '委託已接下。' }, seal: null, firstUsed, newTools,
      news: { head: '一封沒有寄出的信', body: '偵探事務所收到一只木箱和一封舊信。信上的字，要一天一天才看得清楚。' }, letter: X.LETTER[0], hook: [['alan', '明天，先查信上的「舊工場」！', 'Curious']] };
    return { talk: [['narr', '黃昏。事務所的燈又亮了起來。'], ['alan', '今天在資料室查了好多文件！', 'Normal'], ['me', '我來把今天的線索整理一下。', 'Smile']],
      clue: { title: '今日線索：名字與年代', lines: ['信上的「舊工場」，在記憶中的 1966 年最可能叫「大林糖廠」（推論，依 1972 年條目）。', '案件用 1966 年設定的案件參考圖；它是獨立平面座標。'], sign: '歷史之印形成（待最終確認）。' },
      seal: EV.sealOk(S(), 'history') ? { name: '歷史之印', why: '文獻、圖資來源與座標系統，都查清楚了。' } : null, firstUsed, newTools,
      news: { head: '陌生的名字，熟悉的地方', body: '同一座工場，在不同年代有不同的名字。偵探把文獻排成年表，找出了記憶中那個年代的名稱。' }, letter: X.LETTER[1] || null,
      hook: [['alan', '明天要去地圖室！收納櫃的「歷史地圖」那層，記得看看。', 'Curious']] };
  }
  function devFill(step) {
    const d = day(), q = ensure(d); q.seen = Object.assign(q.seen, { intro: true, archive: true, board: true, letter: true, sketch: true, chest: true });
    const used = id => { GS.unlockTool(S(), id, d); GS.markFirstUse(S(), id, d); };
    if (d === 0) { used('T01'); if (step === 'look') return; q.accepted = true; q.step = 'closed'; q.room = 'office'; return; }
    q.docs = { A: true, B: true }; q.order = EVENTS.map(e => e.id); q.name = 'dalin'; put('E01'); if (step === 'name') return;
    q.base = 'case66'; EV.bump(S(), 'in_maps'); put('E02'); used('T02'); q.crs = 'local'; EV.bump(S(), 'in_crs'); put('E03'); if (step === 'crs') return;
    q.board = { name: 'E01', base: 'E02', crs: 'E03' }; q.step = 'closed'; q.room = 'office';
  }
  window.G2Day1 = { init: ctx => { X = ctx; }, handles, closed, ensure, render, useTool, hint, goalHTML, bindGoal: () => {}, settleData, COMP, EVENTS, NAMES, SRC, hintRules: () => RULES(), dev: { fill: devFill } };
})();
