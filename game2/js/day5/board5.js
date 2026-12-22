/* 黃昏事務所 2.0｜第五日最終推理板 C＋（UR-031 ①；E17「推理草稿」）
   方向：C 案件重建＋A 先寫直覺、最後對照＋B 的紅線。不是固定步驟的配對題：
   - 玩家自由整理：證據可以釘在任一張便條、放進「參考角」、取下、換掉；紅線、粉筆 ✕、圈結論順序不限。
   - 只有「提出推理」時才整體檢查；錯誤一次只說一個，而且說出具體原因（卡上的數字、條件、哪一條線）。
   - 可以撤回上一步、整面擦掉重來；不扣分、不限時；提示三級，不說出答案。
   資料：全部讀玩家自己的存檔（E08 距離圈、E09 路網、第四日結案快照的土地變遷比例、E05 手繪偏差），本檔不寫死任何答案、幾何或門檻。
   判定條件沿用信與紀錄的原始門檻（C.letter：車站／鐵道距離、步行上限、三分之二），結論必須是唯一站得住的地點，且與第四日結案一致。
   介面：G2Board5.facts(S) 算出卡片與條件；G2Board5.mount(el, ctx) 畫出黑板。遊戲（day5.js）與試玩頁（proto/board/cplus.html）共用。 */
