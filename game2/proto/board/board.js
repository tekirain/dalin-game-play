/* 黃昏事務所 2.0｜推理板隔離原型（2026-12-13，UR-028 §三）
   三種方向可切換：C 案件重建（推薦）／A 推測先行／B 連線黑板。
   - 案件：第五日的最終問題「會合棚在 A、B、C 哪裡？」；數字全部由 ProtoFacts（正式引擎）計算，原型不寫答案。
   - 不扣分、不限時、不寫存檔；提示三級，不直接說出答案。
   - 文字是原型暫用文字（標「原型」），正式台詞待製作人定稿。 */
(function () {
  'use strict';
  const F = window.ProtoFacts, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const sfx = n => window.Sfx && Sfx.play(n);
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const L = F.L, IDS = F.ids;

  // ---------- 證據卡（內容＝量測結果；結論由玩家自己下） ----------
  const CARDS = {
    E08: { t: '雙環域', tool: 'T06', src: '第三日・等距銅規', kind: '直線離車站、鐵道多遠', rows: F.rows.E08 },
    E09: { t: `${L.year} 年路網`, tool: 'T07', src: '第三日・路網紡線', kind: '沿舊路走多遠', rows: F.rows.E09 },
    E13: { t: '土地變遷', tool: 'T08', src: '第四日・時光燈箱', kind: '房子後來變成什麼', rows: F.rows.E13 },
    E05: { t: '手繪圖的偏差', tool: 'T04', src: '第二日・配準', kind: '她畫得準不準', rows: F.rows.E05, trap: '這張說的是她畫得準不準。偏得多，是畫錯了，還是那裡就是會合棚？光看這張分不出來——它能讓我們注意 A，但不能證明位置。' },
    R1: { t: '家裡流傳的說法', tool: null, src: '林以安・口述（原型草稿）', kind: '家人的記憶', rows: () => [['', '「外婆說，在聽得到火車的地方等。」']], trap: '這是家裡流傳的說法。它提醒我們去量離鐵道多遠，但它本身不是量出來的結果。' },
  };
  const COND_OF = { E08: 'dist', E09: 'walk', E13: 'change' };
  const QS = [
    { id: 'dist', note: '信上第三句', say: `「離車站四百公尺內，離鐵道百公尺內」`, rule: `車站 ${L.rStation} m 內，且鐵道 ${L.rRail} m 內` },
    { id: 'walk', note: '信上第三句', say: `「沿舊路走不過六百公尺」`, rule: `${L.year} 年的舊路走得到，${L.walkMax} m 內` },
    { id: 'change', note: '黃阿姨《拆除整地紀錄》', say: '「原本的房子，大半都拆成了空地」', rule: '建物用地超過三分之二變成空地' },
  ];
  const KIND_Q = { dist: '直線離車站、鐵道多遠', walk: '沿舊路走多遠', change: '房子後來變成什麼' };
  const SORT = [
    { id: 's1', t: `手繪圖上，A 的位置偏了 ${F.resid('A').toFixed(1)} mm，比 B、C 多很多`, ok: 'geo', why: '這是量得到、別人也能重做一次的結果。' },
    { id: 's2', t: '她可能常去 A，記憶把那一帶畫大了', ok: 'guess', why: '說得通，但也可能只是紙不夠大、或那天畫得急——是推測。' },
    { id: 's3', t: '她最在乎的，就是那個地方', ok: 'heart', why: '在不在乎，只有她自己的話能說明。手繪圖給不了這個答案。' },
  ];
  const COLS = [['geo', '地理證據'], ['guess', '合理推測'], ['heart', '人物情感']];

  // ---------- 狀態（不寫存檔） ----------
  let S;
  const fresh = mode => ({ mode, stage: mode === 'C' ? 'hunch' : mode === 'A' ? 'hyp' : 'link', held: null, hunch: null, active: null, qDone: {}, out: {}, cross: [], circled: null, sort: {}, hyp: null, pins: [], links: [], pend: null, hint: 0, hintKey: '', hb: 0, hbKey: '' });

  // ---------- 對話（固定在黑板旁邊的安全區，不蓋卡片） ----------
  const FACE = { Normal: 'Alan_Normal', Thinking: 'Alan_Thinking', Surprised: 'Alan_Surprised', Curious: 'Alan_Curious' };
  function say(t, face = 'Normal') { $('#talk-text').textContent = t; $('#talk-face').src = `../../../assets/art/characters/${FACE[face]}.webp`; const k = $('#talk'); k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); }

  // ---------- 畫面 ----------
  const cardHTML = (id, o = {}) => { const c = CARDS[id];
    return `<button type="button" class="ev ${c.trap ? 'soft' : ''} ${S.held === id ? 'held' : ''} ${o.cls || ''}" data-ev="${id}" aria-pressed="${S.held === id}" aria-label="${c.t}（${c.src}）">
      <i class="tape"></i>${c.tool ? `<img src="../../art/tools/${c.tool}.webp" alt="">` : '<span class="quote-mark">「</span>'}
      <b>${c.t}</b><small>${c.src}</small><ul>${c.rows().map(([k, v]) => `<li>${k ? `<em>${k}</em>` : ''}${v}</li>`).join('')}</ul></button>`; };
  const candHTML = id => { const out = S.out[id], hun = S.hunch === id, hyp = S.hyp === id, cir = S.circled === id, x = S.cross.includes(id);
    return `<button type="button" class="cand ${out ? 'out' : ''} ${x ? 'x' : ''} ${cir ? 'circ' : ''} ${hyp ? 'hyp' : ''}" data-cand="${id}" aria-label="候選 ${id}${out ? '（已排除）' : ''}">
      <i class="pin"></i>${F.miniMap(id)}<b>${id}</b><small>手繪圖上的記號 ${id}</small>
      ${hun ? '<span class="hunch">一開始的直覺</span>' : ''}${out ? `<span class="why-out">${out}</span>` : ''}
      <svg class="chalk-x" viewBox="0 0 100 100" aria-hidden="true"><path d="M14 16 L86 84 M86 14 L16 86"/></svg><svg class="chalk-o" viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="52" rx="44" ry="40"/></svg>
      <div class="pinned">${(S.mode === 'A' && hyp ? S.pins : []).map(e => `<span class="mini-ev">${CARDS[e].t}</span>`).join('')}</div></button>`; };
  function qHTML(q) { const d = S.qDone[q.id], act = S.active === q.id;
    return `<button type="button" class="qnote ${d ? 'done' : ''} ${act ? 'act' : ''}" data-q="${q.id}" ${S.mode !== 'C' ? 'tabindex="-1"' : ''}><i class="tape"></i><small>${q.note}</small><b>${q.say}</b><span class="rule">${q.rule}</span>
      ${d ? `<span class="slot filled">${CARDS[d.ev].t}</span>` : act ? '<span class="slot">把能回答這一條的證據釘上來</span>' : ''}</button>`; }

  function render() {
    document.body.dataset.mode = S.mode; document.body.dataset.stage = S.stage;
    $$('.pb-modes button').forEach(b => { b.classList.toggle('on', b.dataset.mode === S.mode); b.setAttribute('aria-selected', b.dataset.mode === S.mode); });
    $('#qrow').innerHTML = S.mode === 'B' ? '<p class="chalk-title">會合棚，在哪裡？<small>先把證據和地點連起來，再下結論</small></p>' : S.mode === 'A' ? `<p class="chalk-title">會合棚，在哪裡？<small>${S.hyp ? `你的推測：${S.hyp}。把支持它的證據釘上去` : '先寫下你的推測'}</small></p>` : QS.map(qHTML).join('');
    $('#cands').innerHTML = IDS.map(candHTML).join('');
    const used = S.mode === 'C' ? Object.values(S.qDone).map(d => d.ev) : S.mode === 'A' ? S.pins : [];
    $('#tray').innerHTML = `<p class="tray-h">手帖裡的證據<small>${S.mode === 'B' ? '點證據，再點地點，選「支持」或「排除」' : '點一張拿起來'}</small></p><div class="tray-row">${Object.keys(CARDS).map(id => cardHTML(id, { cls: used.includes(id) ? 'used' : '' })).join('')}</div>`;
    $('#extra').innerHTML = extraHTML(); bind(); requestAnimationFrame(strings);
  }
  function extraHTML() {
    if (S.mode === 'C' && S.stage === 'hunch') return '<div class="act-bar"><span>直覺不會被判對錯</span><button type="button" class="chalk-btn ghost" id="b-unsure">還說不上來</button></div>';
    if (S.mode === 'C' && S.stage === 'cross') return `<div class="act-bar"><span>在不符合這一條的地點上打 ✕（可能沒有，也可能不只一處）</span><button type="button" class="chalk-btn" id="b-cross">這一條比完了</button></div>`;
    if (S.mode === 'C' && (S.stage === 'sort' || S.stage === 'done')) return `<div class="sort"><p class="chalk-sub">她為什麼把 A 畫偏？——把三張紙條分開放<small>（選做）</small></p>
      <div class="sort-cols">${COLS.map(([k, n]) => `<div class="sort-col" data-col="${k}"><b>${n}</b>${SORT.filter(s => S.sort[s.id] === k).map(s => `<span class="slip ok">${s.t}</span>`).join('')}</div>`).join('')}</div>
      <div class="slips">${SORT.filter(s => !S.sort[s.id]).map(s => `<button type="button" class="slip ${S.held === s.id ? 'held' : ''}" data-slip="${s.id}">${s.t}</button>`).join('')}</div></div>`;
    if (S.mode === 'A' && S.hyp && S.stage === 'pin') return `<div class="act-bar"><span>已釘 ${S.pins.length} 張</span><button type="button" class="chalk-btn ghost" id="b-rehyp">換一個推測</button><button type="button" class="chalk-btn" id="b-ask" ${S.pins.length ? '' : 'disabled'}>請小蘭追問</button></div>`;
    if (S.mode === 'B' && S.pend) return `<div class="act-bar pend"><span>「${CARDS[S.pend.ev].t}」→ ${S.pend.id}：</span><button type="button" class="chalk-btn green" data-k="sup">支持</button><button type="button" class="chalk-btn red" data-k="out">排除</button><button type="button" class="chalk-btn ghost" data-k="cancel">算了</button></div>`;
    if (S.mode === 'B') return `<div class="act-bar"><span>已連 ${S.links.length} 條線</span><button type="button" class="chalk-btn" id="b-concl" ${S.links.length ? '' : 'disabled'}>形成結論</button></div>`;
    return '';
  }

  // ---------- 線（紅＝排除、綠＝支持；B 方案的連線與 C 方案的排除線） ----------
  function strings() {
    const svg = $('#strings'), st = svg.getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${st.width} ${st.height}`);
    const at = (el, top) => { const r = el.getBoundingClientRect(); return [r.left - st.left + r.width / 2, (top ? r.top : r.bottom) - st.top + (top ? 8 : -8)]; };
    const lines = [];
    if (S.mode === 'C') Object.entries(S.qDone).forEach(([q, d]) => d.out.forEach(id => lines.push({ a: $(`[data-q="${q}"]`), b: $(`[data-cand="${id}"]`), k: 'out', fresh: d.fresh })));
    if (S.mode === 'B') S.links.forEach(l => lines.push({ a: $(`#tray [data-ev="${l.ev}"]`), b: $(`[data-cand="${l.id}"]`), k: l.k, bad: l.bad, aTop: true }));
    svg.innerHTML = lines.filter(l => l.a && l.b).map(l => { const [x1, y1] = at(l.a, l.aTop), [x2, y2] = at(l.b, !l.aTop ? true : false); const sag = Math.min(60, Math.abs(x2 - x1) * .12 + 18);
      const d = `M${x1},${y1} Q${(x1 + x2) / 2},${(y1 + y2) / 2 + sag} ${x2},${y2}`;
      return `<path class="str ${l.k} ${l.bad ? 'bad' : ''} ${l.fresh && !reduced() ? 'draw' : ''}" d="${d}" pathLength="1"/><circle class="tack" cx="${x1}" cy="${y1}" r="4"/><circle class="tack" cx="${x2}" cy="${y2}" r="4"/>`; }).join('');
    Object.values(S.qDone).forEach(d => { d.fresh = false; });
  }

  // ---------- 互動 ----------
  function bind() {
    $$('[data-ev]').forEach(b => b.onclick = () => pickEv(b.dataset.ev));
    $$('[data-cand]').forEach(b => b.onclick = () => tapCand(b.dataset.cand));
    $$('[data-q]').forEach(b => b.onclick = () => tapQ(b.dataset.q));
    $$('[data-slip]').forEach(b => b.onclick = () => { S.held = S.held === b.dataset.slip ? null : b.dataset.slip; sfx('card'); render(); });
    $$('[data-col]').forEach(c => c.onclick = () => dropSlip(c.dataset.col));
    const on = (id, f) => { const e = document.getElementById(id); if (e) e.onclick = f; };
    on('b-cross', finishCross); on('b-unsure', () => { S.stage = 'q'; say('沒關係！那就讓證據來說。黑板上三條線索，從哪一條開始都可以。', 'Normal'); render(); }); on('b-ask', askA); on('b-rehyp', () => { S.hyp = null; S.pins = []; S.stage = 'hyp'; say('好，重新想一次。你覺得是哪裡？', 'Curious'); render(); });
    on('b-concl', () => { S.stage = 'concl'; say('連完了？那你認為會合棚在哪裡——點那個地點。', 'Curious'); render(); });
    $$('.act-bar.pend [data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k, p = S.pend; S.pend = null; S.held = null;
      if (k !== 'cancel') { S.links = S.links.filter(l => !(l.ev === p.ev && l.id === p.id)); S.links.push({ ev: p.ev, id: p.id, k }); sfx('pencil'); } render(); });
    dragify();
  }
  function pickEv(id) {
    if (S.mode === 'C' && S.stage !== 'q') { if (S.stage === 'hunch') return say('先別看證據——你心裡現在覺得是哪一處？點一個地點，或點「還說不上來」。', 'Curious'); if (S.stage === 'cross') return say('這一條的證據已經釘好了，先在不符合的地點上打 ✕。', 'Thinking'); }
    S.held = S.held === id ? null : id; sfx('card');
    if (S.mode === 'C' && S.held) { if (!S.active) say(`拿起「${CARDS[id].t}」。它能回答黑板上哪一條？點那張便條。`, 'Curious'); else return tapQ(S.active); }
    render();
  }
  function tapQ(q) {
    if (S.mode !== 'C' || S.stage !== 'q') return;
    if (S.qDone[q]) return say('這一條已經比完了。', 'Normal');
    if (!S.held) { S.active = q; render(); return say(`「${QS.find(x => x.id === q).rule}」——手帖裡哪一張證據量的是這個？`, 'Curious'); }
    const c = CARDS[S.held];
    if (c.trap) { S.held = null; sfx('card'); render(); return say(c.trap, 'Thinking'); }
    if (COND_OF[S.held] !== q) { const h = S.held; S.held = null; render(); return say(`「${c.t}」量的是「${c.kind}」；這一條問的是「${KIND_Q[q]}」。`, 'Thinking'); }
    S.qDone[q] = { ev: S.held, out: [], fresh: true }; S.active = q; S.held = null; S.stage = 'cross'; S.cross = []; sfx('place');
    say(`釘上了！看卡上的數字：哪一處不符合「${QS.find(x => x.id === q).rule}」？在它上面打 ✕。`, 'Curious'); render();
  }
  function tapCand(id) {
    if (S.mode === 'C') {
      if (S.stage === 'hunch') { S.hunch = id; S.stage = 'q'; sfx('place'); say(`記下了：你的直覺是 ${id}。直覺先放著，等證據說話。黑板上有三條線索，從哪一條開始都可以。`, 'Normal'); return render(); }
      if (S.stage === 'cross') { if (S.out[id]) return say(`${id} 已經被排除了。`, 'Normal'); S.cross = S.cross.includes(id) ? S.cross.filter(x => x !== id) : S.cross.concat(id); sfx('pencil'); return render(); }
      if (S.stage === 'circle') { if (S.out[id]) return say(`${id} 已經被「${S.out[id]}」排除了。還站得住的是哪裡？`, 'Thinking'); S.circled = id; sfx('stamp'); return concludeC(); }
      if (S.stage === 'q') return say(S.held ? '證據要釘在黑板上方的便條上，不是直接釘在地點。' : '先挑一條便條，或拿起一張證據。', 'Normal');
      return;
    }
    if (S.mode === 'A') {
      if (S.stage === 'hyp') { S.hyp = id; S.stage = 'pin'; sfx('place'); say(`你的推測是 ${id}。手帖裡，哪些證據支持它？拿起一張，點 ${id} 釘上去。`, 'Curious'); return render(); }
      if (S.stage === 'pin') { if (id !== S.hyp) return say(`證據釘在你的推測（${S.hyp}）上。要改推測，按「換一個推測」。`, 'Normal'); if (!S.held) return say('先從手帖拿起一張證據。', 'Normal');
        if (!S.pins.includes(S.held)) S.pins.push(S.held); S.held = null; sfx('place'); return render(); }
      return;
    }
    if (S.mode === 'B') {
      if (S.stage === 'concl') return concludeB(id);
      if (!S.held) return say('先點一張證據，再點地點。', 'Normal'); S.pend = { ev: S.held, id }; render();
    }
  }
  function finishCross() {
    const q = S.active, cond = F.COND[q], ev = S.qDone[q].ev, rows = Object.fromEntries(CARDS[ev].rows());
    const bad = S.cross.find(id => !cond.measured(id)); if (bad) { hintStep(); return say(`「${CARDS[ev].t}」沒有量 ${bad}，不能用它排除 ${bad}。`, 'Thinking'); }
    const wrong = S.cross.find(id => !cond.fail(id)); if (wrong) { hintStep(); return say(`看卡上 ${wrong} 那一列：「${rows[wrong]}」。和「${QS.find(x => x.id === q).rule}」比一比——它沒過關嗎？`, 'Thinking'); }
    const miss = IDS.filter(id => !S.out[id] && !S.cross.includes(id) && cond.measured(id) && cond.fail(id));
    if (miss.length) { hintStep(); return say(S.hint >= 2 ? '再一列一列看卡上的數字。有一處的數字，跨過了條件的那條線。' : '還有地點也不符合這一條喔。', 'Thinking'); }
    S.cross.forEach(id => { S.out[id] = CARDS[ev].t; }); S.qDone[q].out = S.cross.slice(); S.qDone[q].fresh = true; S.cross = []; S.active = null; S.hint = 0; sfx('pencil');
    const left = IDS.filter(id => !S.out[id]);
    if (Object.keys(S.qDone).length === QS.length) { S.stage = 'circle'; say('三條都比完了。現在，還站得住的是哪裡？把它圈起來。', 'Curious'); }
    else { S.stage = 'q'; say(S.qDone[q].out.length ? `${S.qDone[q].out.join('、')} 被這一條排除了。還有 ${left.length} 處站得住。下一條？` : `這一條，三處都沒被排除——沒關係，不是每條線索都能分開它們。下一條？`, 'Normal'); }
    render();
  }
  function concludeC() {
    const h = S.hunch, c = S.circled, line = !h ? '一開始你說不上來，現在證據替你說了。' : h === c ? `你一開始的直覺就是 ${c}。不過現在，你有三條證據撐著它，不只是直覺了。` : `你一開始覺得是 ${h}，證據把它排除了——這不丟臉，這就是推理。`;
    S.stage = 'sort'; say(`${c}！${line}還有一件事：手繪圖上，A 偏得特別多。這代表什麼？把三張紙條分開放。`, 'Surprised'); render();
  }
  function dropSlip(col) {
    if (!S.held || !SORT.find(s => s.id === S.held)) return say('先點一張紙條，再點要放的欄位。', 'Normal');
    const s = SORT.find(x => x.id === S.held); S.held = null;
    if (s.ok !== col) { sfx('card'); render(); return say(`嗯……${s.why}`, 'Thinking'); }
    S.sort[s.id] = col; sfx('place');
    if (Object.keys(S.sort).length === SORT.length) { S.stage = 'done'; say('地圖告訴我們「在哪裡」；她為什麼畫成那樣，要等她自己的話。（原型到此結束：正式版會在開箱後，由紀錄冊回答這一欄。）', 'Normal'); }
    else say(s.why, 'Normal'); render();
  }
  // A：推測先行 → 小蘭追問
  function askA() {
    const h = S.hyp, trap = S.pins.find(e => CARDS[e].trap); if (trap) { S.pins = S.pins.filter(e => e !== trap); render(); return say(CARDS[trap].trap + '（先把它拿下來了）', 'Thinking'); }
    const pc = S.pins.map(e => COND_OF[e]);
    const fails = pc.find(q => F.COND[q].measured(h) && F.COND[q].fail(h)); if (fails) { const ev = QS.find(x => x.id === fails); return say(`你釘的「${CARDS[F.COND[fails].ev].t}」裡，${h} 是「${Object.fromEntries(CARDS[F.COND[fails].ev].rows())[h]}」。條件是「${ev.rule}」——它還撐得住你的推測嗎？`, 'Thinking'); }
    const unmeasured = pc.find(q => !F.COND[q].measured(h)); if (unmeasured) return say(`「${CARDS[F.COND[unmeasured].ev].t}」沒有量 ${h}，它支持不了 ${h}。`, 'Thinking');
    const rival = IDS.find(r => r !== h && !pc.some(q => F.COND[q].measured(r) && F.COND[q].fail(r)));
    if (rival) { hintStep(); return say(`${rival} 也符合你釘的每一張。還有哪一張證據，能把 ${h} 和 ${rival} 分開？`, 'Curious'); }
    const open = QS.find(q => !pc.includes(q.id));   // 每一條都要有證據撐著（不只是其他地點被排除）
    if (open) return say(`其他地點都被你釘的證據排除了。可是信上還有一條「${open.rule}」，${h} 還沒檢查過。`, 'Thinking');
    S.stage = 'done'; sfx('stamp'); say(`${h}——你的推測，每一條證據都撐得住，其他地點也都有證據排除。說服我了！`, 'Surprised'); render();
  }
  // B：連線黑板 → 形成結論
  function concludeB(id) {
    S.links.forEach(l => { const c = CARDS[l.ev]; l.bad = c.trap ? 'trap' : !F.COND[COND_OF[l.ev]].measured(l.id) ? 'nodata' : (l.k === 'out') !== F.COND[COND_OF[l.ev]].fail(l.id) ? 'wrong' : ''; });
    const bad = S.links.find(l => l.bad); S.stage = 'link';
    if (bad) { render(); const c = CARDS[bad.ev]; return say(bad.bad === 'trap' ? c.trap : bad.bad === 'nodata' ? `「${c.t}」沒有量 ${bad.id}。那條線先拿掉吧。` : `「${c.t}」→ ${bad.id} 的那條線，看卡上 ${bad.id} 的數字再想想：真的是「${bad.k === 'out' ? '排除' : '支持'}」嗎？（虛線的那條）`, 'Thinking'); }
    const outBy = r => S.links.some(l => l.id === r && l.k === 'out');
    if (outBy(id)) { render(); return say(`可是你自己連了一條紅線，把 ${id} 排除了。`, 'Thinking'); }
    const rival = IDS.find(r => r !== id && !outBy(r)); if (rival) { render(); return say(`${rival} 沒有任何一條紅線。為什麼不是 ${rival}？`, 'Curious'); }
    const unsup = QS.find(q => !S.links.some(l => l.id === id && l.k === 'sup' && COND_OF[l.ev] === q.id)); if (unsup) { render(); return say(`其他地點都排除了。不過 ${id} 符合「${unsup.rule}」嗎？連一條綠線給我看。`, 'Curious'); }
    S.circled = id; S.stage = 'done'; sfx('stamp'); render(); say(`${id}！每條線都對得上，其他地點也都有紅線。黑板整理得很清楚！`, 'Surprised');
  }

  // ---------- 提示（三級，不說答案） ----------
  function hintKey() { return S.mode + S.stage + (S.active || '') + Object.keys(S.qDone).join(''); }
  function hintStep() { const k = hintKey(); if (k !== S.hintKey) { S.hintKey = k; S.hint = 0; } S.hint++; }
  const HINTS = {
    Chunch: ['不用答對，只是先寫下你的直覺。', '看看三張地點照片：你覺得哪裡像會合棚？', '真的說不上來的話，點任何一處都可以；等一下證據會告訴我們。'],
    Cq: ['三張便條，是信和紀錄留下的三個條件。從哪一條開始都可以。', '先點一張便條，再想：手帖裡哪一張證據，量的就是這個？', '「直線距離」「沿路走」「房子變成什麼」——每一張證據只回答其中一種。'],
    Ccross: ['看卡上每一列的數字，和便條上的條件比一比。', '一處一處來：數字有沒有跨過條件的那條線？', '跨過線的那一處打 ✕；一處都沒跨過也可以直接按「這一條比完了」。'],
    Ccircle: ['被打 ✕ 的地點，都有證據排除它了。', '還沒有 ✕ 的地點，是三條都撐得住的。', '把那一處圈起來。'],
    Csort: ['「量得到、別人也能重做」的，是地理證據。', '說得通、但也可能有別的原因的，是推測。', '「她在乎什麼」，只有她自己的話能說明。'],
    Ahyp: ['先寫下一個推測，錯了也沒關係。', '點任何一個地點，當作你的推測。', '推測不會扣分，小蘭會幫你檢查。'],
    Apin: ['拿起一張證據，釘在你的推測上。', '好的推測，要每一條都撐得住，還要能說明「為什麼不是別處」。', '信上有三個條件：距離、路線、房子的變化。'],
    Blink: ['點一張證據，再點一個地點，選「支持」或「排除」。', '每張證據只回答一種問題；看卡上的數字決定是支持還是排除。', '要下結論前，其他地點最好都有一條紅線。'],
    Bconcl: ['點你認為的那個地點。', '有紅線的地點，是你自己排除的。', '沒有紅線、又有綠線撐著的那一處。'],
  };
  function hint() { const k = hintKey(); if (k !== S.hbKey) { S.hbKey = k; S.hb = 0; } const list = HINTS[S.mode + S.stage] || ['已經整理得很好了！']; say(list[Math.min(S.hb, list.length - 1)] + (S.hb < list.length - 1 ? '（還想不到，可以再問我一次）' : ''), 'Thinking'); S.hb++; }

  // ---------- 拖曳（桌機滑鼠、手機手指都可以；點選也能完成同樣的事） ----------
  function dragify() {
    $$('#tray .ev, .slip[data-slip]').forEach(el => { el.onpointerdown = e => { if (e.button > 0) return; const sx = e.clientX, sy = e.clientY; let ghost = null;
      const mv = ev => { if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return; if (!ghost) { ghost = el.cloneNode(true); ghost.classList.add('ghost-drag'); document.body.appendChild(ghost); el.classList.add('dragging'); }
        ghost.style.transform = `translate(${ev.clientX - 60}px,${ev.clientY - 40}px) rotate(-3deg)`; };
      const up = ev => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); if (!ghost) return; ghost.remove(); el.classList.remove('dragging');
        const t = document.elementsFromPoint(ev.clientX, ev.clientY).find(n => n.dataset && (n.dataset.q || n.dataset.cand || n.dataset.col)); if (!t) return;
        if (el.dataset.ev) S.held = el.dataset.ev; else S.held = el.dataset.slip;
        if (t.dataset.q) tapQ(t.dataset.q); else if (t.dataset.cand) tapCand(t.dataset.cand); else dropSlip(t.dataset.col); };
      document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); }; });
  }

  const INTRO = { C: '會合棚在 A、B、C 哪裡？先別急著看證據——你心裡現在覺得是哪一處？點一個地點。', A: '會合棚在哪裡？先寫下你的推測：點一個地點。', B: '把手帖裡的證據，和三個地點連起來。紅線排除、綠線支持；連完再下結論。' };
  function start(mode) { S = fresh(mode); render(); say(INTRO[mode], 'Curious'); }
  $$('.pb-modes button').forEach(b => b.onclick = () => { sfx('paper'); start(b.dataset.mode); });
  $('#pb-hint').onclick = hint; $('#pb-reset').onclick = () => start(S.mode);
  if (window.Sfx) $('#pb-snd').innerHTML = Sfx.control({ text: true }), Sfx.wire($('#pb-snd'));
  addEventListener('resize', () => requestAnimationFrame(strings));
  window.__pb = { get S() { return S; }, start, F };
  start(new URLSearchParams(location.search).get('mode') || 'C');
})();
