/* 黃昏事務所 2.0｜R2.5 外勤探索框架（G2Field）＋第四日三項外勤
   規則（製作人 R2.5 決策，GDD V0.3.2／C+ 不變）：
   - 隨時可離開；進度存在 sched.field[id].prog（選填欄位），下次進入接著做、不再扣格。
   - 找到「關鍵發現」才能收工並取得收藏；不必點完所有物件；沒有失敗、倒數、扣分。
   - 問小蘭：依目前進度給方向 → 工具 → 操作三級提示，第三級短暫標出位置。
   - 真實照片只作場景與觀察，標拍攝時間（相機時間，未校驗）；不作虛構案件證據。路人、車牌已模糊（處理副本）。
   場景：stage 依背景圖比例縮放，熱點用百分比；放大查看用 G2View。 */
(function (root) {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sfx = n => root.Sfx && root.Sfx.play(n);
  const say = (l, o) => root.G2Vn.say(l, o);
  const view = o => root.G2View.open(o);
  const PH = 'art/photos/', PROP = 'art/props/';
  const REAL = '<span class="tag">現況照片</span>';
  const PRAC = '<span class="tag tmp">練習資料・虛構</span>';

  // ---------------- D04-S01 黃阿姨訪談 ----------------
  const QH = [
    { id: 'life', q: '以前棚子那一帶是什麼樣子？', a: [['huang', '熱鬧啊。大人上工、下工都從那邊經過。'], ['huang', '做糖的季節，整條路都是甜甜的味道。衣服晾在外面，收進來都還聞得到。']] },
    { id: 'when', q: '您說「全都消失」，是什麼時候的事？', a: [['huang', '讓我想想……不做糖以後，也不是一下子全沒了。有些房子還留了好幾年，有人借去堆東西。'],
      ['huang', '後來是一間一間拆的。我說「都不見了」，是我搬出去又搬回來那幾年，回來一看，跟記憶裡差好多。'],
      ['alan', '所以「不見了」的時候，比不做糖還要晚好幾年？', 'Thinking'], ['huang', '對，晚很多。確切哪一年我說不上來，你們的紀錄應該比我清楚。']] },
    { id: 'where', q: '您說的「那一片」，大概有多大？', open: p => p.seen.porch || p.asked.when, a: [['huang', '地還在呀，只是空空的一片，長滿了草。'],
      ['huang', '我講的「那一片」，其實就是我每天走的那幾條路旁邊。再遠一點的，我就不清楚了。'], ['me', '她記得的範圍，是自己走過、看得到的地方，不一定是整個廠區。', 'Thinking']] },
    { id: 'play', q: '小時候都在哪裡玩？', open: p => p.seen.garden, a: [['huang', '放學以後，我們就在空地上跳格子。空地旁邊就是棚子，大人不准我們靠太近。']] },
    { id: 'roof', q: '那一排排房子，後來呢？', open: p => p.seen.roof, a: [['huang', '有的拆得早，有的拆得晚，沒有哪一天是一次拆完的。有一陣子，空地和房子是混在一起的。'],
      ['alan', '那就算同一年，有的地方還有房子、有的已經空了。', 'Thinking']] },
  ];
  const HUANG = {
    bg: PH + 'IMG_3116.webp', ar: 1600 / 1067, alt: '黑瓦平房與門前圓環花圃的現況照片',
    src: `${REAL} 大林糖廠園區內的日式平房（用途待確認），攝於 2026-11-29 17:12（相機時間，未校驗）。只作場景氣氛；黃阿姨與對話為虛構。`,
    goal: '聽黃阿姨說說「全都消失」：指的是<b>哪個年代</b>、<b>哪一片範圍</b>？看看四周，也許能幫她想起來。',
    intro: [['narr', '（傍晚，黃阿姨家附近。門口擺著兩張小板凳。）'], ['huang', '哎呀，你們真的來啦！坐坐坐，茶剛泡好。想問什麼就問，我慢慢想。'],
      ['alan', '我們想多聽一點以前的事！偵探，也看看四周，說不定能幫阿姨想起來。', 'Curious']],
    spots: [
      { id: 'garden', label: '圓環花圃', x: 17.5, y: 82, w: 50, h: 16, lines: [['narr', '（門前的圓環花圃，修剪得整整齊齊。）'], ['huang', '我們以前住的地方，門口也有一圈花圃。小孩子就繞著它跑，大人在旁邊喊吃飯。'], ['alan', '那時候大家都在哪裡玩呢？', 'Curious']] },
      { id: 'porch', label: '屋簷下的走廊', x: 50, y: 68, w: 49, h: 14, lines: [['narr', '（屋簷下長長的走廊。）'], ['huang', '大人上工、下工，都沿著這樣的屋簷、巷子走。我上學，每天也是走同樣那幾條路。'], ['me', '每天走的路……阿姨記得的地方，可能就在那幾條路兩旁。', 'Thinking']] },
      { id: 'roof', label: '黑瓦屋頂', x: 2.5, y: 52.5, w: 72, h: 11.5, lines: [['narr', '（一整片黑瓦屋頂。）'], ['huang', '以前這種黑瓦房子，一排接一排，從巷口看過去都是屋頂。'], ['alan', '那一排排房子，後來都怎麼了？', 'Curious']] },
      { id: 'trees', label: '屋後的大樹', x: 68, y: 24, w: 31, h: 27, lines: [['narr', '（屋後的大樹長得比屋頂還高。）'], ['huang', '樹都長這麼大了……我小時候，它們可沒這麼高。'], ['me', '樹長高要好多年。記憶裡的畫面，和現在隔著很長的時間。', 'Thinking']] },
    ],
    key: p => !!(p.asked.when && p.asked.where),
    panel: (C, p) => {
      const qs = QH.filter(q => !q.open || q.open(p));
      const rec = C.s.d4 && C.s.d4.record;
      return `<h3>問黃阿姨</h3><div class="fx-q">${qs.map(q => `<button type="button" data-q="${q.id}" class="${p.asked[q.id] ? 'done' : ''}">${esc(q.q)}${p.asked[q.id] ? ' ✓' : ''}</button>`).join('')}</div>
        ${QH.length > qs.length ? `<p class="fx-hint">看看四周，可能會想到別的問題（還有 ${QH.length - qs.length} 個）。</p>` : ''}
        ${rec ? `<h3>出示證據</h3><div class="fx-q"><button type="button" data-show="record" class="${p.shown.record ? 'done' : ''}">出示《拆除整地紀錄》${p.shown.record ? ' ✓' : ''}</button></div>` : ''}
        <h3>筆記</h3><dl class="fx-note"><dt>年代</dt><dd>${p.asked.when ? '不是停產那一年；房子是之後一間一間拆的，她搬回來時才發現（確切年份她說不上來）' : '……'}</dd>
        <dt>範圍</dt><dd>${p.asked.where ? '她每天走的那幾條路兩旁；更遠的地方她不清楚' : '……'}</dd></dl>`;
    },
    bind: (C, p, el) => {
      el.querySelectorAll('[data-q]').forEach(b => b.onclick = C.guard(async () => { const q = QH.find(x => x.id === b.dataset.q); p.asked[q.id] = true; C.save(); sfx('card'); await say([['me', q.q, 'Thinking']].concat(q.a)); C.draw(); }));
      el.querySelectorAll('[data-show]').forEach(b => b.onclick = C.guard(async () => { p.shown.record = true; C.save(); sfx('paper');
        await say([['me', '阿姨，您帶來的這本紀錄上寫著：「原建物用地超過三分之二整理為空地」。', 'Thinking'], ['huang', '幾分之幾，這我可說不上來。我只記得我看得到的那幾間。'],
          ['me', '記憶告訴我們「有變」；紀錄和地圖，才說得出「變了多少、在哪裡」。', 'Thinking']]); C.draw(); }));
    },
    hint: p => !Object.keys(p.seen).length && !Object.keys(p.asked).length ? { spot: 'garden', lv: ['阿姨家附近，有好多東西可以聊。', '花圃、走廊、屋頂……看看四周，會讓阿姨想起以前的事。', '點照片上的花圃，再從右邊的問題裡挑一個問。'] }
      : !p.asked.when ? { lv: ['阿姨說「全都消失」……那是什麼時候的事？', '問問年代：是一不做糖就沒了，還是後來？', '點問題「您說『全都消失』，是什麼時候的事？」'] }
      : !p.asked.where ? { lv: ['年代問到了。那「那一片」又有多大呢？', '範圍要問清楚：是整個廠區，還是她看得到的地方？', '點問題「您說的『那一片』，大概有多大？」'] }
      : { lv: ['年代和範圍都記下來了！可以收工了。', '想多聽也可以，再問問其他問題，或出示紀錄給阿姨看。', '按右下的「收工」，收下阿姨的小卡。'] },
    outro: s => [s.d4 && s.d4.step === 'closed' ? ['alan', '我們已經把兩個年代的影像疊起來看過了。阿姨說的，有些對得上，有些要靠紀錄才說得清楚。', 'Normal']
      : ['alan', '等一下回去，我們再把兩個年代的影像疊起來對對看。', 'Normal'], ['huang', '是啊，人老了，記得的都是自己走過的地方。你們有紀錄、有地圖，比我準。'],
      ['huang', '這張是我以前畫給孫子看的，畫我們小時候玩的地方。送給你們，留個紀念。'], ['narr', '（黃阿姨遞來一張手寫的小卡。）']],
  };

  // ---------------- D04-S02 停閉紀錄（練習資料） ----------------
  const CATS = ['停產', '建物', '土地用途'];
  // 文件來源的道具插畫（PR-16 剪報堆、PR-17 文史檔案夾；插畫上的字為美術裝飾，不是史料）
  const SRC_ART = { book: 'PR-16', shelf: 'PR-17' };
  const srcImg = (src, cls) => SRC_ART[src] ? `<img class="${cls}" src="${PROP}${SRC_ART[src]}.webp" alt="" aria-hidden="true">` : '';
  const CATHINT = { 停產: '不再做糖', 建物: '房子拆了', 土地用途: '土地改作別的' };
  // 文件內容全部是虛構練習資料；用 PR-15 空白版型（剪報／公文／地籍通知）呈現，文字由程式疊加（版型上的字只是欄位名稱，不是史料）
  const NO = '練習第 ○ 號', PD = y => ({ y, m: '○', d: '○' });
  const DOCS = [
    { id: 'd1', src: 'book', t: '剪報：工場停止製糖', body: '本工場自「甲年」製糖期結束後，不再收購甘蔗、停止製糖。廠內建物暫時保留。', cat: '停產', card: { type: 'news', dateText: '「甲年」○月○日', head: '工場停止製糖' } },
    { id: 'd4', src: 'book', t: '剪報：工場員工運動會', body: '某年秋天，工場舉辦員工運動會，眷屬踴躍參加。', cat: null, card: { type: 'news', dateText: '某年秋天', head: '工場員工運動會' } },
    { id: 'd5', src: 'book', t: '剪報：甘蔗收購價格', body: '本季甘蔗收購價格每公噸調整若干元。', cat: null, card: { type: 'news', dateText: '某年○月○日', head: '甘蔗收購價格調整' } },
    { id: 'd2', src: 'shelf', t: '公文：倉庫拆除完工', body: '工場旁倉庫兩棟，於「乙年」拆除完竣，材料另案處理。', cat: '建物', card: { type: 'gov', no: NO, date: PD('乙'), subject: '工場旁倉庫拆除完工' } },
    { id: 'd6', src: 'shelf', t: '公文：宿舍增設公用電話', body: '宿舍區申請增設公用電話一具。', cat: null, card: { type: 'gov', no: NO, date: PD('○'), subject: '宿舍區增設公用電話' } },
    { id: 'd3', src: 'map', t: '地籍異動通知', body: '原倉庫用地，於「丙年」改列為其他用途。', cat: '土地用途', card: { type: 'land', title: '地籍異動通知', no: NO, date: PD('丙'),
      rows: { lot: '（練習資料・略）', use: '原倉庫用地 → 其他用途', area: '（略）', loc: '工場旁' } } },
  ];
  /** 虛構練習文件 → PR-15 文件卡（剪報的報頭、照片框不放任何真實報名或照片） */
  const docCard = d => root.G2Doc.html(Object.assign({ label: d.t + '（練習資料・虛構）', body: d.body, stamp: '練習資料' },
    d.card.type === 'news' ? { mast: '剪　報', photo: '（照片未收錄）', box: '虛構練習資料' } : {}, d.card));
  const RECS = {
    bg: '../assets/img/library.jpg', ar: 1672 / 941, alt: '文史資料室（插畫）', practice: true,
    src: `${PRAC} 資料室插畫為原版場景；文件全部是虛構的練習資料（史料來源與授權確認前不放真實內容）。`,
    goal: '翻翻資料室裡的紀錄，各找出一份說<b>停產</b>、<b>建物</b>、<b>土地用途</b>的文件，分清楚這三件事。',
    intro: [['narr', '（文史資料室。桌上攤著剪報冊，書架上排著裝訂好的公文。）'], ['alan', '這是「停閉紀錄」的練習資料。真正的史料還在確認授權，今天先用練習資料。', 'Normal'],
      ['me', '練習也好。重點是把停產、建物、土地用途三件事分清楚。', 'Thinking']],
    spots: [
      { id: 'book', label: '桌上的剪報冊', x: 33, y: 60, w: 31, h: 18, lines: [['narr', '（攤開的剪報冊，貼著好幾篇舊報導。）']] },
      { id: 'shelf', label: '左邊書架的公文夾', x: 2, y: 17, w: 24, h: 41, lines: [['narr', '（書架下層有幾本裝訂好的公文夾。）']] },
      { id: 'map', label: '桌上的地籍圖冊', x: 64, y: 63, w: 16, h: 13, lines: [['narr', '（地籍圖冊裡夾著一張通知單。）']] },
      { id: 'shelfR', label: '右邊的書架', x: 73.5, y: 17, w: 24.5, h: 41, lines: [['alan', '這邊都是一般的書……跟停閉紀錄沒什麼關係。', 'Normal']] },
    ],
    key: p => CATS.every(c => { const d = DOCS.find(x => x.cat === c); return p.put[d.id] === c; }),
    panel: (C, p) => {
      const got = DOCS.filter(d => p.seen[d.src]);
      return `<h3>分類</h3><div class="fx-cols">${CATS.map(c => { const d = DOCS.find(x => p.put[x.id] === c); return `<div class="fx-col ${d ? 'ok' : ''}"><b>${c}</b><span>${d ? esc(d.t) : '（還沒放）'}</span></div>`; }).join('')}</div>
        <h3>翻到的文件</h3>${got.length ? `<div class="fx-docs">${got.map(d => `<button type="button" data-doc="${d.id}" class="${p.put[d.id] ? 'done' : p.aside[d.id] ? 'aside' : ''}">${srcImg(d.src, 'fx-doc-ico')}${esc(d.t)}<small>${p.put[d.id] ? '→ ' + p.put[d.id] : p.aside[d.id] ? '放在一邊' : '還沒歸類'}</small></button>`).join('')}</div>`
        : '<p class="fx-hint">還沒翻到文件。看看桌上和書架。</p>'}`;
    },
    bind: (C, p, el) => el.querySelectorAll('[data-doc]').forEach(b => b.onclick = C.guard(() => openDoc(C, p, DOCS.find(d => d.id === b.dataset.doc)))),
    onSpot: (C, p, sp) => {
      if (sp.id === 'shelfR') return view({ kind: 'prop', img: PROP + 'PR-19.webp', alt: '一疊地方文史書籍（插畫）', kicker: PRAC, title: '地方文史書籍',
        html: '<p>鄉土誌、老街散步、地方人物……都是一般的地方書。</p><p>翻了幾頁，沒有提到工場停產、拆除或土地的事。</p>', note: '這一區和這次要找的紀錄無關。', actions: [{ id: 'back', label: '放回書架' }] });
      const ds = DOCS.filter(d => d.src === sp.id); if (ds.length) return openDoc(C, p, ds.find(d => !p.put[d.id] && !p.aside[d.id]) || ds[0]); },
    hint: p => !['book', 'shelf', 'map'].some(k => p.seen[k]) ? { spot: 'book', lv: ['資料室裡，紀錄應該收在剪報冊或公文夾裡。', '翻翻桌上的剪報冊、書架上的公文夾，還有地籍圖冊。', '點桌上的剪報冊，打開文件來讀。'] }
      : !RECS.key(p) ? { spot: ['book', 'shelf', 'map'].find(k => !p.seen[k]), lv: ['停產、建物、土地用途，各要找一份相關的紀錄。', '讀文件時想想：它說的是「不再做糖」「房子拆了」，還是「土地改作別的」？', '打開一份文件，按下方的分類按鈕把它放進對的欄位；三處（剪報冊、公文夾、地籍圖冊）都要翻。'] }
      : { lv: ['三欄都放好了！', '停產的那一年，房子其實還在呢。', '按右下的「收工」，把整理好的紀錄收起來。'] },
    outro: () => [['alan', '停產的那一年，房子其實都還在！', 'Surprised'], ['me', '所以「停閉」不等於「消失」。要看的是，土地什麼時候變了樣。', 'Thinking']],
  };
  function openDoc(C, p, d) {
    p.read[d.id] = true; C.save();
    return view({ kind: 'paper', kicker: `${PRAC}`, title: d.t, doc: docCard(d),
      html: `<p class="ov-read">${esc(d.body)}</p><p>這份文件說的是哪一件事？</p>`, note: '分錯不扣分，可以重新歸類。',
      actions: CATS.map((c, i) => ({ id: 'c' + i, label: c, primary: true, fn: async () => {
        if (d.cat !== c) { await say([d.cat ? ['alan', `嗯……這份寫的好像是「${CATHINT[d.cat]}」耶。再讀一次？`, 'Thinking'] : ['alan', '這份說的不是停產、建物，也不是土地用途。先放一邊吧。', 'Thinking']], { kind: 'guide' }); if (!d.cat) { p.aside[d.id] = true; C.save(); return; } return false; }   // 分錯：視窗留著，可直接重選
        Object.keys(p.put).forEach(k => { if (p.put[k] === c) delete p.put[k]; }); p.put[d.id] = c; C.save(); sfx('pencil'); } }))
        .concat([{ id: 'aside', label: '和這次無關', fn: async () => { if (d.cat) { await say([['alan', `等等，這份寫的是「${CATHINT[d.cat]}」，跟我們要找的有關喔！`, 'Surprised']], { kind: 'guide' }); return false; } p.aside[d.id] = true; C.save(); } }]),
    }).then(() => C.draw());
  }

  // ---------------- D03-S02 車站周邊 ----------------
  // 依據：IMG_2994 為面向站房拍攝的正面照（處理副本已模糊路人與機車車牌）。左／中／右只依照片畫面判讀；照片沒有 GPS，不判斷東西南北。
  const SIDES = ['左', '中', '右'];
  const LM = { tree: { t: '大樹', side: '左' }, hall: { t: '入口與售票大廳', side: '中' }, sign: { t: '「大林」站名牌', side: '右' } };
  const ST_SRC = '大林車站正面，攝於 2026-11-28 16:03（相機時間，未校驗）；路人與車牌已模糊處理';
  const STATION = {
    bg: PH + 'IMG_2994.webp', ar: 1600 / 1067, alt: '大林車站正面的現況照片（路人已模糊）',
    src: `${REAL} ${ST_SRC}。只作觀察練習，不是案件證據。`,
    goal: '畫一張<b>站前速寫</b>：找出站前的地標，記下它們在站房的<b>左邊、中間或右邊</b>（面向站房）。',
    intro: [['narr', '（大林車站前。傍晚的人潮慢慢散去。）'], ['alan', '偵探，我們來畫一張「站前速寫」吧！先找找站前有哪些地標。', 'Curious'],
      ['me', '面向站房，把每個地標記在左邊、中間或右邊。', 'Thinking']],
    spots: [
      { id: 'tree', label: '左側的大樹', x: 0, y: 38, w: 12.5, h: 52, zoom: { x: 6, y: 62, s: 2 }, text: '站房左側的大樹，枝葉伸到屋簷下。', lm: true },
      { id: 'hall', label: '入口與售票大廳', x: 21, y: 67, w: 56, h: 27, zoom: { x: 50, y: 80, s: 1.7 }, text: '站房正中間是入口和售票大廳，一排玻璃門。', lm: true },
      { id: 'sign', label: '「大林」站名牌', x: 85, y: 69, w: 10.5, h: 20, zoom: { x: 90, y: 79, s: 2.4 }, text: '站房右端立著一面大大的「大林」站名牌。', lm: true },
      { id: 'letters', label: '屋頂上的站名字牌', x: 3, y: 39.5, w: 76, h: 7.5, zoom: { x: 41, y: 43, s: 1.6 }, text: '屋頂上一排字牌：臺鐵路徽和「大林車站」四個字。' },
      { id: 'en', label: '英文站名牌', x: 89, y: 39, w: 7.5, h: 7.5, zoom: { x: 92.5, y: 43, s: 3 }, text: '右上角的英文站名牌「Dalin Station」。' },
    ],
    key: p => Object.keys(LM).every(k => p.put[k] === LM[k].side),
    panel: (C, p) => {
      const chips = Object.keys(LM).filter(k => p.seen[k]);
      return `<h3>站前速寫（面向站房）</h3><div class="fx-sketch">${SIDES.map(sd => { const k = Object.keys(LM).find(x => p.put[x] === sd); return `<button type="button" class="fx-slot ${k ? 'ok' : ''}" data-side="${sd}"><b>${sd}</b><span>${k ? LM[k].t : '（空）'}</span></button>`; }).join('')}<i class="fx-hall" aria-hidden="true">站　房</i></div>
        <h3>找到的地標</h3>${chips.length ? `<div class="fx-chips">${chips.map(k => `<button type="button" data-chip="${k}" class="${C.sel === k ? 'sel' : ''} ${p.put[k] ? 'done' : ''}">${LM[k].t}${p.put[k] ? `（${p.put[k]}）` : ''}</button>`).join('')}</div><p class="fx-hint">先點地標，再點速寫上的「左／中／右」。</p>` : '<p class="fx-hint">在照片上找找地標。</p>'}
        <h3>附近的照片</h3><div class="fx-chips"><button type="button" data-photo="stele" class="${p.seen.stele ? 'done' : ''}">車站旁的石碑</button><button type="button" data-photo="house" class="${p.seen.house ? 'done' : ''}">站長宿舍</button></div>
        <p class="fx-hint">照片沒有記錄方位（相機沒有 GPS），只能記左右；東南西北要回去對照地圖。</p>`;
    },
    bind: (C, p, el) => {
      el.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { C.sel = C.sel === b.dataset.chip ? null : b.dataset.chip; sfx('card'); C.draw(); });
      el.querySelectorAll('[data-side]').forEach(b => b.onclick = C.guard(async () => {
        const k = C.sel; if (!k) return say([['alan', '先點一個找到的地標，再點它在速寫上的位置。', 'Normal']], { kind: 'guide' });
        if (LM[k].side !== b.dataset.side) { C.sel = null; C.draw(); return say([['alan', `面向站房看，「${LM[k].t}」在左邊、中間還是右邊？再看一次照片吧。`, 'Thinking']], { kind: 'guide' }); }
        Object.keys(p.put).forEach(x => { if (p.put[x] === b.dataset.side) delete p.put[x]; }); p.put[k] = b.dataset.side; C.sel = null; C.save(); sfx('pencil'); C.draw(); }));
      el.querySelectorAll('[data-photo]').forEach(b => b.onclick = C.guard(async () => { const k = b.dataset.photo; p.seen[k] = true; C.save();
        await view(k === 'stele' ? { kind: 'photo', img: PH + 'IMG_3001.webp', alt: '大林車站落成碑誌的石碑照片', kicker: REAL, title: '車站旁的石碑',
          html: '<p>碑上的標題寫著「大林車站落成碑誌」，落款是「中華民國九十七年十二月」。</p>', note: '攝於 2026-11-28 16:05（相機時間，未校驗），角落車輛已模糊。照片所見；碑文內容未查證，不作為案件證據。它和站房的距離、方位，照片看不出來。' }
          : { kind: 'photo', img: PH + 'IMG_3007.webp', alt: '站長宿舍：木造日式平房的照片', kicker: REAL, title: '站長宿舍',
            html: '<p>車站附近的木造日式平房：黑瓦屋頂、木板外牆、紅磚基座、格子窗。</p><p class="small">名稱依拍攝者的現場紀錄；建造年代與沿革未查證。</p>',
            note: '攝於 2026-11-28（相機時間，未校驗）。它在站房的哪個方位，照片沒有記錄。',
            actions: [{ id: 'eave', label: '看屋簷與窗' }, { id: 'side', label: '看側面' }, { id: 'ok', label: '記下', primary: true }] }).then(r => r === 'eave' || r === 'side' ? view({ kind: 'photo', img: PH + (r === 'eave' ? 'IMG_3006' : 'IMG_3005') + '.webp', alt: '站長宿舍的細部照片', kicker: REAL, title: '站長宿舍・細部', html: '<p>' + (r === 'eave' ? '屋簷下的木構件與格子窗。' : '側面的木板外牆與紅磚基座。') + '</p>', note: '攝於 2026-11-28（相機時間，未校驗）。' }) : null); C.draw(); }));
    },
    onSpot: (C, p, sp) => view({ kind: 'photo', img: PH + 'IMG_2994.webp', alt: sp.label, zoom: sp.zoom, kicker: REAL, title: sp.label, html: `<p>${esc(sp.text)}</p>${sp.lm ? '<p class="small">✓ 加進「找到的地標」</p>' : ''}`, note: ST_SRC + '。' }).then(() => C.draw()),
    hint: p => { const miss = Object.keys(LM).find(k => !p.seen[k]);
      return miss ? { spot: miss, lv: ['站前有哪些一眼就認得的東西？', '找找站房的左邊、中間、右邊，各有什麼地標。', `點照片上的「${STATION.spots.find(s => s.id === miss).label}」。`] }
        : !STATION.key(p) ? { lv: ['地標都找到了，把它們畫進站前速寫吧。', '面向站房：每個地標在左邊、中間，還是右邊？', '先點右邊的地標卡，再點速寫上的「左／中／右」。'] }
        : { lv: ['站前速寫完成了！', '想多看看，可以點「附近的照片」。', '按右下的「收工」。'] }; },
    outro: () => [['me', '左、中、右都記下來了。不過照片沒有方位，東南西北得回去對照地圖。', 'Thinking'], ['alan', '那邊的小店有賣明信片！我們買一張當紀念吧。', 'Normal'],
      ['narr', '（你買到一張畫著車站前廣場的明信片——虛構的紀念物。）']],
  };

  // ---------------- D02-S01 照片比對（現況照片；GDD C03 歷史照片授權未確認 → 以現況照片卡暫代） ----------------
  const PC = { chimney: { t: '高聳的煙囪', ok: true, why: '又高又獨特，遠遠就看得到，位置多年不容易改變。' }, board: { t: '路邊看板', ok: false, why: '看板的內容和位置常常更換，過幾年可能就不在了。' },
    trees: { t: '圍牆邊的樹', ok: false, why: '到處都有樹，而且會長大、會被修剪，很難指出是哪裡。' } };
  const PHOTO_SRC = '大林糖廠周邊現況，使用者自攝 2026-11-29（相機時間，未校驗；授權待確認）。只作觀察練習，不是案件證據，也不以照片推論歷史用途';
  const PHOTOS = [['IMG_3113', '藍色水塔', '園區裡的藍色水塔，塔身有部分看不清的字。'], ['IMG_3081', '白色列柱的建物', '白色列柱的建物，門口掛著「福利社」的牌子。'], ['IMG_3066', '長條形的倉庫', '一整排長條形的倉庫，前面種著一排棕櫚樹。']];
  const PHOTOCMP = {
    bg: PH + 'IMG_3048.webp', ar: 1600 / 1067, alt: '寫著「台糖生技園區」的煙囪與路邊看板的現況照片',
    src: `${REAL} ${PHOTO_SRC}。`,
    goal: '照片定位要靠<b>地標</b>：在這張照片裡，哪一個東西最適合拿來<b>判斷照片是在哪裡拍的</b>？',
    intro: [['narr', '（糖廠外的路邊。抬頭就看到一根很高的煙囪。）'], ['alan', '照片沒有 GPS，要知道是在哪裡拍的，得靠照片裡的地標！', 'Curious'],
      ['me', '不是每樣東西都適合當地標。要找又顯眼、又不太會改變的東西。', 'Thinking']],
    spots: [
      { id: 'chimney', label: '高聳的煙囪', x: 56.5, y: 11, w: 8.5, h: 72, zoom: { x: 61, y: 40, s: 1.8 }, text: '一根很高的煙囪，塔身寫著「台糖生技園區」。' },
      { id: 'board', label: '路邊看板', x: 20, y: 82, w: 68, h: 18, zoom: { x: 52, y: 92, s: 1.6 }, text: '圍牆上掛著幾面廣告看板。' },
      { id: 'trees', label: '圍牆邊的樹', x: 10, y: 66, w: 32, h: 17, zoom: { x: 26, y: 75, s: 1.8 }, text: '圍牆邊種著幾棵樹。' },
    ],
    key: p => Object.keys(PC).every(k => p.put[k] === (PC[k].ok ? '適合' : '不適合')),
    panel: (C, p) => {
      const got = Object.keys(PC).filter(k => p.seen[k]);
      return `<h3>這個東西適合當地標嗎？</h3>${got.length ? `<div class="fx-q">${got.map(k => `<div class="fx-pc"><b>${PC[k].t}</b>${['適合', '不適合'].map(v => `<button type="button" data-pc="${k}" data-v="${v}" class="${p.put[k] === v ? 'done' : ''}">${v}</button>`).join('')}${p.put[k] ? `<small>${PC[k].why}</small>` : ''}</div>`).join('')}</div>`
        : '<p class="fx-hint">先點照片上的東西，看清楚它是什麼。</p>'}
        <h3>附近的其他照片</h3><div class="fx-chips">${PHOTOS.map(([f, t]) => `<button type="button" data-ph="${f}" class="${p.read[f] ? 'done' : ''}">${t}</button>`).join('')}</div>
        <p class="fx-hint">照片只記錄「看到什麼」；這些建物以前做什麼用，光看照片不能確定。</p>`;
    },
    bind: (C, p, el) => {
      el.querySelectorAll('[data-pc]').forEach(b => b.onclick = C.guard(async () => { const k = b.dataset.pc, v = b.dataset.v;
        if ((v === '適合') !== PC[k].ok) { C.draw(); return say([['alan', v === '適合' ? `「${PC[k].t}」……過幾年再來，它還會在同一個地方、長一樣嗎？` : `「${PC[k].t}」又高又顯眼，遠遠就看得到呢。`, 'Thinking']], { kind: 'guide' }); }
        p.put[k] = v; C.save(); sfx('pencil'); C.draw(); }));
      el.querySelectorAll('[data-ph]').forEach(b => b.onclick = C.guard(async () => { const f = b.dataset.ph, ph = PHOTOS.find(x => x[0] === f); p.read[f] = true; C.save();
        await view({ kind: 'photo', img: PH + f + '.webp', alt: ph[1] + '的現況照片', kicker: REAL, title: ph[1], html: `<p>${esc(ph[2])}</p>`, note: PHOTO_SRC + '。' }); C.draw(); }));
    },
    onSpot: (C, p, sp) => view({ kind: 'photo', img: PH + 'IMG_3048.webp', alt: sp.label, zoom: sp.zoom, kicker: REAL, title: sp.label, html: `<p>${esc(sp.text)}</p>`, note: PHOTO_SRC + '。' }).then(() => C.draw()),
    hint: p => { const miss = Object.keys(PC).find(k => !p.seen[k]);
      return miss ? { spot: miss, lv: ['照片裡有哪些東西？一樣一樣看清楚。', '煙囪、看板、樹……都點開看看。', `點照片上的「${PC[miss].t}」。`] }
        : !PHOTOCMP.key(p) ? { lv: ['哪一個最適合當地標？', '好的地標：顯眼、獨特、多年不太會變。', '在右邊替每一樣東西選「適合」或「不適合」。'] }
        : { lv: ['地標選好了！', '想多看看，可以點「附近的其他照片」。', '按右下的「收工」。'] }; },
    outro: () => [['me', '煙囪最適合當地標。回到地圖上，找得到它，就知道照片大概是在哪個方向拍的。', 'Thinking'], ['alan', '那這幾張照片，我們整理成一張「現況照片卡」收起來！', 'Normal'],
      ['narr', '（你收下一張現況照片卡。照片是今天拍的，不是歷史照片。）']],
  };

  // ---------------- D03-S01 拜訪林伯（IMG_3097 蒸汽機車現況照片＋車輛觀察；人物與對話虛構） ----------------
  // 照片只作場景與觀察：車號、銘牌字樣照片看得到，但型號、年代、用途都還沒查證，不寫成史實；林伯的回憶是虛構人物的個人記憶。
  const QL = [
    { id: 'when', q: '您說那條路「後來封起來了」，大概是什麼時候？', a: [['lin', '封起來喔……我出去工作好幾年，回來那條路就走不通了。確切哪一年，我說不上來。'],
      ['me', '所以林伯記得的「走一下就到了」，可能是封路以前的路，也可能混了後來繞路的印象。', 'Thinking']] },
    { id: 'young', q: '您年輕的時候，從車站都怎麼走？', a: [['lin', '那時候啊，出了車站就沿著大路走。路口有一棵大樹，大家都在那裡等人。'], ['alan', '路口的大樹……現在的地圖上看不到樹，但路口還在。', 'Curious']] },
    { id: 'train', q: '您小時候看過這種火車嗎？', open: p => p.seen.num || p.seen.wheel, a: [['lin', '黑黑的小火車喔……好像有看過。不過是不是這一台、什麼時候開的，我就真的不知道了。'],
      ['me', '「好像有看過」是林伯的記憶，不是這台車的紀錄。車的來歷，要查有來源的資料。', 'Thinking']] },
    { id: 'rail', q: '鐵道「彎了一下」，是在哪裡？', open: p => p.seen.wheel, a: [['lin', '這個嘛……以前鐵道旁邊好像還有別的軌道，彎來彎去的，我可能記成同一條了。'],
      ['me', '記憶會把不同的東西疊在一起。以有來源的地圖為準，記憶當線索。', 'Thinking']] },
  ];
  const LIN = {
    bg: PH + 'IMG_3097.webp', ar: 1600 / 1067, alt: '鐵軌上靜態展示的黑色蒸汽機車，後方接著一節藍色客車的現況照片',
    src: `${REAL} 大林糖廠一帶靜態展示的蒸汽機車，攝於 2026-11-29 17:03（相機時間，未校驗；精確位置待確認；使用者自攝，授權待確認）。車輛型號、年代、用途<b>尚未查證</b>；林伯與對話為虛構。`,
    goal: '和林伯一起看看這台火車，再追問：他記得的那條路，是<b>什麼時候</b>的樣子？',
    intro: [['narr', '（林伯帶你們走到一台黑色的蒸汽機車前。它停在一小段鐵軌上，後面接著一節藍色的客車。）'], ['lin', '這台車一直擺在這裡。我每次經過都會多看兩眼。'],
      ['alan', '林伯，我們想再多問一點那條路的事！偵探，也看看這台車上有什麼線索。', 'Curious']],
    spots: [
      { id: 'num', label: '車頭的號碼牌', x: 16, y: 46, w: 10, h: 9, lines: [['alan', '紅色的號碼牌寫著「357」！', 'Surprised']] },
      { id: 'plate', label: '駕駛室旁的紅色銘牌', x: 54, y: 41, w: 8, h: 13, lines: [['me', '銘牌上有字，可是照片裡太小、看不清楚。先記下來，之後查資料。', 'Thinking']] },
      { id: 'wheel', label: '車輪與鐵軌', x: 12, y: 64, w: 58, h: 22, lines: [['narr', '（三對車輪停在一小段鐵軌上，鐵軌下是碎石。）'], ['alan', '這段鐵軌好像不太寬。跟車站那邊的鐵道一樣嗎？', 'Curious'],
        ['me', '光看照片說不準。是哪一種鐵道、軌距多少，要查資料才知道。', 'Thinking']] },
      { id: 'coach', label: '後面的藍色客車', x: 71, y: 12, w: 29, h: 72, lines: [['narr', '（藍色的客車，窗框漆成白色。）'], ['me', '客車和機車是不是原本就一起使用的，照片看不出來。', 'Thinking']] },
    ],
    key: p => !!p.asked.when,
    panel: (C, p) => {
      const qs = QL.filter(q => !q.open || q.open(p));
      const ob = [['num', '號碼牌', '「357」（照片可見）'], ['plate', '銘牌', '有字，照片太小看不清（待查證）'], ['wheel', '車輪與鐵軌', '停在一小段鐵軌上；鐵道種類、軌距待查'], ['coach', '客車', '藍色客車；是否原本一起使用，待查']];
      return `<h3>問林伯</h3><div class="fx-q">${qs.map(q => `<button type="button" data-q="${q.id}" class="${p.asked[q.id] ? 'done' : ''}">${esc(q.q)}${p.asked[q.id] ? ' ✓' : ''}</button>`).join('')}</div>
        ${QL.length > qs.length ? `<p class="fx-hint">看看這台車，可能會想到別的問題（還有 ${QL.length - qs.length} 個）。</p>` : ''}
        <h3>車輛觀察</h3><dl class="fx-note">${ob.map(([k, t, v]) => `<dt>${t}</dt><dd>${p.seen[k] ? v : '……'}</dd>`).join('')}</dl>
        <h3>口述紀錄 <span class="tag tmp">虛構人物</span></h3><dl class="fx-note"><dt>那條路</dt><dd>${p.asked.when ? '他出外工作幾年後回來，路就走不通了（年份記不清）' : '……'}</dd>
        <dt>這種火車</dt><dd>${p.asked.train ? '「好像有看過」，不確定是不是這台、什麼時候' : '……'}</dd></dl>`;
    },
    bind: (C, p, el) => el.querySelectorAll('[data-q]').forEach(b => b.onclick = C.guard(async () => { const q = QL.find(x => x.id === b.dataset.q); p.asked[q.id] = true; C.save(); sfx('card'); await say([['me', q.q, 'Thinking']].concat(q.a)); C.draw(); })),
    onSpot: (C, p, sp) => { const Z = { num: { x: 21, y: 52, s: 3 }, plate: { x: 58, y: 48, s: 3.2 }, wheel: { x: 40, y: 76, s: 1.8 }, coach: { x: 85, y: 42, s: 1.6 } }[sp.id];
      return view({ kind: 'photo', img: PH + 'IMG_3097.webp', alt: sp.label, zoom: Z, kicker: REAL, title: sp.label,
        html: { num: '<p>紅底的號碼牌：<b>357</b>。</p><p>號碼可以拿來查資料，但這台車的型號、年代、用途，現在都還不知道。</p>', plate: '<p>一塊紅色的銘牌，上面有字和圖案。</p><p>照片解析度不夠，字看不清楚，先記為「待查證」。</p>',
          wheel: '<p>車輪停在一小段鐵軌上。</p><p>這段鐵軌是不是原本的路線？照片看不出來。鐵道的位置，要回地圖室的調查台，在舊地圖上找。</p>', coach: '<p>藍色車身、白色窗框的客車。</p><p>它和機車原本是不是一起用的，照片看不出來。</p>' }[sp.id],
        note: '現況照片（使用者自攝，授權待確認）；車輛歷史未查證。' }); },
    hint: p => !p.asked.when ? { spot: Object.keys(p.seen).length ? null : 'num', lv: ['林伯說路「後來封起來了」……那是什麼時候？', '問問時間：他記得的路，是哪個年代的樣子？也可以先看看這台車。', '點右邊的問題「您說那條路『後來封起來了』，大概是什麼時候？」'] }
      : { lv: ['問到了！可以收工了。', '想多看，可以點車上的號碼牌、銘牌、車輪，再多問幾句。', '按右下的「收工」。'] },
    outro: () => [['lin', '老人家的記憶，就給你們參考啦。這張卡給你們，上面是我記得的事。'], ['narr', '（林伯遞來一張口述故事卡。）'],
      ['me', '「什麼時候」比「在哪裡」更容易記混。回去用年代路網對一對；鐵道的位置，就在調查台的舊地圖上練習描。', 'Thinking']],
  };

  // ---------------- D03-S03 地方文史工作室（SC-11 新場景；練習資料；交通圖卡 C07 需來源與授權） ----------------
  // 互動：書櫃（地方書，夾著草圖丙）、索引櫃（開抽屜 → 抽屜近景翻索引卡 → 找到交通圖的登錄卡）、展示板（交通圖甲，要對照索引卡才知道年代與來源）、
  //       工作桌（剪報：交通圖乙的重繪消息）。展示板上畫的照片、圖是插畫的一部分，不是史料；交通圖全部是虛構練習資料。
  const SC = 'art/scenes/';
  const MAPS = [
    { id: 'm1', src: 'board', t: '交通圖甲', body: '展示板中央的交通圖。對照索引卡：1966 年製，有製圖單位的印章與圖例。', year: '1966', ok: true, need: p => !!p.read.idxMap },
    { id: 'm2', src: 'desk', t: '交通圖乙', body: '剪報上說的「重新繪製的交通圖」：1985 年製，附有製圖單位與圖例。', year: '1985', ok: false },
    { id: 'm3', src: 'shelf', t: '交通圖丙', body: '夾在書裡的手描路線草圖，沒有年份，也沒有寫是誰畫的。', year: '不明', ok: false },
  ];
  const mapFound = (p, m) => !!p.seen[m.src] && (!m.need || m.need(p));
  // 索引卡（抽屜近景裡翻找）：只有「交通圖」那張是這次要的線索
  const IDX = [
    { id: 'idxMap', tab: '交通圖', t: '登錄卡：交通圖（複本）', rows: [['年代', '1966 年製'], ['來源', '製圖單位印章、圖例俱全'], ['存放', '展示板中央']], key: true },
    { id: 'idxNews', tab: '剪報', t: '登錄卡：地方剪報', rows: [['年代', '各年不一'], ['存放', '工作桌上的剪報堆']] },
    { id: 'idxGov', tab: '公文', t: '登錄卡：公文影本', rows: [['年代', '各年不一'], ['存放', '工作桌資料夾']] },
    { id: 'idxNone', tab: '未登錄', t: '（空白卡）', rows: [['說明', '手描的草圖、沒有年份的資料，都還沒登錄。']] },
  ];
  const idxCard = c => `<div class="fx-idx"><b>${esc(c.t)}</b><dl>${c.rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl><span class="tag tmp">練習資料・虛構</span></div>`;
  async function drawerView(C, p) {
    const pick = id => { const c = IDX.find(x => x.id === id); p.read[id] = true; C.save(); sfx('card'); return idxCard(c); };
    await view({ kind: 'prop', img: SC + 'SC-11B.webp', alt: '索引櫃抽屜內部：一排索引卡與分類標籤（插畫）', kicker: PRAC, title: '索引櫃・抽屜裡',
      html: `<p>一排排索引卡，用顏色標籤分類。要找交通圖，先看看是怎麼登錄的。</p><div class="fx-idx-slot" id="fx-idx-slot">${p.read.idxMap ? idxCard(IDX[0]) : ''}</div>`,
      note: '索引卡是虛構的練習資料。',
      actions: IDX.map(c => ({ id: c.id, label: c.tab + (p.read[c.id] ? ' ✓' : ''), keep: true, fn: api => { api.el.querySelector('#fx-idx-slot').innerHTML = pick(c.id);
        const b = api.el.querySelector('#ov-act-' + c.id); if (b && !/✓/.test(b.textContent)) b.textContent += ' ✓';
        if (c.key && !p.shown.idxSaid) { p.shown.idxSaid = true; C.save(); say([['me', '交通圖的登錄卡：1966 年製，存放在展示板中央。去展示板看看。', 'Thinking']], { kind: 'guide' }); } } }))
        .concat([{ id: 'back', label: '看完了' }]) });
  }
  const STUDIO = {
    bg: SC + 'SC-11.webp', ar: 1672 / 941, alt: '地方文史工作室：書櫃、索引櫃、展示板與工作桌（插畫）', practice: true,
    src: `${PRAC} 工作室是虛構插畫（SC-11）；展示板上畫的照片與地圖是插畫的一部分，<b>不是史料</b>。交通圖、索引卡、剪報全部是練習資料（真實圖卡須確認來源與授權）。`,
    goal: '信寫於 1966 年。找出<b>年代與來源都清楚</b>、可以用來對照 1966 年條件的交通圖。',
    intro: [['narr', '（地方文史工作室。書櫃、索引櫃、展示板，桌上堆著剪報和資料夾。）'], ['chen', '交通圖都在這裡了。我們的資料都有登錄卡，找東西先查索引櫃喔。'],
      ['alan', '今天的交通圖是練習資料，真的圖卡還在確認來源和授權。', 'Normal'], ['me', '看圖之前，先看「哪一年」「誰畫的」。', 'Thinking']],
    spots: p => [
      { id: 'shelf', label: '左邊的文史書櫃', x: 0.5, y: 14, w: 22.5, h: 53, lines: [['narr', '（鄉土誌、老街散步、地方人物……書櫃裡都是地方文史書。）']] },
      { id: 'cabinet', label: p.shown.drawer ? '打開的索引櫃抽屜' : '索引櫃', x: 23.6, y: 45.2, w: 16, h: 23.5, lines: null },
      { id: 'board', label: '中央的展示板', x: 35.3, y: 16.5, w: 41, h: 36, lines: [['narr', '（展示板上釘著幾張舊照片與圖，中央是一張大地圖。）']] },
      { id: 'desk', label: '前景的工作桌', x: 19.5, y: 68.5, w: 59, h: 15.5, lines: [['narr', '（桌上攤著圖冊，旁邊是剪報和綁著繩子的資料夾。）']] },
    ],
    // 抽屜開啟：只覆蓋索引櫃一小塊（SC-11A 取自同構圖的開啟狀態），淡入，不換整張圖
    layer: (C, p) => p.shown.drawer ? `<img class="fx-patch ${C.anim === 'open' ? 'anim' : ''}" src="${SC}SC-11A.webp" alt="" aria-hidden="true" style="left:22.727%;top:44.633%;width:17.943%;height:26.036%">` : '',
    key: p => !!p.put.pick && MAPS.find(m => m.id === p.put.pick).ok,
    panel: (C, p) => {
      const got = MAPS.filter(m => mapFound(p, m));
      return `<h3>索引櫃</h3><p class="fx-hint">${p.read.idxMap ? '✓ 查到交通圖的登錄卡：1966 年製，存放在展示板中央。' : p.shown.drawer ? '抽屜開著。點抽屜，翻翻索引卡。' : '工作室的資料都有登錄卡。'}</p>
        ${p.shown.drawer ? '<div class="fx-q"><button type="button" data-drawer="close">關上抽屜</button></div>' : ''}
        <h3>找到的交通圖</h3>${got.length ? `<div class="fx-docs">${got.map(m => `<button type="button" data-mp="${m.id}" class="${p.put.pick === m.id ? 'done' : ''}">${m.t}<small>年代：${m.year}</small></button>`).join('')}</div>` : '<p class="fx-hint">還沒找到交通圖。</p>'}
        ${p.seen.board && !p.read.idxMap ? '<p class="fx-hint">展示板上的地圖沒有說明牌，看不出年代和來源。</p>' : ''}
        <p class="fx-hint">點一張圖，決定能不能拿來對照 1966 年的條件。</p>`;
    },
    bind: (C, p, el) => {
      el.querySelectorAll('[data-mp]').forEach(b => b.onclick = C.guard(async () => { const m = MAPS.find(x => x.id === b.dataset.mp); p.read[m.id] = true; C.save(); sfx('paper');
        const r = await view({ kind: 'paper', kicker: PRAC, title: m.t, paper: `<p>${esc(m.body)}</p>`, html: '<p>這張圖能用來對照 1966 年的條件嗎？</p>', actions: [{ id: 'use', label: '可以', primary: true }, { id: 'no', label: '不行' }] });
        if (r === 'use') { if (!m.ok) { C.draw(); return say([['alan', m.year === '不明' ? '這張圖沒有年份、也不知道是誰畫的，能拿來當依據嗎？' : `這張是 ${m.year} 年的圖，和信上的年代一樣嗎？`, 'Thinking']], { kind: 'guide' }); }
          p.put.pick = m.id; C.save(); sfx('pencil'); }
        C.draw(); }));
      el.querySelectorAll('[data-drawer]').forEach(b => b.onclick = C.guard(async () => { await closeDrawer(C, p); }));
    },
    onSpot: async (C, p, sp) => {
      if (sp.id === 'cabinet') {
        if (!p.shown.drawer) { p.shown.drawer = true; C.save(); sfx('drawer'); C.anim = 'open'; C.draw(); C.anim = null;
          if (!p.shown.drawerSaid) { p.shown.drawerSaid = true; C.save(); await say([['alan', '抽屜裡塞滿了索引卡！', 'Surprised']], { kind: 'guide' }); } return; }
        return drawerView(C, p);
      }
      if (sp.id === 'shelf') return view({ kind: 'prop', img: PROP + 'PR-19.webp', alt: '一疊地方文史書籍（插畫）', kicker: PRAC, title: '地方文史書籍',
        html: '<p>都是一般的地方書。其中一本裡，夾著一張手描的路線草圖。</p><p>草圖上沒有年份，也沒有寫是誰畫的。</p>', note: '書名、內容不作史料；草圖為練習資料。', actions: [{ id: 'back', label: '放回書櫃' }] });
      if (sp.id === 'board') return view({ kind: 'prop', img: SC + 'SC-11.webp', zoom: { x: 55, y: 34, s: 2.1 }, alt: '展示板（插畫局部）', kicker: PRAC, title: '展示板',
        html: p.read.idxMap ? '<p>中央的大地圖就是索引卡登錄的<b>交通圖甲</b>：1966 年製，有製圖單位印章與圖例。</p>' : '<p>中央釘著一張大地圖，但沒有說明牌，看不出是哪一年、誰畫的。</p><p>工作室的資料都有登錄卡……也許索引櫃查得到。</p>',
        note: '四周畫的照片是場景插畫，不是史料。', actions: [{ id: 'back', label: '退後' }] });
      if (sp.id === 'desk') { const d = { type: 'news', label: '剪報：交通圖重新繪製（練習資料・虛構）', mast: '剪　報', dateText: '1985 年○月○日', head: '地方交通圖重新繪製', photo: '（照片未收錄）', box: '虛構練習資料', stamp: '練習資料',
          body: '本地交通圖於本年重新繪製出版，路線依現況更新，附製圖單位與圖例。' };
        return view({ kind: 'paper', kicker: PRAC, title: '工作桌上的剪報', doc: root.G2Doc.html(d), html: `<p class="ov-read">${esc(d.body)}</p><p>這是 1985 年重新繪製的交通圖（交通圖乙）的消息。</p>`, actions: [{ id: 'back', label: '放回桌上' }] }); }
    },
    hint: p => !p.shown.drawer && !p.read.idxMap ? { spot: 'cabinet', lv: ['工作室的資料都有登錄卡。', '先查索引櫃：打開抽屜翻翻索引卡。', '點中央偏左的索引櫃，再點一次打開的抽屜。'] }
      : !p.read.idxMap ? { spot: 'cabinet', lv: ['抽屜開著，翻翻索引卡吧。', '找「交通圖」的登錄卡，看它是哪一年、存放在哪裡。', '點打開的抽屜，選「交通圖」分類。'] }
      : !p.seen.board ? { spot: 'board', lv: ['登錄卡說交通圖在展示板。', '去展示板看看中央那張地圖。', '點中央的展示板。'] }
      : !STUDIO.key(p) ? { lv: ['每張圖都看看年代和來源。', '信寫於 1966 年；沒有年份或來源的圖，不能當依據。', '點右邊「交通圖甲」，選「可以」。'] }
      : { lv: ['找到可用的圖了！', '有年份、有來源的圖，才能當推理的依據。', '按右下的「收工」。'] },
    outro: () => [['me', '圖的年代和來源，跟圖上的路一樣重要。', 'Thinking'], ['chen', '這張練習用的鐵道圖卡送你們。真正的圖卡，等來源確認了再補給你們。'], ['narr', '（你收下一張鐵道圖卡（練習版）。）']],
  };
  async function closeDrawer(C, p) {
    const im = C.lay && C.lay.querySelector('.fx-patch'); if (im) { im.classList.add('out'); await new Promise(r => setTimeout(r, root.G2Front && root.G2Front.reduced && root.G2Front.reduced() ? 0 : 260)); }
    p.shown.drawer = false; C.save(); sfx('drawer'); C.draw();
  }

  const SCENES = { 'D04-S01': HUANG, 'D04-S02': RECS, 'D03-S02': STATION, 'D02-S01': PHOTOCMP, 'D03-S01': LIN, 'D03-S03': STUDIO };
  let A = null;   // 進行中的外勤
  const hl = {};  // 提示層級（依卡關原因）
  const blank = () => ({ seen: {}, asked: {}, shown: {}, put: {}, aside: {}, read: {}, intro: false });
  function prog(rec) { rec.prog = Object.assign(blank(), rec.prog || {}); ['seen', 'asked', 'shown', 'put', 'aside', 'read'].forEach(k => { rec.prog[k] = Object.assign({}, rec.prog[k]); }); return rec.prog; }

  /** 進入外勤場景。o：{ X, f, rec, free, done:()=>{newColl}, award:(lay,isNew)=>Promise }。回傳 'leave' 或 'done' */
  function run(id, o) {
    const S = SCENES[id], X = o.X, s = X.S, p = prog(o.rec), f = o.f;
    const lay = document.createElement('div'); lay.className = 'fd-layer fx'; lay.id = 'fd'; document.body.appendChild(lay);
    return new Promise(res => {
      let busy = false;
      const C = { s, sel: null, save: () => X.save(),
        guard: fn => async () => { if (busy || root.G2Vn.busy()) return; busy = true; try { await fn(); } finally { busy = false; } },
        draw: () => draw() };
      A = { id, S, p, C, lay }; C.lay = lay;
      const spots = () => typeof S.spots === 'function' ? S.spots(p) : S.spots;
      const keyOk = () => S.key(p);
      function draw() {
        const done = keyOk();
        lay.innerHTML = `<div class="fx-main"><div class="fx-stage"><div class="fx-pic" style="--ar:${S.ar}"><img class="fx-bg" src="${S.bg}" alt="${esc(S.alt)}" draggable="false">${S.layer ? S.layer(C, p) : ''}
            ${spots().map(sp => `<button type="button" class="fx-spot ${p.seen[sp.id] ? 'seen' : ''}" data-spot="${sp.id}" style="left:${sp.x}%;top:${sp.y}%;width:${sp.w}%;height:${sp.h}%" aria-label="${esc(sp.label)}"><span>${esc(sp.label)}</span></button>`).join('')}</div></div>
            <p class="fx-src">${S.src}</p></div>
          <aside class="fx-side"><div class="fx-head"><small>外勤${o.free ? '・自由補查' : ''}</small><b>${esc(f.name)}</b><span>${esc(f.place)}</span>${S.practice ? PRAC : ''}</div>
            <p class="fx-goal">${S.goal}</p><div class="fx-panel" id="fx-panel">${S.panel(C, p)}</div>
            <div class="fx-dock"><h3>現場可以看的地方</h3><div class="fx-chips">${spots().map(sp => `<button type="button" data-spot="${sp.id}" class="${p.seen[sp.id] ? 'done' : ''}">${esc(sp.label)}</button>`).join('')}</div></div>
            <div class="fx-foot"><p class="fx-status ${done ? 'ok' : ''}" role="status">${done ? (o.rec.done ? '已完成（重看不再發收藏）' : '✓ 關鍵發現已找到，可以收工') : '找到關鍵發現後，才能收工並取得收藏'}</p>
              <label class="fx-show"><input type="checkbox" id="fx-show" ${lay.classList.contains('show') ? 'checked' : ''}> 顯示可調查的地方</label>
              <div class="fx-btns"><button type="button" class="ghost" id="fx-leave">離開</button><button type="button" class="primary" id="fx-done" ${done ? '' : 'disabled'}>收工</button></div></div></aside>`;
        lay.querySelectorAll('[data-spot]').forEach(b => b.onclick = C.guard(() => spot(spots().find(x => x.id === b.dataset.spot))));
        S.bind(C, p, lay);
        lay.querySelector('#fx-show').onchange = e => lay.classList.toggle('show', e.target.checked);
        lay.querySelector('#fx-leave').onclick = C.guard(async () => { sfx('paper'); end('leave'); });
        lay.querySelector('#fx-done').onclick = C.guard(async () => { if (!keyOk()) return; await say(S.outro(s)); const c = o.done(); X.save(); await o.award(lay, !!c.newColl); end('done'); });
      }
      async function spot(sp) {
        const first = !p.seen[sp.id]; p.seen[sp.id] = true; C.save(); sfx('card');
        if (sp.lines && (first || !S.onSpot)) await say(sp.lines);
        if (S.onSpot) await S.onSpot(C, p, sp);
        draw();
      }
      function end(r) { A = null; lay.remove(); res(r); }
      draw();
      if (!p.intro) { p.intro = true; C.save(); busy = true; say(S.intro).then(() => { busy = false; }); }
    });
  }
  /** 問小蘭：依目前卡關原因，同一原因連問逐級；第三級短暫標出位置 */
  function hint() {
    if (!A) return false;
    const h = A.S.hint(A.p), k = A.id + ':' + h.lv[0];
    const lv = hl[k] = Math.min(2, hl[k] == null ? 0 : hl[k] + 1);
    say([['alan', h.lv[lv], lv === 2 ? 'Thinking' : 'Curious']], { kind: 'guide' });
    if (lv === 2 && h.spot) { const b = A.lay.querySelector(`.fx-spot[data-spot="${h.spot}"]`); if (b) { b.classList.add('cue'); setTimeout(() => b.classList.remove('cue'), 5000); } }
    return true;
  }
  root.G2Field = { run, hint, has: id => !!SCENES[id], active: () => !!A, SCENES, DOCS };
})(typeof window !== 'undefined' ? window : globalThis);