(function (root) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const m = x => Math.round(x) + ' m', pct = x => (x * 100).toFixed(0) + '%';

  // ---------- 案件事實（只讀存檔） ----------
  function facts(s) {
    const C = root.CASE, EV = root.G2Evidence, L = C.letter, R = s.evidence.results;
    const okEv = k => EV.status(s, k) === '有效';
    const need = ['E05', 'E08', 'E09'].filter(k => !okEv(k));
    if (need.length) return { ok: false, why: `還缺有效的證據：${need.join('、')}` };
    if (EV.closureStatus(s) !== '有效') return { ok: false, why: '第四日的結案紀錄需要重新確認' };
    const b8 = R.E08.result.detail, w9 = R.E09.result.detail, z = s.closure.zones || {}, off = R.E05.result.offsets || [];
    const ids = b8.map(x => x.id);
    const ratio = id => (z[id] ? z[id].ratio : null), TH = L.num / L.den;
    const COND = {
      dist: { card: 'E08', measured: id => !!b8.find(x => x.id === id), fail: id => { const x = b8.find(y => y.id === id); return !!x && !x.pass; } },
      walk: { card: 'E09', measured: id => !!w9.find(x => x.id === id), fail: id => { const x = w9.find(y => y.id === id); return !!x && !x.pass; } },
      change: { card: 'E13', measured: id => ratio(id) !== null, fail: id => ratio(id) !== null && ratio(id) <= TH + 1e-9 },
    };
    const NOTES = [
      { id: 'dist', from: '信上第三句', say: `「離車站 ${L.rStation} 公尺內，離鐵道 ${L.rRail} 公尺內」`, rule: `車站 ${L.rStation} m 內，而且鐵道 ${L.rRail} m 內`, kind: '直線離車站、鐵道多遠' },
      { id: 'walk', from: '信上第三句', say: `「沿舊路走不過 ${L.walkMax} 公尺」`, rule: `${L.year} 年的舊路走得到，${L.walkMax} m 內`, kind: '沿著舊路走多遠' },
      { id: 'change', from: '黃阿姨《拆除整地紀錄》', say: '「原本的房子，大半都拆成了空地」', rule: `原本的建物用地，超過 ${L.num}／${L.den} 變成空地`, kind: '房子後來變成什麼' },
    ];
    const worst = off.slice().sort((a, b) => b.offset - a.offset)[0];
    const CARDS = {
      E08: { t: '距離圈', tool: 'T06', src: '第三日・等距銅規', kind: NOTES[0].kind, rows: b8.map(x => [x.id, `離車站 ${m(x.dStation)}・離鐵道 ${m(x.dRail)}`]) },
      E09: { t: `${L.year} 年路網`, tool: 'T07', src: '第三日・路網紡線', kind: NOTES[1].kind, rows: w9.map(x => [x.id, x.reachable ? `沿舊路 ${m(x.length)}` : '路斷了，走不到']) },
      E13: { t: '土地變遷', tool: 'T08', src: '第四日・時光燈箱', kind: NOTES[2].kind, rows: ids.map(id => [id, ratio(id) === null ? '沒有量（第三日已篩掉）' : `原本的建物 ${pct(ratio(id))} 變成空地`]) },
      E05: { t: '手繪圖的偏差', tool: 'T04', src: '第二日・配準', kind: '她畫得準不準', rows: off.map(o => [o.id, `記號偏了 ${o.offset.toFixed(1)} m`]),
        trap: '這張量的是「她畫得準不準」。偏得多，可能是印象深，也可能只是記不清——它讓我們注意到那一帶，但證明不了會合棚在哪裡。' },
      E06: { t: '候選圖釘', tool: 'T04', src: '第二日・記憶圖釘', kind: '有哪些地方要查', rows: [['', `手繪圖上的記號：${ids.join('、')}`]],
        trap: '候選圖釘只告訴我們「有哪些地方要查」。每一處都是她畫下的記號，光靠它分不出是哪一個。' },
      R1: { t: '「聽得到火車的地方」', tool: null, src: '林以安・家裡流傳的話', kind: '家人的記憶', rows: [['', '外婆常講：「在聽得到火車的地方等。」']],
        trap: '家裡的話提醒我們去量離鐵道多遠，可是它本身不是量出來的結果。聽得到火車的地方，不只一處。' },
      R2: { t: '「那裡有一棵大樹」', tool: null, src: '林以安・相簿', kind: '家人的記憶', rows: [['', '全家福的背後有一棵大樹。']],
        trap: '樹會長大，也會被砍掉；照片沒有座標。它能讓人想起那裡，但不能用來定位。' },
      R3: { t: '「舊工場那邊」', tool: null, src: '林以安・家裡流傳的話', kind: '家人的記憶', rows: [['', '舅舅他們一直往現在的工廠區找。']],
        trap: '地名會跟著年代改（第一日）。這句話說的是外婆那時候的叫法，不能直接對到今天的地圖上。' },
    };
    const survivors = ids.filter(id => !Object.values(COND).some(c => c.measured(id) && c.fail(id)));
    return { ok: true, ids, L, NOTES, CARDS, COND, survivors, place: s.closure.place, solved: s.closure.ending === 'solved', worst: worst ? worst.id : null };
  }
  const FRESH = () => ({ v: 1, hunch: null, pins: {}, loose: [], lines: [], chalk: [], circle: null, sort: {}, stage: 'board', tries: 0 });

  // ---------- 檢查（提出推理與提示共用：一次回報最先遇到的一個問題） ----------
  function issue(F, st) {
    const N = id => F.NOTES.find(n => n.id === id), row = (card, id) => { const r = F.CARDS[card].rows.find(x => x[0] === id); return r ? r[1] : ''; };
    for (const l of st.lines) {
      const card = st.pins[l.q];
      if (!card) return { k: 'orphan', l, q: l.q, id: l.id };
      const c = F.COND[l.q];
      if (!c.measured(l.id)) return { k: 'nodata', l, q: l.q, id: l.id, card };
      if (!c.fail(l.id)) return { k: 'wrongline', l, q: l.q, id: l.id, card, row: row(card, l.id), rule: N(l.q).rule };
    }
    const lined = id => st.lines.some(l => l.id === id);
    const ch = st.chalk.find(id => !lined(id)); if (ch) return { k: 'chalk', id: ch };
    if (st.circle && lined(st.circle)) return { k: 'contra', id: st.circle, q: st.lines.find(l => l.id === st.circle).q };
    const empty = F.NOTES.find(n => !st.pins[n.id]); if (empty) return { k: 'nopin', q: empty.id };
    if (st.circle) { const f = F.NOTES.find(n => F.COND[n.id].measured(st.circle) && F.COND[n.id].fail(st.circle)); if (f) return { k: 'circfail', id: st.circle, q: f.id, card: st.pins[f.id], row: row(st.pins[f.id], st.circle), rule: f.rule }; }
    const stand = F.ids.filter(id => id !== st.circle && !lined(id));
    if (!st.circle) return stand.length > 1 ? { k: 'standing', id: stand.find(id => !F.survivors.includes(id)) || stand[0], many: true } : { k: 'nocircle' };
    if (stand.length) return { k: 'standing', id: stand[0] };
    if (!F.solved || F.survivors.length !== 1) return { k: 'unsolved' };
    if (st.circle !== F.place) return { k: 'mismatch' };
    return null;
  }
  /** 提出推理時的說明（具體原因） */
  function why(F, i) {
    const N = id => F.NOTES.find(n => n.id === id), T = k => F.CARDS[k].t;
    switch (i.k) {
      case 'orphan': return `從「${N(i.q).say}」拉到 ${i.id} 的紅線，便條上已經沒有證據了。沒有證據撐著的線，排除不了地點。`;
      case 'nodata': return `「${T(i.card)}」沒有量 ${i.id}——卡上 ${i.id} 那一列是空的。沒有量過，就不能用它排除 ${i.id}。`;
      case 'wrongline': return `看「${T(i.card)}」上 ${i.id} 那一列：「${i.row}」。便條的條件是「${i.rule}」——${i.id} 其實過關了，這條紅線站不住。`;
      case 'chalk': return `${i.id} 上有粉筆 ✕，可是沒有任何一條證據的紅線連到它。粉筆只是記號；要排除一個地點，得有證據。`;
      case 'contra': return `你圈了 ${i.id}，可是黑板上有一條紅線把 ${i.id} 排除了（「${N(i.q).say}」那一條）。兩個說法不能同時成立。`;
      case 'nopin': return `「${N(i.q).say}」這張便條還空著。信上的每一個條件，都要有一張證據回答，結論才算被它檢查過。`;
      case 'circfail': return `看「${T(i.card)}」上 ${i.id} 那一列：「${i.row}」。它不符合「${i.rule}」——圈起來的地方，每一條都要過關。`;
      case 'standing': return i.many ? `還沒有圈結論。而且 ${i.id} 還沒有被任何證據排除——為什麼不是 ${i.id}？` : `為什麼不是 ${i.id}？黑板上還沒有證據排除它。`;
      case 'nocircle': return '證據都整理好了。還站得住的那一處，把它圈起來吧。';
      case 'unsolved': return '每一條線都站得住，可是證據還指不出唯一的地點。第四日的結案紀錄要再看一次。';
      case 'mismatch': return '黑板上的推理，和第四日的結案紀錄對不上。先回黃昏手帖看看第四日的結論。';
    }
    return '';
  }
  /** 三級提示：越後面越具體，但不說出答案 */
  function hints(F, i) {
    const N = id => F.NOTES.find(n => n.id === id), T = k => F.CARDS[k] && F.CARDS[k].t;
    if (!i) return ['推理都整理好了。按「提出推理」給我看看！'];
    switch (i.k) {
      case 'nopin': return ['黑板上三張便條，是信和紀錄留下的三個條件。每一條都要有證據回答。', `「${N(i.q).say}」這一條還空著。`, `它問的是「${N(i.q).kind}」。手帖裡，哪一張卡量的就是這個？看卡片上的來源。`];
      case 'orphan': case 'nodata': case 'wrongline': return ['黑板上有一條紅線站不住。', `檢查從「${N(i.q).say}」拉到 ${i.id} 的那條。`, i.card ? `看「${T(i.card)}」上 ${i.id} 那一列，和便條的條件比一比。不對的線，點便條再點地點就能拿掉，或按「撤回」。` : '便條上的證據被取下了，從它拉出去的線也要重新想。'];
      case 'chalk': return ['粉筆 ✕ 只是你的記號，不算證據。', `${i.id} 上有 ✕，可是沒有紅線。`, `從某一張便條拉紅線到 ${i.id}；如果找不到能排除它的證據，就把 ✕ 擦掉。`];
      case 'contra': return ['結論和紅線打架了。', `${i.id} 被圈起來，也被紅線排除。`, '想清楚：是那條紅線錯了，還是結論圈錯了？'];
      case 'circfail': return ['圈起來的地方，每一條條件都要過關。', `看「${T(i.card)}」上 ${i.id} 那一列。`, `和「${i.rule}」比一比——它真的過關了嗎？`];
      case 'standing': return ['還有地點沒被任何證據排除。', `${i.id} 還站得住。`, `三張便條，各看一次卡上 ${i.id} 那一列：有沒有哪一條它沒過關？有的話，從那張便條拉紅線到 ${i.id}。`];
      case 'nocircle': return ['被紅線排除的地點，都有證據說明為什麼不是它。', '還剩下哪一處沒有紅線？', '點那個地點，選「圈成結論」。'];
      default: return [why(F, i)];
    }
  }

  // ---------- 黑板 ----------
  function mount(el, ctx) {
    const F = ctx.facts, st = ctx.st, T = { held: null, sel: null, pop: null, flag: null, hist: [], hb: 0, hk: '' };
    const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
    const sfx = n => ctx.sfx && ctx.sfx(n), save = () => ctx.save && ctx.save();
    const reduced = () => root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const FACE = f => `${ctx.face}Alan_${f}.webp`;
    function say(t, f = 'Normal') { const k = $('#b5-talk'); if (!k) return; $('#b5-talk p').textContent = t; $('#b5-talk img').src = FACE(f); k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); T.last = t;
      // UR-034 ③：手機上小蘭提示不再浮在便條上（不黏頂），新提示出現時若已捲離畫面，就捲回看得到的位置
      if (stacked()) { const r = k.getBoundingClientRect(), bar = $('.b5-bar'), top = bar ? bar.getBoundingClientRect().bottom : 0; if (r.top < top || r.bottom > innerHeight) k.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }
    const snap = () => { T.hist.push(JSON.stringify(st)); if (T.hist.length > 60) T.hist.shift(); };
    const used = () => Object.values(st.pins).concat(st.loose);
    const N = id => F.NOTES.find(n => n.id === id);
    // UR-041：只有手機直放用「上下疊」版面（托盤在底部、可收合）；其他尺寸（桌機、平板、手機橫放）小蘭與證據收在右側固定欄
    const STACK = '(max-width:760px) and (min-height:561px), (max-width:599px)';
    const stacked = () => !!(root.matchMedia && root.matchMedia(STACK).matches);

    const cardHTML = (id, where) => { const c = F.CARDS[id];
      return `<button type="button" class="ev ${c.trap ? 'soft' : ''} ${T.held === id ? 'held' : ''} ${where || ''}" data-ev="${id}" aria-pressed="${T.held === id}" aria-label="${esc(c.t)}（${esc(c.src)}）">
        <i class="tape"></i>${c.tool ? `<img src="${ctx.art}tools/${c.tool}.webp" alt="">` : '<span class="quote-mark">「</span>'}
        <b>${esc(c.t)}</b><small>${esc(c.src)}</small><ul>${c.rows.map(([k, v]) => `<li>${k ? `<em>${k}</em>` : ''}${esc(v)}</li>`).join('')}</ul></button>`; };
    const noteHTML = n => { const card = st.pins[n.id], sel = T.sel === n.id, bad = T.flag && T.flag.q === n.id;
      return `<div class="qnote ${card ? 'done' : ''} ${sel ? 'act' : ''} ${bad ? 'flag' : ''}" data-q="${n.id}" role="button" tabindex="0" aria-label="便條：${esc(n.rule)}${card ? `，已釘「${esc(F.CARDS[card].t)}」` : ''}">
        <i class="tape"></i><small>${n.from}</small><b>${n.say}</b><span class="rule">${n.rule}</span>
        ${card ? `<span class="slot filled"><span>${esc(F.CARDS[card].t)}</span><button type="button" class="unpin" data-unpin="${n.id}" aria-label="取下「${esc(F.CARDS[card].t)}」">取下</button></span>` : `<span class="slot">${T.held ? '釘在這裡' : '還沒有證據'}</span>`}
        ${card ? `<span class="rl-tip">${sel ? '點地點：拉／拿掉紅線' : '點這張，拉紅線'}</span>` : ''}</div>`; };
    const mini = id => { const C = root.CASE, s = C.sites.find(x => x.id === id).ref, X = x => (x + 130) / 560 * 100, Y = y => (230 - y) / 460 * 100;
      return `<svg viewBox="0 0 100 100" class="mini" aria-hidden="true"><rect width="100" height="100" fill="#efe3c6"/><line x1="${X(-100)}" y1="${Y(0)}" x2="${X(400)}" y2="${Y(0)}" stroke="#5a4a3a" stroke-width="2.2"/><line x1="${X(-100)}" y1="${Y(0)}" x2="${X(400)}" y2="${Y(0)}" stroke="#efe3c6" stroke-width="1" stroke-dasharray="3 3"/>
        <rect x="${X(0) - 3}" y="${Y(0) - 3}" width="6" height="6" fill="#7a2f22"/><circle cx="${X(s[0])}" cy="${Y(s[1])}" r="5.5" fill="none" stroke="#a5281c" stroke-width="2"/><circle cx="${X(s[0])}" cy="${Y(s[1])}" r="1.6" fill="#a5281c"/></svg>`; };
    const candHTML = id => { const lined = st.lines.filter(l => l.id === id), x = st.chalk.includes(id) || lined.length, bad = T.flag && T.flag.id === id;
      return `<button type="button" class="cand ${x ? 'x' : ''} ${lined.length ? 'out' : ''} ${st.circle === id ? 'circ' : ''} ${bad ? 'flag' : ''} ${T.sel ? 'aim' : ''}" data-cand="${id}" aria-label="地點 ${id}${lined.length ? '（有紅線）' : ''}${st.circle === id ? '（結論）' : ''}">
        <i class="pin"></i>${mini(id)}<b>${id}</b><small>手繪圖上的記號 ${id}</small>
        ${st.hunch === id ? '<span class="hunch">一開始的直覺</span>' : ''}${lined.length ? `<span class="why-out">${lined.map(l => esc(F.CARDS[st.pins[l.q]] ? F.CARDS[st.pins[l.q]].t : '？')).join('、')}</span>` : ''}
        <i class="chalk-x" aria-hidden="true"></i><i class="chalk-o" aria-hidden="true"></i><i class="chalk-q" aria-hidden="true"></i></button>`; };   // 第五批 CHALK-01：粉筆記號用遮罩圖＋currentColor（動態顏色）
    const SORT = () => [
      { id: 's1', t: F.worst ? `配準後，手繪圖上的 ${F.worst} 偏得最多（${F.CARDS.E05.rows.find(r => r[0] === F.worst)[1]}）` : '配準後，手繪圖有一處偏得特別多', ok: 'geo', why: '這是量得到、別人也能重做一次的結果。' },
      { id: 's2', t: '她可能常去那一帶，記憶把它畫大了', ok: 'guess', why: '說得通，但也可能只是紙不夠大、或那天畫得急——至少兩種解釋都成立，是推測。' },
      { id: 's3', t: '她最在乎的，就是那個地方', ok: 'heart', why: '在不在乎，只有她自己的話能說明。手繪圖給不了這個答案——這一欄，先留給她。' }];
    const COLS = [['geo', '地理證據'], ['guess', '合理推測'], ['heart', '人物情感']];

    function render() {
      el.dataset.stage = st.stage;
      T.stack = stacked();
      const sortOn = st.stage === 'sort' || st.stage === 'done';
      const tr0 = el.querySelector('.tray-row'), keep = tr0 ? [tr0.scrollTop, tr0.scrollLeft] : null;   // 重畫時保留托盤捲動位置
      el.innerHTML = `<div class="b5-bar"><b class="b5-ttl">最終推理<small>會合棚，在哪裡？</small></b>
          <span class="b5-acts">${sortOn ? '' : `<button type="button" class="chalk-btn ghost" id="b5-undo" ${T.hist.length ? '' : 'disabled'}>撤回</button><button type="button" class="chalk-btn ghost" id="b5-wipe">擦掉重來</button>`}
          <button type="button" class="chalk-btn" id="b5-hint">問小蘭</button>${sortOn ? '' : '<button type="button" class="chalk-btn red" id="b5-go">提出推理</button>'}${ctx.exit ? '<button type="button" class="chalk-btn ghost" id="b5-exit">回事務所</button>' : ''}</span></div>
        <section class="b5-board" aria-label="黑板"><svg class="pb-strings" id="b5-str" aria-hidden="true"></svg>
          <div class="b5-notes">${F.NOTES.map(noteHTML).join('')}
            <div class="qnote ref ${T.held ? 'drop' : ''}" data-ref="1" role="button" tabindex="0" aria-label="參考角：不能定位，但值得記下"><i class="tape"></i><small>參考角</small><b>不能定位，但值得記下</b>
              <span class="chips">${st.loose.map(id => `<button type="button" class="chip" data-loose="${id}" aria-label="把「${esc(F.CARDS[id].t)}」放回手帖">${esc(F.CARDS[id].t)}</button>`).join('') || '<span class="slot">（空）</span>'}</span></div></div>
          <div class="b5-cands">${F.ids.map(candHTML).join('')}</div>
          ${st.stage === 'sort' ? `<div class="sort"><p class="chalk-sub">她為什麼把那一帶畫偏？——把三張紙條分開放</p>
            <div class="sort-cols">${COLS.map(([k, n]) => `<div class="sort-col" data-col="${k}" role="button" tabindex="0"><b>${n}</b>${SORT().filter(s => st.sort[s.id] === k).map(s => `<span class="slip ok">${esc(s.t)}</span>`).join('')}${k === 'heart' && st.sort.s3 ? '<em class="later">（留給她自己的話：開箱之後）</em>' : ''}</div>`).join('')}</div>
            <div class="slips">${SORT().filter(s => !st.sort[s.id]).map(s => `<button type="button" class="slip ${T.held === s.id ? 'held' : ''}" data-slip="${s.id}">${esc(s.t)}</button>`).join('')}</div></div>` : ''}
          ${T.pop ? popHTML(T.pop) : ''}</section>
        <div class="b5-side"><aside class="b5-talk pb-talk" id="b5-talk" aria-live="polite"><img src="${FACE('Normal')}" alt=""><div><b>小蘭</b><p>${esc(T.last || '')}</p></div></aside>
        ${sortOn ? '' : `<section class="b5-tray ${fold() ? 'fold' : ''}" aria-label="手帖裡的證據"><p class="tray-h">手帖裡的證據<small>點一張拿起來（也可以拖曳），再點便條或參考角</small>
            ${T.held && fold() ? `<span class="tray-held">拿著「${esc(F.CARDS[T.held].t)}」：點便條或參考角放下<span class="tray-rows">${F.CARDS[T.held].rows.map(([k, v]) => `${k ? `<em>${k}</em>` : ''}${esc(v)}`).join('｜')}</span></span>` : ''}<button type="button" class="tray-fold" id="b5-fold" aria-expanded="${!fold()}">${fold() ? (T.held ? '放回' : '展開') : '收起'}</button></p>
          <div class="tray-row">${Object.keys(F.CARDS).filter(id => !used().includes(id)).map(id => cardHTML(id)).join('') || '<p class="tray-empty">證據都攤在黑板上了。</p>'}</div></section>`}</div>`;
      const tr1 = el.querySelector('.tray-row'); if (tr1 && keep) { tr1.scrollTop = keep[0]; tr1.scrollLeft = keep[1]; }
      const bar = el.querySelector('.b5-bar'); if (bar) el.style.setProperty('--barh', bar.offsetHeight + 'px');
      bind(); requestAnimationFrame(strings);
    }
    function popHTML(id) { const x = st.chalk.includes(id), c = st.circle === id;
      return `<div class="b5-pop" role="dialog" aria-label="地點 ${id}" data-pop="${id}"><b>地點 ${id}</b>
        ${!st.hunch ? `<button type="button" data-pa="hunch">這是我的直覺</button>` : ''}
        <button type="button" data-pa="chalk">${x ? '擦掉粉筆 ✕' : '用粉筆打 ✕'}</button>
        <button type="button" data-pa="circle">${c ? '取消圈選' : '圈成結論'}</button>
        <button type="button" data-pa="close" class="ghost">關閉</button></div>`; }

    function strings() {
      const svg = $('#b5-str'); if (!svg) return; const bd = $('.b5-board').getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${bd.width} ${bd.height}`);
      const at = (e, top) => { const r = e.getBoundingClientRect(); return [r.left - bd.left + r.width / 2, (top ? r.top + 8 : r.bottom - 8) - bd.top]; };
      svg.innerHTML = st.lines.map(l => { const a = $(`[data-q="${l.q}"]`), b = $(`[data-cand="${l.id}"]`); if (!a || !b) return '';
        const [x1, y1] = at(a, false), [x2, y2] = at(b, true), sag = Math.min(60, Math.abs(x2 - x1) * .12 + 18), bad = T.flag && T.flag.l === l;
        return `<path class="str out ${bad ? 'bad' : ''} ${l.fresh && !reduced() ? 'draw' : ''}" d="M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 + sag} ${x2},${y2}" pathLength="1"/><circle class="tack" cx="${x1}" cy="${y1}" r="4"/><circle class="tack" cx="${x2}" cy="${y2}" r="4"/>`; }).join('');
      st.lines.forEach(l => { delete l.fresh; });
    }

    // ---------- 動作 ----------
    function act(fn, snd) { snap(); fn(); T.flag = null; save(); if (snd) sfx(snd); render(); }
    // UR-033 ①：手機上拿起一張卡時托盤自動收成一條，讓黑板露出來；也可以手動收起／展開
    function fold() { return stacked() && !!(T.fold || T.held); }
    function pickCard(id) { T.sel = null; T.pop = null; T.held = T.held === id ? null : id; sfx('card'); render();
      if (T.held) say(`拿起「${F.CARDS[id].t}」。它能回答哪一張便條？不能定位的，放進參考角。`, 'Curious'); }
    function pin(q, id) {
      const c = F.CARDS[id], n = N(q);
      if (c.trap) { T.held = null; render(); return say(c.trap + '——放進參考角吧。', 'Thinking'); }
      if (F.COND[q].card !== id) { T.held = null; render(); return say(`「${c.t}」量的是「${c.kind}」；這張便條問的是「${n.kind}」。`, 'Thinking'); }
      act(() => { const old = st.pins[q]; st.pins[q] = id; st.loose = st.loose.filter(x => x !== id); if (old && old !== id) st.lines = st.lines.filter(l => l.q !== q); T.held = null; T.sel = q; }, 'place');
      say(`釘上了！卡上的數字，哪一處不符合「${n.rule}」？點那個地點，從這張便條拉一條紅線過去。（可能沒有，也可能不只一處）`, 'Curious');
    }
    function toRef(id) {
      const c = F.CARDS[id]; act(() => { st.loose = st.loose.filter(x => x !== id).concat(id); Object.keys(st.pins).forEach(q => { if (st.pins[q] === id) { delete st.pins[q]; st.lines = st.lines.filter(l => l.q !== q); } }); T.held = null; }, 'place');
      say(c.trap ? `放進參考角。${c.trap.split('——')[0].replace(/。$/, '')}——記下來，但不拿來定位。` : `「${c.t}」放進參考角了。不過它是量出來的結果，也許能回答上面某一張便條。`, c.trap ? 'Normal' : 'Thinking');
    }
    function tapNote(q) {
      T.pop = null;
      if (T.held && F.CARDS[T.held]) return pin(q, T.held);
      if (st.pins[q]) { T.sel = T.sel === q ? null : q; sfx('card'); render(); return say(T.sel ? `從「${N(q).say}」拉紅線：點不符合這一條的地點。再點一次同一處，可以把線拿掉。` : '好，先不拉線。', 'Curious'); }
      T.sel = null; render(); say(`「${N(q).rule}」——手帖裡哪一張證據，量的是「${N(q).kind}」？`, 'Curious');
    }
    function tapCand(id) {
      if (T.held && F.CARDS[T.held]) return say('證據要先釘在便條上，再從便條拉紅線到地點。', 'Normal');
      if (T.sel) { const q = T.sel, has = st.lines.find(l => l.q === q && l.id === id);
        act(() => { if (has) st.lines = st.lines.filter(l => l !== has); else st.lines.push({ q, id, fresh: 1 }); T.sel = q; }, has ? 'card' : 'pencil');
        return say(has ? `拿掉了「${F.CARDS[st.pins[q]].t}」到 ${id} 的紅線。` : `紅線：用「${F.CARDS[st.pins[q]].t}」排除 ${id}。還要拉別的線，繼續點地點；拉完了，點便條收起。`, 'Normal'); }
      T.pop = T.pop === id ? null : id; sfx('card'); render();
    }
    function popAct(k) { const id = T.pop; T.pop = null;
      if (k === 'close') return render();
      if (k === 'hunch') { act(() => { st.hunch = id; }, 'place'); return say(`記下了：你的直覺是 ${id}。直覺不會被判對錯，等證據說話。`, 'Normal'); }
      if (k === 'chalk') { const on = st.chalk.includes(id); act(() => { st.chalk = on ? st.chalk.filter(x => x !== id) : st.chalk.concat(id); }, 'pencil'); return say(on ? `擦掉了 ${id} 上的粉筆。` : `在 ${id} 上打了粉筆 ✕。記得，粉筆只是記號——提出推理時，要有證據的紅線撐著。`, 'Normal'); }
      if (k === 'circle') { const on = st.circle === id; act(() => { st.circle = on ? null : id; }, on ? 'card' : 'stamp'); return say(on ? '取消圈選了。' : `圈起了 ${id}。準備好了，就按「提出推理」。`, 'Curious'); }
    }
    function unpin(q) { const id = st.pins[q]; act(() => { delete st.pins[q]; st.lines = st.lines.filter(l => l.q !== q); if (T.sel === q) T.sel = null; }, 'card'); say(`取下了「${F.CARDS[id].t}」，從那張便條拉出去的紅線也一起收起來了。`, 'Normal'); }
    function undo() { const p = T.hist.pop(); if (!p) return; const o = JSON.parse(p); Object.keys(st).forEach(k => delete st[k]); Object.assign(st, o); T.flag = null; T.sel = null; T.pop = null; T.held = null; save(); sfx('card'); render(); say('撤回了上一步。', 'Normal'); }
    function wipe() { act(() => { const h = st.hunch, t = st.tries; Object.keys(st).forEach(k => delete st[k]); Object.assign(st, FRESH(), { hunch: h, tries: t }); T.sel = null; }, 'paper'); say('黑板擦乾淨了（直覺還留著）。想撤回這一步，按「撤回」。', 'Normal'); }
    function submit() {
      T.pop = null; T.sel = null; T.held = null; st.tries++; save();
      const i = issue(F, st);
      if (i) { T.flag = i.l ? { l: i.l, q: i.q } : i.id ? { id: i.id, q: i.k === 'nopin' ? i.q : null } : i.q ? { q: i.q } : null; sfx('card'); render(); return say(why(F, i), 'Thinking'); }
      // UR-034 ①：取消三層分類題（自然劇情方案 B）——推理成立就直接寫推理草稿；地理證據／推測／情感改由之後的對話、紀錄冊、照片與信自然帶出（E17 相依不變：E16、E04、in_draft）
      T.flag = null; st.stage = 'done'; save(); sfx('stamp'); render();
      const h = st.hunch, c = st.circle;
      say(`${c}！${!h ? '一開始你說不上來，現在每一條證據都替你說了。' : h === c ? `你一開始的直覺就是 ${c}。現在它不只是直覺了——三條證據都撐著它。` : `你一開始覺得是 ${h}，證據把它排除了——這不丟臉，這就是推理。`}`, 'Surprised');
      if (ctx.done) ctx.done(result());
    }
    function dropSlip(col) {
      const s = SORT().find(x => x.id === T.held); if (!s) return say('先點一張紙條，再點要放的欄位。', 'Normal');
      T.held = null; if (s.ok !== col) { sfx('card'); render(); return say(`嗯……${s.why}`, 'Thinking'); }
      st.sort[s.id] = col; save(); sfx('place');
      if (Object.keys(st.sort).length === 3) { st.stage = 'done'; save(); render(); say('地圖告訴我們「在哪裡」；她為什麼畫成那樣，要等她自己的話。推理草稿寫好了。', 'Surprised'); return ctx.done && ctx.done(result()); }
      render(); say(s.why, 'Normal');
    }
    function result() {
      const out = F.ids.filter(id => id !== st.circle).map(id => `${id}（${[...new Set(st.lines.filter(l => l.id === id).map(l => F.CARDS[st.pins[l.q]].t))].join('、')}）`);
      return { place: st.circle, hunch: st.hunch, pins: Object.assign({}, st.pins), lines: st.lines.map(l => ({ q: l.q, id: l.id })), loose: st.loose.slice(), sort: Object.assign({}, st.sort), tries: st.tries,
        card: { rows: [['結論', `會合棚在 ${st.circle}`], ['排除', out.join('；')], ['一開始的直覺', st.hunch || '說不上來'], ['人物情感', '留給她自己的話（開箱之後）']] } };
    }
    function hint() {
      if (st.stage !== 'board') return say('推理草稿寫好了。', 'Thinking');
      const i = issue(F, st), k = i ? i.k + (i.q || '') + (i.id || '') : 'ok'; if (k !== T.hk) { T.hk = k; T.hb = 0; }
      const list = hints(F, i); say(list[Math.min(T.hb, list.length - 1)] + (T.hb < list.length - 1 ? '（還想不到，可以再問我一次）' : ''), 'Thinking'); T.hb++; sfx('paper');
    }

    function bind() {
      const on = (id, f) => { const e = el.querySelector('#' + id); if (e) e.onclick = f; };
      on('b5-undo', undo); on('b5-wipe', wipe); on('b5-hint', hint); on('b5-go', submit); on('b5-exit', () => ctx.exit());
      $$('#b5-talk ~ .b5-tray [data-ev], .b5-tray [data-ev]').forEach(b => b.onclick = () => pickCard(b.dataset.ev));
      const fb = $('#b5-fold'); if (fb) fb.onclick = () => { if (T.held && fold()) { T.held = null; T.fold = false; } else T.fold = !T.fold; render(); };
      $$('[data-q]').forEach(b => { b.onclick = e => { if (e.target.closest('[data-unpin]')) return; tapNote(b.dataset.q); }; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapNote(b.dataset.q); } }; });
      $$('[data-unpin]').forEach(b => b.onclick = e => { e.stopPropagation(); unpin(b.dataset.unpin); });
      const ref = $('[data-ref]'); if (ref) ref.onclick = e => { if (e.target.closest('[data-loose]')) return; if (T.held && F.CARDS[T.held]) return toRef(T.held); say('參考角放的是「不能用來定位，但值得記下」的東西。先從手帖拿起一張。', 'Normal'); };
      $$('[data-loose]').forEach(b => b.onclick = e => { e.stopPropagation(); if (T.held && F.CARDS[T.held]) return toRef(T.held); const id = b.dataset.loose; act(() => { st.loose = st.loose.filter(x => x !== id); }, 'card'); say(`「${F.CARDS[id].t}」放回手帖了。`, 'Normal'); });
      $$('[data-cand]').forEach(b => b.onclick = () => tapCand(b.dataset.cand));
      $$('[data-pa]').forEach(b => b.onclick = e => { e.stopPropagation(); popAct(b.dataset.pa); });
      $$('[data-slip]').forEach(b => b.onclick = () => { T.held = T.held === b.dataset.slip ? null : b.dataset.slip; sfx('card'); render(); });
      $$('[data-col]').forEach(c => c.onclick = () => dropSlip(c.dataset.col));
      dragify();
    }
    // 拖曳：卡片 → 便條／參考角，紙條 → 欄位（點選也能完成同樣的事）
    function dragify() {
      $$('.b5-tray .ev, .slip[data-slip]').forEach(n => { n.onpointerdown = e => { if (e.button > 0) return; const sx = e.clientX, sy = e.clientY; let g = null;
        const mv = ev => { if (!g && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return; if (!g) { g = n.cloneNode(true); g.classList.add('ghost-drag'); document.body.appendChild(g); n.classList.add('dragging'); }
          g.style.transform = `translate(${ev.clientX - 60}px,${ev.clientY - 40}px) rotate(-3deg)`; };
        const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (!g) return; g.remove(); n.classList.remove('dragging');
          const t = document.elementsFromPoint(ev.clientX, ev.clientY).find(x => x.dataset && (x.dataset.q || x.dataset.ref || x.dataset.col)); if (!t) return;
          if (n.dataset.ev) { T.held = n.dataset.ev; if (t.dataset.q) pin(t.dataset.q, T.held); else if (t.dataset.ref) toRef(T.held); } else { T.held = n.dataset.slip; if (t.dataset.col) dropSlip(t.dataset.col); } };
        document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); }; });
    }
    if (st.stage === 'sort') { st.stage = 'board'; st.sort = {}; save(); }
    const onResize = () => { const bar = el.querySelector('.b5-bar'); if (bar) el.style.setProperty('--barh', bar.offsetHeight + 'px'); if (stacked() !== T.stack) render(); else requestAnimationFrame(strings); };   // 轉向時版面在「上下疊」與「側欄」之間切換 root.addEventListener('resize', onResize);
    render();
    if (st.stage === 'board') say(st.tries || st.lines.length || Object.keys(st.pins).length ? '黑板還是你上次整理的樣子。想到哪裡，就從哪裡接著。' : (ctx.intro || '把四天的證據攤開來。三張便條是信和紀錄留下的條件——證據釘上去，從便條拉紅線到不符合的地點，最後圈出你的結論。順序隨你，想先寫下直覺，就點一個地點。'), 'Curious');
    else say('推理草稿寫好了。', 'Normal');
    return { render, hint, destroy: () => root.removeEventListener('resize', onResize), _T: T };
  }
  root.G2Board5 = { facts, mount, issue, why, hints, FRESH };
})(typeof window !== 'undefined' ? window : globalThis);
