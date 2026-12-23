/* 黃昏事務所 2.0｜第五日「記憶真正的意義」正式模組（UR-029 §七，5A 第一批）
   本批範圍：第五日事務所、木箱與第三枚印記首次亮起、製圖工作區（E14～E16）、玩家地圖保存、手帖收藏與 PNG 匯出。
   UR-030：林以安上午提早來訪（不揭露答案）、地圖完成後看地圖並說出三句家族傳聞（49 號 r2 §4）。
   UR-031：地圖完成、林以安看過之後，在推理板 C＋（js/day5/board5.js）寫下最終推理草稿 E17；E17 有效才能結束第五日。終章見 js/finale/finale.js。
   存檔：S.d5 為向後相容的選填欄位（schemaVersion 不變）；舊存檔沒有 d5 時由 ensure() 補預設值。
   不改答案、幾何、門檻：地圖內容全部讀玩家自己的證據與第四日結案快照（見 mapmaker.js）。 */
(function (root) {
  'use strict';
  let X = null;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const S = () => X.S, save = () => X.save();
  const EV = root.G2Evidence, MM = root.G2MapMaker;
  const ART = 'art/', PROP = ART + 'props/', IMG = '../assets/img/';
  const sfx = n => root.Sfx && Sfx.play(n);
  const say = (l, o) => root.G2Vn.say(l, o);
  const wait = ms => new Promise(r => setTimeout(r, root.G2Front && G2Front.reduced() ? 0 : ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const FRESH = () => ({ v: 1, step: 'office', seen: {}, map: MM.fresh(), mapDone: 0, mapAt: null, bd: null });
  const handles = d => d === 5;
  function ensure() { const s = S(); if (!s.d5 || s.d5.v !== 1) s.d5 = FRESH(); const q = s.d5, f = FRESH();
    Object.keys(f).forEach(k => { if (q[k] === undefined) q[k] = f[k]; }); q.map = Object.assign(MM.fresh(), q.map); return q; }
  const Q = () => ensure();
  const mapped = () => !!(S().d5 && S().d5.mapDone);
  const drafted = () => EV.status(S(), 'E17') === '有效';
  /** 第五日核心完成＝地圖完成、林以安看過地圖、最終推理草稿 E17 有效 */
  const closed = () => mapped() && !!(S().d5 && S().d5.seen.yianMap) && drafted();

  // ---------- 事務所 ----------
  function render() {
    const q = Q(), el = $('#scene'); el.className = 'scene-wrap'; delete el.dataset.view;
    if (q.step === 'map') return rMap(el);
    if (q.step === 'board') return rBoard(el);
    X.place('事務所'); rOffice(el); goalChip();
    if (!q.seen.intro) intro(); else if (mapped() && !q.seen.yianMap) yianMap();
  }
  function rOffice(el) {
    const q = Q(), done = mapped();
    const HOT = [['board', 'hot', 'left:31%;top:9%;width:38%;height:39%', '推理板'], ['desk', 'hot desk', 'left:47.5%;top:56%;width:22%;height:13%', done ? '我的調查地圖' : '製圖桌'],
      ['chest', 'hot', 'left:2%;top:58%;width:22.5%;height:37%', '木箱'], ['window', 'hot', 'left:6%;top:9%;width:18.5%;height:46%', '窗外'], ['door', 'hot door', 'left:78%;top:12%;width:16.5%;height:76%', done ? '結束今天' : '門']];
    const TAG = { board: 'left:50%;top:48.5%', desk: 'left:58%;top:53%', chest: 'left:13%;top:52%', window: 'left:15%;top:5%', door: 'left:87%;top:7.5%' };
    el.innerHTML = `<section class="room d4-office d5-office" data-view="office"><div class="box">
      <img class="bgimg" src="${ART}scenes/OFFICE-0.webp" alt="" aria-hidden="true">
      <img class="desk-item denv" src="${IMG}envelope.svg" alt="" aria-hidden="true"><img class="desk-item jrn" src="${IMG}journal.svg" alt="" aria-hidden="true">
      <div class="lamp-glow" aria-hidden="true"></div><div class="vignette" aria-hidden="true"></div>
      ${HOT.map(([k, c, pos, t]) => `<button type="button" class="${c}" data-go="${k}" id="hot-${k}" style="${pos}" aria-label="${t}"></button>`).join('')}
      ${`<div class="d5-yian${q.seen.yianMap ? ' smile' : ''}" aria-hidden="true"${q.seen.yianAM ? '' : ' hidden'}><i class="d5-yian-sh"></i><img src="${ART}characters/LinYian${q.seen.yianMap ? '_Smile' : ''}.webp" alt=""></div>
        <button type="button" class="hot d5-yian-hot" data-go="yian" id="hot-yian"${q.seen.yianAM ? '' : ' hidden'} style="left:72%;top:43%;width:9%;height:52%" aria-label="林以安"></button><span class="tag" data-for="yian" style="left:76.5%;top:39%"${q.seen.yianAM ? '' : ' hidden'}>林以安</span>`}
      ${HOT.map(([k, , , t]) => `<span class="tag" data-for="${k}" style="${TAG[k]}">${t}</span>`).join('')}</div>
      <div class="room-dock" aria-label="事務所的物件"><div class="dock-main">
        ${done && q.seen.yianMap && !drafted() ? '<button type="button" data-go="board" class="dk today" id="dk-board"><span>推理板</span></button>' : ''}
        <button type="button" data-go="desk" class="dk ${done && q.seen.yianMap && !drafted() ? '' : 'today'}" id="dk-desk"><span>${done ? '我的調查地圖' : '製圖桌'}</span></button>
        <button type="button" data-go="chest" class="dk" id="dk-chest"><span>木箱</span></button>
        <button type="button" data-go="yian" class="dk" id="dk-yian"${q.seen.yianAM ? '' : ' hidden'}><span>林以安</span></button>
        <button type="button" data-go="door" class="dk door" id="dk-door"><span>${done ? '結束今天' : '門'}</span></button></div>
        <nav class="dock-more" style="display:flex" aria-label="其他物件">${[['board', '推理板'], ['window', '窗外']].filter(([k]) => !(k === 'board' && done && q.seen.yianMap && !drafted())).map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join('')}</nav></div></section>`;
    const room = el.querySelector('.room');
    root.G2Scene.roomFx(room, { S: S() }); root.G2Scene.breathe(room, 'office5');
    room.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => { if (root.G2Vn.busy()) return; sfx('place'); OFFICE[b.dataset.go](); });
  }
  const OFFICE = {
    desk: () => { const q = Q(); q.step = 'map'; save(); render(); },
    chest: () => openChest(),
    board: () => { const q = Q(); if (mapped() && q.seen.yianMap) { q.step = 'board'; save(); return render(); }
      say([['alan', '推理板先放著。等地圖畫好、林以安小姐也看過，我們再把四天的證據全部攤上去，寫成明天開箱前的推理草稿。', 'Normal'],
        ['me', '證據說的是「在哪裡」。至於那裡對她有什麼意義……地圖說不出來。', 'Thinking']]); },
    window: () => say([['alan', '遠遠的，好像有火車經過的聲音。', 'Thinking']]),
    // 林以安（UR-031 ③）：第五日上午來訪後一直在事務所。地圖完成前只閒聊、不透露答案；地圖完成後點她＝請她看地圖
    yian: () => { const q = Q();
      if (mapped() && !q.seen.yianMap) return yianMap();
      if (!mapped()) return say([['yian', ['我在這裡翻相簿就好，不打擾你們。', '外婆的字，跟相簿裡寫的一模一樣呢。', '地圖畫好了，可以先給我看嗎？'][(q.yianTalk = ((q.yianTalk || 0) + 1) % 3)]]]);
      if (!drafted()) return say([['yian', '推理草稿……是把你們這幾天想過的事，從頭再走一遍吧？我在旁邊聽。', 'Smile']]);
      return say([['yian', '明天見。我會早一點來。', 'Smile']]); },
    door: () => mapped() ? (!Q().seen.yianMap ? yianMap() : drafted() ? X.askEnd() : say([['alan', '等一下！推理草稿還沒寫呢。開箱之前，我們把整個推理在推理板上從頭整理一次吧。', 'Curious']], { kind: 'guide' })) : say([['alan', '今天不用出門了。所有的調查成果都在這張桌上——先把地圖畫完吧。', 'Curious']], { kind: 'guide' })
  };
  async function intro() {
    const q = Q(); q.seen.intro = 1; save();
    await say([['narr', '第五日。事務所的桌上，堆滿了四天來的調查紀錄。'],
      ['alan', '偵探，木箱那邊……三個凹槽，是不是都亮了？', 'Surprised'],
      ['me', '歷史、地景、變遷。三枚印記，一枚都沒少。', 'Smile'],
      ['alan', '那今天要做什麼？直接打開嗎？', 'Curious'],
      ['me', '還不行。箱蓋上那個小地圖框是空的。委託人想看的，不是一個答案——是一張她看得懂的地圖。', 'Thinking'],
      ['alan', '一張地圖……給林以安小姐的。好，我們來畫！製圖桌已經收拾好了。', 'Normal']]);
    await yianAM();   // UR-031 ③：來訪後林以安留在事務所——只把事先放好的立繪顯示出來，不整頁重繪（重繪會吃掉凹槽首次亮起）
    document.querySelectorAll('.d5-yian,#hot-yian,[data-for=yian],#dk-yian').forEach(e => { e.hidden = false; });
  }
  /** UR-030 折衷方案（49 號 r2 §4.1）：林以安上午提早帶相簿來訪。簡短、不揭露答案；之後玩家自己完成製圖 */
  async function yianAM() {
    const q = Q(); if (q.seen.yianAM) return; q.seen.yianAM = 1; save(); sfx('drawer');
    await say([['narr', '叩、叩。門口站著一位年輕女性，懷裡抱著一本布面相簿。'],
      ['yian', '早安……我是林以安。家裡的老相簿找到了，想說早點拿過來。'],
      ['yian', '（看見桌上的紀錄）啊……我是不是來得太早了。'],
      ['me', '不會。我們今天要把四天的調查畫成一張地圖。畫好之前，結論先不說——想讓妳用自己的眼睛看。', 'Smile'],
      ['yian', '好。那我在旁邊翻相簿，等你們。'],
      ['alan', '（小聲）她好像很緊張。', 'Thinking'],
      ['me', '嗯。所以這張地圖，要畫得讓她看得懂。', 'Thinking']]);
  }
  /** 49 號 r2 §4.2：地圖完成後回到事務所，林以安看地圖（偏差只說量得到多少）→ 三句家族傳聞 → 明天一起開箱 */
  async function yianMap() {
    const q = Q(); q.seen.yianMap = 1; save();
    const SAY3 = n => ({ t: '家裡流傳的三句話', li: ['「在聽得到火車的地方等」', '「那裡有一棵大樹」', '「舊工場那邊」'].slice(0, n) });   // UR-050：說一句，紙條上多一句
    await say([['yian', '（放下相簿，看著地圖，很久沒有說話）……這是，外婆等過的地方？', 'Smile'],
      ['me', '這是我們從證據推出來的地方。離車站和鐵道多遠、沿著當年的路走不走得到、後來土地怎麼變——三樣都指向這裡。', 'Thinking'],
      ['yian', '外婆的手繪圖上，這一帶畫得最歪……是因為記得最深，還是因為記不清楚？', 'Smile'],
      ['me', '地圖只能告訴我們「歪了多少」。為什麼歪，地圖回答不了。', 'Thinking'],
      ['alan', '也許永遠不會知道了。不過，她為什麼想讓人找到這裡……說不定箱子裡會有答案。', 'Normal'],
      ['yian', '……家裡流傳著三句話，好像都對，又好像都不對。媽媽說，外婆常講<b>「在聽得到火車的地方等」</b>。', 'Smile', { memo: SAY3(1) }],
      ['alan', '車站附近，聽得到火車的地方……其實有好幾個呢。', 'Thinking', { memo: SAY3(1) }],
      ['yian', '（笑了一下）所以我們從來沒找到。', 'Smile', { memo: SAY3(1) }],
      ['yian', '（翻開相簿，指著一張全家福）還有這棵樹。家裡人都說<b>「那裡有一棵大樹」</b>。小時候，我以為只要找到樹，就找到了。', 'Smile', { memo: SAY3(2) }],
      ['me', '樹會長大，也會被砍掉。可是照片裡的人，站得很近。', 'Smile', { memo: SAY3(2) }],
      ['yian', '……嗯。她們都在笑。最後一句是<b>「舊工場那邊」</b>。舅舅他們每次都往現在的工廠區找。', 'Smile', { memo: SAY3(3) }],
      ['alan', '第一天我們查到，地名會跟著年代改呢。外婆說的「舊工場」，不一定是現在叫這個名字的地方。', 'Curious', { memo: SAY3(3) }],
      ['yian', '原來我們一直用現在的地圖，在找外婆那時候的地方。這三句話，能證明什麼嗎？', 'Smile', { memo: SAY3(3) }],
      ['me', '證明不了位置。但它們證明了一件事——你們家，一直有人記得她在等。', 'Smile', { memo: SAY3(3) }],
      ['yian', '（把相簿抱緊）……明天開箱的時候，可以讓我也在場嗎？我想和你們一起打開它。', 'Smile'],
      ['alan', '當然！那本來就是給妳的。', 'Smile']]);
    if (!drafted()) { await say([['alan', '開箱前還有一件事——在推理板上把四天的證據從頭推一次，寫成推理草稿，讓林以安小姐看得懂我們是怎麼找到這裡的。', 'Curious']]); render(); }
  }
  async function openChest() {
    const q = Q(), first = !q.seen.chest; q.seen.chest = 1; save(); sfx('drawer');
    const lit = ['history', 'landscape', 'change'].map(id => EV.sealOk(S(), id));
    const pv = root.G2View.open({ kind: 'prop', img: `${PROP}BOX-01.webp`, alt: '委託人留下的木箱：箱蓋上的小地圖框、中央鎖孔、正面三個黃銅凹槽（插畫）',
      html: `<p>三個黃銅凹槽：「歷史」${lit[0] ? '亮著' : '還暗著'}、「地景」${lit[1] ? '亮著' : '還暗著'}、「變遷」${lit[2] ? '<b>亮了</b>' : '還暗著'}。</p><p>箱蓋上的小地圖框還是空的。</p>`,
      note: '三枚印記都到齊後，終章會把三張透明底片疊在你畫的地圖上。' });
    // 特寫圖 BOX-01 的凹槽是空的：依印記疊上黃銅光（位置同終章原型 SOCK；第一次看時第三格亮起動畫）
    const pin = document.querySelector('#ov .pz-in');
    if (pin) pin.insertAdjacentHTML('beforeend', [[27.4, 69], [46.4, 69], [65.6, 69]].map(([x, y], i) => lit[i] ? `<i class="d5-sock ${i === 2 && first ? 'new' : ''}" style="left:${x}%;top:${y}%" aria-hidden="true"></i>` : '').join(''));
    await pv;
    render();
    if (first && lit.every(Boolean)) await say([['alan', '第三個凹槽——「變遷」，真的亮起來了！', 'Surprised'], ['me', '舊工場拆掉、變成空地的那一塊。四天前，我們連它在哪都不知道。', 'Smile'],
      ['alan', '可是箱子還是打不開……原來那個小地圖框，是留給我們的地圖的。', 'Thinking']]);
  }
  root.G2Scene && root.G2Scene.goalSync && root.G2Scene.goalSync(() => S().day === 5, () => goalChip());   // UR-048 A（P2-1）
  function goalChip() {
    root.G2Scene.goalPanel($('#scene'), `<small>今日目標</small>${!mapped() ? '為林以安畫一張調查地圖' : !Q().seen.yianMap ? '請林以安看看你的地圖' : !drafted() ? '在推理板寫下最終推理草稿' : '推理草稿寫好了。可以從門口結束今天'}`, () => X.openNotebook('goal'), []);
  }

  // ---------- 製圖工作區 ----------
  let cv = null;
  const F = () => MM.facts(S());
  const AL = (t, f) => say([['alan', t, f || 'Thinking']], { kind: 'guide' });
  function rMap(el) {
    X.place('製圖桌'); const f = F();
    el.innerHTML = `<section class="d5-map" data-view="map"><header class="d5-top"><button type="button" class="d5-back" id="d5-back">← 回事務所</button><b>製圖桌</b><small>標題、底圖、要放的調查成果、樣式都由你決定；比例尺、指北、圖例、來源會自動寫好</small></header>
      <div class="d5-stage"><div class="d5-desk"><p class="d5-tip">點地圖上的記號，放下會合符號。也可以用第 5 項的按鈕。<button type="button" class="d5-zoom" id="d5-zoom" aria-pressed="false">放大地圖</button></p><div class="d5-paper"><canvas id="d5-cv" width="${MM.CW}" height="${MM.CH}" aria-label="調查地圖（點地圖上的記號放下會合符號）"></canvas></div></div><aside class="d5-side" id="d5-side"></aside></div>
      ${f.solved ? '' : '<p class="d5-warn" role="alert">資料需要檢查：第四日的結案結果目前不是「指出唯一地點」，或相關證據已過期。請先回手帖確認證據，再回來製圖。</p>'}</section>`;
    cv = $('#d5-cv'); draw(); side();
    $('#d5-back').onclick = () => { const q = Q(); q.step = 'office'; save(); render(); };
    // UR-033 ①：手機上地圖預設縮到整張看得到、黏在上方，捲動下面的選項時隨時看得到改了什麼；要點細節再按「放大地圖」（可左右滑動）
    const zb = $('#d5-zoom'); zb.onclick = () => { const on = el.querySelector('.d5-stage').classList.toggle('zoom'); zb.setAttribute('aria-pressed', String(on)); zb.textContent = on ? '整張地圖' : '放大地圖'; };
    cv.addEventListener('click', e => { const r = MM.pick(cv, e.clientX, e.clientY); if (!r) return; if (r.far) return AL('會合符號要放在手繪圖的記號上（A、B 或 C）。再點近一點。'); placeSym(r.id); });
    if (!Q().seen.mapIntro) { Q().seen.mapIntro = 1; save(); say([['alan', '最後一件事：為她畫一張地圖。', 'Curious'], ['alan', '要放哪些調查成果、取什麼名字、用什麼樣式，都由你決定。比例尺、指北、來源這些麻煩的，我來寫。', 'Normal']]); }
  }
  const draw = () => { if (cv) MM.draw(cv, Q().map, F()); };
  // UR-048 E：誤觸可「復原上一步」（只記在畫面上一步，不寫入存檔）；每次修改在地圖角落短暫標出改了什麼（手機上地圖小，看不出哪裡變了）
  let prev = null, ribT = 0;
  function ribbon(t) { const p = document.querySelector('.d5-paper'); if (!p || !t) return; let r = p.querySelector('.d5-rib'); if (!r) { r = document.createElement('span'); r.className = 'd5-rib'; r.setAttribute('aria-live', 'polite'); p.appendChild(r); }
    r.textContent = t; r.classList.remove('on'); void r.offsetWidth; r.classList.add('on'); clearTimeout(ribT); ribT = setTimeout(() => r.classList.remove('on'), 1800); }
  function change(fn, snd, what) { const q = Q(); prev = { map: JSON.parse(JSON.stringify(q.map)), done: q.mapDone }; fn(q.map); if (q.mapDone) q.mapDone = 0; save(); sfx(snd || 'pencil'); draw(); side(); goalBar(); ribbon(what); }
  function undo() { if (!prev) return; const q = Q(), p = prev; prev = null; q.map = p.map; q.mapDone = p.done; save(); sfx('paper'); draw(); side(); goalBar(); ribbon('↶ 已復原上一步'); }
  function placeSym(id) { change(m => { m.sym = id; }, 'place', `會合符號 → ${id}`); const f = F();
    if (id === f.answer) AL(`放在 ${id}。和推理板上的結論一致。`, 'Normal'); else AL(`放在 ${id}……可是推理板上，${id} 已經被證據排除了。地圖要和推理一致喔。`); }
  function side() {
    const q = Q(), M = q.map, f = F(), box = $('#d5-side'); if (!box) return;
    const chip = (k, v, t, on, dis) => `<button type="button" class="chip ${on ? 'on' : ''}" data-${k}="${esc(v)}" aria-pressed="${!!on}" ${dis ? 'disabled' : ''}>${esc(t)}</button>`;
    box.innerHTML = `
      <section><h3><i>1</i>地圖的名字</h3><input id="d5-title" maxlength="16" placeholder="自己取一個名字（16 字內），或選一個" value="${esc(M.title)}" aria-label="地圖標題"><div class="chips">${MM.TITLES.map(t => chip('title', t, t, M.title === t)).join('')}</div></section>
      <section><h3><i>2</i>底圖</h3><div class="chips">${chip('base', '1966', '1966 年案件參考圖', M.base === '1966')}${chip('base', 'paper', '素紙（只畫證據）', M.base === 'paper')}</div></section>
      <section><h3><i>3</i>放上哪些調查成果</h3><div class="layers">${MM.LAYERS.map(l => { const av = f.avail[l.id];
        return `<label class="lay ${M.layers[l.id] && av ? 'on' : ''} ${av ? '' : 'na'}"><input type="checkbox" data-layer="${l.id}" ${M.layers[l.id] && av ? 'checked' : ''} ${av ? '' : 'disabled'}><b>${l.t}</b><small>${av ? l.src : '這項調查成果目前不是有效狀態，先到手帖確認'}</small></label>`; }).join('')}</div></section>
      <section><h3><i>4</i>標出哪些地點</h3><div class="chips">${MM.PLACES.map(p => chip('label', p.id, p.t, M.labels[p.id])).join('')}${root.CASE.sites.map(s => chip('label', s.id, '記號 ' + s.id, M.labels[s.id])).join('')}</div></section>
      <section><h3><i>5</i>會合棚在哪裡</h3><p class="small">${M.sym ? `已放在 ${M.sym}。要移動就再點地圖，或按下面的按鈕。` : '在地圖上點一下記號，或按下面的按鈕。'}</p><div class="chips">${root.CASE.sites.map(s => chip('sym', s.id, '放在 ' + s.id, M.sym === s.id)).join('')}</div></section>
      <section><h3><i>6</i>樣式</h3><div class="chips">${Object.entries(MM.STYLES).map(([k, s]) => `<button type="button" class="chip sw sw-${k} ${M.style === k ? 'on' : ''}" data-style="${k}" aria-pressed="${M.style === k}">${s.t}</button>`).join('')}</div></section>
      <section><h3><i>7</i>留一句話（可不寫）</h3><div class="chips">${['林以安', '林月琴'].map(n => chip('to', n, '給' + n, M.to === n)).join('')}</div>
        <input id="d5-note" maxlength="30" placeholder="30 字內" value="${esc(M.note)}" aria-label="留給她的一句話"><div class="chips">${MM.NOTES[M.to].map(t => chip('note', t, t, M.note === t)).join('')}</div></section>
      <div class="acts"><button type="button" class="ghost" id="d5-undo" ${prev ? '' : 'disabled'}>↶ 復原上一步</button><button type="button" class="primary" id="d5-done">${q.mapDone ? '已完成・再請小蘭看一次' : '完成地圖（請小蘭看看）'}</button><button type="button" id="d5-png">存成圖片（PNG）</button><button type="button" class="ghost" id="d5-reset">重新開始這張圖</button></div>`;
    $$('#d5-side [data-title]').forEach(b => b.onclick = () => change(m => { m.title = b.dataset.title; }, null, `標題：${b.dataset.title}`));
    $('#d5-title').onchange = e => change(m => { m.title = e.target.value.slice(0, 16).trim(); });
    $('#d5-title').oninput = e => { Q().map.title = e.target.value.slice(0, 16); draw(); };
    $$('#d5-side [data-base]').forEach(b => b.onclick = () => change(m => { m.base = b.dataset.base; }, 'paper', b.dataset.base === 'paper' ? '底圖：素紙' : '底圖：1966 年案件參考圖'));
    $$('#d5-side [data-layer]').forEach(b => b.onchange = () => { change(m => { m.layers[b.dataset.layer] = b.checked; }, 'card', `${b.checked ? '＋' : '－'} ${MM.LAYERS.find(l => l.id === b.dataset.layer).t}`);
      if (b.dataset.layer === 'resid' && b.checked) AL('偏差箭頭會標成「原因是推測」。它讓人注意 A，但不能證明會合棚在那裡。'); });
    $$('#d5-side [data-label]').forEach(b => b.onclick = () => change(m => { m.labels[b.dataset.label] = !m.labels[b.dataset.label]; }, null, `${Q().map.labels[b.dataset.label] ? '－' : '＋'} 標示 ${b.textContent}`));
    $$('#d5-side [data-sym]').forEach(b => b.onclick = () => placeSym(b.dataset.sym));
    $$('#d5-side [data-style]').forEach(b => b.onclick = () => change(m => { m.style = b.dataset.style; }, 'paper', `樣式：${MM.STYLES[b.dataset.style].t}`));
    $$('#d5-side [data-to]').forEach(b => b.onclick = () => change(m => { m.to = b.dataset.to; if (!MM.NOTES[m.to].includes(m.note) && MM.NOTES[b.dataset.to === '林以安' ? '林月琴' : '林以安'].includes(m.note)) m.note = ''; }));
    $$('#d5-side [data-note]').forEach(b => b.onclick = () => change(m => { m.note = b.dataset.note; }));
    $('#d5-note').onchange = e => change(m => { m.note = e.target.value.slice(0, 30).trim(); });
    $('#d5-note').oninput = e => { Q().map.note = e.target.value.slice(0, 30); draw(); };
    $('#d5-done').onclick = review; $('#d5-png').onclick = png; $('#d5-undo').onclick = undo;
    $('#d5-reset').onclick = () => { change(m => { Object.assign(m, MM.fresh()); }, 'paper', '重新開始'); AL('重新來過。先替這張地圖想個名字吧。（按錯了的話，按「復原上一步」可以找回剛才的圖。）', 'Curious'); };
  }
  const goalBar = () => { if ($('#goal-wrap')) goalChip(); };
  const WHY = {
    data: '第四日的結案結果需要檢查：目前沒有指出唯一地點，地圖不能替不確定的結論蓋章。先到手帖看看哪一項證據需要重算。',
    title: '地圖還沒有名字。林以安打開時，第一眼會看到什麼呢？',
    sym: '會合棚在哪裡，地圖上還沒標。點一下地圖上的記號放上去吧。',
    wrongsym: '會合符號的位置和推理的結論不一樣。地圖要和證據說的一樣。',
    nocands: '少了手繪圖上的三個記號，林以安會看不出「本來有哪幾個可能」。把「三個候選記號」放上去吧。',
    nochange: '為什麼不是另一塊地？只有土地變遷能說明——舊工場拆掉、變成空地的是哪一塊。把「土地變遷」放上去吧。',
    nodist: '第三個記號為什麼被排除？信上說離車站、離鐵道都不遠。放上「車站與鐵道距離圈」或「步行路線」，她就看得懂了。'
  };
  function review() {
    const q = Q(), M = q.map, f = F(), why = MM.block(M, f);
    if (why) return AL(WHY[why], why === 'data' ? 'Surprised' : 'Thinking');
    const first = !q.mapDone;
    // 寫入證據（相依完全不動：E14←E04＋E13、E15←E14＋in_style、E16←E15）
    const layers = MM.LAYERS.filter(l => M.layers[l.id] && f.avail[l.id]).map(l => l.id);
    EV.put(S(), 'E14', { result: { layers, card: { rows: [['地圖上的調查成果', layers.map(id => MM.LAYERS.find(l => l.id === id).t).join('、')]] } }, conclusion: layers.slice().sort().join(',') });
    const st = S().evidence.results.E15; if (st && st.conclusion !== M.style) EV.bump(S(), 'in_style');
    EV.put(S(), 'E15', { result: { style: M.style, card: { rows: [['樣式', MM.STYLES[M.style].t]] } }, conclusion: M.style });
    EV.put(S(), 'E16', { result: { title: M.title, sym: M.sym, card: { rows: [['標題', M.title], ['會合棚', M.sym]] } }, conclusion: { title: M.title, sym: M.sym } });
    q.mapDone = 1; q.mapAt = new Date().toISOString(); S().collections.MAP5 = 1; refreshDraft(); save(); sfx('stamp'); draw(); side(); goalBar();
    const n = layers.length + Object.values(M.labels).filter(Boolean).length;
    AL(n > 12 ? '完成了！東西有點多——林以安會不會一下子看不清楚？想精簡也可以，不改也很好。' : !M.note ? '完成了！比例尺、圖例、來源都寫好了。要不要再留一句話給她？（不寫也可以）' : `完成了！「${M.note}」——她一定會懂的。`, 'Surprised');
    if (first) setTimeout(async () => { await showcase(); if (!root.G2Vn.busy()) say([['me', '地圖收進手帖了。明天，就把它放進木箱上的那個小框裡。', 'Smile']]); }, 50);
  }
  // UR-048 E：第一次完成時，把玩家自己畫的地圖裱起來看一次（沿用 G2View 物件檢視；只展示，不改任何選項或證據）
  async function showcase() {
    while (root.G2Vn.busy()) await new Promise(r => setTimeout(r, 120));
    if (Q().step !== 'map' || !document.querySelector('#d5-cv')) return false;   // 玩家已離開製圖桌就不展示
    const M = Q().map, src = mapImage(); if (!src || !root.G2View) return;
    await root.G2View.open({ kind: 'paper', img: src, alt: `你畫的調查地圖「${M.title}」`, kicker: '黃昏事務所・調查地圖',
      title: M.title, label: '<span class="d5-done-stamp" aria-hidden="true">製圖<br>完成</span>',
      html: `<p>這張地圖上的每一條線，都是你這五天親手查出來的：${MM.LAYERS.filter(l => M.layers[l.id] && F().avail[l.id]).map(l => esc(l.t)).join('、')}。</p>${M.note ? `<p class="d5-show-note">「${esc(M.note)}」——給${esc(M.to)}</p>` : ''}`,
      note: '已收進黃昏手帖。之後還可以回製圖桌修改。',
      actions: [{ id: 'png', label: '存成圖片（PNG）', keep: true, fn: () => { png(); return false; } }, { id: 'ok', label: '收進手帖', primary: true }] });
  }
  function png() { if (!cv) return; const a = document.createElement('a'); a.download = `${(Q().map.title || '調查地圖').replace(/[\\/:*?"<>|]/g, '')}.png`; a.href = cv.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove(); sfx('paper'); X.toast('地圖已存成圖片。'); }
  /** 依存檔重畫一張地圖（手帖、結案報告書、通關後重看共用；不存圖片進存檔，避免存檔過大） */
  function mapImage(s) { const st = s || S(); if (!st.d5) return null; const c = document.createElement('canvas'); MM.draw(c, Object.assign(MM.fresh(), st.d5.map), MM.facts(st)); return c.toDataURL('image/png'); }

  // ---------- 最終推理板 C＋（E17：推理草稿；deps E16＋E04＋in_draft，相依不動） ----------
  let BD = null;
  function rBoard(el) {
    X.place('事務所・推理板'); document.body.classList.add('b5-on');
    const f = root.G2Board5.facts(S()), q = Q();
    if (!f.ok) { el.innerHTML = `<section class="b5"><div class="b5-bar"><b class="b5-ttl">最終推理</b><span class="b5-acts"><button type="button" class="chalk-btn ghost" id="b5-exit">回事務所</button></span></div><p style="color:#f3e3c4">${esc(f.why)}</p></section>`;
      $('#b5-exit').onclick = leaveBoard; return; }
    if (!q.bd || q.bd.v !== 1) { q.bd = root.G2Board5.FRESH(); save(); }
    el.innerHTML = '<section class="b5" aria-label="最終推理板"></section>';
    if (BD) BD.destroy();
    BD = root.G2Board5.mount(el.querySelector('.b5'), { facts: f, st: q.bd, save, sfx, art: ART, face: '../assets/art/characters/', exit: leaveBoard,
      intro: q.seen.board5 ? null : undefined, done: r => writeDraft(r) });
    q.seen.board5 = 1; save();
  }
  function leaveBoard() { if (BD) { BD.destroy(); BD = null; } document.body.classList.remove('b5-on'); const q = Q(); q.step = 'office'; save(); render(); }
  function writeDraft(r) {
    EV.bump(S(), 'in_draft');
    EV.put(S(), 'E17', { result: r, conclusion: { place: r.place } });
    save(); sfx('stamp');
    setTimeout(async () => {
      await say([['alan', '推理草稿，寫好了！', 'Surprised'],
        ['alan', '可是偵探……手繪圖上那一帶，為什麼畫得特別偏？', 'Curious'],
        ['me', '偏了多少，是量出來的——別人照著做一次，也會得到一樣的數字。', 'Thinking'],
        ['me', '至於為什麼偏：也許她常去，記憶把它放大了；也許只是那天紙不夠大。兩種都說得通，所以那只是推測。', 'Thinking'],
        ['alan', '那……她是不是很在乎那個地方？', 'Curious'],
        ['me', '那一句，證據回答不了。「在哪裡」，證據說完了；「為什麼重要」，留給她自己的話。', 'Smile'],
        ['alan', '那就……明天，和林以安小姐一起打開木箱吧。', 'Normal']]);
      leaveBoard(); }, root.G2Front && G2Front.reduced() ? 0 : 900);
  }
  /** 地圖改過、重新完成時 E16 換了版本 → 已寫好的推理草稿照原內容重新寫入（推理本身沒變；相依規則不動） */
  function refreshDraft() { const r = S().evidence.results.E17; if (r && EV.status(S(), 'E17') === '過期' && EV.status(S(), 'E16') === '有效') EV.put(S(), 'E17', { result: r.result, conclusion: r.conclusion }); }

  // ---------- 其他介面（game.js 呼叫） ----------
  function useTool(id) { if (id === 'T01') return false; X.toast(Q().step === 'map' ? '製圖時用不到這項工具。比例尺和圖例會自動寫好。' : '今天要畫地圖：到製圖桌去吧。'); return true; }
  function hint() { if (root.G2Vn.busy()) return; const q = Q(), M = q.map, f = F();
    if (q.step === 'board') return BD && BD.hint();
    if (q.step !== 'map') return AL(mapped() && q.seen.yianMap && !drafted() ? '推理板在牆上。點「推理板」，把證據攤開來寫推理草稿。' : mapped() ? '地圖完成了。想再改也可以，不然就從門口結束今天。' : '製圖桌在桌燈旁邊。點「製圖桌」開始畫地圖。', 'Curious');
    const why = MM.block(M, f); AL(why ? WHY[why] : '底圖、樣式、要標的地點都由你決定。按「完成地圖」請我看看。', 'Thinking'); }
  function goalHTML() { const q = Q(), img = q.mapDone ? mapImage() : null;
    return `<div class="page"><h3>今天的問題</h3><p>為林以安畫一張調查地圖：她要看得懂「為什麼是這裡」。</p></div>${img ? `<div class="page d5-nb"><h3>我的調查地圖：${esc(q.map.title)}</h3><img src="${img}" alt="玩家完成的調查地圖"><p><button type="button" class="b" id="nb-d5png">存成圖片（PNG）</button></p></div>` : ''}`; }
  function bindGoal() { const b = $('#nb-d5png'); if (b) b.onclick = () => { const a = document.createElement('a'); a.download = `${(Q().map.title || '調查地圖').replace(/[\\/:*?"<>|]/g, '')}.png`; a.href = mapImage(); document.body.appendChild(a); a.click(); a.remove(); }; }
  function settleData(firstUsed, newTools) { if (!closed()) return null; const q = Q();
    return { talk: [['narr', '黃昏。桌上攤著一張剛畫好的地圖。'], ['alan', '畫好了……感覺像是替外婆寫了一封回信。', 'Normal'], ['me', '明天，和林以安小姐一起打開那個木箱吧。', 'Smile']],
      clue: { title: '今日成果：調查地圖', lines: [`題名「${esc(q.map.title)}」。會合棚標在 <b>${esc(q.map.sym)}</b>。`, '比例尺、指北、圖例與資料來源都自動寫在圖邊；地圖收進了手帖。'] }, seal: null, firstUsed, newTools,
      news: { head: '一張給家人的地圖', body: `偵探把四天來的調查畫成一張地圖，題名「${esc(q.map.title)}」。明天，木箱上的小地圖框將迎來它。` }, letter: null,
      hook: [['alan', '三張透明底片、三枚印記、一張地圖……明天，箱子會打開嗎？', 'Thinking']] }; }
  root.G2Day5 = { init: c => { X = c; }, handles, ensure, closed, render, useTool, hint, goalHTML, bindGoal, settleData, mapImage,
    dev: { fill(step) { const q = ensure(); if (step === 'map' || step === 'done') { q.seen.intro = 1; q.seen.yianAM = 1; q.seen.mapIntro = 1; q.step = 'map'; }
      if (step === 'done') { const f = MM.facts(S()); Object.assign(q.map, { title: '我們一起回家的路', sym: f.answer, layers: Object.assign(q.map.layers, { cands: true, change: true, buf: true }) }); } } },
    _review: () => review() };
})(window);
