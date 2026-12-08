/* 黃昏事務所 2.0｜第二日「失真的世界」、第三日「記錯的鐵道」（R3；GDD V0.3 第 05、06 節＋V0.3.3）
   結構沿用第四日：事務所 → 地圖室 → 工作畫面（疊在房間上）→ 推理板 → 結案；畫面樣式沿用 day4.css 的類別。
   K- 虛構案件（證據 E04–E09，案件答案與相依不變）：
     D2 配準台（T03）：記憶手繪圖 ↔ 虛構案件參考圖，配 ≥4 組控制點做仿射配準（E04）；疊合後指出對不上的記號（E05）；記憶圖釘（T04）釘候選 A/B/C（E06）。
     D3 路線工作台：比對記憶描線與案件交通圖，指出錯的一段（E07，不做頂點編輯）；等距銅規（T06）雙環域（E08）；路網紡線（T07）年代路網（E09）。
   R- 真實地方調查（研究紀錄，不寫 E 證據）：地圖室第一層抽屜打開 GIS 調查台（js/desk.js）。
   運算全部用 js/gis 已驗證的函式，從案件幾何實算；不寫死候選或答案。配準門檻 15 m 沿用原型值（待確認）。 */
(function () {
  'use strict';
  const G = window.GIS, C = window.CASE, EV = window.G2Evidence, GS = window.G2State, RS = window.G2Research;
  const $ = s => document.querySelector(s);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f0 = v => Math.round(v).toLocaleString('en-US'), f1 = v => (Math.round(v * 10) / 10).toFixed(1);
  const IMG = '../assets/img/', ART = 'art/', PROP = ART + 'props/';
  const FIC = '<span class="fic">虛構案件資料</span>';
  const sfx = n => window.Sfx && Sfx.play(n);
  const say = (l, o) => window.G2Vn.say(l, o);
  const guide = (t, m) => say([['alan', t, m || 'Thinking']], { kind: 'guide' });
  let X = null;
  const S = () => X.S;
  const save = () => X.save();
  const ok = k => EV.status(S(), k) === '有效';
  const wait = ms => new Promise(r => setTimeout(r, window.G2Front && G2Front.reduced() ? 0 : ms));
  const REG_MAX = 15;   // 檢核 RMSE 上限（公尺）：沿用 GIS 原型的值，待製作人確認
  const day = () => S().day;
  const Q = () => S()['d' + day()];

  // ---------- 狀態（選填欄位 d2／d3，向後相容，不升版；作法同 d4） ----------
  const FRESH = {
    2: () => ({ v: 1, step: 'office', room: 'office', seen: {}, sketch: false, pairs: [], pick: null, mism: null, pins: [], place: null, bpins: [], hints: {}, env: {}, drawers: {}, wrong: 0 }),
    3: () => ({ v: 1, step: 'office', room: 'office', seen: {}, lin: false, transit: false, marked: [], tab: 'rail', rS: 200, rR: 50, year: 1985, keep: [], bpins: [], hints: {}, env: {}, drawers: {}, wrong: 0 }),
  };
  function ensure(d) {
    d = d || day(); const s = S(), k = 'd' + d;
    if (!s[k] || s[k].v !== 1) s[k] = FRESH[d]();
    const q = s[k], f = FRESH[d](); Object.keys(f).forEach(x => { if (q[x] === undefined) q[x] = f[x]; });
    if (!['office', 'maproom'].includes(q.room)) q.room = 'office';
    return q;
  }
  const handles = d => d === 2 || d === 3;
  const closed = d => { const q = S()['d' + d]; return !!(q && q.step === 'closed'); };

  // ---------- 案件幾何（E04–E09；全部實算） ----------
  const skLm = id => C.sketch.landmarks.find(l => l.id === id), refLm = id => C.landmarks.find(l => l.id === id);
  function regFit(pairs) {
    const fit = G.fitAffine(pairs.map(p => ({ id: p.sk + '→' + p.ref, src: skLm(p.sk).uv, dst: refLm(p.ref).ref })));
    const ck = G.checkpoints(fit.params, C.sketch.checks.map(k => ({ id: k.id, src: k.uv, dst: C.checks.find(x => x.id === k.id).ref })));
    return { fit, ck, good: fit.n >= 4 && ck.rmse != null && ck.rmse <= REG_MAX };
  }
  const marks = P => C.sketch.sites.map(st => { const pred = G.applyAffine(P, st.uv), near = C.sites.map(x => ({ id: x.id, d: G.dist(pred, x.ref), ref: x.ref })).sort((a, b) => a.d - b.d)[0];
    return { id: st.id, pred, snapped: near.d <= C.snapTol ? near.id : null, xy: near.d <= C.snapTol ? near.ref : null, offset: near.d }; });
  const regParams = () => { const r = S().evidence.results.E04; return r && !r.stub && r.result && r.result.params ? r.result.params : null; };
  const candIds = () => { const r = S().evidence.results.E06; return r && r.conclusion && Array.isArray(r.conclusion.pins) ? r.conclusion.pins : []; };
  const railLine = () => { const r = S().evidence.results.E07; return r && r.result && r.result.line ? r.result.line : C.railRef; };
  const buffer = (rS, rR) => G.bufferSelect(candIds().map(id => ({ id, xy: C.sites.find(s => s.id === id).ref })), C.station, railLine(), rS, rR);
  const walk = year => candIds().map(id => { let r = { reachable: false, length: null, nodes: [] }; try { r = G.shortestPath(C.network, year, 'S', id); } catch (e) { /* 不在路網上 */ } return Object.assign({ id }, r, { pass: r.reachable && r.length <= C.letter.walkMax + G.EPS }); });
  const wrongSegs = () => C.railStart.slice(1).map((p, i) => [C.railStart[i], p]).map((s, i) => ({ i, bad: G.hausdorff(s, C.railRef) > C.railTol })).filter(x => x.bad).map(x => x.i);
  const COMP = {
    E04: s => { const q = s.d2; const R0 = regFit(q.pairs); if (!R0.good) throw new Error('配準未通過');
      return { result: { params: R0.fit.params, pairs: q.pairs.slice(), rmse: R0.fit.rmse, check: R0.ck.rmse, card: { rows: [['控制點', `${R0.fit.n} 組`], ['檢核誤差', `${f1(R0.ck.rmse)} m`]] } }, conclusion: { ok: true } }; },
    E05: s => { const M = marks(regParams()), worst = M.slice().sort((a, b) => b.offset - a.offset)[0];
      return { result: { offsets: M.map(m => ({ id: m.id, offset: +m.offset.toFixed(1) })), card: { rows: [['對得最差的記號', `✕${worst.id}（偏 ${f1(worst.offset)} m）`]] } }, conclusion: { mismatch: worst.id } }; },
    E06: s => { const ids = s.d2.pins.slice().sort(); return { result: { pins: ids, card: { rows: [['候選圖釘', ids.join('、')], ['來源', '林月琴的記憶圖（虛構）']] } }, conclusion: { pins: ids } }; },
    E07: () => ({ result: { line: C.railRef.map(p => p.slice()), length: G.lineLength(C.railRef), hd: G.hausdorff(C.railRef, C.railRef), card: { rows: [['修正', '依案件交通圖改正彎錯的兩段'], ['鐵道長度', `${f0(G.lineLength(C.railRef))} m`]] } }, conclusion: { ok: true } }),
    E08: () => { const r = buffer(C.letter.rStation, C.letter.rRail), pass = r.filter(x => x.pass).map(x => x.id);
      return { result: { detail: r, card: { rows: [['車站 400 m＋鐵道 100 m', pass.join('、') || '無']] } }, conclusion: { pass } }; },
    E09: () => { const r = walk(C.letter.year), pass = r.filter(x => x.pass).map(x => x.id);
      return { result: { detail: r.map(x => ({ id: x.id, reachable: x.reachable, length: x.length, pass: x.pass })), card: { rows: [['1966 年步行 600 m 內', pass.join('、') || '無']].concat(r.map(x => [`${x.id} 步行`, x.reachable ? `${f0(x.length)} m` : '走不到'])) } }, conclusion: { pass } }; },
  };
  const put = k => { const out = COMP[k](S()); EV.put(S(), k, out); return out; };

  // ---------- SVG：虛構案件參考圖（平面公尺，y 向上）與記憶手繪圖（紙面 mm，y 向下） ----------
  const P = p => [p[0], -p[1]];
  const VB = '-150 -320 600 550';
  const pl = (pts, a) => `<polyline points="${pts.map(p => P(p).join(',')).join(' ')}" fill="none" ${a || ''}/>`;
  const ci = (p, r, a) => `<circle cx="${P(p)[0]}" cy="${P(p)[1]}" r="${r}" ${a || ''}/>`;
  const tx = (p, t, a, dx = 0, dy = 0) => `<text x="${P(p)[0] + dx}" y="${P(p)[1] + dy}" ${a || ''}>${esc(t)}</text>`;
  function refBase(opt = {}) {
    const net = C.network, yr = opt.year || 1966; let h = '';
    if (opt.roads !== false) net.edges.forEach(e => { const a = net.nodes[e.a], b = net.nodes[e.b], on = G.edgeActive(e, yr);
      h += pl([a, b], `stroke="${e.id === 'e7' ? '#8a7a66' : on ? '#b08a5a' : '#cfc4b4'}" stroke-width="${e.id === 'e7' ? 3 : 7}" stroke-dasharray="${e.id === 'e7' ? '10 6' : on ? '' : '6 6'}" stroke-linecap="round"`); });
    if (opt.rail !== false) h += pl(C.railRef, `stroke="#555" stroke-width="3" stroke-dasharray="${opt.railFaint ? '3 7' : ''}" opacity="${opt.railFaint ? .65 : 1}"`);
    C.landmarks.concat(C.checks).forEach(l => { const ck = l.id.startsWith('CP'), sel = opt.sel && opt.sel(l);
      h += `<g class="kl ${ck ? 'ck' : ''} ${sel || ''}" ${!ck && opt.hit ? `data-ref="${l.id}"` : ''}>${ci(l.ref, ck ? 6 : 9, `fill="${ck ? '#fff' : '#f3d29a'}" stroke="${ck ? '#3a6ea5' : '#7a2f26'}" stroke-width="2.4" ${ck ? 'stroke-dasharray="3 2"' : ''}`)}${!ck && opt.hit ? ci(l.ref, 26, 'fill="transparent" class="hit"') : ''}</g>` + tx(l.ref, (ck ? '檢核・' : '') + l.name, 'class="kt"', 12, -9); });
    h += tx(C.station, '★ 車站', 'class="kt b"', 10, 22);
    return h;
  }
  const refSvg = (inner, id, cap) => `<figure class="kmap"><figcaption>${cap}</figcaption><svg viewBox="${VB}" id="${id}" role="img" aria-label="${esc(cap.replace(/<[^>]+>/g, ''))}"><rect x="-150" y="-320" width="600" height="550" fill="#f1e6cc"/>${inner}</svg></figure>`;
  // 記憶手繪圖：PR-04 紙張只是背景（紙上沒有任何線條）；道路、鐵道、地標、檢核點、✕ 全部由程式依案件幾何畫
  const SKB = (() => { const pts = C.sketch.landmarks.map(l => l.uv).concat(C.sketch.checks.map(k => k.uv), C.sketch.sites.map(s => s.uv), C.sketch.rail); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs) - 18, y0 = Math.min(...ys) - 18; return `${x0} ${y0} ${Math.max(...xs) - x0 + 18} ${Math.max(...ys) - y0 + 18}`; })();
  const PAPER = 'art/props/PR-04.webp';
  /** 紙張放在手繪圖座標系（uv）裡；給 transform 就和線稿用同一組仿射參數一起變換 */
  const paperImg = (tf, op) => { const [x, y, w, h] = SKB.split(' ').map(Number), m = 8;
    return `<image class="sk-paper" href="${PAPER}" x="${x - m}" y="${y - m}" width="${w + 2 * m}" height="${h + 2 * m}" preserveAspectRatio="none" ${tf ? `transform="${tf}"` : ''} ${op != null ? `opacity="${op}"` : ''} pointer-events="none"/>`; };
  /** 配準副本的 SVG 變換：案件座標 = 仿射(uv)，畫面座標 = P(案件座標) = (x, −y)。與 G.applyAffine 逐點運算等價 */
  const regMatrix = R => `matrix(${R.a} ${-R.d} ${R.b} ${-R.e} ${R.c} ${-R.f})`;
  const paperOp = () => { const v = Q().paperOp; return typeof v === 'number' && v >= 0 && v <= 1 ? v : .35; };
  function sketchSvg(opt = {}) {
    const S2 = p => p.join(','), q = Q();
    let h = paperImg() + C.sketch.roads.map(r => `<polyline points="${r.map(S2).join(' ')}" fill="none" stroke="#8b6a45" stroke-width="1.6" stroke-linecap="round"/>`).join('');
    h += `<polyline points="${C.sketch.rail.map(S2).join(' ')}" fill="none" stroke="#4a3a2a" stroke-width="2.2"/><polyline points="${C.sketch.rail.map(S2).join(' ')}" fill="none" stroke="#f3e6c8" stroke-width=".9" stroke-dasharray="3 3"/>`;
    C.sketch.landmarks.forEach(l => { const pi = q.pairs ? q.pairs.findIndex(p => p.sk === l.id) : -1, sel = q.pick === l.id;
      h += `<g class="kl ${sel ? 'pick' : pi >= 0 ? 'paired' : ''}" ${opt.hit ? `data-sk="${l.id}"` : ''}><circle cx="${l.uv[0]}" cy="${l.uv[1]}" r="3.6" fill="#f6e7c4" stroke="#5a3a22" stroke-width="1.2"/>${opt.hit ? `<circle cx="${l.uv[0]}" cy="${l.uv[1]}" r="11" fill="transparent" class="hit"/>` : ''}</g><text class="sk-t" x="${l.uv[0] + 5}" y="${l.uv[1] - 4}">${esc(l.name)}${pi >= 0 ? ' #' + (pi + 1) : ''}</text>`; });
    C.sketch.checks.forEach(k => { h += `<text class="sk-t faint" x="${k.uv[0] + 4}" y="${k.uv[1] - 3}">${esc(k.name)}</text><circle cx="${k.uv[0]}" cy="${k.uv[1]}" r="2.4" fill="none" stroke="#7a6a5a" stroke-dasharray="1.5 1"/>`; });
    C.sketch.sites.forEach(s => { h += `<text class="sk-x" x="${s.uv[0] - 3.5}" y="${s.uv[1] + 3.5}">✕</text><text class="sk-t red" x="${s.uv[0] + 5}" y="${s.uv[1] + 3}">${s.id}</text>`; });
    return `<figure class="kmap sketch"><figcaption>林月琴的記憶手繪圖・原稿（唯讀）${FIC}</figcaption><svg viewBox="${SKB}" id="sk-svg" role="img" aria-label="記憶手繪圖">${h}</svg></figure>`;
  }

  // ---------- 畫面框架 ----------
  const PLACE = { office: '事務所', maproom: '地圖室', work: '地圖室・調查桌', reason: '推理板', closed: '事務所' };
  function render() {
    const q = ensure(); X.place(PLACE[q.step] || '事務所');
    const el = $('#scene'); el.className = 'scene-wrap'; delete el.dataset.view;
    (q.room === 'office' ? rOffice : rMap)(el);
    if (q.step === 'work') rWork(); else if (q.step === 'reason') rWork(true);
    goalChip();
  }
  function go(step) {
    const q = Q(), from = q.room;
    if (step === 'office' || step === 'closed') q.room = 'office'; else if (step === 'maproom' || step === 'work') q.room = 'maproom';
    q.step = step; save();
    if (q.room !== from && !(window.G2Front && G2Front.reduced())) { const f = document.createElement('div'); f.className = 'd4-fade'; document.body.appendChild(f); sfx('drawerClose'); setTimeout(() => { render(); f.classList.add('out'); setTimeout(() => f.remove(), 420); }, 380); }
    else render();
  }
  const leave = () => go(Q().step === 'closed' || closed(day()) ? 'closed' : Q().room);
  const GOAL = { 2: '記憶手繪圖上的三個記號，在案件圖上是哪裡？', 3: '信上的三個條件，哪些地點都符合？' };
  function goalChip() {
    let g = $('#d4-goal'); if (!g) { g = document.createElement('button'); g.type = 'button'; g.id = 'd4-goal'; g.className = 'd4-goal'; $('#scene').appendChild(g); }
    g.innerHTML = `<small>今日目標</small>${closed(day()) ? '今天的調查已經結案' : GOAL[day()]}`;
    g.onclick = () => X.openNotebook('goal');
  }
  function flavor(key, lines) { const q = Q(), n = q.env[key] = (q.env[key] || 0) + 1; save(); return say([lines[(n - 1) % lines.length]]); }

  // ---------- 事務所 ----------
  const TODAY = {
    2: { k: 'sketch', label: '記憶手繪圖', has: () => true, art: `<svg viewBox="0 0 60 44" aria-hidden="true"><rect x="2" y="2" width="56" height="40" rx="2" fill="#f3e2bd" stroke="#9c6a40"/><path d="M8 30 C20 26 30 32 52 14" stroke="#8b6a45" fill="none" stroke-width="2"/><path d="M8 18 H50" stroke="#4a3a2a" stroke-width="2"/><text x="36" y="34" font-size="9" fill="#ad454c">✕</text></svg>` },
    3: { k: 'testimony', label: '林伯的證詞卡', has: () => Q().lin, art: `<svg viewBox="0 0 60 44" aria-hidden="true"><rect x="4" y="4" width="52" height="36" rx="2" fill="#fbf0da" stroke="#9c6a40"/><path d="M10 14h40M10 21h34M10 28h38" stroke="#7a5544" stroke-width="2"/></svg>` },
  };
  function rOffice(el) {
    const q = Q(), d = day(), T = TODAY[d], done = closed(d), tod = T.has();
    const HOT = [['window', 'hot', 'left:6%;top:9%;width:18.5%;height:46%', '窗外'], ['board', 'hot', 'left:31%;top:9%;width:38%;height:39%', '推理板'], ['lamp', 'hot desk', 'left:27%;top:46%;width:9%;height:19%', '桌燈'],
      ['letter', 'hot desk', 'left:47.5%;top:59.5%;width:10%;height:7.5%', '舊信'], ['plan', 'hot desk', 'left:58.5%;top:59%;width:11%;height:9.5%', '調查日誌'], ['chest', 'hot', 'left:5.5%;top:57%;width:17.8%;height:33%', '木箱'],
      ['door', 'hot door', 'left:78%;top:12%;width:16.5%;height:76%', doorLabel()]];
    const TAG = { window: 'left:15%;top:5%', board: 'left:50%;top:48.5%', lamp: 'left:31.5%;top:42%', letter: 'left:51%;top:53.4%', plan: 'left:64%;top:69.5%', chest: 'left:13%;top:52%', door: 'left:87%;top:7.5%', today: 'left:40.5%;top:54%' };
    el.innerHTML = `<section class="room d4-office ${q.env.lampOff ? 'lamp-off' : ''}" data-view="office"><div class="box">
      <img class="bgimg" src="${IMG}room.jpg" alt="" aria-hidden="true">
      <img class="desk-item denv" src="${IMG}envelope.svg" alt="" aria-hidden="true"><img class="desk-item jrn" src="${IMG}journal.svg" alt="" aria-hidden="true"><img class="desk-item jrn-mark" src="${IMG}jrn_mark.svg" alt="" aria-hidden="true">
      <div class="lamp-glow" aria-hidden="true"></div>
      ${tod ? `<button type="button" class="hot today-obj k-today ${q.seen[T.k] ? '' : 'unread'}" id="today-obj" data-go="today" data-tag="today" aria-label="${T.label}">${T.art}</button>` : ''}
      <div class="vignette" aria-hidden="true"></div>
      ${HOT.map(([k, c, pos, t]) => `<button type="button" class="${c}" data-go="${k}" data-tag="${k}" id="hot-${k}" style="${pos}" aria-label="${t}"></button>`).join('')}
      ${HOT.map(([k, , , t]) => `<span class="tag" data-for="${k}" style="${TAG[k]}">${t}</span>`).join('')}${tod ? `<span class="tag" data-for="today" style="${TAG.today}">${T.label}</span>` : ''}
      <button type="button" class="hot-help" id="hot-help" aria-pressed="false"><span aria-hidden="true">✦</span> 顯示可調查的物件</button></div>
    <div class="room-dock" aria-label="事務所的物件"><div class="dock-main">
      ${tod ? `<button type="button" data-go="today" class="dk today" id="dk-today"><span>${T.label}</span></button>` : ''}
      <button type="button" data-go="board" class="dk" id="dk-board"><span>推理板</span></button>
      <button type="button" data-go="door" class="dk door" id="dk-door"><svg viewBox="0 0 40 48" aria-hidden="true"><rect x="6" y="3" width="28" height="42" rx="2" fill="#8a5232" stroke="#4a2617" stroke-width="2"/><rect x="11" y="8" width="18" height="14" fill="#f2c56a"/><circle cx="28" cy="28" r="2" fill="#d4a24b"/></svg><span>${doorLabel()}</span></button></div>
      <nav class="dock-more" style="display:flex" aria-label="其他物件">${[['plan', '調查日誌'], ['letter', '舊信'], ['chest', '木箱'], ['window', '窗外'], ['lamp', '桌燈']].map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join('')}</nav></div></section>`;
    const room = el.querySelector('.room');
    room.querySelectorAll('.hot[data-tag]').forEach(h => { const t = room.querySelector(`.tag[data-for="${h.dataset.tag}"]`);
      const on = () => t && t.classList.add('show'), off = () => t && t.classList.remove('show');
      h.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') on(); }); h.addEventListener('pointerleave', off); h.addEventListener('focus', on); h.addEventListener('blur', off); });
    room.querySelectorAll('[data-go]').forEach(b => b.onclick = async () => { if (window.G2Vn.busy()) return; sfx('place'); await wait(120); OFFICE[b.dataset.go](); });
    const hh = $('#hot-help'); hh.onclick = () => { const on = room.classList.toggle('reveal'); hh.setAttribute('aria-pressed', on); };
    if (!q.seen.intro) { q.seen.intro = true; save(); INTRO[d](); }
  }
  const doorLabel = () => { const q = Q(); if (closed(day())) return '今天的調查結束'; if (day() === 3 && !q.lin) return q.seen.knock ? '有人敲門' : '門'; return '前往地圖室'; };
  const OFFICE = {
    door: () => { const q = Q(); if (closed(day())) return X.askEnd();
      if (day() === 3 && !q.lin) { if (!q.seen.knock) return say([['alan', '偵探，先等等，好像有人要來。', 'Curious']]); return linVisit(); }
      go('maproom'); },
    today: () => day() === 2 ? openSketch() : openTestimony(),
    letter: () => openLetter(),
    plan: () => X.openSched(),
    board: () => { if (closed(day())) return X.openNotebook('goal'); go('reason'); },
    chest: () => X.openChest ? X.openChest() : say([['alan', '三枚黃銅印記的位置都還空著。', 'Normal']]),
    window: () => flavor('window', [['me', '窗外的街道，和舊地圖上的樣子已經不一樣了。', 'Normal'], ['alan', '可是路口的位置，好像還留著以前的影子。', 'Curious']]),
    lamp: () => { const q = Q(); q.env.lampOff = !q.env.lampOff; save(); sfx('place'); $('.d4-office').classList.toggle('lamp-off', q.env.lampOff); },
  };
  function openLetter() {
    sfx('paper'); const L = X.LETTER, dd = S().daysDone, lines = L.slice(0, 4).map((t, i) => ({ t, i })).filter(x => dd.includes(x.i));
    const orig = lines.filter(x => x.i !== 3), late = lines.find(x => x.i === 3);
    X.modal(`<div class="paper-kicker">林月琴的舊信（虛構）</div><h2>沒有寄出的信</h2>
      <div class="letter-wrap"><img class="letter-art" src="${PROP}PR-01A.webp" alt="褪色的信封與信紙（插畫）"><div class="letter-copy">${orig.map(x => `<p>「${esc(x.t)}」</p>`).join('') || '<p>信上的字還看不清楚。</p>'}</div></div>
      ${late ? `<div class="late-card"><small>晚年附註（筆跡較新）</small><p class="late-note">「${esc(late.t)}」</p></div>` : ''}<p class="small">信件內容為虛構台詞草案（GDD V0.3）。</p>`);
  }
  // 第二日：記憶手繪圖（原稿唯讀）
  function openSketch() {
    const q = Q(); sfx('paper');
    X.modal(`<div class="paper-kicker">信封裡夾著的圖 ${FIC}</div><h2>林月琴的記憶手繪圖</h2><div class="k-sk-view">${sketchSvg()}</div>
      <p class="small">外婆憑記憶畫的地圖：有車站、鐵道、廟、橋……還有三個紅色的 ✕。原稿只看不改；要比對，得在地圖室做一份「配準副本」。</p>
      `, null, async () => {
      if (q.sketch) return; q.sketch = true; q.seen.sketch = true; save(); render();
      await say([['alan', '三個 ✕！外婆在三個地方做了記號。', 'Surprised'], ['me', '可是這張圖是憑記憶畫的。比例、方向，都可能跟真正的地圖不一樣。', 'Thinking'],
        ['alan', '那就把它「對」到案件參考圖上！地圖室的調查桌可以做這件事。', 'Curious']]); });
  }
  // 第三日：林伯（主線證詞，不占行程格）
  async function linVisit() {
    const q = Q();
    await say([['lin', '打擾啦。我姓林，住在車站那頭。聽說你們在找以前糖廠旁邊的棚子？'], ['alan', '林伯好！請坐請坐。', 'Surprised'],
      ['lin', '那一帶我熟。我記得啊，從車站順著那條路走，一下子就到了。'], ['me', '您記得是哪一條路嗎？', 'Thinking'],
      ['lin', '北邊那條嘛，往右彎過去……咦，不對，那條後來好像封起來了。人老了，年代都混在一起。'],
      ['lin', '還有鐵道，我記得在那邊彎了一下。你們那張手描的鐵道，跟我印象裡的也不太一樣就是了。'],
      ['alan', '林伯說的路，是哪一年的路呢……', 'Thinking'], ['me', '記憶不會標年份。我們得用地圖和年代路網來對。', 'Thinking'],
      ['narr', '（林伯留下一張寫著他回憶的小卡，揮揮手走了。）']]);
    q.lin = true; q.seen.knock = true; save(); sfx('paper'); render();
  }
  function openTestimony() {
    const q = Q(); sfx('paper'); q.seen.testimony = true; save();
    X.modal(`<div class="paper-kicker">林伯的證詞卡（虛構人物）</div><h2>「走一下就到了」</h2><div class="k-card"><p>從車站順著北邊那條路走，一下子就到了。</p><p>那條路後來好像封起來了。</p><p>鐵道在那邊彎了一下。</p><p class="small">（記憶沒有標年份。）</p></div>
      <p class="small">證詞是記憶：可能混著不同年代的樣子。不判定誰說謊，用地圖和路網去對。</p>`);
  }
  const INTRO = {
    2: async () => { await (window.G2Chapter ? G2Chapter.idle() : null);
      await say([['alan', '早安！昨天信上的第二句寫著：「照著我記得的那張圖……」', 'Normal'], ['me', '信封裡還夾著一張圖。是林月琴憑記憶畫的。', 'Thinking'],
        ['alan', '今天收到兩樣新道具：記憶圖釘和描圖筆！', 'Surprised'], ['alan', '先看看桌上那張手繪圖吧。', 'Curious']]); },
    3: async () => { await (window.G2Chapter ? G2Chapter.idle() : null);
      await say([['alan', '信上的第三句：「離車站四百公尺內，離鐵道百公尺內，沿舊路走不過六百公尺……」', 'Thinking'], ['me', '三個條件。昨天釘下的三個候選，要一個一個用距離去篩。', 'Thinking'],
        ['alan', '今天收到等距銅規和路網紡線！可是鐵道……昨天那張手繪圖上的鐵道，好像畫歪了。', 'Curious'], ['narr', '（叩、叩。有人敲門。）']]);
      Q().seen.knock = true; save(); render(); },
  };

  // ---------- 地圖室 ----------
  const DRAWERS = [{ n: 1, name: '歷史地圖', tag: 'R-' }, { n: 2, name: '航照影像', tag: 'K-' }, { n: 3, name: '土地利用', tag: 'K-' }, { n: 4, name: '交通路網', tag: 'K-' }, { n: 5, name: '地方文獻', tag: 'R-' }];
  const DR_TOP = [50.8, 58.2, 65.6, 72.9, 79.9], DR_H = [6.9, 6.6, 6.5, 6.4, 6.7];
  function rMap(el) {
    const q = Q();
    el.innerHTML = `<section class="d4-map m2 ${q.env.mlampOff ? 'lamp-off' : ''}" data-view="maproom"><div class="arc mr"><div class="arc-stage mr-stage" id="mr-stage">
        <img class="arc-bg" src="${ART}scenes/maproom.webp" alt="地圖室（插畫，不代表特定建築）"><div class="lamp-glow m2-glow" aria-hidden="true"></div>
        ${DRAWERS.map((d, i) => `<button type="button" class="arc-hot m2-drawer ${q.drawers[d.n] ? 'seen' : ''}" id="dr-${d.n}" data-dr="${d.n}" data-tip="${d.name}" style="left:4.5%;width:29.6%;top:${DR_TOP[i]}%;height:${DR_H[i]}%" aria-label="收納櫃第 ${d.n} 層：${d.name}"><img class="m2-front" src="${PROP}MR-02.webp" alt="" aria-hidden="true"><span class="m2-plate" style="left:51%;top:50%"><b>${d.name}</b></span></button>`).join('')}
        <button type="button" class="arc-hot m2-hot" id="mr-compass" data-tip="羅盤框畫" style="left:9.4%;top:11.2%;width:15.2%;height:23.7%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-window" data-tip="彩繪玻璃窗" style="left:39.2%;top:5.8%;width:21.2%;height:37%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-scrolls" data-tip="掛著的地圖" style="left:67%;top:14.9%;width:13.7%;height:32%"></button>
        <button type="button" class="arc-hot m2-hot" id="mr-desk" data-tip="調查桌" style="left:50.5%;top:55.3%;width:47%;height:19.5%"></button>
      </div></div><button type="button" class="d4-back" id="mr-back">回事務所</button>
      <nav class="d4-dock" aria-label="地圖室的物件">${[['dr-1', '歷史地圖（真實）'], ['dr-4', '交通路網'], ['mr-desk', '調查桌'], ['mr-back', '回事務所'], ['mr-scrolls', '掛著的地圖'], ['mr-compass', '羅盤框畫']].map(([id, t]) => `<button type="button" data-for="${id}" id="dk-${id}">${t}</button>`).join('')}</nav></section>`;
    el.querySelectorAll('.d4-dock [data-for]').forEach(b => b.onclick = () => $('#' + b.dataset.for).click());
    el.querySelectorAll('[data-dr]').forEach(b => b.onclick = () => openDrawer(+b.dataset.dr));
    const bg = fn => () => { if (!window.G2Vn.busy()) fn(); };
    $('#mr-desk').onclick = bg(openDesk);
    $('#mr-back').onclick = () => go('office');
    $('#mr-compass').onclick = bg(() => flavor('mcomp', [['me', '羅盤框畫。手繪圖上沒有指北，方向要靠地標來對。', 'Thinking']]));
    $('#mr-window').onclick = bg(() => flavor('mwin', [['alan', '彩繪玻璃的光落在桌上，地圖都變成暖暖的顏色了。', 'Normal']]));
    $('#mr-scrolls').onclick = bg(() => flavor('mscroll', [['me', '不同年代的地圖複製品。每一張都有自己的比例和畫法。', 'Thinking']]));
  }
  function drawerBody(n) {
    const q = Q(), d = day();
    if (n === 1) return `<p><span class="tag">真實研究資料・R-</span> 大林的真實圖資：1921 年臺灣堡圖、1966 年 Corona 衛星影像、現代正射影像與電子地圖（線上介接，授權未確認，僅供開發測試）。</p>
      <p class="small">這是了解地方的<b>真實調查</b>，和虛構案件分開記錄；不影響案件判定。讀不到圖資時可以改用練習圖，或先略過（記為「待補」）。</p>
      <div class="row"><button type="button" class="primary" id="b-desk">打開 GIS 調查台</button></div>`;
    if (n === 4) return d === 3 ? `<p>${FIC} 案件交通圖（1966 年設定）：車站、鐵道與當年的道路。</p>
      <div class="legend-card"><p>鐵道沿著車站東西筆直延伸。</p><p>道路標有通行的年份；1975 年後有一段封閉。</p></div>
      <div class="row">${q.transit ? '<span class="small">✓ 已攤在調查桌上</span>' : '<button type="button" class="primary" id="b-transit">把交通圖攤到調查桌上</button>'}</div>`
      : `<p>${FIC} 交通路網的圖卷。今天用不上，明天再看。</p>`;
    if (n === 5) return `<div class="dr-tray t5"><img class="dr-bg" src="${PROP}MR-03.webp" alt="" aria-hidden="true"><div class="dr-items"><span class="photo-row"><img src="${ART}photos/IMG_3112.webp" alt="門柱上的字牌照片" loading="lazy"><img src="${ART}photos/IMG_3085.webp" alt="空地上的舊鐵軌照片" loading="lazy"></span></div></div>
      <p class="small"><span class="tag">現場照片</span> 大林糖廠周邊的現況照片（使用者自攝，授權待確認）。只作地方背景，不是案件證據。</p>`;
    return `<p>${FIC} 這一層今天用不上。</p>`;
  }
  function openDrawer(n) {
    if (window.G2Vn.busy()) return;
    const q = Q(), d = DRAWERS[n - 1]; q.drawers[n] = true; save(); sfx('drawer');
    X.modal(`<div class="paper-kicker drawer-kick">地圖收納櫃・第 ${n} 層　<span class="dr-tag">${d.tag === 'R-' ? '真實研究資料' : '虛構案件資料'}</span></div><h2>${d.name}</h2><div class="drawer-in">${drawerBody(n)}</div>
      <div class="row"><button type="button" class="ghost" id="b-drclose">關上抽屜</button></div>`, () => {
      $('#b-drclose').onclick = () => X.closeModal();
      const bd = $('#b-desk'); if (bd) bd.onclick = () => { X.closeModal(); openGis(); };
      const bt = $('#b-transit'); if (bt) bt.onclick = async () => { q.transit = true; save(); sfx('item'); X.closeModal(); render();
        await guide('案件交通圖攤在調查桌上了！拿它和手繪圖上的鐵道比一比。', 'Surprised'); };
    });
    $('#modal').classList.add('m-drawer');
  }
  function openDesk() {
    const q = Q(), d = day();
    if (d === 2 && !q.sketch) return say([['me', '桌上空空的。先看看事務所桌上那張手繪圖，才知道要對什麼。', 'Thinking']]);
    if (d === 3 && !q.transit) return say([['me', '要比對鐵道，得先找到案件的交通圖。收納櫃裡應該有。', 'Thinking']]);
    go('work');
  }

  // ---------- R- 真實地方調查（GIS 調查台） ----------
  const R_TASKS = {
    2: [{ id: 'R-D2-01', kind: 'check', short: '今昔比對', title: p => p ? '練習：勾選一項，練習記錄觀察' : '用捲簾比較 1921 年堡圖和現代影像，記下你看到的今昔差異',
      options: ['車站和鐵路的位置，兩個年代都看得到', '市街範圍變大了', '糖廠一帶出現大片整齊的建物', '有些舊路還在，有些不見了', '看不出明顯差異'],
      hints: ['同一個地方，1921 年和現在長得一樣嗎？', '拖中間的捲簾，左邊是 1921 年堡圖，右邊是現代影像；放大到車站和糖廠一帶。', '在「任務」分頁勾選你看到的差異，按「記下觀察」。沒有標準答案。'] },
    { id: 'R-D2-02', kind: 'pin', target: 'station', radius: 200, short: '照片中的大林車站', title: p => p ? '練習：看照片，在練習圖的車站點位附近放圖釘' : '看現場照片，在現代影像上找出照片裡的大林車站',
      ok: '找到了：圖釘在臺鐵大林站現代點位 200 公尺內，照片和地圖說的是同一個地方', no: '照片裡是站房和站前廣場，旁邊就是鐵路。沿著鐵路往市街找找看。',
      photo: { img: ART + 'photos/IMG_2994.webp', title: '大林車站正面', when: '2026-11-28 16:03（相機時間，未校驗）', note: '使用者自攝；路人與車牌已模糊；地點已確認', html: '<p>站房、站前廣場、「大林」站名牌。照片沒有 GPS，要靠地圖上的地標來找位置。</p>' },
      hints: ['先打開照片看看：站房前面有什麼？', '車站一定在鐵路上。把捲簾往左拖，看現代影像上鐵路和市街交會的地方。', '按「圖釘」，點在鐵路旁、站前有廣場的地方。我幫你打開參考鐵路了。'],
      cue: c => { c.L0.rail = true; c.drawOv(); c.renderPanes(); } }],
    3: [{ id: 'R-D3-01', kind: 'line', short: '1921 鐵道（練習數化）', title: p => p ? '練習：在練習圖上描一條線' : '在 1921 年堡圖上，沿著車站附近的鐵道描一段線（練習數化，不判對錯）',
      hints: ['舊地圖上的鐵道，長什麼樣子？', '把捲簾拖到右邊，讓 1921 年堡圖露出來；鐵道是黑白相間的線。放大到車站附近。', '按「描線」，沿著黑白相間的鐵道點幾個點，再按「完成這條線」。'] },
    { id: 'R-D3-02', kind: 'measure', short: '車站到糖廠', title: p => p ? '練習：量測兩個參考點位的距離' : '用描圖筆的量測功能，量車站到糖廠的直線距離',
      hints: ['車站離糖廠有多遠？', '地圖上兩個圓點是參考點位：綠框是車站（位置已確認），紅框是糖廠代表點（待驗證）。', '按「量測」，先點車站圓點，再點糖廠圓點。'] }],
    4: [{ id: 'R-D4-01', kind: 'pin', target: 'factory', observe: true, short: '糖廠廠區（1966）', title: p => p ? '練習：在練習圖上糖廠點位附近放圖釘' : '在 1966 年衛星影像上找到大林糖廠的廠區，放一枚圖釘（觀察）',
      note: d => `觀察・待考證：圖釘距糖廠代表點約 ${Math.round(d)} m（糖廠點位待驗證，只作參考）`,
      hints: ['糖廠在車站的北邊。', '拖捲簾，左邊是 1966 年 Corona 影像；找一大片整齊的建物和空地。', '按「圖釘」，點你認為的廠區。這題記成觀察。'] },
    { id: 'R-D4-02', kind: 'pin', target: 'station', observe: true, short: '1966 年的車站', title: p => p ? '練習：任選一處練習記錄觀察' : '在 1966 年影像上，標出你認為當年車站所在的位置（觀察，不判對錯）',
      note: d => `觀察・待考證：距今日車站點位約 ${Math.round(d)} m（當年站址未確認）`,
      hints: ['1966 年的車站在哪裡？和今天一樣嗎？', '把捲簾拖到右邊，讓 1966 年影像露出多一點，找鐵路和市街。', '按「圖釘」，點你認為的位置。這題沒有對錯。'] },
    { id: 'R-D4-03', kind: 'check', short: '今昔變化', title: p => p ? '練習：勾選一項，練習記錄觀察' : '比較糖廠一帶的今昔，記下你看到的變化（沒有標準答案）',
      options: ['出現大片整齊的深色面板（新設施）', '廠區內建物變少或變多', '農田的分界改變', '鐵道線看不到了', '看不出明顯差異'],
      hints: ['同一個地方，兩個年代看起來一樣嗎？', '把捲簾來回拖，注意顏色或形狀突然改變的地方。', '在「任務」分頁勾選你看到的變化。只看影像不能確定原因。'] }],
  };
  const DESK = {
    2: { title: '時空透視鏡', toolId: 'T03', left: ['JM20K_1921', 'Taiwan_Corona_1966', 'TM150K_1953'], right: ['PHOTO2', 'EMAP', 'OSM'],
      intro: [['alan', '這是真實的大林！左邊是 1921 年的臺灣堡圖，右邊是現代影像。', 'Surprised'], ['me', '這邊是真實調查，和案件分開記。先比一比今昔，再找出照片裡的車站。', 'Thinking']] },
    3: { title: '描圖筆', toolId: 'T05', left: ['JM20K_1921', 'TM150K_1953', 'Taiwan_Corona_1966'], right: ['PHOTO2', 'EMAP', 'OSM'],
      intro: [['alan', '今天在真實的舊地圖上練習「數化」：把鐵道描成一條線。', 'Curious'], ['me', '舊地圖本身也有誤差，所以描的線不判對錯。組員畫的鐵道只當參考。', 'Thinking']] },
    4: { title: '時空透視鏡', toolId: 'T03', left: ['Taiwan_Corona_1966', 'JM20K_1921', 'TM150K_1953'], right: ['PHOTO2', 'EMAP', 'OSM'],
      intro: [['alan', '左邊是 1966 年的衛星影像，右邊是現代的正射影像，都是真實的地圖。', 'Curious'], ['me', '真實的地方，和案件的底片分開看。先找找糖廠在哪裡。', 'Thinking']] },
  };
  function openGis(d) {
    d = d || day(); const cfg = DESK[d];
    if (!window.G2Desk) return X.toast('調查台尚未載入');
    const tid = cfg.toolId; if (S().tools[tid] && S().tools[tid].got) GS.markFirstUse(S(), tid, d);
    save();
    return window.G2Desk.open(Object.assign({ X, day: d, tasks: R_TASKS[d] }, cfg)).then(() => { if (handles(day())) render(); });
  }

  // ---------- 工作畫面（調查桌）與推理板 ----------
  function rWork(reason) {
    const w = document.createElement('div'); w.className = 'd4-workwrap'; w.innerHTML = `<div class="d4-work k-work" id="work" data-step="${reason ? 'reason' : 'k' + day()}"><div class="board" id="board"></div><div class="side" id="side"></div><button type="button" class="op-x w-x" id="w-x" aria-label="關閉，回到房間">×</button></div>`;
    $('#scene').appendChild(w); $('#w-x').onclick = leave;
    if (reason) return wReason();
    day() === 2 ? w2() : w3();
  }
  // ===== 第二日：配準台 =====
  function w2() {
    const q = Q(), reg = regParams(), e04 = ok('E04');
    let refIn = refBase({ hit: !e04, sel: l => q.pairs.some(p => p.ref === l.id) ? 'paired' : '' });
    q.pairs.forEach((p, i) => { refIn += tx(refLm(p.ref).ref, '#' + (i + 1), 'class="kt g"', -26, 18); });
    if (e04 && reg) {
      refIn += paperImg(regMatrix(reg), paperOp());   // 手繪圖紙張的配準副本（透明度可調；變換與道路相同）
      refIn += '<g pointer-events="none">' + C.sketch.roads.map(r => pl(r.map(p => G.applyAffine(reg, p)), 'stroke="#e07a2f" stroke-width="2.4" stroke-dasharray="7 5"')).join('') + '</g>';
      marks(reg).forEach(m => { const pin = q.pins.includes(m.snapped);
        refIn += `<g class="kmark ${q.mism === m.id ? 'sel' : ''}" data-mk="${m.id}">${m.xy ? pl([m.pred, m.xy], 'stroke="#ad454c" stroke-width="2" stroke-dasharray="4 3"') : ''}${ci(m.pred, 7, 'fill="none" stroke="#ad454c" stroke-width="2.6"')}${tx(m.pred, '✕' + m.id, 'class="kt red"', 10, -8)}${ci(m.pred, 28, 'fill="transparent" class="hit"')}</g>`;
        if (pin) refIn += `<g pointer-events="none"><path d="M${P(m.xy)[0]} ${P(m.xy)[1]} l-9 -22 a10 10 0 1 1 18 0z" fill="#9c4337" stroke="#fbefd3" stroke-width="1.6"/>${tx(m.xy, '候選 ' + m.snapped, 'class="kt b"', 12, 6)}</g>`; });
    }
    $('#board').innerHTML = `<div class="k-maps ${e04 ? 'one' : ''}">${e04 ? '' : sketchSvg({ hit: true })}${refSvg(refIn, 'ref-svg', `虛構案件參考圖（1966 設定）${e04 ? '｜橘色虛線＝配準副本' : ''} ${FIC}`)}</div>`;
    const step = !e04 ? 'pair' : !ok('E05') ? 'mism' : !ok('E06') ? 'pins' : 'done';
    const R0 = q.pairs.length >= 3 ? (() => { try { return regFit(q.pairs); } catch (e) { return null; } })() : null;
    $('#side').innerHTML = `<h2>配準台</h2>${{
      pair: `<p>把手繪圖「對」到參考圖上：先點<b>手繪圖</b>上的地標，再點<b>參考圖</b>上同一個地物。至少配 <b>4 組</b>，分散在四周。</p>
        <p class="small">虛線圈的「檢核點」不能拿來配，只用來檢查誤差。</p>
        <ol class="k-pairs">${q.pairs.map((p, i) => `<li>#${i + 1} ${esc(skLm(p.sk).name)} → ${esc(refLm(p.ref).name)} <button type="button" class="ghost" data-unpair="${p.sk}" aria-label="刪除這組">✕</button></li>`).join('') || '<li class="small">還沒有配對</li>'}</ol>
        ${q.pick ? `<p class="small">已選手繪圖「${esc(skLm(q.pick).name)}」，再點參考圖上的同一個地物。</p>` : ''}
        ${R0 && !R0.good && q.pairs.length >= 4 ? `<div class="msg warn">檢核誤差 ${f1(R0.ck.rmse)} m，太大了（上限 ${REG_MAX} m，待確認）。是不是有一組配錯了？</div>` : ''}
        <div class="row"><button type="button" class="primary" id="b-reg" ${q.pairs.length >= 4 ? '' : 'disabled'}>執行配準</button></div>`,
      mism: `<p>配準好了！手繪圖的紙張和路（橘色虛線）疊到參考圖上了。</p><p><b>三個 ✕ 記號裡，哪一個和參考圖對得最差？</b>點那個記號。</p><p class="small">虛線是記號到最近地點的偏移。</p>
        <p class="small">控制點 ${regFitSafe().n} 組；檢核誤差 ${f1(regFitSafe().ck)} m。</p>`,
      pins: `<p>用<b>記憶圖釘</b>把三個 ✕ 釘到案件圖的候選地點上：點每一個 ✕。</p><p class="small">已釘 ${q.pins.length}／3。圖釘會記下年代、類型、來源和可信度。</p>`,
      done: `<p>三枚圖釘都釘好了：候選 ${candIds().join('、')}。</p><p class="small">到事務所的推理板整理一下吧。</p><div class="row"><button type="button" class="ghost" id="b-toreason">去推理板</button></div>`,
    }[step]}`;
    if (e04 && reg) {   // 配準副本：透明度只改顯示；旋轉、縮放、平移是控制點算出的同一組仿射參數
      const D = G.describeAffine(reg);
      $('#side').insertAdjacentHTML('beforeend', `<div class="k-reg"><label for="k-op">手繪圖透明度</label><input type="range" id="k-op" min="0" max="100" step="5" value="${Math.round(paperOp() * 100)}" aria-valuetext="${Math.round(paperOp() * 100)}%">
        <p class="small">配準結果（由控制點計算）：旋轉 ${f1(D.rotDeg)}°、縮放 ${f1(D.scaleX)}×、平移 (${f0(D.tx)}, ${f0(D.ty)}) m</p></div>`);
      const op = $('#k-op'), im = $('#ref-svg .sk-paper');
      op.oninput = () => { const v = op.value / 100; if (im) im.setAttribute('opacity', v); op.setAttribute('aria-valuetext', op.value + '%'); };
      op.onchange = () => { q.paperOp = op.value / 100; save(); };
    }
    $('#side').querySelectorAll('[data-unpair]').forEach(b => b.onclick = () => { q.pairs = q.pairs.filter(p => p.sk !== b.dataset.unpair); save(); w2(); });
    const br = $('#b-reg'); if (br) br.onclick = doReg;
    const tr = $('#b-toreason'); if (tr) tr.onclick = () => go('reason');
    $('#board').querySelectorAll('[data-sk]').forEach(g => g.onclick = () => { q.pick = q.pick === g.dataset.sk ? null : g.dataset.sk; sfx('card'); save(); w2(); });
    $('#board').querySelectorAll('[data-ref]').forEach(g => g.onclick = () => { if (!q.pick) return X.toast('先點手繪圖上的地標，再點參考圖上同一個地物。');
      if (!S().tools.T03.got) return guide('配準要用時空透視鏡……可是它還沒到手。');
      const sk = q.pick; q.pairs = q.pairs.filter(p => p.sk !== sk && p.ref !== g.dataset.ref); q.pairs.push({ sk, ref: g.dataset.ref }); q.pick = null; save(); sfx('pencil'); w2(); });
    $('#board').querySelectorAll('[data-mk]').forEach(g => g.onclick = () => step === 'mism' ? pickMism(g.dataset.mk) : step === 'pins' ? pinMark(g.dataset.mk) : null);
  }
  const regFitSafe = () => { const r = S().evidence.results.E04; return { n: r && r.result.pairs ? r.result.pairs.length : 0, ck: r ? r.result.check : 0 }; };
  async function doReg() {
    const q = Q(); let R0;
    try { R0 = regFit(q.pairs); } catch (e) { return guide('這幾組點排成一直線了，算不出來。換一個離得遠的地標試試。'); }
    if (!R0.good) { sfx('card'); EV.bump(S(), 'in_pairs'); save(); w2(); return guide(`檢核誤差 ${f1(R0.ck.rmse)} 公尺，太大了。看看配對清單，有沒有哪一組點錯了地物？`); }
    EV.bump(S(), 'in_pairs'); put('E04'); GS.markFirstUse(S(), 'T03', 2); save(); sfx('stamp'); w2();
    await say([['alan', `對上了！檢核點的誤差只有 ${f1(R0.ck.rmse)} 公尺。`, 'Surprised'], ['me', '原稿沒有改動；疊在參考圖上的是配準副本。', 'Thinking']]);
  }
  async function pickMism(id) {
    const q = Q(), M = marks(regParams()), worst = M.slice().sort((a, b) => b.offset - a.offset)[0];
    if (id !== worst.id) { q.wrong++; save(); sfx('card'); return guide('看看每個 ✕ 拉出來的虛線：哪一條最長？'); }
    q.mism = id; put('E05'); save(); sfx('pencil'); w2();
    await say([['alan', `✕${id} 偏得最多！外婆記錯了嗎？`, 'Curious'], ['me', '只能說，那一帶在她的記憶裡被畫得不太準。原因現在還不知道。', 'Thinking']]);
  }
  async function pinMark(id) {
    const q = Q(), m = marks(regParams()).find(x => x.id === id);
    if (!S().tools.T04.got) return guide('要釘下地點，得用記憶圖釘。');
    if (!m.snapped) return guide('這個記號附近沒有對得上的地點。');
    if (q.pins.includes(m.snapped)) return X.toast(`候選 ${m.snapped} 已經釘好了。`);
    q.pins.push(m.snapped); GS.markFirstUse(S(), 'T04', 2); save(); sfx('place');
    await window.G2View.open({ kind: 'paper', kicker: FIC, title: `候選地點 ${m.snapped}`, paper: `<h3>圖釘屬性</h3><dl class="ov-dl"><dt>年代</dt><dd>1966（案件設定）</dd><dt>類型</dt><dd>候選會合地點</dd><dt>來源</dt><dd>林月琴的記憶手繪圖（虛構）</dd><dt>可信度</dt><dd>推測（記憶，偏移 ${f1(m.offset)} m）</dd></dl>`,
      html: '<p>圖釘落下。現在還不排除任何一處。</p>', actions: [{ id: 'ok', label: '記下', primary: true }] });
    if (q.pins.length === 3) { put('E06'); save(); sfx('stamp'); w2(); await say([['alan', '三枚圖釘都釘好了！A、B、C，三張候選卡都亮起來了。', 'Surprised'], ['me', '三個地方，哪一個才是？光靠這張圖還分不出來。', 'Thinking']]); }
    else w2();
  }
  // ===== 第三日：路線工作台 =====
  function w3() {
    const q = Q(), tab = q.tab, e07 = ok('E07');
    const tabs = [['rail', '鐵道'], ['buf', '雙環域'], ['net', '路網']];
    let inner = '';
    if (tab === 'rail') {
      inner = refBase({ rail: e07, roads: true });
      if (!e07) { inner += pl(C.railRef, 'stroke="#555" stroke-width="3" stroke-dasharray="3 7" opacity=".7"');
        C.railStart.slice(1).forEach((p, i) => { const a = C.railStart[i], mk = q.marked.includes(i);
          inner += `<g class="kseg ${mk ? 'sel' : ''}" data-seg="${i}">${pl([a, p], `stroke="${mk ? '#e1a75d' : '#ad454c'}" stroke-width="6" stroke-linecap="round"`)}${pl([a, p], 'stroke="transparent" stroke-width="34" class="hit"')}</g>`; }); }
    } else {
      const rS = tab === 'buf' ? q.rS : C.letter.rStation, rR = tab === 'buf' ? q.rR : C.letter.rRail;
      if (tab === 'buf') inner += `<defs><clipPath id="kcS">${ci(C.station, rS)}</clipPath></defs>${ci(C.station, rS, 'fill="#3a6ea5" fill-opacity=".09" stroke="#3a6ea5" stroke-width="1.6" stroke-dasharray="6 4"')}`
        + pl(railLine(), `stroke="#ad454c" stroke-opacity=".12" stroke-width="${2 * rR}" stroke-linecap="round"`) + `<g clip-path="url(#kcS)">${pl(railLine(), `stroke="#e1a75d" stroke-opacity=".4" stroke-width="${2 * rR}" stroke-linecap="round"`)}</g>`;
      inner += refBase({ year: tab === 'net' ? q.year : 1966, railFaint: tab === 'net' });
      if (tab === 'net' && q.netShown) walk(q.year).forEach(w => { if (w.reachable) inner += pl(w.nodes.map(n => C.network.nodes[n]), 'stroke="#3f7d4e" stroke-width="6" stroke-opacity=".8" stroke-linecap="round"'); });
      const bsel = tab === 'buf' && q.bufShown ? buffer(q.rS, q.rR) : null;
      candIds().forEach(id => { const s = C.sites.find(x => x.id === id), b = bsel && bsel.find(x => x.id === id);
        inner += `<g pointer-events="none">${ci(s.ref, 10, `fill="${b ? (b.pass ? '#3f7d4e' : '#999') : '#ad454c'}" stroke="#fff" stroke-width="2.4"`)}${tx(s.ref, '候選 ' + id, 'class="kt b"', 13, 5)}</g>`; });
    }
    $('#board').innerHTML = `<div class="k-tabs" role="tablist">${tabs.map(([k, t]) => `<button type="button" role="tab" data-tab3="${k}" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}">${t}${{ rail: ok('E07'), buf: ok('E08'), net: ok('E09') }[k] ? ' ✓' : ''}</button>`).join('')}</div>
      <div class="k-maps one">${refSvg(inner, 'ref-svg', `案件交通圖（1966 設定）${tab === 'net' ? `｜路網年代 ${q.year}` : ''} ${FIC}`)}</div>`;
    const R8 = tab === 'buf' && q.bufShown ? buffer(q.rS, q.rR) : null, W = tab === 'net' && q.netShown ? walk(q.year) : null;
    const letterBuf = q.rS === C.letter.rStation && q.rR === C.letter.rRail;
    $('#side').innerHTML = `<h2>路線工作台</h2>${{
      rail: e07 ? `<p>鐵道已依交通圖修正。✓</p><p class="small">修正後的鐵道長 ${f0(G.lineLength(railLine()))} m。</p>`
        : `<p>紅線是手繪圖上的鐵道，灰色點線是<b>案件交通圖</b>上的鐵道。<b>哪幾段對不上？</b>點那一段。</p><p class="small">林伯也說「鐵道在那邊彎了一下」——記憶可能混了年代。以有來源的交通圖為準。</p>
          <p class="small">已指出 ${q.marked.length} 段。</p><div class="row"><button type="button" class="primary" id="b-fix" ${q.marked.length ? '' : 'disabled'}>依交通圖修正</button></div>`,
      buf: !e07 ? '<p>先把鐵道修好。用畫錯的鐵道做環域，結果不能算數。</p>' : !S().tools.T06.got ? '<p>要畫環域，得用等距銅規。</p>'
        : `<p>用<b>等距銅規</b>畫兩個範圍：車站周圍、鐵道兩旁。兩個範圍<b>重疊</b>的地方，才同時符合。</p>
          <label class="rng">車站環域<input type="range" min="100" max="600" step="50" value="${q.rS}" data-rng="rS"><span>${q.rS} m</span></label>
          <label class="rng">鐵道環域<input type="range" min="20" max="300" step="10" value="${q.rR}" data-rng="rR"><span>${q.rR} m</span></label>
          <div class="row"><button type="button" class="primary" id="b-buf">執行篩選</button></div>
          ${R8 ? `<table class="ktbl"><tr><th>候選</th><th>距車站</th><th>距鐵道</th><th>重疊內</th></tr>${R8.map(x => `<tr><td>${x.id}</td><td>${f0(x.dStation)} m</td><td>${f0(x.dRail)} m</td><td>${x.pass ? '是' : '否'}</td></tr>`).join('')}</table>
            ${letterBuf ? (ok('E08') ? '<p class="small">✓ 已記進筆記本。</p>' : '') : '<p class="small">這是探索結果。正式判定要用信上寫的距離。</p>'}` : ''}`,
      net: !S().tools.T07.got ? '<p>要比路線，得用路網紡線。</p>' : candIds().length === 0 ? '<p>還沒有候選地點。</p>'
        : `<p>用<b>路網紡線</b>，沿著當年的路，從車站走到每個候選地點。路段有通行的年份。</p>
          <div class="row">${C.network.years.map(y => `<button type="button" class="${q.year === y ? 'primary' : 'ghost'}" data-yr="${y}">${y} 年</button>`).join('')}</div>
          <div class="row"><button type="button" class="primary" id="b-net">計算步行路徑</button></div>
          ${W ? `<table class="ktbl"><tr><th>候選</th><th>${q.year} 年步行</th></tr>${W.map(x => `<tr><td>${x.id}</td><td>${x.reachable ? f0(x.length) + ' m' : '走不到'}</td></tr>`).join('')}</table>
            ${q.year !== C.letter.year ? '<p class="small">信寫於 1966 年；後來的路網不能代替當年的條件。</p>' : ok('E09') ? '<p class="small">✓ 已記進筆記本。</p>' : ''}` : ''}`,
    }[tab]}${ok('E07') && ok('E08') && ok('E09') ? '<div class="row"><button type="button" class="ghost" id="b-toreason">去推理板</button></div>' : ''}`;
    $('#board').querySelectorAll('[data-tab3]').forEach(b => b.onclick = () => { q.tab = b.dataset.tab3; save(); sfx('card'); w3(); });
    $('#board').querySelectorAll('[data-seg]').forEach(g => g.onclick = () => markSeg(+g.dataset.seg));
    $('#side').querySelectorAll('[data-rng]').forEach(r => { r.oninput = () => { q[r.dataset.rng] = +r.value; q.bufShown = false; r.nextElementSibling.textContent = r.value + ' m'; }; r.onchange = () => { save(); w3(); }; });
    $('#side').querySelectorAll('[data-yr]').forEach(b => b.onclick = () => { q.year = +b.dataset.yr; q.netShown = false; save(); sfx('card'); w3(); });
    const bf = $('#b-fix'); if (bf) bf.onclick = fixRail;
    const bb = $('#b-buf'); if (bb) bb.onclick = doBuf;
    const bn = $('#b-net'); if (bn) bn.onclick = doNet;
    const tr = $('#b-toreason'); if (tr) tr.onclick = () => go('reason');
  }
  function markSeg(i) {
    const q = Q(); if (ok('E07')) return;
    if (!wrongSegs().includes(i)) { sfx('card'); return X.toast('這一段和交通圖對得上。'); }
    if (!q.marked.includes(i)) q.marked.push(i); save(); sfx('pencil'); w3();
  }
  async function fixRail() {
    const q = Q(), need = wrongSegs();
    if (!need.every(i => q.marked.includes(i))) return guide(`還有一段也對不上。看看紅線和灰色點線分開的地方。（已指出 ${q.marked.length}／${need.length}）`);
    EV.bump(S(), 'in_rail'); put('E07'); save(); sfx('stamp'); w3();
    await say([['alan', '鐵道修好了！原來是筆直的，手繪圖上那個彎是記錯的。', 'Surprised'], ['me', '有來源的交通圖畫實線；記憶裡的彎，留在筆記裡當線索。', 'Thinking']]);
  }
  async function doBuf() {
    const q = Q(); q.bufShown = true; GS.markFirstUse(S(), 'T06', 3); sfx('drawer');
    const letter = q.rS === C.letter.rStation && q.rR === C.letter.rRail;
    if (letter) { EV.bump(S(), 'in_buf'); put('E08'); }
    save(); w3();
    if (letter) { const p = S().evidence.results.E08.conclusion.pass; await say([['alan', `重疊的範圍裡有：${p.join('、') || '沒有'}！`, 'Surprised'], ['me', `${candIds().filter(x => !p.includes(x)).join('、') || '沒有地點'}不在兩個範圍重疊的地方。`, 'Thinking']]); }
    else guide('範圍畫出來了。不過信上寫的是「車站四百公尺、鐵道一百公尺」，要用信上的距離才算數喔。', 'Curious');
  }
  async function doNet() {
    const q = Q(); q.netShown = true; GS.markFirstUse(S(), 'T07', 3); sfx('drawer');
    if (q.year === C.letter.year) { EV.bump(S(), 'in_network'); put('E09'); save(); w3(); const p = S().evidence.results.E09.conclusion.pass; await say([['alan', `1966 年的路，600 公尺內走得到的有：${p.join('、') || '沒有'}。`, 'Surprised'], ['me', '林伯記得的那條路，是後來的樣子。當年的路網才是信上說的「舊路」。', 'Thinking']]); }
    else { save(); w3(); const W = walk(q.year), no = W.filter(x => !x.reachable).map(x => x.id); await say([['alan', no.length ? `${q.year} 年的路……${no.join('、')}走不到！林伯說「那條路後來封起來了」，就是這個吧。` : `${q.year} 年的路，大家都走得到。`, 'Thinking'], ['me', '信寫的是 1966 年。要用當年的路網判斷。', 'Thinking']]); }
  }
  // ===== 推理板（當日結案） =====
  const BOARD = {
    2: { q: '三個 ✕ 記號，哪一個才是會合的地方？', opts: () => candIds().map(z => [z, `只有 ${z}`]).concat([['keep', '三處都保留，明天再篩']]),
      cards: () => [{ k: 'E04', t: '配準結果', ok: ok('E04'), b: ok('E04') ? `手繪圖已對到案件圖；檢核誤差 ${f1(regFitSafe().ck)} m` : '' },
        { k: 'E05', t: '疊合比對', ok: ok('E05'), b: ok('E05') ? `✕${S().evidence.results.E05.conclusion.mismatch} 對得最差（記憶在那一帶不太準）` : '' },
        { k: 'E06', t: '三枚圖釘', ok: ok('E06'), b: ok('E06') ? `候選 ${candIds().join('、')}` : '' },
        { k: 'L2', t: '信件第二句', ok: true, b: '「照著我記得的那張圖……」' }],
      judge: (q) => { if (!ok('E06')) return { ok: false, say: '候選地點還沒釘好。先到調查桌完成配準和圖釘吧。' };
        if (q.place !== 'keep') return { ok: false, say: q.bpins.includes('E05') ? '記號偏得多，只能說那一帶記得不準，不能說它就是答案。' : '只靠一張記憶畫的圖，分得出是哪一個嗎？' };
        if (!q.bpins.includes('E06')) return { ok: false, say: '要保留三處，總得把「三枚圖釘」釘上當依據。' };
        return { ok: true }; } },
    3: { q: '信上的三個條件，哪些候選地點都符合？', multi: true, opts: () => candIds().map(z => [z, z]),
      cards: () => [{ k: 'E07', t: '修正後的鐵道', ok: ok('E07'), b: ok('E07') ? '依案件交通圖修正，筆直沿車站延伸' : '' },
        { k: 'E08', t: '雙環域', ok: ok('E08'), b: ok('E08') ? `車站 400 m＋鐵道 100 m 重疊：${S().evidence.results.E08.conclusion.pass.join('、') || '無'}` : '' },
        { k: 'E09', t: '1966 年路網', ok: ok('E09'), b: ok('E09') ? `步行 600 m 內：${S().evidence.results.E09.conclusion.pass.join('、') || '無'}` : '' },
        { k: 'LIN', t: '林伯的證詞', ok: Q().lin, b: '「走一下就到了」——那條路後來封起來了' }, { k: 'L3', t: '信件第三句', ok: true, b: '車站 400 m、鐵道 100 m、舊路 600 m' }],
      judge: (q) => { if (!(ok('E08') && ok('E09'))) return { ok: false, say: '距離和路線都還沒量完。先到調查桌把雙環域和路網做完吧。' };
        const p8 = S().evidence.results.E08.conclusion.pass, p9 = S().evidence.results.E09.conclusion.pass, ans = p8.filter(z => p9.includes(z)).sort();
        if (JSON.stringify(q.keep.slice().sort()) !== JSON.stringify(ans)) return { ok: false, say: q.keep.some(z => !p8.includes(z)) ? '有一處不在兩個範圍重疊的地方喔。' : q.keep.some(z => !p9.includes(z)) ? '有一處沿著 1966 年的路走不到，或超過 600 公尺。' : '還有符合條件的地點沒選。' };
        if (!(q.bpins.includes('E08') && q.bpins.includes('E09'))) return { ok: false, say: '三個條件要有依據：把「雙環域」和「1966 年路網」都釘上。' };
        return { ok: true, ans }; } },
  };
  function wReason() {
    const q = Q(), B = BOARD[day()], cards = B.cards(), isClosed = closed(day());
    q.bpins = q.bpins.filter(k => cards.some(c => c.k === k && c.ok));
    $('#board').innerHTML = `<div class="pages rboard"><p class="small">點證據卡把它<b>釘上</b>（再點一次取下）。釘上的卡，是你用來支持結論的證據。</p>
      <div class="rcards">${cards.map(c => `<button type="button" class="rcard ${q.bpins.includes(c.k) ? 'pin' : ''} ${c.ok ? '' : 'locked'}" data-pin="${c.k}" aria-pressed="${q.bpins.includes(c.k)}"><span class="rpin" aria-hidden="true"></span><b>${c.t}</b><span class="rb">${c.ok ? esc(c.b) : '（還沒取得）'}</span></button>`).join('')}</div></div>`;
    const sel = k => B.multi ? q.keep.includes(k) : q.place === k;
    $('#side').innerHTML = `<h2>推理板</h2><p class="small">問題：${B.q}</p><h3 class="rh">1. 你的結論${B.multi ? '（可複選）' : ''}</h3>
      <div class="choice">${B.opts().map(([k, t]) => `<button type="button" data-pl="${k}" class="${sel(k) ? 'sel' : ''}" ${isClosed ? 'disabled' : ''}>${t}</button>`).join('')}</div>
      <h3 class="rh">2. 釘上的證據（${q.bpins.length}）</h3><p class="small">${q.bpins.length ? q.bpins.map(k => cards.find(c => c.k === k).t).join('、') : '還沒有釘上任何證據。'}</p>
      ${isClosed ? '<p class="small">✓ 今天已經結案。</p>' : `<div class="row"><button type="button" class="primary" id="b-judge" ${(B.multi ? q.keep.length : q.place) && q.bpins.length ? '' : 'disabled'}>提出推理</button></div>`}`;
    if (isClosed) return;
    document.querySelectorAll('[data-pin]').forEach(b => b.onclick = () => { const c = cards.find(x => x.k === b.dataset.pin); if (!c.ok) { sfx('card'); return X.toast('這張卡還沒取得。'); }
      q.bpins = q.bpins.includes(c.k) ? q.bpins.filter(x => x !== c.k) : q.bpins.concat(c.k); save(); sfx('pencil'); wReason(); });
    document.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { const k = b.dataset.pl; if (B.multi) q.keep = q.keep.includes(k) ? q.keep.filter(x => x !== k) : q.keep.concat(k); else q.place = k; save(); sfx('card'); wReason(); });
    $('#b-judge').onclick = judge;
    if (!q.seen.board) { q.seen.board = true; save(); guide('推理板！把手上的證據攤開來，想想它們能說明什麼。', 'Curious'); }
  }
  async function judge() {
    const q = Q(), r = BOARD[day()].judge(q);
    if (!r.ok) { q.wrong++; save(); sfx('card'); return guide(r.say); }
    q.step = 'closed'; q.room = 'office'; save(); sfx('stamp'); X.closeModal(); render();
    await say(day() === 2 ? [['alan', '三個地方都先保留！', 'Normal'], ['me', '記憶圖告訴我們「大概在哪」。要分出哪一個，還需要別的條件。', 'Thinking']]
      : [['alan', `${r.ans.join('、')}！${r.ans.length > 1 ? '兩處都符合' : '符合'}信上的三個條件！`, 'Surprised'], ['me', `${candIds().filter(z => !r.ans.includes(z)).join('、') || '沒有地點'}被排除了。可是……${r.ans.length > 1 ? '剩下的，要怎麼分？' : ''}`, 'Thinking']]);
    await say([['alan', '天都黑了，今天就到這裡吧。', 'Normal']]);
    X.finish();
  }

  // ---------- 工具列 ----------
  function useTool(id) {
    const q = Q(), d = day(), t = window.G2_TOOLS.find(x => x.id === id);
    if (closed(d) && id !== 'T01') { X.toast('今天的調查已經結案了。可以翻筆記本，或到地圖室補做真實調查。'); return true; }
    const atMap = () => q.room === 'maproom' ? true : (guide('調查桌在地圖室喔。', 'Curious'), false);
    if (d === 2) {
      if (id === 'T03') { if (!q.sketch) return guide('時空透視鏡要對著地圖用。先看看事務所桌上那張手繪圖吧。', 'Curious'), true; if (atMap()) go('work'); return true; }
      if (id === 'T04') { if (!ok('E04')) return guide('要把記號釘到案件圖上，得先把手繪圖配準好。', 'Thinking'), true; if (atMap()) go('work'); return true; }
      if (id === 'T05') { guide('描圖筆今天先放著；明天要描鐵道、量距離的時候會用上。也可以在 GIS 調查台試試量測。', 'Normal'); return true; }
    }
    if (d === 3) {
      if (id === 'T05') { if (atMap()) openGis(3); return true; }
      if (id === 'T06' || id === 'T07') { if (!q.transit) return guide('先找到案件的交通圖，才能在上面量距離和走路線。收納櫃裡有。', 'Curious'), true;
        q.tab = id === 'T06' ? 'buf' : 'net'; save(); if (atMap()) go('work'); return true; }
      if (id === 'T03') { guide('今天要比的是距離和路線。真實圖資可以從收納櫃第一層的「歷史地圖」打開。', 'Normal'); return true; }
      if (id === 'T04') { guide('候選地點昨天已經釘好了。今天要用距離把它們篩一篩。', 'Normal'); return true; }
    }
    if (id === 'T01') return false;
    guide(`${t.name}是用來「${t.use.replace(/。$/, '')}」的。今天的調查用不到它。`);
    return true;
  }

  // ---------- 提示（三級；不直接說出案件答案） ----------
  const where = (o, m) => () => Q().room === 'office' ? o : m;
  const RULES = () => { const q = Q(); return day() === 2 ? [
    { key: 'sketch', when: () => !q.sketch, spot: '#today-obj,#dk-today', lv: ['信封裡好像還夾著什麼。', '事務所桌上有一張手繪圖。', '點桌上的「記憶手繪圖」，看看外婆畫了什麼。'] },
    { key: 'pair', when: () => !ok('E04'), tool: 'T03', spot: where('#hot-door', '#mr-desk,#dk-mr-desk'), lv: ['手繪圖要和案件參考圖對起來，才看得出記號在哪。', '地圖室的調查桌可以做配準；用時空透視鏡。', '在調查桌上，先點手繪圖的地標，再點參考圖上同一個地物；配 4 組以上、分散在四周，再按「執行配準」。'] },
    { key: 'mism', when: () => !ok('E05'), spot: where('#hot-door', '#mr-desk,#dk-mr-desk'), lv: ['疊上去以後，每個 ✕ 都對得很準嗎？', '看看每個 ✕ 拉出來的虛線長短。', '點虛線最長的那個 ✕。'] },
    { key: 'pins', when: () => !ok('E06'), tool: 'T04', spot: where('#hot-door', '#mr-desk,#dk-mr-desk'), lv: ['三個記號，要釘到案件圖上。', '用記憶圖釘。', '在調查桌上依序點三個 ✕，把圖釘釘下去。'] },
    { key: 'reason', when: () => q.step !== 'closed', spot: where('#hot-board,#dk-board', '#mr-back,#dk-mr-back'), lv: ['三個地方都釘好了。現在分得出是哪一個嗎？', '到推理板：想想手上的證據能不能只指出一處。', '在推理板選「三處都保留」，釘上「三枚圖釘」，再提出推理。'] },
  ] : [
    { key: 'knock', when: () => !q.lin, spot: '#hot-door', lv: ['好像有人在門口？', '是右邊那扇門。', '點右邊的門，開門看看。'] },
    { key: 'transit', when: () => !q.transit, spot: where('#hot-door', '#dr-4,#dk-dr-4'), lv: ['要比鐵道，得有一張有來源的交通圖。', '地圖室收納櫃裡，有一層放交通路網。', '到地圖室，打開收納櫃第四層「交通路網」，把交通圖攤到調查桌上。'] },
    { key: 'rail', when: () => !ok('E07'), spot: where('#hot-door', '#mr-desk,#dk-mr-desk'), lv: ['手繪圖上的鐵道，和交通圖一樣嗎？', '在調查桌的「鐵道」分頁，比較紅線和灰色點線。', '點紅線和灰色點線分開的那幾段，再按「依交通圖修正」。'] },
    { key: 'buf', when: () => !ok('E08'), tool: 'T06', lv: ['信上說「離車站四百公尺內，離鐵道百公尺內」。', '用等距銅規畫兩個範圍。', '在「雙環域」分頁，把車站環域調到 400 m、鐵道環域調到 100 m，按「執行篩選」。'] },
    { key: 'net', when: () => !ok('E09'), tool: 'T07', lv: ['「沿舊路走不過六百公尺」。舊路，是哪一年的路？', '用路網紡線；路段有通行的年份。', '在「路網」分頁選 1966 年，按「計算步行路徑」。'] },
    { key: 'reason', when: () => q.step !== 'closed', spot: where('#hot-board,#dk-board', '#mr-back,#dk-mr-back'), lv: ['三個條件都量完了。哪些地點同時符合？', '到推理板：結論要和量出來的結果一致。', '選出雙環域和 1966 年路網都通過的地點，釘上這兩張卡，提出推理。'] },
  ]; };
  function hint() { if (window.G2Vn.busy()) return; return window.G2Hints.ask({ rules: RULES(), store: Q().hints, say, save, toolbarCue: X.toolbarCue, done: '今天的調查已經完成了！還可以到地圖室補做真實調查，或翻翻筆記本。' }); }

  // ---------- 筆記本、晚報 ----------
  function goalHTML() {
    const d = day(), q = Q(), pages = [`<div class="page"><h3>今天的問題</h3><p>${GOAL[d]}</p></div>`];
    const E = S().evidence.results;
    if (d === 2) { if (q.sketch) pages.push('<div class="page"><h3>記憶手繪圖 <span class="fic">虛構</span></h3><p>三個紅色 ✕。憑記憶畫的，比例與方向可能不準。</p></div>');
      if (ok('E04')) pages.push(`<div class="page"><h3>配準</h3><p>控制點 ${regFitSafe().n} 組，檢核誤差 ${f1(regFitSafe().ck)} m。</p></div>`);
      if (ok('E05')) pages.push(`<div class="page"><h3>疊合比對</h3><p>✕${E.E05.conclusion.mismatch} 對得最差（只是線索，原因未知）。</p></div>`);
      if (ok('E06')) pages.push(`<div class="page"><h3>三枚圖釘</h3><p>候選 ${candIds().join('、')}。</p></div>`); }
    if (d === 3) { if (q.lin) pages.push('<div class="page"><h3>林伯的證詞</h3><p>「走一下就到了」；那條路後來封起來了；鐵道在那邊彎了一下。（記憶未標年份）</p></div><div class="row"><button type="button" class="ghost" id="nb-lin">重看證詞卡</button></div>');
      ['E07', 'E08', 'E09'].filter(ok).forEach(k => pages.push(`<div class="page"><h3>${EV.NODES[k].name}</h3><p>${E[k].result.card.rows.map(r => `${esc(r[0])}：${esc(r[1])}`).join('；')}</p></div>`)); }
    const rs = RS.summary(S(), d).filter(r => r.label.k !== 'pending');
    if (rs.length) pages.push(`<div class="page"><h3>真實調查（研究紀錄）</h3>${rs.map(r => `<p><span class="tag">${r.label.t}</span> ${esc(r.name)}：${esc(r.obs)}</p>`).join('')}</div>`);
    return pages.join('');
  }
  function bindGoal() { const b = $('#nb-lin'); if (b) b.onclick = openTestimony; }
  function settleData(firstUsed, newTools) {
    const d = day(); if (!closed(d)) return null;
    const seal = d === 3 && EV.sealOk(S(), 'landscape');
    const N = d === 2 ? { head: '三個地方，哪一個才是？', body: '偵探把林月琴的記憶手繪圖配準到案件參考圖上，釘下了三個候選地點。記憶有些地方偏得多，但三處都還不能排除。' }
      : { head: `${(S().evidence.results.E08.conclusion.pass.filter(z => S().evidence.results.E09.conclusion.pass.includes(z))).length > 1 ? '兩處都符合！' : '符合條件的地點找到了'}消失的會合棚又在哪？`, body: '用車站與鐵道的距離、1966 年的舊路網篩選後，候選地點只剩下少數幾處。林伯記得的路，原來是後來的樣子。' };
    const clue = d === 2 ? { title: '今日線索：三枚圖釘', lines: [`記憶手繪圖上的三個 ✕，在案件圖上是候選 <b>${candIds().join('、')}</b>。`, ok('E05') ? `✕${S().evidence.results.E05.conclusion.mismatch} 偏得最多：外婆記憶裡的那一帶，畫得不太準。` : ''].filter(Boolean), sign: '三處都先保留。' }
      : { title: '今日線索：距離與舊路', lines: [`雙環域內：${S().evidence.results.E08.conclusion.pass.join('、') || '無'}；1966 年步行 600 m 內：${S().evidence.results.E09.conclusion.pass.join('、') || '無'}。`, '林伯記得的路，是 1975 年後封閉之後的樣子。'], sign: '地景之印形成（待最終確認）。' };
    return { talk: [['narr', '黃昏。事務所的燈又亮了起來。'], ['alan', d === 2 ? '今天把外婆的圖對上了！三個地方都釘好了。' : '今天把鐵道修好，還量了好多距離！', 'Normal'], ['me', '我來把今天的線索整理一下。', 'Smile']],
      clue, seal: seal ? { name: '地景之印', why: '鐵道、距離與舊路，指出了符合條件的地方。' } : null, firstUsed, newTools,
      news: { head: N.head, body: N.body }, letter: X.LETTER[d] || null,
      hook: d === 2 ? [['alan', '明天要用距離來篩。外婆信上，好像寫了距離？', 'Thinking']] : [['alan', '外婆晚年還補了一句附註……', 'Thinking']] };
  }
  /** 給測試與開發者面板：完成到某一步 */
  function devFill(step) {
    const d = day(), q = ensure(d); q.seen = Object.assign(q.seen, { intro: true, knock: true, board: true });
    const used = id => { if (S().tools[id] && S().tools[id].got) GS.markFirstUse(S(), id, d); };   // 與實際遊玩一致：完成該步就算首次使用
    if (d === 2) { q.sketch = true; if (step === 'sketch') return; used('T03');
      q.pairs = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'].map(id => ({ sk: id, ref: id })); EV.bump(S(), 'in_pairs'); put('E04'); if (step === 'reg') return;
      q.mism = COMP.E05(S()).conclusion.mismatch; put('E05'); q.pins = marks(regParams()).map(m => m.snapped).filter(Boolean); used('T04'); put('E06'); if (step === 'pins') return;
      q.place = 'keep'; q.bpins = ['E06']; q.step = 'closed'; q.room = 'office'; }
    if (d === 3) { q.lin = true; q.transit = true; if (step === 'transit') return; q.marked = wrongSegs(); put('E07'); if (step === 'rail') return;
      q.rS = 400; q.rR = 100; used('T06'); put('E08'); q.year = 1966; used('T07'); put('E09'); if (step === 'net') return;
      q.keep = S().evidence.results.E08.conclusion.pass.filter(z => S().evidence.results.E09.conclusion.pass.includes(z)); q.bpins = ['E08', 'E09']; q.step = 'closed'; q.room = 'office'; }
  }

  window.G2KDay = { init: ctx => { X = ctx; }, handles, closed, ensure, render, useTool, hint, goalHTML, bindGoal, settleData, COMP, openGis, R_TASKS, DESK, wrongSegs, marks, regFit, hintRules: () => RULES(), dev: { fill: devFill } };
})();
