/* 黃昏事務所 2.0｜終章木箱互動隔離原型（2026-12-13，UR-028 §五）
   流程（41 號 §2.4 已確認的方向）：三枚印記嵌入 → 地圖框掀開 → 地圖放上 BOX-03 平台、三張底片逐片對位 → 會合符號浮現 → 鎖扣解除 → 親手按住掀開箱蓋 → 箱內半自由探索 → 與林以安交談（殘圖選做）→ 結案原型。
   - 素材全部沿用既有 BOX-01～05、FILM-01～03、印記、PHOTO、紀錄冊、信、報酬（加工副本轉 webp，只放在原型資料夾，不公開）。
   - 紀錄冊、照片背面、信文用 41 號已確認的正文；家族傳聞與林以安新台詞是「原型草稿」，待製作人定稿。
   - 底片上的內容由正式引擎即時計算（ProtoFacts／CASE），不寫死答案。 */
(function () {
  'use strict';
  const C = window.CASE, F = window.ProtoFacts, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const sfx = n => window.Sfx && Sfx.play(n), reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ART = 'art/', W = ms => new Promise(r => setTimeout(r, reduced() ? Math.min(ms, 60) : ms));
  // 量測（原圖 1400×1050）：BOX-01／02／04 凹槽中心與半徑；BOX-05 另一組
  const SOCK = { a: [[27.4, 69.0], [46.4, 69.0], [65.6, 69.0]], r: 15.6 }, SOCK5 = { a: [[31.2, 81.9], [48.0, 81.9], [64.8, 81.9]], r: 13.8 };
  const SEALS = [{ id: 'H', t: '歷史之印', d: '第一日' }, { id: 'L', t: '地景之印', d: '第三日' }, { id: 'C', t: '變遷之印', d: '第四日' }];
  const FILMS = [
    { id: 1, t: '歷史之片', d: '第一、二日', carry: '1966 年的名字與位置：工場叫「大林糖廠」；手繪圖上的三個記號，配準後在案件圖上的位置。', layer: 'hist' },
    { id: 2, t: '地景之片', d: '第三日', carry: `信上的距離：車站 ${F.L.rStation} m、鐵道 ${F.L.rRail} m 內，沿 1966 年舊路 ${F.L.walkMax} m 內走得到的地方。`, layer: 'land' },
    { id: 3, t: '變遷之片', d: '第四日', carry: '後來的改變：原本的建物超過三分之二變成空地的地塊。', layer: 'chg' },
  ];
  // 書頁（41 號 §4 正式內文；兩篇一個跨頁）
  const BOOK = [
    ['第一篇：平凡的日子', '一九六六年・春', '今天路過甘蔗田時，風把葉子吹得沙沙作響。', '遠遠就能聽見火車的聲音，爸爸說，聽久了，自然就知道差不多是什麼時候了。', '這些事情明明每天都在發生，我卻突然想把它們記下來。', '也許有一天，這些平凡的景色，會變成很珍貴的回憶。'],
    ['第二篇：我們的老地方', '', '小路旁有一座木棚，裡面放著一張長椅。', '爸爸和媽媽工作結束後，總會在那裡等我們。弟弟每次都跑得特別快，還沒走近就開始大喊。', '我們給它取了一個名字，叫作「會合棚」。', '其實也不是什麼特別的地方，只是有家人在等，就覺得特別安心。'],
    ['第三篇：一起回家的約定', '', '今天，我們在會合棚前拍了一張全家福。', '媽媽說，弟弟長得太快了，再過幾年恐怕就不肯牽著我們的手走路了。', '爸爸笑著說，不管以後大家去了哪裡，只要回到這裡，就還是一家人。', '於是我們約好了，不管多晚，都要等彼此一起回家。'],
    ['第四篇：逐漸改變的風景', '', '好久沒有走過那條路了。', '附近的房子變了，熟悉的道路也和記憶中不太一樣。', '大家漸漸有了自己的生活，能夠一起回家的日子，也不像以前那麼多了。', '我開始擔心，再過一些年，是不是連我們曾經等待彼此的地方，都會找不到了呢？'],
    ['第五篇：最後一次等待', '', '今天，我又來到了會合棚。', '長椅還在，大樹也還在，只是這一次，沒有人會沿著小路朝我走來。', '我坐了一會兒，看著夕陽慢慢落下。', '離開前，我請人替這座棚子拍了一張照片。不知道下一次回來，它還會不會在這裡。'],
    ['第六篇：留給未來的你', '', '我試著把記憶中的道路與地標畫下來，可是年紀越大，記得的事情也越模糊。', '如果有一天，你找到了這本紀錄冊，希望你能替我看看，那個地方現在變成了什麼模樣。', '不必為我重建那座棚子，也不必讓一切回到從前。', '只要還有人知道，我們曾經在那裡等待彼此，就已經足夠了。——林月琴'],
  ];
  const PHOTOS = [
    { id: 'PHOTO-01', t: '年輕時的林月琴', back: ['一九六六年', '今天又帶著紀錄冊來到這裡。', '想把每天看見的風景，都好好記下來。', '月琴'] },
    { id: 'PHOTO-02', t: '家族的約定', back: ['一九六六年', '難得一家人都在。', '說好了，不管多晚，都要在這裡等彼此一起回家。', '月琴'] },
    { id: 'PHOTO-03', t: '最後的會合棚', back: ['今天的夕陽，和以前一樣漂亮。', '不知道下一次回來，這裡還會不會是原來的模樣。', '月琴'] },
  ];
  const LETTER = ['給未來讀到這封信的家人：', '不知道你們讀到這封信的時候，大林已經變成了什麼模樣。', '以前，我們總是在一座小小的木棚裡等待彼此。那裡沒有什麼值錢的東西，只有一張長椅，還有每天等著一起回家的家人。', '那時候總覺得，這樣的日子會一直持續下去。後來才明白，原來最平凡的日子，也是最難得的。', '如果有一天，你們再也找不到那座棚子了，也不要難過。', '我留下這些照片、地圖和紀錄，不是希望你們永遠留在這裡，也不是希望你們讓一切恢復成從前的樣子。只是希望你們知道，我們曾經在這片土地上，好好地生活過。', '你們可以去任何想去的地方，過自己喜歡的生活。但無論走得多遠，都別忘了，我們曾經有過一個小小的約定。', '我們要一起回家。', '林月琴　留'];
  // 伏筆回收（原型草稿：家族傳聞 R1～R3 對上箱內物件）
  const RECALL = {
    book0: ['R1', '「聽得到火車的地方」——家裡流傳的這句話，原來寫在這裡。', '林以安：「媽媽記得的沒有錯……只是聽得到火車的地方，不只一處。」（原型草稿）'],
    book4: ['R2', '「那裡有一棵大樹」——外婆最後一次去的時候，樹還在。', '林以安：「我們一直以為，要先找到那棵樹。可是你們是用地圖找到的。」（原型草稿）'],
    letter: ['R3', '「舊工場那邊」——外婆那一代的說法，指的是當時的工場一帶，不是現在的廠區。', '林以安：「原來是我們把外婆的話，聽成了現在的地名。」（原型草稿）'],
  };

  // ---------- 狀態（不寫存檔） ----------
  let S; const fresh = () => ({ stage: 'seal', sock: [null, null, null], held: null, films: {}, active: null, read: {}, recall: {}, reward: false, hint: 0 });

  // ---------- 對話 ----------
  const FACE = { Normal: 'Alan_Normal', Thinking: 'Alan_Thinking', Surprised: 'Alan_Surprised', Curious: 'Alan_Curious' };
  function say(t, f = 'Normal', who = '小蘭') { $('#say').textContent = t; $('#who').textContent = who; $('#face').src = who === '小蘭' ? `../../../assets/art/characters/${FACE[f]}.webp` : who === '偵探' ? '../../../assets/art/characters/Detective_Normal.webp' : 'art/LIN.webp';
    $('#face').style.visibility = who === '林以安' && !LIN ? 'hidden' : 'visible'; const k = $('#talk'); k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); }
  let LIN = false; { const i = new Image(); i.onload = () => { LIN = true; }; i.src = 'art/LIN.webp'; }
  async function lines(arr) { for (const [who, t, f] of arr) { say(t, f || 'Normal', who); await waitClick(); } }
  const waitClick = () => new Promise(r => { const k = $('#talk'); k.classList.add('wait'); const h = () => { k.classList.remove('wait'); k.removeEventListener('click', h); r(); }; k.addEventListener('click', h); });

  // ---------- 木箱 ----------
  function boxHTML(img, extra = '') { return `<div class="box" id="box"><img class="b-img on" src="${ART}${img}.webp" alt="木箱" draggable="false"><img class="b-img next" alt="" draggable="false">${extra}</div>`; }
  function sockHTML(geo) { return S.sock.map((sd, i) => { const [x, y] = geo.a[i]; return `<button type="button" class="sock ${sd ? 'filled' : ''}" data-sock="${i}" style="left:${x}%;top:${y}%;width:${geo.r}%" aria-label="第 ${i + 1} 個凹槽${sd ? '：' + SEALS.find(s => s.id === sd).t : ''}">${sd ? `<img src="${ART}SEAL-${sd}.webp" alt="">` : ''}</button>`; }).join(''); }
  async function swap(img) { const n = $('#box .b-img.next'), o = $('#box .b-img.on'); n.src = ART + img + '.webp'; await new Promise(r => { if (n.complete) r(); else n.onload = r; }); n.classList.add('show'); await W(700); o.src = n.src; n.classList.remove('show'); }

  function render() {
    document.body.dataset.stage = S.stage; const st = $('#stage');
    if (S.stage === 'seal') {
      st.innerHTML = `<div class="scene">${boxHTML('BOX-01', sockHTML(SOCK))}</div><div class="tray"><p>三枚印記<small>點一枚，再點凹槽（也可以拖曳）；順序不限</small></p><div class="tray-row">${SEALS.filter(s => !S.sock.includes(s.id)).map(s => `<button type="button" class="seal ${S.held === s.id ? 'held' : ''}" data-seal="${s.id}"><img src="${ART}SEAL-${s.id}.webp" alt="" draggable="false"><b>${s.t}</b><small>${s.d}結算取得</small></button>`).join('')}</div></div>`;
      $$('[data-seal]').forEach(b => b.onclick = () => { S.held = S.held === b.dataset.seal ? null : b.dataset.seal; sfx('card'); render(); });
      $$('[data-sock]').forEach(b => b.onclick = () => putSeal(+b.dataset.sock)); drag('[data-seal]', 'seal', '[data-sock]', (id, t) => { S.held = id; putSeal(+t.dataset.sock); });
    }
    if (S.stage === 'frame') { st.innerHTML = `<div class="scene">${boxHTML('BOX-02', sockHTML(SOCK) + '<button type="button" class="hot-frame" id="hot-frame" aria-label="打開地圖框"></button>')}</div>`; $('#hot-frame').onclick = toPlatform; }
    if (S.stage === 'films') renderFilms();
    if (S.stage === 'unlock') { st.innerHTML = `<div class="scene">${boxHTML('BOX-04', sockHTML(SOCK) + '<button type="button" class="hot-lid" id="hot-lid" aria-label="按住，掀開箱蓋"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/></svg><span>按住掀開</span></button>')}</div>`; holdLid(); }
    if (S.stage === 'inside' || S.stage === 'after') renderInside();
  }
  async function putSeal(i) {
    if (!S.held) return say('先從下面拿起一枚印記。', 'Normal'); if (S.sock[i]) return say('這一格已經放了。', 'Normal');
    S.sock[i] = S.held; const t = SEALS.find(s => s.id === S.held).t; S.held = null; sfx('place'); render(); const k = $(`[data-sock="${i}"]`); k.classList.add('in'); await W(380); sfx('stamp');
    const n = S.sock.filter(Boolean).length; if (n < 3) return say(`${t}，嵌進去了。還有 ${3 - n} 枚。`, 'Curious');
    say('三枚都到齊了……', 'Surprised'); $$('.sock').forEach(s => s.classList.add('glow')); await W(1200); sfx('drawer');
    S.stage = 'frame'; render(); const nb = $('#box .b-img.on'); nb.src = ART + 'BOX-01.webp'; await swap('BOX-02');
    await lines([['小蘭', '喀——上面的地圖框彈開了！主箱蓋還鎖著。', 'Surprised'], ['偵探', '把調查地圖放上去。三張底片，應該就是對位用的。', 'Thinking']]); say('點地圖框，靠近一點看。', 'Curious');
  }

  // ---------- BOX-03：地圖＋三張底片對位 ----------
  const FX0 = 32.7, FY0 = 48.9, FW = 35.4, FH = 35.3;   // 平台上放地圖的位置（BOX-03 1400×934 量測）
  function toPlatform() { sfx('paper'); S.stage = 'films'; render(); say('先把你畫的地圖放上平台。三張底片各自記著一種證據；看看每一張帶著什麼，再一片一片疊上去對準。', 'Curious'); }
  // 底片視窗：只取候選與車站一帶（比整張案件圖放大約 1.5 倍；400 m 環域超出部分由底片框裁切）
  const VIEW = [-60, -110, 360, 230];
  const fx = ([wx, wy]) => { const [ex0, ey0, ex1, ey1] = VIEW, s = Math.min(780 / (ex1 - ex0), 460 / (ey1 - ey0)); return [60 + (780 - (ex1 - ex0) * s) / 2 + (wx - ex0) * s, 70 + (460 - (ey1 - ey0) * s) / 2 + (ey1 - wy) * s, s]; };
  function filmSVG(layer) {
    const [sx, sy, s] = fx(C.station), P = p => fx(p).slice(0, 2).join(','), out = [];
    if (layer === 'map') { out.push(`<polyline points="${C.railRef.map(P).join(' ')}" stroke="#5a4a3a" stroke-width="6" fill="none"/>`); C.network.edges.filter(e => e.from <= 1966 && (e.to == null || e.to > 1966) && e.id !== 'e7').forEach(e => out.push(`<line x1="${P(C.network.nodes[e.a]).split(',')[0]}" y1="${P(C.network.nodes[e.a]).split(',')[1]}" x2="${P(C.network.nodes[e.b]).split(',')[0]}" y2="${P(C.network.nodes[e.b]).split(',')[1]}" stroke="#a08a6a" stroke-width="3"/>`));
      out.push(`<rect x="${sx - 8}" y="${sy - 8}" width="16" height="16" fill="#3a2a20"/>`); C.sites.forEach(t => { const [a, b] = fx(t.ref); out.push(`<circle cx="${a}" cy="${b}" r="11" fill="none" stroke="#a5281c" stroke-width="3"/><text x="${a + 14}" y="${b + 24}" font-size="34" font-weight="700" fill="#a5281c">${t.id}</text>`); }); }
    if (layer === 'hist') { out.push(`<text x="${sx + 14}" y="${sy - 14}" font-size="26" fill="#6a3a12">1966・大林糖廠</text>`); C.sites.forEach(t => { const [a, b] = fx(t.ref); out.push(`<circle cx="${a}" cy="${b}" r="20" fill="rgba(140,90,30,.28)" stroke="#8a5a1a" stroke-width="2" stroke-dasharray="5 4"/>`); }); }
    if (layer === 'land') { out.push(`<circle cx="${sx}" cy="${sy}" r="${F.L.rStation * s}" fill="rgba(60,120,180,.16)" stroke="#2f6f9f" stroke-width="2" stroke-dasharray="8 6"/>`); const [r0, r1] = C.railRef;
      out.push(`<polygon points="${[[r0[0], F.L.rRail], [r1[0], F.L.rRail], [r1[0], -F.L.rRail], [r0[0], -F.L.rRail]].map(P).join(' ')}" fill="rgba(60,120,180,.16)" stroke="#2f6f9f" stroke-width="1.5"/>`);
      F.walk.filter(w => w.reachable && w.length <= F.L.walkMax).forEach(w => { const [a, b] = fx(C.sites.find(t => t.id === w.id).ref); out.push(`<circle cx="${a}" cy="${b}" r="26" fill="none" stroke="#2f6f9f" stroke-width="4"/>`); }); }
    if (layer === 'chg') ['A', 'B'].forEach(z => { const o = C.zones[z].origin, r = F.ratio(z), [a, b] = fx([o[0], o[1] + 100]); out.push(`<rect x="${a}" y="${b}" width="${100 * s}" height="${100 * s}" fill="${r > F.L.num / F.L.den ? 'rgba(165,40,28,.40)' : 'rgba(120,120,120,.22)'}" stroke="#7a1a10" stroke-width="2"/><text x="${a + 4}" y="${b - 6}" font-size="24" font-weight="700" fill="#7a1a10">${F.pct(r)}</text>`); });
    return `<svg viewBox="0 0 900 600" class="fsvg" aria-hidden="true">${out.join('')}</svg>`;
  }
  function renderFilms() {
    const st = $('#stage'), placed = FILMS.filter(f => S.films[f.id]);
    st.innerHTML = `<div class="scene plat"><div class="box b3"><img class="b-img on" src="${ART}BOX-03.webp" alt="地圖框平台" draggable="false">
      <div class="pmap" id="pmap" style="left:${FX0}%;top:${FY0}%;width:${FW}%;height:${FH}%"><div class="mapcard">${filmSVG('map')}</div>
        ${placed.map(f => { const o = S.films[f.id]; return `<div class="film ${o.ok ? 'ok' : ''} ${S.active === f.id ? 'act' : ''}" data-film="${f.id}" style="transform:translate(${o.dx}%,${o.dy}%) rotate(${o.rot}deg)"><img src="${ART}FILM-0${f.id}.webp" alt="" draggable="false">${filmSVG(f.layer)}</div>`; }).join('')}
        ${[[16, 15], [90, 15], [10, 84], [90, 84]].map(([x, y]) => `<i class="reg" style="left:${x}%;top:${y}%"></i>`).join('')}<div class="sym" id="sym"></div></div></div></div>
      <div class="tray"><p>三張底片<small>點一張看它帶著什麼，再放上平台；拖曳或用方向鍵對準四角的十字</small></p><div class="tray-row">${FILMS.filter(f => !S.films[f.id]).map(f => `<button type="button" class="filmcard ${S.held === f.id ? 'held' : ''}" data-fcard="${f.id}"><img src="${ART}FILM-0${f.id}.webp" alt="" draggable="false"><b>${f.t}</b><small>${f.d}</small></button>`).join('')}</div>
      ${S.active && !S.films[S.active].ok ? `<div class="nudge"><span>微調「${FILMS[S.active - 1].t}」：</span>${[['←', -1, 0], ['↑', 0, -1], ['↓', 0, 1], ['→', 1, 0], ['⟲', 'r', -1], ['⟳', 'r', 1]].map(([t, a, b]) => `<button type="button" data-nudge="${a},${b}">${t}</button>`).join('')}<button type="button" class="auto" id="b-auto">對位（自動貼齊）</button></div>` : ''}</div>`;
    $$('[data-fcard]').forEach(b => b.onclick = () => pickFilm(+b.dataset.fcard));
    $('#pmap').onclick = () => { if (S.held) placeFilm(S.held); };   // 已有底片蓋住平台時，點底片也算放到平台
    $$('.film').forEach(el => { el.onclick = e => { if (S.held) return; e.stopPropagation(); S.active = +el.dataset.film; renderFilms(); }; filmDrag(el); });
    $$('[data-nudge]').forEach(b => b.onclick = () => { const [a, c] = b.dataset.nudge.split(','); nudge(a === 'r' ? 0 : +a, a === 'r' ? 0 : +c, a === 'r' ? +c : 0); });
    const ba = $('#b-auto'); if (ba) ba.onclick = () => { const o = S.films[S.active]; o.dx = o.dy = o.rot = 0; check(S.active, true); };
    drag('[data-fcard]', 'fcard', '#pmap', id => { S.held = +id; placeFilm(+id); });
  }
  function pickFilm(id) { const f = FILMS[id - 1]; S.held = S.held === id ? null : id; sfx('card'); renderFilms(); if (S.held) say(`${f.t}（${f.d}）：${f.carry}——放上平台吧。`, 'Curious'); }
  function placeFilm(id) { if (S.films[id]) return; const r = n => Math.round((Math.random() - .5) * n * 10) / 10; S.films[id] = { dx: r(14) || 5, dy: r(14) || -4, rot: r(8) || 3, ok: false }; S.active = id; S.held = null; sfx('place'); renderFilms(); say('有點歪。對準四個角的十字——靠近時會自己貼齊。', 'Thinking'); }
  function nudge(dx, dy, dr) { const o = S.films[S.active]; if (!o || o.ok) return; o.dx += dx; o.dy += dy; o.rot += dr; sfx('card'); check(S.active); }
  function check(id, forced) { const o = S.films[id]; if (Math.abs(o.dx) <= 1.5 && Math.abs(o.dy) <= 1.5 && Math.abs(o.rot) <= 1) { o.dx = o.dy = o.rot = 0; o.ok = true; sfx('place'); S.active = null; renderFilms(); afterAlign(id, forced); } else renderFilms(); }
  async function afterAlign(id) {
    const f = FILMS[id - 1], n = FILMS.filter(q => S.films[q.id] && S.films[q.id].ok).length;
    if (n < 3) return say(`${f.t}對準了。${['', '還有兩張。', '還有一張。'][n]}`, 'Normal');
    // 三張都對準：程式計算哪個候選三層都成立（與推理板同一套引擎結果）
    const all = F.ids.filter(z => !F.COND.dist.fail(z) && !F.COND.walk.fail(z) && F.COND.change.measured(z) && !F.COND.change.fail(z));
    await W(400); say('三張底片疊在一起了……', 'Surprised'); await W(900);
    const [a, b] = fx(C.sites.find(t => t.id === all[0]).ref), sym = $('#sym'); sym.style.left = a / 9 + '%'; sym.style.top = b / 6 + '%'; sym.innerHTML = '<img src="art/SYM-B1.svg" alt="會合符號">'; sym.classList.add('rise'); sfx('item');
    await W(1400); await lines([['小蘭', `只有一個地方，三張底片都說「是」——${all[0]}。會合的符號浮出來了！`, 'Surprised'], ['偵探', '名字、距離、後來的變化，三條線索疊在同一點上。', 'Thinking']]);
    S.stage = 'unlock'; render(); await swap('BOX-04'); sfx('stamp'); say('喀噠——中央的鎖扣解開了。這一次，要你親手打開。按住箱蓋。', 'Curious');
  }
  function filmDrag(el) { el.onpointerdown = e => { const id = +el.dataset.film, o = S.films[id]; if (o.ok || S.held) return; e.preventDefault(); S.active = id; const pm = $('#pmap').getBoundingClientRect(), sx = e.clientX, sy = e.clientY, ox = o.dx, oy = o.dy; el.setPointerCapture(e.pointerId);
    el.onpointermove = ev => { o.dx = ox + (ev.clientX - sx) / pm.width * 100; o.dy = oy + (ev.clientY - sy) / pm.height * 100; el.style.transform = `translate(${o.dx}%,${o.dy}%) rotate(${o.rot}deg)`; };
    el.onpointerup = () => { el.onpointermove = null; if (Math.abs(o.dx) <= 3 && Math.abs(o.dy) <= 3) { o.dx = o.dy = 0; } if (Math.abs(o.rot) > 1) { renderFilms(); return say('位置對了，但還有點斜——用 ⟲ ⟳ 轉正。', 'Thinking'); } check(id); }; }; }

  // ---------- 親手掀開：按住 1.2 秒（鍵盤：按住空白鍵／Enter；也可以連點三下代替） ----------
  function holdLid() { const b = $('#hot-lid'); let t0 = 0, raf = 0, taps = 0; const ring = b.querySelector('circle');
    const step = () => { const p = Math.min(1, (performance.now() - t0) / 1200); ring.style.strokeDashoffset = 277 * (1 - p); if (p >= 1) return openLid(); raf = requestAnimationFrame(step); };
    const down = e => { if (e.type === 'keydown' && !/^( |Enter)$/.test(e.key)) return; if (t0) return; t0 = performance.now(); b.classList.add('hold'); raf = requestAnimationFrame(step); };
    const up = () => { if (!t0) return; cancelAnimationFrame(raf); if (performance.now() - t0 < 1200) { ring.style.strokeDashoffset = 277; b.classList.remove('hold'); taps++; if (taps >= 3) return openLid(); say('再按久一點……（不方便按住的話，連點三下也可以）', 'Curious'); } t0 = 0; };
    b.addEventListener('pointerdown', down); b.addEventListener('keydown', down); ['pointerup', 'pointerleave', 'keyup'].forEach(k => b.addEventListener(k, up)); }
  let opened = false;
  async function openLid() { if (opened) return; opened = true; sfx('drawer'); await swap('BOX-05'); S.stage = 'inside'; render(); $('#stage').classList.add('burst'); setTimeout(() => $('#stage').classList.remove('burst'), 1200);
    await lines([['小蘭', '打開了！讓我看看裡面到底藏著什麼！', 'Surprised'], ['小蘭', '咦？一本紀錄冊、幾張照片……還有一封信？', 'Curious'], ['偵探', '看來，這個寶箱收藏的東西，比我們想像的還要特別。', 'Thinking']]);
    say('點箱子裡的東西，一件一件看。順序隨你。', 'Normal'); }

  // ---------- 箱內半自由探索 ----------
  const ITEMS = [
    { k: 'book', img: 'BOOK', t: '家族紀錄冊', pos: [30, 50, 22], main: true },
    { k: 'PHOTO-01', img: 'PHOTO-01', t: '照片：年輕時的林月琴', pos: [52, 49, 13], main: true },
    { k: 'PHOTO-02', img: 'PHOTO-02', t: '照片：家族的約定', pos: [60, 55, 13], main: true },
    { k: 'PHOTO-03', img: 'PHOTO-03', t: '照片：最後的會合棚', pos: [47, 58, 13], main: true },
    { k: 'letter', img: 'LETTER', t: '留給家人的信', pos: [67, 46, 13], main: true },
    { k: 'reward', img: 'REWARD', t: '委託報酬', pos: [36, 62, 13] },
  ];
  function renderInside() {
    const st = $('#stage'), done = ITEMS.filter(i => i.main).every(i => S.read[i.k]);
    st.innerHTML = `<div class="scene">${boxHTML('BOX-05', sockHTML(SOCK5) + ITEMS.map(i => `<button type="button" class="item ${S.read[i.k] ? 'seen' : ''} ${i.k === 'reward' && S.reward ? 'taken' : ''}" data-item="${i.k}" style="left:${i.pos[0]}%;top:${i.pos[1]}%;width:${i.pos[2]}%" aria-label="${i.t}"><img src="${ART}${i.img}.webp" alt="" draggable="false"></button>`).join(''))}</div>
      <div class="tray inside"><p>箱子裡的東西<small>${ITEMS.filter(i => i.main && S.read[i.k]).length}／5 件已看過${S.reward ? '・報酬已收下' : ''}</small></p><div class="recalls">${Object.entries(S.recall).map(([k]) => `<span class="rc">${RECALL[k][0]} 回收：${RECALL[k][1]}</span>`).join('')}</div>
      ${done ? `<button type="button" class="lin-btn" id="b-lin">和林以安說話</button>` : ''}${S.stage === 'after' ? `<a class="lin-btn go" href="../closure/index.html">結案（進入結案原型）</a>` : ''}</div>`;
    $$('[data-item]').forEach(b => b.onclick = () => openItem(b.dataset.item)); const bl = $('#b-lin'); if (bl) bl.onclick = talkLin;
  }
  const modal = (html, cls = '') => { const m = $('#modal'); m.hidden = false; m.className = 'fn-modal ' + cls; m.innerHTML = `<div class="mbox">${html}<button type="button" class="m-close" id="m-close">放回</button></div>`; $('#m-close').onclick = () => { m.hidden = true; renderInside(); }; sfx('paper'); };
  const FIRST = { book: '是外婆的紀錄冊……字好工整。', 'PHOTO-01': '這是年輕時的林月琴？笑得好開心。', 'PHOTO-02': '全家福——背後就是會合棚吧。', 'PHOTO-03': '只有棚子和夕陽。這是最後一次了吧……', letter: '這封信，是寫給「未來的家人」的。', reward: '這是林以安準備的？' };
  function openItem(k) {
    if (!S.read[k] && FIRST[k]) say(FIRST[k], 'Curious'); S.read[k] = true;
    if (k === 'book') { let pg = 0; const draw = () => { const L = BOOK[pg * 2], R = BOOK[pg * 2 + 1], side = p => `<div class="pg-t"><h4>${p[0]}</h4>${p[1] ? `<small>${p[1]}</small>` : ''}${p.slice(2).map(t => `<p>${t}</p>`).join('')}</div>`;
        $('#modal .bk').innerHTML = `<img src="${ART}BOOK-OPEN.webp" alt=""><div class="pg l">${side(L)}</div><div class="pg r">${side(R)}</div>`; $('#bk-n').textContent = `${pg + 1}／3`;
        if (pg === 0) recall('book0'); if (pg === 2) recall('book4'); };
      modal(`<div class="bk"></div><div class="bk-nav"><button type="button" id="bk-p">← 上一頁</button><span id="bk-n"></span><button type="button" id="bk-x">下一頁 →</button></div>`, 'm-book');
      $('#bk-p').onclick = () => { if (pg > 0) { pg--; sfx('paper'); draw(); } }; $('#bk-x').onclick = () => { if (pg < 2) { pg++; sfx('paper'); draw(); } }; draw(); return; }
    if (k.startsWith('PHOTO')) { const p = PHOTOS.find(q => q.id === k); modal(`<div class="ph" id="ph"><div class="ph-in"><img class="front" src="${ART}${k}.webp" alt="${p.t}"><div class="back"><img src="${ART}PHOTO-04.webp" alt=""><div class="bt">${p.back.map(t => `<p>${t}</p>`).join('')}</div></div></div></div><p class="ph-tip">點照片翻面</p>`, 'm-photo');
      $('#ph').onclick = () => { $('#ph').classList.toggle('flip'); sfx('card'); }; return; }
    if (k === 'letter') { modal(`<div class="lt"><img src="${ART}LETTER.webp" alt=""><div class="lt-t">${LETTER.map(t => `<p>${t}</p>`).join('')}</div></div>`, 'm-letter'); recall('letter'); return; }
    if (k === 'reward') { modal(`<div class="rw"><img src="${ART}REWARD.webp" alt=""><div class="rw-t"><h4>委託報酬</h4><p>謝謝黃昏事務所，替我們家找回了這份無法用金錢衡量的財富。</p><p>這是你們應得的報酬，請務必收下。</p><p>——林以安</p></div></div>${S.reward ? '<p class="ph-tip">已收下</p>' : '<button type="button" class="take" id="b-take">收下</button>'}`, 'm-reward');
      const t = $('#b-take'); if (t) t.onclick = () => { S.reward = true; sfx('item'); t.outerHTML = '<p class="ph-tip">收下了。（不設金額、不重複發放）</p>'; }; }
  }
  function recall(k) { if (S.recall[k]) return; S.recall[k] = true; say(RECALL[k][2].replace(/^林以安：/, ''), 'Normal', '林以安');
    // 閱讀視窗開著時對話框在底下看不到：把林以安這句同時放進視窗裡（家族傳聞回收；原型草稿）
    const mb = $('#modal:not([hidden]) .mbox'); if (mb) { mb.querySelectorAll('.m-recall').forEach(n => n.remove()); } if (mb) mb.insertAdjacentHTML('beforeend', `<div class="m-recall"><b>${RECALL[k][0]}・家族傳聞</b>${RECALL[k][1]}<br><span>${RECALL[k][2]}</span></div>`); }
  async function talkLin() {
    $('#b-lin').disabled = true;
    await lines([['林以安', '所以……你們真的找到外婆記憶中的那個地方了？'], ['偵探', '我們比對了不同年代的地圖、文獻，以及周圍的地景變化。'], ['偵探', '雖然會合棚已經不在了，但現有的證據，讓我們得以找回它曾經所在的地方。'],
      ['林以安', '手繪圖上，A 那一帶畫得特別偏……我原本以為，是外婆記錯了。（原型草稿）'], ['偵探', '偏差是量得到的。可是為什麼偏，地圖回答不了。（原型草稿）'],
      ['林以安', '……「只是有家人在等，就覺得特別安心」。原來那裡，對她來說本來就比較大。（原型草稿：這是人物的理解，不是地理證據）'], ['林以安', '小時候，外婆總是跟我說，她最喜歡的時候，就是一家人一起回家的路上。'], ['林以安', '那時候的我，還不明白為什麼。']]);
    if ($('#opt-scrap').checked) await scrap(); S.stage = 'after'; try { localStorage.setItem('dalin2-proto-finale', JSON.stringify({ scrap: $('#opt-scrap').checked, reward: S.reward, recall: Object.keys(S.recall) })); } catch (e) { /* 無痕模式 */ } renderInside(); say('接下來是結尾漫畫與結案。（原型：按「結案」進入結案原型）', 'Normal');
  }
  // 殘圖拼合（選做；只給做過第二日暗格的玩家）：紀錄冊最後一頁夾著另一半
  async function scrap() {
    modal(`<div class="scrap"><p>紀錄冊封底，夾著半張舊地圖。和第二日暗格找到的那半張，邊緣好像對得上。</p><div class="sc-row"><div class="half l" id="half-l" tabindex="0" role="button" aria-label="暗格的殘圖：點一下拼起來"><img src="../../art/props/PR-05A.webp" alt=""><small>第二日暗格的殘圖（PR-05A）</small></div><div class="half r" id="half-r"><img src="../../art/props/PR-05A.webp" alt=""><small>紀錄冊裡的另一半（暫代：鏡像灰階，美術待生成）</small></div></div><p class="sc-tip">點左邊那半張，拼起來</p></div>`, 'm-scrap'); $('#m-close').hidden = true;   // 拼合前不提供「放回」，避免流程卡住
    await new Promise(r => { const l = $('#half-l'); const join = () => { l.classList.add('joined'); sfx('place'); setTimeout(r, 700); }; l.onclick = join; l.onkeydown = e => { if (e.key === 'Enter') join(); }; });
    $('#modal .scrap').insertAdjacentHTML('beforeend', '<div class="compass"><img src="../../art/props/PR-05B.webp" alt="">背面的羅盤符號，指向 A（原型草稿：只是情感上的確認，不是新的位置證據）</div>');
    document.body.classList.add('talk-top'); await lines([['林以安', '這是……外婆自己畫的指引？原來她一直想讓人找到那裡。（原型草稿）'], ['小蘭', '兩半拼起來，剛好是一張完整的會合棚地圖！', 'Surprised']]); document.body.classList.remove('talk-top'); $('#modal').hidden = true;
  }

  // ---------- 拖曳（印記→凹槽、底片卡→平台）；點選也能完成同一件事 ----------
  function drag(src, key, target, done) { $$(src).forEach(el => { el.onpointerdown = e => { if (e.button > 0) return; e.preventDefault(); const sx = e.clientX, sy = e.clientY; let g = null;
    const mv = ev => { if (!g && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return; if (!g) { g = el.cloneNode(true); g.className += ' dragghost'; document.body.appendChild(g); } g.style.transform = `translate(${ev.clientX - 50}px,${ev.clientY - 50}px)`; };
    const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (!g) return; g.remove(); const t = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.matches && n.matches(target)); if (t) done(el.dataset[key], t); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); }; }); }

  const HINTS = { seal: ['三枚印記，對應木箱正面三個凹槽。', '點一枚印記，再點任何一個空凹槽。順序不限。', '把三枚都嵌進去，看看會發生什麼。'], frame: ['上面的地圖框彈開了。', '點一下地圖框，靠近看。', '地圖框裡的平台，是放調查地圖的地方。'],
    films: ['三張底片，各記著一種證據。', '點一張底片，看它帶著什麼，再點平台放上去。', '對準四個角的十字：拖曳、方向鍵，或按「對位」都可以。'], unlock: ['鎖扣解開了。', '按住箱蓋中央的圓圈。', '不方便按住的話，連點三下也可以。'], inside: ['箱子裡的東西，順序隨你看。', '紀錄冊可以翻頁，照片可以翻面。', '紀錄冊、三張照片和信都看過，就能和林以安說話。'], after: ['都看完了。', '可以再讀一次任何東西。', '準備好了就按「結案」。'] };
  $('#b-hint').onclick = () => { const h = HINTS[S.stage] || ['']; say(h[Math.min(S.hint, h.length - 1)], 'Thinking'); S.hint = (S.hint + 1) % 3; };
  $('#b-restart').onclick = () => { opened = false; S = fresh(); render(); say('三枚印記都在手上。把它們嵌進木箱正面的凹槽吧。', 'Curious'); };
  document.addEventListener('keydown', e => { if (S.stage === 'films' && S.active && /^Arrow/.test(e.key)) { e.preventDefault(); nudge(e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, 0); } });
  if (window.Sfx) { $('#snd').innerHTML = Sfx.control({ text: true }); Sfx.wire($('#snd')); }
  window.__fn = { get S() { return S; }, render };
  S = fresh(); const q = new URLSearchParams(location.search).get('at'); if (q === 'inside') { S.sock = ['H', 'L', 'C']; S.stage = 'inside'; opened = true; } render();
  say(q === 'inside' ? '（原型捷徑：直接從箱內開始）' : '三枚印記都在手上。把它們嵌進木箱正面的凹槽吧。', 'Curious');
})();
