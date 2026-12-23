/* 黃昏事務所 2.0｜終章與結案正式模組（UR-030 §五；移植自 proto/finale、proto/closure）
   流程：開箱檢查（EV.finaleReady，E17 未成立時停在這裡，不放寬）→ 三枚印記嵌入 → 地圖框掀開 → 玩家地圖放上平台、三張底片逐片對位 → 會合符號浮現
        → 鎖扣解除 → 和林以安一起按住掀蓋 → 箱內探索（紀錄冊翻頁、照片翻面、信、報酬；殘圖拼合選做）→ END-A → 交談 → END-B → 事務所對話與蓋章
        → 結案報告書 → 真實地方調查成果 → 工作人員與素材來源 → 熄燈 → END-C（通關後功能）。
   存檔：S.fin 為向後相容的選填欄位（schemaVersion 不變）；中途離開、重新整理都從同一段繼續。對位中的底片不存，回到托盤。
   不寫死答案：會合符號浮在玩家第四日結案的地點（S.closure.place，finaleReady 已保證有效且 solved），地圖是玩家第五日畫的那一張。
   台詞：紀錄冊、照片背面、信、END 字幕沿用 41 號正文；林以安與其他一般台詞依 49 號 r2。 */
(function (root) {
  'use strict';
  let X = null;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const S = () => X.S, save = () => X.save();
  const EV = root.G2Evidence, MM = root.G2MapMaker;
  const A = 'art/finale/', PROP = 'art/props/';
  const sfx = n => root.Sfx && Sfx.play(n);
  const say = (l, o) => root.G2Vn.say(l, o);
  const reduced = () => !!(root.G2Front && G2Front.reduced());
  const W = ms => new Promise(r => setTimeout(r, reduced() ? Math.min(ms, 60) : ms));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const FRESH = () => ({ v: 1, stage: 'gate', sock: [null, null, null], films: {}, read: {}, recall: {}, reward: 0, scrap: 0, done: 0, doneAt: null, seen: {} });
  const STAGES = ['gate', 'seal', 'frame', 'films', 'unlock', 'inside', 'endA', 'talk', 'endB', 'final', 'report', 'real', 'credits', 'night', 'post'];
  const handles = d => d === 6;
  function ensure() { const s = S(); if (!s.fin || s.fin.v !== 1) s.fin = FRESH(); const q = s.fin, f = FRESH();
    Object.keys(f).forEach(k => { if (q[k] === undefined) q[k] = f[k]; }); if (!STAGES.includes(q.stage)) q.stage = 'gate'; return q; }
  const Q = () => ensure();
  const closed = () => !!(S().fin && S().fin.done);

  // ---------- 資料 ----------
  const SOCK = [[27.4, 69.0], [46.4, 69.0], [65.6, 69.0]], SOCK_R = 15.6, SOCK5 = [[31.2, 81.9], [48.0, 81.9], [64.8, 81.9]], SOCK5_R = 13.8;
  const SEALS = [{ id: 'H', ev: 'history', t: '歷史之印', d: '第一日' }, { id: 'L', ev: 'landscape', t: '地景之印', d: '第三日' }, { id: 'C', ev: 'change', t: '變遷之印', d: '第四日' }];
  const FILMS = [
    { id: 1, t: '歷史之片', d: '第一、二日', carry: '1966 年的名字與位置：工場當時的名字，和手繪圖上三個記號配準後的位置。' },
    { id: 2, t: '地景之片', d: '第三日', carry: '信上的距離：離車站、離鐵道都不遠，而且沿著 1966 年的舊路走得到。' },
    { id: 3, t: '變遷之片', d: '第四日', carry: '後來的改變：原本的建物，超過三分之二變成空地的那一塊。' }];
  const BOOK = [
    ['第一篇：平凡的日子', '一九六六年・春', '今天路過甘蔗田時，風把葉子吹得沙沙作響。', '遠遠就能聽見火車的聲音，爸爸說，聽久了，自然就知道差不多是什麼時候了。', '這些事情明明每天都在發生，我卻突然想把它們記下來。', '也許有一天，這些平凡的景色，會變成很珍貴的回憶。'],
    ['第二篇：我們的老地方', '', '小路旁有一座木棚，裡面放著一張長椅。', '爸爸和媽媽工作結束後，總會在那裡等我們。弟弟每次都跑得特別快，還沒走近就開始大喊。', '我們給它取了一個名字，叫作「會合棚」。', '其實也不是什麼特別的地方，只是有家人在等，就覺得特別安心。'],
    ['第三篇：一起回家的約定', '', '今天，我們在會合棚前拍了一張全家福。', '媽媽說，弟弟長得太快了，再過幾年恐怕就不肯牽著我們的手走路了。', '爸爸笑著說，不管以後大家去了哪裡，只要回到這裡，就還是一家人。', '於是我們約好了，不管多晚，都要等彼此一起回家。'],
    ['第四篇：逐漸改變的風景', '', '好久沒有走過那條路了。', '附近的房子變了，熟悉的道路也和記憶中不太一樣。', '大家漸漸有了自己的生活，能夠一起回家的日子，也不像以前那麼多了。', '我開始擔心，再過一些年，是不是連我們曾經等待彼此的地方，都會找不到了呢？'],
    ['第五篇：最後一次等待', '', '今天，我又來到了會合棚。', '長椅還在，大樹也還在，只是這一次，沒有人會沿著小路朝我走來。', '我坐了一會兒，看著夕陽慢慢落下。', '離開前，我請人替這座棚子拍了一張照片。不知道下一次回來，它還會不會在這裡。'],
    ['第六篇：留給未來的你', '', '我試著把記憶中的道路與地標畫下來，可是年紀越大，記得的事情也越模糊。', '如果有一天，你找到了這本紀錄冊，希望你能替我看看，那個地方現在變成了什麼模樣。', '不必為我重建那座棚子，也不必讓一切回到從前。', '只要還有人知道，我們曾經在那裡等待彼此，就已經足夠了。——林月琴']];
  const PHOTOS = [
    { id: 'PHOTO-01', t: '年輕時的林月琴', back: ['一九六六年', '今天又帶著紀錄冊來到這裡。', '想把每天看見的風景，都好好記下來。', '月琴'] },
    { id: 'PHOTO-02', t: '家族的約定', back: ['一九六六年', '難得一家人都在。', '說好了，不管多晚，都要在這裡等彼此一起回家。', '月琴'] },
    { id: 'PHOTO-03', t: '最後的會合棚', back: ['今天的夕陽，和以前一樣漂亮。', '不知道下一次回來，這裡還會不會是原來的模樣。', '月琴'] }];
  const LETTER = ['給未來讀到這封信的家人：', '不知道你們讀到這封信的時候，大林已經變成了什麼模樣。', '以前，我們總是在一座小小的木棚裡等待彼此。那裡沒有什麼值錢的東西，只有一張長椅，還有每天等著一起回家的家人。', '那時候總覺得，這樣的日子會一直持續下去。後來才明白，原來最平凡的日子，也是最難得的。', '如果有一天，你們再也找不到那座棚子了，也不要難過。', '我留下這些照片、地圖和紀錄，不是希望你們永遠留在這裡，也不是希望你們讓一切恢復成從前的樣子。只是希望你們知道，我們曾經在這片土地上，好好地生活過。', '你們可以去任何想去的地方，過自己喜歡的生活。但無論走得多遠，都別忘了，我們曾經有過一個小小的約定。', '我們要一起回家。', '林月琴　留'];
  // 傳聞回收與情感時刻（49 號 r2 §0、§6）：R1～R3 是第五日林以安說過的家族傳聞；M3 只說「她在乎什麼」，不解釋地圖偏差
  const RECALL = {
    book0: { tag: 'R1', note: '「在聽得到火車的地方等」', lines: [['林以安', '媽媽記得的沒有錯……只是聽得到火車的地方，不只一處。外婆等的那一處，是有家人會來的那一處。', 'Smile']] },
    book1: { tag: 'M3', note: '「只是有家人在等，就覺得特別安心」', lines: [['林以安', '……這一句，跟地圖歪不歪沒有關係吧。', 'Smile'], ['偵探', '沒有關係。偏差是量出來的；這一句，是她寫下來的。兩件事不要混在一起。'], ['小蘭', '可是讀到這裡，就知道那個地方對她來說是什麼了。']] },
    book4: { tag: 'R2', note: '「那裡有一棵大樹」', lines: [['林以安', '長椅還在，大樹也還在……我一直以為要先找到那棵樹，才找得到她。', 'Smile'], ['林以安', '可是她寫的不是樹，是長椅。是可以坐下來，等人回家的地方。', 'Smile'], ['小蘭', '現在那裡已經是空地了……下次，我們一起去那裡站一站吧。']] },
    letter: { tag: 'R3', note: '「舊工場那邊」', lines: [['林以安', '她早就知道，這裡會變得認不出來了。', 'Tear'], ['林以安', '所以她才留下那張圖。不是要我們找寶藏……是怕我們走不回來。', 'Tear']] } };
  const RUMORS = ['book0', 'book4', 'letter'];
  const ITEMS = [
    { k: 'book', img: 'BOOK', t: '家族紀錄冊', pos: [30, 50, 22], main: true }, { k: 'PHOTO-01', img: 'PHOTO-01', t: '照片：年輕時的林月琴', pos: [51, 46, 13], main: true },
    { k: 'PHOTO-02', img: 'PHOTO-02', t: '照片：家族的約定', pos: [59, 58, 13], main: true }, { k: 'PHOTO-03', img: 'PHOTO-03', t: '照片：最後的會合棚', pos: [45, 60, 13], main: true },
    { k: 'letter', img: 'LETTER', t: '留給家人的信', pos: [70, 45, 13], main: true }, { k: 'reward', img: 'REWARD', t: '委託報酬', pos: [36, 62, 13] }];
  const FIRST = { book: '是外婆的紀錄冊……字好工整。', 'PHOTO-01': '這是年輕時的林月琴？笑得好開心。', 'PHOTO-02': '全家福——背後就是會合棚吧。', 'PHOTO-03': '只有棚子和夕陽。這是最後一次了吧……', letter: '這封信，是寫給「未來的家人」的。', reward: '這是……給我們的？' };
  // END 分格本身沒有字（已逐張確認）；字幕依 49 號 r2 §7，null＝只用畫面與停頓
  const END = {
    A: { t: 'END-A：曾經的約定', ar: [892 / 396, 598 / 390, 733 / 332, 749 / 386, 1200 / 292], cap: [null, '遠遠地，火車進站了。', null, '說好了，不管多晚。', null] },
    B: { t: 'END-B：重新找回的財富', ar: [823 / 336, 656 / 336, 827 / 364, 655 / 364, 721 / 374, 754 / 376], cap: ['許多年後，那裡已經是一片空地。', null, '一張地圖，三個人一起看。', '我們一起明白了，外婆想留下的究竟是什麼。', null, '那些曾經消失的故事，如今又有了可以被記住的地方。'] } };
  /** UR-049：結尾漫畫整頁版面（每列的格子；依原圖比例排，不裁圖） */
  const PAGE = { A: [[0, 1], [2, 3], [4]], B: [[0, 1], [2, 3], [4, 5]] };
  const TALK = [['yian', '……她每次都等到大家來，才一起回家。', 'Tear'], ['yian', '我以前覺得，那只是外婆愛講的老故事。', 'Tear'], ['me', '證據告訴我們她在哪裡等。至於她在那裡等的心情——是她自己寫給妳的。', 'Thinking'],
    ['alan', '委託便條上說「不要只相信一張地圖，或一個人的記憶」。我們把兩個都放在一起了。', 'Normal'], ['yian', '謝謝你們。不是因為找到了地方……是因為你們陪我把她讀懂了。', 'Tear']];
  const FINAL = () => [['alan', '偵探，我們找了整整五天，結果寶箱裡居然沒有金銀珠寶呢！', 'Curious'], ['me', '怎麼？妳有點失望？', 'Smile'], ['alan', '才沒有呢！', 'Surprised'], ['alan', '能把一個已經消失的地方找回來，感覺比找到寶藏還厲害！', 'Smile'],
    ['yian', '對我來說，這就是最珍貴的寶藏了。', 'Tear'], ['yian', Q().reward ? '那份謝禮，請一定收下。是外婆留給「找到這裡的人」的。' : '箱子裡還有一份謝禮，是外婆留給「找到這裡的人」的。請別客氣。', 'Tear'],
    ['alan', '嘿嘿！那今天是不是可以吃點好吃的了？', 'Smile'], ['me', '好啊。先把這次的調查紀錄整理好吧。', 'Smile'], ['me', '黃昏事務所，本次委託——正式結案。', 'Smile']];
  const DAYS = [['序章', '一封沒有寄出的信', '接下委託，拾起黃昏手帖'], ['第一日', '神祕檔案室', '名字會隨年代改變', 'SE-S1', 'history'], ['第二日', '失真的世界', '把記憶手繪圖配準到參考圖'],
    ['第三日', '記錯的鐵道', '近，不等於走得到', 'SE-S2', 'landscape'], ['第四日', '被時間掩埋的地方', '停閉後，土地變成了什麼', 'SE-S3', 'change'], ['第五日', '記憶真正的意義', '為她畫一張地圖']];
  const WHO = { 小蘭: 'alan', 偵探: 'me', 林以安: 'yian' };
  const lines = (arr, o) => say(arr.map(([w, t, f]) => [WHO[w] || w, t, f || 'Normal']), o);
  const SEE = { kind: 'result' };   // UR-034 ⑤：揭曉後的對話不模糊背景、立繪半身——玩家先看清楚成果

  // ---------- 共用 ----------
  let T = { held: null, active: null, films: {}, opened: false, view: null, hint: 0 };   // 不存檔的暫態
  function tip(t, who = '小蘭') { const k = $('#fn-tip'); if (!k) return; k.innerHTML = `<b>${who}</b><p>${esc(t)}</p>`; k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); }
  function go(stage) { const q = Q(); q.stage = stage; save(); sfx('paper'); render(); }
  const hasFrag = () => { const c = S().collections && S().collections.C04; return !!(c && !c.stub && !c.practice); };
  const mapImg = () => root.G2Day5 && root.G2Day5.mapImage ? root.G2Day5.mapImage() : null;
  const place = () => S().closure && S().closure.place;

  function render() {
    const q = Q(), el = $('#scene'); el.className = 'scene-wrap'; delete el.dataset.view;
    const view = T.view || q.stage;
    document.body.classList.toggle('fin-on', view !== 'gate');
    document.body.classList.toggle('fn-endc', view === 'night' || view === 'post');   // UR-034 ⑪：熄燈與 END-C 是獨立全畫面演出（隱藏頂列、問小蘭、手帖通知、工具列）
    const HEAD = { inside: ['終章', '箱中的紀錄'], endA: ['終章', '曾經的約定'], talk: ['終章', '曾經的約定'], endB: ['終章', '重新找回的財富'], final: ['終章', '重新找回的財富'],
      report: ['結案', '結案報告書'], real: ['結案', '真實地方調查'], credits: ['結案', '工作人員名單'], night: ['結案', '黃昏事務所'], post: ['案件完結', '塵封的財富'], collect: ['案件完結', '黃昏收藏室'] };
    X.place(view === 'gate' ? '事務所' : ['report', 'real', 'credits', 'night', 'post', 'collect'].includes(view) ? '' : '木箱前', HEAD[view] || ['終章', '三張透明底片']);
    if (view === 'gate') return rGate(el);
    el.innerHTML = `<section class="fn6" data-stage="${view}"><div class="fn-tip" id="fn-tip" aria-live="polite"></div><main class="fn-stage" id="fn-stage"></main><div class="fn-tray" id="fn-tray"></div><div class="fn-modal" id="fn-modal" hidden></div></section>`;
    ({ seal: rSeal, frame: rFrame, films: rFilms, unlock: rUnlock, inside: rInside, endA: () => rComic('A'), talk: rTalk, endB: () => rComic('B'), final: rFinal, report: rReport, real: rReal, credits: rCredits, night: rNight, post: rNight, collect: rCollect })[view]();
  }

  // ---------- 開箱檢查（E17 未成立時停在這裡） ----------
  // UR-034 ⑦：玩家畫面不顯示證據編號；缺的項目用玩家看得懂的名字（編號只留在資料層與開發者模式）
  const missName = k => { if (/^seal:/.test(k)) { const z = SEALS.find(x => x.ev === k.slice(5)); return z ? z.t : '印記'; } if (k === 'closure' || /^closure/.test(k)) return '第四日的結案';
    const n = EV.NODES[k]; return n ? (k === 'E17' ? '第五日的推理草稿' : n.name) : '一項調查'; };
  function rGate(el) {
    const fr = EV.finaleReady(S()), miss = fr.bad;
    el.innerHTML = `<section class="room d0-room fn-gate"><div class="box"><img class="bgimg" src="art/scenes/OFFICE-1.webp" alt="" aria-hidden="true"><div class="vignette" aria-hidden="true"></div>
        ${['history', 'landscape', 'change'].map((id, i) => `<i class="fn-gsock ${EV.sealOk(S(), id) ? 'lit' : ''}" style="left:${[4.247, 9.93, 15.615][i]}%" aria-hidden="true"></i>`).join('')}
        <div class="fn-yian" aria-hidden="true"><i></i><img src="art/characters/LinYian.webp" alt=""></div>
        <button type="button" class="hot" id="hot-chest" style="left:2%;top:58%;width:22.5%;height:37%" aria-label="木箱"></button></div>
      <div class="bubble d0-card fn-card"><div class="paper-kicker">終章・三張透明底片</div>
        <p>林以安站在木箱旁。三枚印記、三張透明底片和你畫的地圖，都放在桌上。</p>
        ${X.free() ? '<div class="row"><button type="button" class="ghost" id="b-free">調查日誌・自由補查</button></div>' : ''}
        ${fr.ok ? '' : `<p class="tmpnote">還有 ${miss.length} 件事沒完成：${miss.slice(0, 6).map(missName).join('、')}${miss.length > 6 ? '…' : ''}</p>`}
        ${miss.includes('E17') ? '<p class="tmpnote">E17「最終推理」要等新版推理板經製作人試玩核准後接入。在那之前，正式流程停在這裡，不放寬開箱條件。</p>' : ''}
        <div class="row"><button type="button" class="ornate" id="b-open" ${fr.ok ? '' : 'disabled'}>打開木箱</button></div></div></section>`;
    const f = $('#b-free'); if (f) f.onclick = () => X.openSched();
    $('#hot-chest').onclick = () => fr.ok ? openBox() : say([['alan', '三枚印記都亮著……可是開箱前，所有證據都要確認有效才行。', 'Thinking']]);
    $('#b-open').onclick = openBox;
  }
  async function openBox() {
    if (!EV.finaleReady(S()).ok) return X.toast('開箱前，所有證據都必須有效。');
    const q = Q(); if (!q.seen.pre) { q.seen.pre = 1; save();
      await say([['narr', '終章。黃昏的光，斜斜照在木箱上。'], ['yian', '……準備好了。'], ['alan', '先把三枚印記放進去吧！', 'Curious']]); }
    go('seal');
  }

  // ---------- 木箱 ----------
  const boxHTML = (img, extra = '', cls = '') => `<div class="fn-box ${cls}" id="fn-box"><img class="b-img on" src="${A}${img}.webp" alt="木箱" draggable="false"><img class="b-img next" alt="" draggable="false">${extra}</div>`;
  const sockHTML = (geo, r) => Q().sock.map((sd, i) => { const [x, y] = geo[i]; const s = SEALS.find(z => z.id === sd);
    return `<button type="button" class="sock ${sd ? 'filled' : 'lit'}" data-sock="${i}" style="left:${x}%;top:${y}%;width:${r}%" aria-label="第 ${i + 1} 個凹槽${s ? '：' + s.t : ''}">${sd ? `<img src="${A}SEAL-${sd}.webp" alt="">` : ''}</button>`; }).join('');
  async function swap(img) { const n = $('#fn-box .b-img.next'), o = $('#fn-box .b-img.on'); if (!n) return; n.src = A + img + '.webp';
    await new Promise(r => { if (n.complete && n.naturalWidth) r(); else { n.onload = r; n.onerror = r; } }); n.classList.add('show'); await W(700); o.src = n.src; n.classList.remove('show'); }

  function rSeal() {
    const q = Q();
    $('#fn-stage').innerHTML = `<div class="scene">${boxHTML('BOX-01', sockHTML(SOCK, SOCK_R))}</div>`;
    $('#fn-tray').innerHTML = `<p>三枚印記<small>點一枚，再點凹槽（也可以拖曳）；順序不限</small></p><div class="tray-row">${SEALS.filter(s => !q.sock.includes(s.id)).map(s => `<button type="button" class="seal ${T.held === s.id ? 'held' : ''}" data-seal="${s.id}"><img src="${A}SEAL-${s.id}.webp" alt="" draggable="false"><b>${s.t}</b><small>${s.d}結算取得</small></button>`).join('')}</div>`;
    $$('[data-seal]').forEach(b => b.onclick = () => { T.held = T.held === b.dataset.seal ? null : b.dataset.seal; sfx('card'); rSeal(); });
    $$('[data-sock]').forEach(b => b.onclick = () => putSeal(+b.dataset.sock));
    drag('[data-seal]', 'seal', '[data-sock]', (id, t) => { T.held = id; putSeal(+t.dataset.sock); });
    if (!q.sock.some(Boolean)) tip('三枚印記都在手上。把它們嵌進木箱正面的凹槽吧。');
  }
  async function putSeal(i) {
    const q = Q(); if (!T.held) return tip('先從下面拿起一枚印記。'); if (q.sock[i]) return tip('這一格已經放了。');
    q.sock[i] = T.held; const t = SEALS.find(s => s.id === T.held).t; T.held = null; save(); sfx('place'); rSeal();
    const k = $(`[data-sock="${i}"]`); if (k) k.classList.add('in'); await W(380); sfx('stamp');
    const n = q.sock.filter(Boolean).length; if (n < 3) return tip(`${t}，嵌進去了。還有 ${3 - n} 枚。`);
    tip('三枚都到齊了……'); $$('.sock').forEach(s => s.classList.add('glow')); await W(1200); sfx('drawer');
    q.stage = 'frame'; save(); render(); const on = $('#fn-box .b-img.on'); if (on) on.src = A + 'BOX-01.webp'; await swap('BOX-02');
    await lines([['小蘭', '喀——上面的地圖框彈開了！主箱蓋還鎖著。'], ['林以安', '（把地圖放進箱蓋的小框）大小剛剛好。好像本來就是為了這張圖留的。'], ['小蘭', '三張透明底片也要疊上去喔。']], SEE);
    tip('點地圖框，靠近一點看。');
  }
  function rFrame() {
    $('#fn-stage').innerHTML = `<div class="scene">${boxHTML('BOX-02', sockHTML(SOCK, SOCK_R) + '<button type="button" class="hot-frame" id="hot-frame" aria-label="打開地圖框"></button>')}</div>`;
    $('#fn-tray').innerHTML = '<p>地圖框<small>點木箱上方彈開的地圖框</small></p>';
    $('#hot-frame').onclick = () => { go('films'); tip('你畫的地圖已經放上平台。三張底片各記著一種證據：看看每一張帶著什麼，再一片一片疊上去對準。'); };
    tip('點地圖框，靠近一點看。');
  }

  // ---------- BOX-03：玩家地圖＋三張底片對位 ----------
  const FX0 = 32.7, FY0 = 48.9, FW = 35.4, FH = 35.3;   // BOX-03（1400×934）平台上放地圖的位置
  function rFilms() {
    const q = Q(), placed = FILMS.filter(f => q.films[f.id] || T.films[f.id]), img = mapImg();
    const pos = f => q.films[f.id] ? { dx: 0, dy: 0, rot: 0, ok: true } : T.films[f.id];
    $('#fn-stage').innerHTML = `<div class="scene plat">${boxHTML('BOX-03', `<div class="pmap" id="pmap" style="left:${FX0}%;top:${FY0}%;width:${FW}%;height:${FH}%">
        <div class="mapcard">${img ? `<img src="${img}" alt="你第五日畫的調查地圖" draggable="false">` : ''}</div>
        ${placed.map(f => { const o = pos(f); return `<div class="film ${o.ok ? 'ok' : ''} ${T.active === f.id ? 'act' : ''}" data-film="${f.id}" style="transform:translate(${o.dx}%,${o.dy}%) rotate(${o.rot}deg)"><img src="${A}FILM-0${f.id}.webp" alt="${f.t}" draggable="false"></div>`; }).join('')}
        ${[[4, 6], [96, 6], [4, 94], [96, 94]].map(([x, y]) => `<i class="reg" style="left:${x}%;top:${y}%"></i>`).join('')}<div class="sym" id="sym"></div></div>`, 'b3')}</div>`;
    const act = T.active && T.films[T.active] && !T.films[T.active].ok;
    $('#fn-tray').innerHTML = `<p>三張底片<small>點一張看它帶著什麼，再放上平台；拖曳或用方向鍵對準四角的十字</small></p><div class="tray-row">${FILMS.filter(f => !q.films[f.id] && !T.films[f.id]).map(f => `<button type="button" class="filmcard ${T.held === f.id ? 'held' : ''}" data-fcard="${f.id}"><span class="ft ft-${f.id}" aria-hidden="true"><img src="${A}SEAL-${'HLC'[f.id - 1]}.webp" alt="" draggable="false"></span><b>${f.t}</b><small>${f.d}</small></button>`).join('')}</div>
      ${act ? `<div class="nudge"><span>微調「${FILMS[T.active - 1].t}」：</span>${[['←', -1, 0], ['↑', 0, -1], ['↓', 0, 1], ['→', 1, 0], ['⟲', 'r', -1], ['⟳', 'r', 1]].map(([t, a, b]) => `<button type="button" data-nudge="${a},${b}" aria-label="${t}">${t}</button>`).join('')}<button type="button" class="auto" id="b-auto">對位（自動貼齊）</button></div>` : ''}`;
    $$('[data-fcard]').forEach(b => b.onclick = () => pickFilm(+b.dataset.fcard));
    $('#pmap').onclick = () => { if (T.held) placeFilm(T.held); };
    $$('.film').forEach(el => { el.onclick = e => { if (T.held) return; e.stopPropagation(); const id = +el.dataset.film; if (q.films[id]) return; T.active = id; rFilms(); }; filmDrag(el); });
    $$('[data-nudge]').forEach(b => b.onclick = () => { const [a, c] = b.dataset.nudge.split(','); nudge(a === 'r' ? 0 : +a, a === 'r' ? 0 : +c, a === 'r' ? +c : 0); });
    const ba = $('#b-auto'); if (ba) ba.onclick = () => { const o = T.films[T.active]; o.dx = o.dy = o.rot = 0; check(T.active); };
    drag('[data-fcard]', 'fcard', '#pmap', id => { T.held = +id; placeFilm(+id); });
  }
  function pickFilm(id) { const f = FILMS[id - 1]; T.held = T.held === id ? null : id; sfx('card'); rFilms(); if (T.held) tip(`${f.t}（${f.d}）：${f.carry}——放上平台吧。`); }
  function placeFilm(id) { if (Q().films[id] || T.films[id]) return; const r = n => Math.round((Math.random() - .5) * n * 10) / 10;
    T.films[id] = { dx: r(14) || 5, dy: r(14) || -4, rot: r(8) || 3, ok: false }; T.active = id; T.held = null; sfx('place'); rFilms(); tip('有點歪。對準四個角的十字——靠近時會自己貼齊。', '偵探'); }
  function nudge(dx, dy, dr) { const o = T.films[T.active]; if (!o || o.ok) return; o.dx += dx; o.dy += dy; o.rot += dr; sfx('card'); check(T.active); }
  function check(id) { const o = T.films[id]; if (Math.abs(o.dx) <= 1.5 && Math.abs(o.dy) <= 1.5 && Math.abs(o.rot) <= 1) { delete T.films[id]; Q().films[id] = 1; save(); sfx('place'); T.active = null; rFilms(); afterAlign(id); } else rFilms(); }
  async function afterAlign(id) {
    const q = Q(), f = FILMS[id - 1], n = FILMS.filter(z => q.films[z.id]).length;
    if (n < 3) return tip(`${f.t}對準了。${['', '還有兩張。', '還有一張。'][n]}`);
    const p = place(), [a, b] = MM.siteAt(p); await W(400); tip('三張底片疊在一起了……'); await W(900);
    const sym = $('#sym'); if (sym) { sym.style.left = a * 100 + '%'; sym.style.top = b * 100 + '%'; sym.innerHTML = `<img src="${A}SYM-B1.svg" alt="會合符號">`; sym.classList.add('rise'); }
    sfx('item'); await W(1400);
    await lines([['小蘭', `只有一個地方，三張底片都說「是」——${p}。會合的符號浮出來了！`, 'Surprised'], ['偵探', '名字、距離、後來的變化，三條線索疊在同一點上。', 'Thinking']], SEE);
    q.stage = 'unlock'; save(); render(); await swap('BOX-04'); sfx('stamp');
    tip('喀噠——中央的鎖扣解開了。林以安把手放在箱蓋的另一側。一起打開吧：按住箱蓋。');
  }
  function filmDrag(el) { el.onpointerdown = e => { const id = +el.dataset.film, o = T.films[id]; if (!o || o.ok || T.held) return; e.preventDefault(); T.active = id;
    const pm = $('#pmap').getBoundingClientRect(), sx = e.clientX, sy = e.clientY, ox = o.dx, oy = o.dy; try { el.setPointerCapture(e.pointerId); } catch (er) { /* 合成事件 */ }
    el.onpointermove = ev => { o.dx = ox + (ev.clientX - sx) / pm.width * 100; o.dy = oy + (ev.clientY - sy) / pm.height * 100; el.style.transform = `translate(${o.dx}%,${o.dy}%) rotate(${o.rot}deg)`; };
    el.onpointerup = () => { el.onpointermove = null; if (Math.abs(o.dx) <= 3 && Math.abs(o.dy) <= 3) { o.dx = o.dy = 0; } if (Math.abs(o.rot) > 1) { rFilms(); return tip('位置對了，但還有點斜——用 ⟲ ⟳ 轉正。', '偵探'); } check(id); }; }; }

  // ---------- 和林以安一起掀蓋：按住 1.2 秒（鍵盤：空白鍵／Enter；也可以連點三下） ----------
  function rUnlock() {
    $('#fn-stage').innerHTML = `<div class="scene">${boxHTML('BOX-04', sockHTML(SOCK, SOCK_R) + '<button type="button" class="hot-lid" id="hot-lid" aria-label="按住，和林以安一起掀開箱蓋"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/></svg><span>按住掀開</span></button>')}</div>`;
    $('#fn-tray').innerHTML = '<p>掀開箱蓋<small>按住中央的圓圈；不方便按住的話，連點三下也可以</small></p>';
    T.opened = false; const b = $('#hot-lid'); let t0 = 0, raf = 0, taps = 0; const ring = b.querySelector('circle');
    const step = () => { const p = Math.min(1, (performance.now() - t0) / 1200); ring.style.strokeDashoffset = 277 * (1 - p); if (p >= 1) return openLid(); raf = requestAnimationFrame(step); };
    const down = e => { if (e.type === 'keydown' && !/^( |Enter)$/.test(e.key)) return; if (t0) return; t0 = performance.now(); b.classList.add('hold'); raf = requestAnimationFrame(step); };
    const up = () => { if (!t0) return; cancelAnimationFrame(raf); if (performance.now() - t0 < 1200) { ring.style.strokeDashoffset = 277; b.classList.remove('hold'); taps++; if (taps >= 3) return openLid(); tip('再按久一點……（不方便按住的話，連點三下也可以）'); } t0 = 0; };
    b.addEventListener('pointerdown', down); b.addEventListener('keydown', down); ['pointerup', 'pointerleave', 'keyup'].forEach(k => b.addEventListener(k, up));
    if (!$('#fn-tip').textContent) tip('鎖扣解開了。林以安把手放在箱蓋的另一側。一起打開吧：按住箱蓋。');
  }
  async function openLid() { if (T.opened) return; T.opened = true; sfx('drawer'); await swap('BOX-05'); const q = Q(); q.stage = 'inside'; save(); render();
    const st = $('#fn-stage'); st.classList.add('burst'); setTimeout(() => st.classList.remove('burst'), 1200);
    await lines([['小蘭', '打開了！', 'Surprised'], ['林以安', '……一本紀錄冊、幾張照片，還有一封信。'], ['偵探', '看來，這個箱子收藏的東西，比我們想像的還要特別。', 'Thinking']], SEE);
    tip('點箱子裡的東西，一件一件看。順序隨你。'); }

  // ---------- 箱內探索 ----------
  function rInside() {
    const q = Q(), done = ITEMS.filter(i => i.main).every(i => q.read[i.k]), revisit = T.view === 'inside';
    $('#fn-stage').innerHTML = `<div class="scene">${boxHTML('BOX-05', sockHTML(SOCK5, SOCK5_R) + ITEMS.map(i => `<button type="button" class="item ${q.read[i.k] ? 'seen' : ''} ${i.k === 'reward' && q.reward ? 'taken' : ''}" data-item="${i.k}" style="left:${i.pos[0]}%;top:${i.pos[1]}%;width:${i.pos[2]}%" aria-label="${i.t}"><img src="${A}${i.img}.webp" alt="" draggable="false"></button>`).join(''))}</div>`;
    const got = Object.keys(q.recall).filter(k => RECALL[k]);
    $('#fn-tray').innerHTML = `<p>箱子裡的東西<small>${ITEMS.filter(i => i.main && q.read[i.k]).length}／5 件已看過${q.reward ? '・謝禮已收下' : ''}${q.scrap ? '・殘圖已拼合' : ''}</small></p>
      ${got.length ? `<div class="recalls">${got.map(k => `<span class="rc">${RECALL[k].tag === 'M3' ? '她寫下的' : '林以安說過'}：${RECALL[k].note}</span>`).join('')}</div>` : ''}
      ${revisit ? '<button type="button" class="lin-btn go" id="fn-back">回到結案畫面</button>' : done ? '<button type="button" class="lin-btn" id="fn-endA">闔上信，和林以安一起回想</button>' : ''}`;
    $$('[data-item]').forEach(b => b.onclick = () => openItem(b.dataset.item));
    const e = $('#fn-endA'); if (e) e.onclick = () => go('endA');
    const bk = $('#fn-back'); if (bk) bk.onclick = () => { T.view = null; render(); };
  }
  function modal(html, cls = '', closable = true, onClose = null) { const m = $('#fn-modal'); m.hidden = false; m.className = 'fn-modal ' + cls;
    m.innerHTML = `<div class="mbox">${html}</div>${closable ? '<button type="button" class="m-close" id="m-close">放回</button>' : ''}`; const c = $('#m-close');
    if (c) c.onclick = async () => { if (root.G2Vn.busy()) return; m.hidden = true; rInside(); if (onClose) await onClose(); }; sfx('paper'); }
  function openItem(k) {
    const q = Q(); if (!q.read[k] && FIRST[k]) tip(FIRST[k], '小蘭'); q.read[k] = 1; save();
    if (k === 'book') { let pg = 0; const side = p => `<div class="pg-t"><h4>${p[0]}</h4>${p[1] ? `<small>${p[1]}</small>` : ''}${p.slice(2).map(t => `<p>${t}</p>`).join('')}</div>`;
      const draw = () => { $('#fn-modal .bk').innerHTML = `<img src="${A}BOOK-OPEN.webp" alt=""><div class="pg l">${side(BOOK[pg * 2])}</div><div class="pg r">${side(BOOK[pg * 2 + 1])}</div>`; $('#bk-n').textContent = `${pg + 1}／3`;

        // UR-034 ⑥：最後一跨頁的「下一頁」改成「闔上紀錄冊」；封底殘圖不再是按鈕，而是從封底露出的一角舊紙（點它抽出來）
        $('#bk-p').disabled = pg === 0; $('#bk-x').textContent = pg === 2 ? '闔上紀錄冊' : '下一頁 →';
        if (pg === 2 && hasFrag()) { $('#fn-modal .bk').insertAdjacentHTML('beforeend', `<button type="button" class="bk-corner ${q.scrap ? 'done' : ''}" id="bk-scrap" aria-label="${q.scrap ? '再看拼合的殘圖' : '封底夾著一角舊紙，抽出來看看'}"><img src="${PROP}PR-05C.webp" alt="" draggable="false"></button>`);
          $('#bk-scrap').onclick = async () => { if (root.G2Vn.busy()) return; await leave(); scrap(); }; } };
      // 讀完再說：翻頁或闔上紀錄冊時，林以安才說出這一跨頁勾起的話（不在玩家還沒讀時蓋住內文）
      const leave = () => pg === 0 ? recall('book0', 'book1') : pg === 2 ? recall('book4') : Promise.resolve();
      modal(`<div class="bk"></div><div class="bk-nav"><button type="button" id="bk-p">← 上一頁</button><span id="bk-n"></span><button type="button" id="bk-x">下一頁 →</button></div>`, 'm-book', true, () => leave());
      // UR-034 ⑤：先在剛讀完的這一跨頁上說完，再翻頁（不讓對話模糊玩家還沒讀的下一頁）
      $('#bk-p').onclick = async () => { if (root.G2Vn.busy() || pg === 0) return; await leave(); pg--; sfx('paper'); draw(); }; $('#bk-x').onclick = async () => { if (root.G2Vn.busy()) return; if (pg === 2) return $('#m-close').click(); await leave(); pg++; sfx('paper'); draw(); };
      draw(); return; }
    if (k.startsWith('PHOTO')) { const p = PHOTOS.find(z => z.id === k); modal(`<div class="ph" id="ph" role="button" tabindex="0" aria-label="${p.t}：點一下翻面"><div class="ph-in"><img class="front" src="${A}${k}.webp" alt="${p.t}"><div class="back"><img src="${A}PHOTO-04.webp" alt=""><div class="bt">${p.back.map(t => `<p>${t}</p>`).join('')}</div></div></div></div><p class="ph-tip">點照片翻面</p>`, 'm-photo');
      const ph = $('#ph'), flip = () => { ph.classList.toggle('flip'); sfx('card'); }; ph.onclick = flip; ph.onkeydown = e => { if (/^( |Enter)$/.test(e.key)) { e.preventDefault(); flip(); } }; return; }
    if (k === 'letter') { modal(`<div class="lt"><img src="${A}LETTER.webp" alt=""><div class="lt-t">${LETTER.map(t => `<p>${t}</p>`).join('')}</div></div>`, 'm-letter', true, () => recall('letter')); return; }
    if (k === 'reward') { modal(`<div class="rw"><img src="${A}REWARD.webp" alt=""><div class="rw-t"><h4>委託報酬</h4><p>謝謝黃昏事務所，替我們家找回了這份無法用金錢衡量的財富。</p><p>這是你們應得的報酬，請務必收下。</p><p>——林以安</p></div></div>${q.reward ? '<p class="ph-tip">已收下</p>' : '<button type="button" class="take" id="b-take">收下</button>'}`, 'm-reward');
      const t = $('#b-take'); if (t) t.onclick = () => { q.reward = 1; save(); sfx('item'); t.outerHTML = '<p class="ph-tip">收下了。（不設金額、不重複發放）</p>'; }; }
  }
  /** 讀完對應段落（翻頁、闔上）時，林以安自然說出來；第一次才說，之後列在托盤 */
  function recall(...ks) { const q = Q(), fresh = ks.filter(k => !q.recall[k]); if (!fresh.length) return Promise.resolve(); fresh.forEach(k => { q.recall[k] = 1; }); save();
    return say(fresh.flatMap(k => RECALL[k].lines).map(([w, t, f]) => [WHO[w] || w, t, f || 'Normal'])); }

  // 殘圖拼合（選做；只給第二日拿到暗格殘圖 C04 的玩家；不影響答案、結局與通關）
  // 幾何：PR-05C／PR-05-JOIN／PR-05-JOIN-B 都是整張紙 2125×1073 的畫布；PR-05A 原檔 1448×1086 放在 (−117, −84)
  const FRAME = [2125, 1073], AXY = [-117, -84], ASZ = [1448, 1086];
  async function scrap() {
    const q = Q(), again = q.scrap, pct = (v, d) => (v / d * 100).toFixed(3) + '%';
    modal(`<div class="scrap"><p>紀錄冊封底，夾著半張舊地圖。和第二日在地圖室暗格找到的那半張，撕邊好像對得上。</p>
      <div class="sc-wrap"><div class="sc-card ${again ? 'joined' : ''}" id="sc-card"><div class="sc-front">
        <img class="sc-c" src="${PROP}PR-05C.webp" alt="紀錄冊裡的另一半殘圖" draggable="false">
        <img class="sc-a" src="${PROP}PR-05A.webp" alt="第二日暗格的殘圖" draggable="false" style="left:${pct(AXY[0], FRAME[0])};top:${pct(AXY[1], FRAME[1])};width:${pct(ASZ[0], FRAME[0])};height:${pct(ASZ[1], FRAME[1])}"></div>
        <div class="sc-back"><img src="${PROP}PR-05-JOIN-B.webp" alt="拼合後的背面：羅盤符號" draggable="false"></div></div></div>
      <p class="sc-tip" id="sc-tip">${again ? '' : '點左上那半張（或拖過去），拼起來'}</p><div class="sc-ops"><button type="button" class="take" id="sc-flip" ${again ? '' : 'hidden'}>翻面</button></div></div>`, 'm-scrap', !!again);
    const card = $('#sc-card'), a = card.querySelector('.sc-a');
    $('#sc-flip').onclick = () => { card.classList.toggle('flip'); sfx('card'); };
    if (again) return;
    await new Promise(r => { const join = () => { if (card.classList.contains('joined')) return; card.classList.add('joined'); sfx('place'); setTimeout(r, reduced() ? 60 : 800); };
      a.onclick = join; a.onpointerdown = e => { const sx = e.clientX; const up = ev => { document.removeEventListener('pointerup', up); if (Math.abs(ev.clientX - sx) > 20) join(); }; document.addEventListener('pointerup', up); };
      a.tabIndex = 0; a.setAttribute('role', 'button'); a.onkeydown = e => { if (/^( |Enter)$/.test(e.key)) { e.preventDefault(); join(); } }; });
    $('#sc-tip').textContent = '拼起來了。翻到背面看看。'; await lines([['小蘭', '這個撕邊……跟我們第二天在暗格找到的那張，完全對得上！', 'Surprised']], SEE);
    const fl = $('#sc-flip'); fl.hidden = false;
    await new Promise(r => { fl.addEventListener('click', () => setTimeout(r, reduced() ? 60 : 800), { once: true }); });
    await lines([['偵探', '羅盤的北，和地圖的北一樣朝上。', 'Thinking'], ['林以安', '另一半，為什麼會在地圖室的暗格裡……'], ['偵探', '誰放的、什麼時候放的，我們沒有證據。能確定的只有一件事：這兩半本來是同一張紙。', 'Thinking'],
      ['偵探', '這也不是新的位置證據。', 'Normal'], ['林以安', '……可是拼起來了。就像我們這幾天做的事。']], SEE);
    q.scrap = 1; save(); $('#sc-tip').textContent = '收進黃昏手帖：「拼合的地圖」（選做收藏，不影響結局）';
    const m = $('#fn-modal .mbox'); m.insertAdjacentHTML('afterend', '<button type="button" class="m-close" id="m-close">放回</button>'); $('#m-close').onclick = () => { $('#fn-modal').hidden = true; rInside(); };
  }

  // ---------- END-A／END-B（分格沒有字；字幕在下方；無字幕格最短停留） ----------
  let cIdx = 0;
  function rComic(k) {
    const E = END[k], n = E.cap.length, q = Q(); if (cIdx >= n) cIdx = 0;
    const cap = E.cap[cIdx], dwell = cap ? 600 : 2500;
    // UR-049：和開場漫畫一樣，整頁分格固定位置，一格一格出現（手機直式只放大目前這一格）
    let pg = $('#panel'); if (!pg || pg.dataset.k !== k) {
      const R = PAGE[k], ar = r => r.reduce((s, i) => s + E.ar[i], 0), par = 1 / R.reduce((s, r) => s + 1 / ar(r), 0);
      $('#fn-stage').innerHTML = `<section class="comic"><p class="c-t">${E.t}</p><figure class="panel cpage-fig" id="panel" data-k="${k}" style="--par:${par.toFixed(4)}"><div class="cpage">${R.map(r =>
        `<div class="crow" style="aspect-ratio:${ar(r).toFixed(4)}">${r.map(i => `<img src="${A}END-${k}-${i + 1}.webp" alt="${E.t} 第 ${i + 1} 格" data-i="${i}" style="flex:${E.ar[i]} 1 0">`).join('')}</div>`).join('')}</div><figcaption></figcaption></figure></section>`;
      pg = $('#panel'); }
    pg.querySelectorAll('.cpage img').forEach(im => { const i = +im.dataset.i; im.classList.toggle('on', i <= cIdx); im.classList.toggle('cur', i === cIdx); });
    pg.querySelector('figcaption').textContent = cap || '';
    const last = cIdx === n - 1, label = !last ? '下一格' : T.view ? (k === 'A' ? '接著看 END-B' : '回到結案畫面') : k === 'A' ? '回到事務所' : '繼續';
    $('#fn-tray').innerHTML = `<div class="c-nav"><span>${cIdx + 1}／${n}</span><button type="button" id="c-next" disabled>${label}</button><button type="button" class="ghost" id="c-skip">略過</button></div>`;
    const nx = $('#c-next'); setTimeout(() => { if (nx.isConnected) nx.disabled = false; }, reduced() ? 300 : dwell);
    const done = () => { cIdx = 0; if (T.view) { if (k === 'A') { T.view = 'endB'; render(); } else { T.view = null; render(); } return; } go(k === 'A' ? 'talk' : 'final'); };
    nx.onclick = () => { if (nx.disabled) return; if (!last) { cIdx++; sfx('card'); rComic(k); } else done(); };
    $('#panel').onclick = () => nx.click(); $('#c-skip').onclick = done;
  }

  // ---------- 交談（END-A 之後）、事務所對話與蓋章（END-B 之後） ----------
  function rOffice(stamp) {
    $('#fn-stage').innerHTML = `<section class="fn-office"><img src="art/scenes/OFFICE-1.webp" alt="" aria-hidden="true">${stamp ? '<div class="stamp" id="stamp" hidden>正式結案</div>' : ''}</section>`;
    $('#fn-tray').innerHTML = '';
  }
  async function rTalk() { rOffice(false); await W(300); await say(TALK); if (Q().stage === 'talk') go('endB'); }
  async function rFinal() { rOffice(true); await W(300); await say(FINAL()); if (Q().stage !== 'final') return;
    const st = $('#stamp'); if (st) { st.hidden = false; setTimeout(() => sfx('stamp'), reduced() ? 0 : 200); } await W(1300); go('report'); }

  // ---------- 結案報告書 ----------
  function rReport() {
    const s = S(), q = Q(), img = mapImg(), SCH = root.G2Sched, FL = (SCH && SCH.FIELD || []).filter(f => f.coll);   // 練習版外勤收藏也算（原本排除，通關時顯示 0／6 但手帖已有，玩家會疑惑）
    const colN = FL.filter(f => s.collections[f.coll]).length, RS = root.G2Research, rIds = RS ? Object.keys(RS.TASKS) : [], rDone = rIds.filter(id => RS.done(s, id)).length;
    const rum = RUMORS.filter(k => q.recall[k]).length, revisit = T.view === 'report';
    // 第五批 REPORT-01（2026-12-18）：空白雙頁卷宗；左頁＝標題＋玩家地圖（照片角內完整顯示）＋三枚印記，右頁＝五日歷程＋收藏＋結案章。手機單頁翻閱。
    const mapTitle = s.d5 && s.d5.map && s.d5.map.title ? `：「${esc(s.d5.map.title)}」` : '';
    $('#fn-stage').innerHTML = `<section class="report"><article class="book" id="r-book" data-pg="0">
      <div class="pg l" aria-label="報告書左頁"><header class="r-hd"><small>黃昏事務所・結案報告書</small><h2>塵封的財富</h2><p>委託人：林以安　受託：黃昏事務所</p><p>會合棚的位置：${esc(place())}</p></header>
        <figure class="r-map">${img ? `<img src="${img}" alt="玩家親手製作的調查地圖">` : '<div class="r-nomap"><p>找不到第五日的地圖</p></div>'}</figure><p class="r-cap">偵探親手製作的調查地圖${mapTitle}</p>
        <div class="r-seals"><h3>三枚印記</h3><div class="seals">${SEALS.map(z => `<figure class="${EV.sealOk(s, z.ev) ? '' : 'off'}"><img src="${A}SEAL-${z.id}.webp" alt=""><figcaption>${z.t}</figcaption></figure>`).join('')}</div></div></div>
      <div class="pg r" aria-label="報告書右頁"><div class="r-body"><h3>五日調查歷程</h3><ol class="days">${DAYS.map(d => `<li><b>${d[0]}</b><span>${d[1]}</span><small>${d[2]}</small>${d[3] && EV.sealOk(s, d[4]) ? `<img src="${PROP}${d[3]}.webp" alt="">` : ''}</li>`).join('')}</ol>
        <h3>收藏與額外探索</h3><ul class="col"><li>外勤收藏：${colN}／${FL.length}</li><li>真實地方調查：${rDone}／${rIds.length} 完成</li>
          <li>第二日暗格殘圖：${q.scrap ? '已拼合' : hasFrag() ? '取得了，還沒拼合（紀錄冊封底）' : '未取得（選做）'}</li><li>對上的家族傳聞：${rum}／3</li><li>委託謝禮：${q.reward ? '已收下' : '未收下'}</li></ul>
        <p class="r-note">不評分、不排名；收藏多寡不影響結局。</p></div>
        <div class="r-stamp ${revisit ? 'on still' : ''}" id="r-stamp" aria-label="結案章"><b>結案</b><small>黃昏事務所</small></div></div></article></section>`;
    $('#fn-tray').innerHTML = `<button type="button" class="r-flip" id="r-flip">翻到右頁：調查歷程 ▶</button><button type="button" class="r-next" id="r-next">${revisit ? '回到結案畫面' : '下一頁：真實地方調查'}</button>`;
    const bk = $('#r-book'), fl = $('#r-flip');
    const flip = () => { const pg = bk.dataset.pg === '0' ? '1' : '0'; bk.dataset.pg = pg; bk.classList.remove('turn'); void bk.offsetWidth; bk.classList.add('turn'); sfx('card');
      fl.textContent = pg === '1' ? '◀ 翻回左頁：地圖與印記' : '翻到右頁：調查歷程 ▶'; if (pg === '1') stampIt(); };
    const stampIt = () => { const st = $('#r-stamp'); if (!st || st.classList.contains('on')) return; setTimeout(() => { if (!st.isConnected) return; st.classList.add('on'); setTimeout(() => sfx('stamp'), reduced() ? 0 : 140); }, reduced() ? 50 : 900); };
    fl.onclick = flip;
    if (!(root.matchMedia && root.matchMedia('(max-width:760px)').matches)) stampIt();   // 桌機雙頁：直接蓋章；手機翻到右頁才蓋
    $('#r-next').onclick = () => { if (revisit) { T.view = null; render(); } else go('real'); };
  }
  function rReal() {
    const s = S(), RS = root.G2Research;
    const body = [1, 2, 3, 4, 5].map(d => { const L = RS ? RS.summary(s, d) : []; return L.length ? `<section class="rl-day"><h4>第${'一二三四五'[d - 1]}日</h4><ul>${L.map(r => `<li>${esc(r.name)}<em class="rl-${r.label.k}">${esc(r.label.t)}</em></li>`).join('')}</ul></section>` : ''; }).join('');
    $('#fn-stage').innerHTML = `<section class="real"><article class="note"><img src="art/settle/NOTE-REAL-PLAIN.webp" alt=""><div class="n-t"><h3>真實地方調查成果</h3><p class="n-sub">這幾天順路看過的<b>大林真實地方</b>。這一頁是真實資料，和虛構的會合棚案件分開。</p><div class="rl-cols">${body || '<p>沒有紀錄。</p>'}</div></div></article></section>`;   // UR-034 ⑨：無橫線紙（NOTE-REAL-PLAIN 由原圖去線加工）；不顯示 R- 編號；狀態改成條目後的小註記
    $('#fn-tray').innerHTML = '<button type="button" class="r-next" id="r-next">下一頁：工作人員與素材來源</button>'; $('#r-next').onclick = () => go('credits');
  }
  function rCredits() {
    // UR-054：職務、AI 輔助與授權說明讀 team.js，和主選單「製作團隊」同一份；AI 工具不列為製作者
    const TM = root.G2Team;
    const C = [['黃昏事務所：塵封的財富', ''], ['共同製作', TM.LEAD.join('・')], ...TM.ROLES, ['AI 輔助製作', `${TM.AI.map(a => a[0]).join('、')}<br>${TM.AI_NOTE}`], [TM.ART_PENDING[0], TM.ART_PENDING[1]],
      ['登場人物', '小蘭、偵探、林以安、林月琴、黃阿姨、林伯、陳小姐'], ['地圖與圖資', '中央研究院人文社會科學研究中心 地理資訊科學研究專題中心、內政部國土測繪中心（真實地方調查；授權依各來源）'],
      ['音效', '程式合成'], ['素材與授權', TM.LICENSE_NOTE], ['特別感謝', '大林的每一條小路'], ['', '本作的會合棚與家族故事為虛構']];
    $('#fn-stage').innerHTML = `<section class="credits"><div class="roll" id="roll" tabindex="0" aria-label="工作人員名單">${C.map(([a, b]) => `<p><small>${a}</small>${b}</p>`).join('')}</div></section>`;
    // 捲到最後一行才停（以前固定只上移 6vh，名單後半段永遠被裁掉）；停下後可自己往回捲。減少動畫時直接可捲
    const roll = $('#roll'), dist = roll.scrollHeight - roll.clientHeight;
    if (!reduced()) { roll.style.setProperty('--roll-y', `${-dist}px`); roll.style.setProperty('--roll-t', `${Math.max(14, Math.round(dist / 45))}s`); roll.classList.add('run');
      roll.lastElementChild.addEventListener('animationend', () => { roll.classList.remove('run'); roll.scrollTop = dist; }, { once: true }); }
    $('#fn-tray').innerHTML = '<button type="button" class="r-next" id="r-next">回到事務所</button>';
    $('#r-next').onclick = () => { const q = Q(); q.done = 1; q.doneAt = q.doneAt || new Date().toISOString(); go('night'); };
  }

  // ---------- 熄燈 → END-C（通關後五個功能） ----------
  function rNight() {
    const q = Q(), anim = q.stage === 'night';
    $('#fn-stage').innerHTML = `<section class="night"><img class="room" src="art/scenes/OFFICE-1.webp" alt=""><i class="lamp"></i><i class="dark ${anim ? '' : 'on'}" id="dark"></i>
      <div class="endc ${anim ? '' : 'on'}" id="endc"><img src="${A}END-C.webp" alt=""><div class="ec-t"><small>黃昏事務所</small><h2>塵封的財富</h2><p>地圖記錄了世界的模樣，<br>而故事，記錄了我們曾經如何生活。</p><b>——案件完結——</b>
      <nav>${['回顧調查紀錄', '黃昏收藏室', '繼續自由探索', '重新觀看結局', '返回主選單'].map((t, n) => `<button type="button" data-end="${n}">${t}</button>`).join('')}</nav></div></div></section>`;
    $('#fn-tray').innerHTML = '';
    if (anim) { setTimeout(() => { const d = $('#dark'); if (d) { d.classList.add('on'); sfx('drawer'); } }, reduced() ? 50 : 1600);
      setTimeout(() => { const e = $('#endc'); if (e) { e.classList.add('on'); sfx('stamp'); } if (q.stage === 'night') { q.stage = 'post'; save(); } }, reduced() ? 100 : 3400); }
    $$('[data-end]').forEach(b => b.onclick = () => { const n = +b.dataset.end; sfx('paper');
      if (n === 0) { T.view = 'report'; render(); } else if (n === 1) { T.view = 'collect'; render(); } else if (n === 2) { T.view = 'inside'; render(); tip('箱子裡的東西都還在。想再讀哪一件都可以。'); }
      else if (n === 3) { cIdx = 0; T.view = 'endA'; render(); } else X.toTitle(); });
  }

  // ---------- 黃昏收藏室（UR-034 ⑩／UR-037 ⑤ 原型；只用既有美術，不新生圖）----------
  // 一座展示櫃（外勤收藏／木箱裡的東西／三枚印記）＋牆上的地圖畫框＋工具掛板。已取得＝實物圖；未取得＝剪影＋「在哪裡找得到」。
  // 不改存檔：取得狀態全部由既有欄位推得（collections、fin.read／reward／scrap、印記、tools.got、第五日地圖）。
  const COLL_ART = { C01: 'props/PR-11A', C02: 'props/CARD-A', C03: 'photos/IMG_3048', C04: 'props/PR-05A', C05: 'props/CL-05', C06: 'props/CL-06', C07: 'props/PR-17', C08: 'props/CL-08', C09: 'props/PR-15A' };
  const COLL_LBL = { C02: '名稱索引', C09: '糖業沿革' };   // 空白卡紙上由程式疊的卡名（C05／C06／C08 已有專屬圖 CL-05／CL-06／CL-08，不再疊字）
  const BOX_TXT = { book: '林月琴的紀錄冊，一頁一頁寫著在會合棚等待家人的日子。', 'PHOTO-01': '一九六六年的照片。背面寫著：想把每天看見的風景，都好好記下來。', 'PHOTO-02': '一家人都在的那一天。背面寫著：說好了，要在這裡等彼此一起回家。',
    'PHOTO-03': '只有棚子和夕陽的照片。背面寫著：不知道下一次回來，這裡還會不會是原來的模樣。', letter: '寫給「未來讀到這封信的家人」。', reward: '林以安留下的謝禮。', scrap: '紀錄冊封底的半張舊地圖，和第二日暗格裡的另一半，拼回了同一張紙。' };
  function collData() {
    const s = S(), q = Q(), SCH = root.G2Sched, FL = (SCH && SCH.FIELD || []).filter(f => f.coll), TL = root.G2_TOOLS || [];
    const field = FL.map(f => { const c = s.collections[f.coll], k = f.coll === 'C04' && q.scrap ? 'props/PR-05-JOIN' : COLL_ART[f.coll];
      return { k: f.coll, t: f.collName, img: `art/${k}.webp`, lbl: COLL_LBL[f.coll], got: !!c, tag: f.practice ? '練習資料' : '', from: c ? `第 ${c.day || f.day} 日・${f.place}` : '',
        txt: f.collText, where: `第 ${f.day} 日的外勤「${f.name}」（${f.place}）${f.needTxt ? '，' + f.needTxt : ''}。結案後也可以回去補查。` }; });
    const box = ITEMS.map(i => ({ k: i.k, t: i.t, img: `${A}${i.img}.webp`, got: i.k === 'reward' ? !!q.reward : !!q.read[i.k], from: '終章・木箱', txt: BOX_TXT[i.k], where: i.k === 'reward' ? '木箱裡的謝禮，收下就會擺上來。' : '還在木箱裡，打開來讀一讀。', reread: true }))
      .concat(hasFrag() ? [{ k: 'scrap', t: '拼合的地圖', img: `${PROP}PR-05-JOIN.webp`, got: !!q.scrap, from: '終章・紀錄冊封底', txt: BOX_TXT.scrap, where: '紀錄冊最後一頁的封底，好像夾著什麼。', reread: true }] : []);
    const seal = SEALS.map(z => ({ k: 'seal-' + z.id, t: z.t, img: `${A}SEAL-${z.id}.webp`, got: EV.sealOk(s, z.ev), from: z.d, txt: `${z.d}結案時蓋下的印記；三枚一起，打開了木箱。`, where: `${z.d}的案件結案後取得。` }));
    const tool = TL.map(t => ({ k: t.id, t: t.name, img: `art/tools/${t.id}.webp`, got: !!(s.tools[t.id] && s.tools[t.id].got), from: s.tools[t.id] && s.tools[t.id].got ? `第 ${s.tools[t.id].got.day} 日取得` : '',
      txt: t.use, sub: t.term ? `手帖上的正式名稱：${t.term}` : '', where: '調查途中會遇到它。' }));
    return { field, box, seal, tool, map: mapImg(), mapTitle: S().d5 && S().d5.map && S().d5.map.title };
  }
  function rCollect() {
    const D = collData(), all = [...D.field, ...D.box, ...D.seal, ...D.tool], got = all.filter(i => i.got).length + (D.map ? 1 : 0), tot = all.length + 1;
    const slot = (i, sec) => `<button type="button" class="cl-it ${i.got ? 'got' : 'lock'}" data-cl="${sec}:${i.k}" aria-label="${i.got ? esc(i.t) : '還沒找到的收藏'}"${i.got ? ` title="${esc(i.t)}"` : ''}>
      <span class="cl-pic"><img src="${i.img}" alt="" loading="lazy" draggable="false"></span><span class="cl-nm">${i.got ? esc(i.t) : '？'}</span></button>`;
    const shelf = (sec, t, arr) => `<section class="cl-shelf" id="cl-${sec}" data-sec="${sec}"><h3>${t}<small>${arr.filter(i => i.got).length}／${arr.length}</small></h3><div class="cl-row">${arr.map(i => slot(i, sec)).join('')}</div></section>`;
    $('#fn-stage').innerHTML = `<section class="collect"><header class="cl-hd"><div class="cl-ttl"><small>黃昏事務所</small><h2>黃昏收藏室</h2></div><p class="cl-n">已收藏 <b>${got}</b>／${tot}</p>
        <nav class="cl-jump">${[['field', '外勤'], ['box', '木箱'], ['tool', '工具'], ['seal', '印記'], ['wall', '地圖']].map(([k, t]) => `<button type="button" data-jump="${k}">${t}</button>`).join('')}</nav><button type="button" class="cl-back" id="cl-back">回到結案畫面</button></header>
      <div class="cl-body"><div class="cl-cab">${shelf('field', '外勤收藏', D.field)}${shelf('box', '木箱裡的東西', D.box)}${shelf('tool', '調查工具', D.tool)}</div>
        <div class="cl-side">${shelf('seal', '三枚印記', D.seal)}</div>
        <aside class="cl-wall" id="cl-wall"><button type="button" class="cl-frame ${D.map ? 'got' : 'lock'}" data-cl="map:map" aria-label="${D.map ? '偵探親手製作的調查地圖' : '空的畫框'}">${D.map ? `<img src="${D.map}" alt="">` : '<i>空的畫框</i>'}</button>
          <p class="cl-cap">${D.map ? `偵探親手製作的調查地圖${D.mapTitle ? `「${esc(D.mapTitle)}」` : ''}` : '第五日畫好的地圖，會掛在這裡。'}</p></aside></div></section>`;
    $('#fn-tray').innerHTML = '';
    $('#cl-back').onclick = () => { sfx('paper'); T.view = null; render(); };
    $$('[data-jump]').forEach(b => b.onclick = () => { const t = b.dataset.jump === 'wall' ? $('#cl-wall') : $('#cl-' + b.dataset.jump); if (t) t.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }); });
    $$('[data-cl]').forEach(b => b.onclick = () => { const [sec, k] = b.dataset.cl.split(':'); sfx(b.classList.contains('got') ? 'card' : 'paper');
      if (sec === 'map') return clShow(D.map ? { t: '偵探親手製作的調查地圖', img: D.map, got: true, from: '第 5 日・製圖桌', txt: D.mapTitle ? `標題：「${esc(D.mapTitle)}」` : '為林以安畫的那一張。', map: true } : { got: false, t: '空的畫框', where: '第五日在製圖桌畫好地圖之後，會掛在這裡。' });
      clShow(D[sec].find(i => i.k === k)); });
  }
  function clShow(i) {
    const m = $('#fn-modal'); m.hidden = false; m.className = 'fn-modal m-coll';
    m.innerHTML = `<div class="mbox cl-card ${i.got ? '' : 'lock'}">${i.got ? `<figure class="${i.map ? 'map' : ''}">${i.map ? '<i class="cl-fr" aria-hidden="true"></i>' : ''}<img src="${i.img}" alt="${esc(i.t)}">${i.lbl ? `<em>${i.lbl}</em>` : ''}</figure>` : `<figure class="sil">${i.img ? `<img src="${i.img}" alt="">` : ''}</figure>`}
      <div class="cl-txt"><h3>${i.got ? esc(i.t) : '還沒找到'}</h3>${i.got ? `<p class="from">${esc(i.from || '')}${i.tag ? `<span class="tag">${i.tag}</span>` : ''}</p><p>${i.txt || ''}</p>${i.sub ? `<p class="sub">${esc(i.sub)}</p>` : ''}` : `<p>線索：${i.where || ''}</p>`}
      ${i.got && i.reread ? '<button type="button" class="lin-btn" id="cl-reread">到木箱前再讀一次</button>' : ''}</div></div><button type="button" class="m-close" id="m-close">返回</button>`;
    $('#m-close').onclick = () => { m.hidden = true; sfx('paper'); };
    const r = $('#cl-reread'); if (r) r.onclick = () => { T.view = 'inside'; render(); tip('箱子裡的東西都還在。想再讀哪一件都可以。'); };
  }

  // ---------- 拖曳（印記→凹槽、底片卡→平台）；點選也能完成同一件事 ----------
  function drag(src, key, target, done) { $$(src).forEach(el => { el.onpointerdown = e => { if (e.button > 0) return; const sx = e.clientX, sy = e.clientY; let g = null;
    const mv = ev => { if (!g && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return; if (!g) { g = el.cloneNode(true); g.className += ' dragghost'; document.body.appendChild(g); } g.style.transform = `translate(${ev.clientX - 50}px,${ev.clientY - 50}px)`; };
    const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (!g) return; g.remove(); const t = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.matches && n.matches(target)); if (t) done(el.dataset[key], t); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); }; }); }
  document.addEventListener('keydown', e => { if (!X || !S() || S().day !== 6 || Q().stage !== 'films' || !T.active || !/^Arrow/.test(e.key)) return; e.preventDefault();
    nudge(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, 0); });

  // ---------- game.js 介面 ----------
  const HINTS = { gate: ['開箱前，所有證據都要有效。', '開箱檢查會列出還缺哪幾項。', '第五日的推理草稿寫好之前，這一步還打不開。'], seal: ['三枚印記，對應木箱正面三個凹槽。', '點一枚印記，再點任何一個空凹槽。順序不限。', '把三枚都嵌進去，看看會發生什麼。'],
    frame: ['上面的地圖框彈開了。', '點一下地圖框，靠近看。', '地圖框裡的平台，就是放你那張地圖的地方。'], films: ['三張底片，各記著一種證據。', '點一張底片，看它帶著什麼，再點平台放上去。', '對準四個角的十字：拖曳、方向鍵，或按「對位」都可以。'],
    unlock: ['鎖扣解開了。', '按住箱蓋中央的圓圈。', '不方便按住的話，連點三下也可以。'], inside: ['箱子裡的東西，順序隨你看。', '紀錄冊可以翻頁，照片可以翻面。', '紀錄冊、三張照片和信都看過，就能闔上箱子。'] };
  function hint() { if (root.G2Vn.busy()) return; const h = HINTS[T.view || Q().stage]; if (!h) return say([['alan', '慢慢看就好。準備好了就按下一步。', 'Smile']]);
    const t = h[Math.min(T.hint, h.length - 1)]; T.hint = (T.hint + 1) % 3; if ($('#fn-tip')) tip(t); else say([['alan', t, 'Thinking']]); }
  function useTool(id) { if (id === 'T01') return false; X.toast('終章用不到工具了。'); return true; }
  function goalHTML() { const q = Q(); const n = STAGES.indexOf(q.stage);
    return `<div class="page"><h3>終章</h3><p>${q.done ? '委託已正式結案。' : n === 0 ? '開箱前，確認所有證據都有效。' : n <= 5 ? '和林以安一起打開木箱，看看裡面留了什麼。' : '把這個委託好好收尾。'}</p></div>`; }
  root.G2Finale = { init: c => { X = c; }, handles, ensure, closed, render, useTool, hint, goalHTML, bindGoal: () => {}, settleData: () => null,
    _T: () => T, dev: { at(stage) { const q = ensure(); q.stage = stage; if (STAGES.indexOf(stage) >= 5) { q.sock = ['H', 'L', 'C']; q.films = { 1: 1, 2: 1, 3: 1 }; q.seen.pre = 1; } T = { held: null, active: null, films: {}, opened: false, view: null, hint: 0 }; } } };
})(window);
