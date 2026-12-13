/* 黃昏事務所 2.0｜第五日製圖隔離原型（2026-12-13，UR-028 §四）
   玩家選：標題、底圖、證據圖層、要標的地點、會合位置、樣式、一句話。
   程式依實際資料自動產生：比例尺、指北、圖例、座標系統說明、資料來源、限制說明（玩家不能改壞）。
   - 幾何與數字全部讀正式引擎（CASE、GIS、Day4、ProtoFacts）；不改答案、幾何、門檻。
   - 全部用向量畫在 canvas 上（不畫圖片），所以 file:// 也能匯出 PNG。
   - 原型紀錄存在 localStorage「dalin2-proto-map」（不是遊戲存檔；正式版改為 dalin2-save 的選填欄位 finale.map）。 */
(function () {
  'use strict';
  const C = window.CASE, G = window.GIS, F = window.ProtoFacts, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const sfx = n => window.Sfx && Sfx.play(n), KEY = 'dalin2-proto-map';
  const cv = $('#map'), x = cv.getContext('2d'), CW = cv.width, CH = cv.height;
  const FR = { x: 40, y: 130, w: 1060, h: 900 };   // 地圖框
  const [ex0, ey0, ex1, ey1] = C.extent, SC = Math.min(FR.w / (ex1 - ex0), FR.h / (ey1 - ey0));
  const OX = FR.x + (FR.w - (ex1 - ex0) * SC) / 2, OY = FR.y + (FR.h - (ey1 - ey0) * SC) / 2;
  const P = ([wx, wy]) => [OX + (wx - ex0) * SC, OY + (ey1 - wy) * SC];   // y 向上（案件圖北方）
  const W = ([cx, cy]) => [(cx - OX) / SC + ex0, ey1 - (cy - OY) / SC];
  const L = C.letter, YEAR = C.referenceYear;

  // ---------- 玩家可選的內容 ----------
  const LAYERS = [
    { id: 'rail', t: '鐵道', src: '第三日修正後的鐵道（E07）', def: true },
    { id: 'buf', t: '車站與鐵道環域', src: `第三日雙環域（E08）：車站 ${L.rStation} m、鐵道 ${L.rRail} m` },
    { id: 'walk', t: `${YEAR} 年步行路線`, src: `第三日年代路網（E09）` },
    { id: 'change', t: '土地變遷', src: '第四日面積比（E12、E13）' },
    { id: 'resid', t: '手繪圖的偏差', src: '第二日配準殘差（E05）；位置偏差是量測結果，原因是推測' },
    { id: 'cands', t: '三個候選記號', src: '第二日記憶手繪圖（E06）', def: true },
  ];
  const PLACES = C.landmarks.map(l => ({ id: l.id, t: l.name, xy: l.ref })).concat(C.checks.map(k => ({ id: k.id, t: k.name, xy: k.ref })));
  const TITLES = ['我們一起回家的路', '外婆的會合棚', '一九六六・大林記憶地圖'];
  const NOTES = { 林以安: ['外婆等過的地方，在這裡。', '下次，我們一起走這條路。'], 林月琴: ['我們替您看過了，那個地方還在。', '您畫的路，我們找到了。'] };
  const STYLES = {
    ink: { t: '墨線', paper: '#f4ead2', ink: '#2b2018', soft: '#7a6650', acc: '#a5281c', wash: 'rgba(120,90,60,.10)', buf: 'rgba(60,40,30,.08)', walk: '#2b2018', grid: null, jit: 0, font: "'Hina Mincho','Noto Serif TC',serif" },
    pencil: { t: '色鉛筆', paper: '#f8f1e2', ink: '#5a4636', soft: '#9a8670', acc: '#c0392b', wash: 'rgba(210,150,90,.18)', buf: 'rgba(90,150,200,.16)', walk: '#3f7d4e', grid: null, jit: 1.6, font: "'Hina Mincho','Noto Serif TC',serif" },
    blue: { t: '藍圖', paper: '#1f4a72', ink: '#eef4fb', soft: '#a9c3dc', acc: '#ffd27a', wash: 'rgba(255,255,255,.08)', buf: 'rgba(255,255,255,.10)', walk: '#bfe3ff', grid: 'rgba(255,255,255,.10)', jit: 0, font: "'ThenKhung','Noto Serif TC',serif" },
  };
  const fresh = () => ({ title: '', base: '1966', layers: Object.fromEntries(LAYERS.map(l => [l.id, !!l.def])), labels: { L1: true }, sym: null, style: 'ink', to: '林以安', note: '', done: false });
  let M; try { M = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || 'null') || {}); } catch (e) { M = fresh(); }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* 無痕模式 */ } };

  // ---------- 小蘭（不是打勾清單，是看圖後的一兩句話） ----------
  const FACE = { Normal: 'Alan_Normal', Thinking: 'Alan_Thinking', Surprised: 'Alan_Surprised', Curious: 'Alan_Curious' };
  function say(t, f = 'Normal') { $('#say').textContent = t; $('#face').src = `../../../assets/art/characters/${FACE[f]}.webp`; const k = $('#talk'); k.classList.remove('pop'); void k.offsetWidth; k.classList.add('pop'); }

  // ---------- 畫圖 ----------
  let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280 - .5);
  function path(pts, o = {}) { const S = STYLES[M.style], j = o.jit != null ? o.jit : S.jit; x.beginPath();
    const draw = () => { pts.forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a + rnd() * j, b + rnd() * j) : x.moveTo(a + rnd() * j, b + rnd() * j); }); if (o.close) x.closePath(); };
    draw(); if (o.fill) { x.fillStyle = o.fill; x.fill(); } if (o.stroke !== false) { x.strokeStyle = o.color || S.ink; x.lineWidth = o.w || 2; x.setLineDash(o.dash || []); x.stroke(); if (j) { x.globalAlpha = .45; x.beginPath(); draw(); x.stroke(); x.globalAlpha = 1; } x.setLineDash([]); } }
  function text(t, cx, cy, o = {}) { const S = STYLES[M.style]; x.font = `${o.b ? 700 : 400} ${o.size || 20}px ${o.font || S.font}`; x.fillStyle = o.color || S.ink; x.textAlign = o.align || 'left'; x.textBaseline = o.base || 'alphabetic';
    if (o.halo) { x.lineWidth = 5; x.strokeStyle = S.paper; x.strokeText(t, cx, cy); } x.fillText(t, cx, cy); }
  function wrap(t, cx, cy, w, lh, o) { let line = '', y = cy; x.font = `${o && o.b ? 700 : 400} ${(o && o.size) || 18}px ${STYLES[M.style].font}`;
    for (const ch of t) { if (x.measureText(line + ch).width > w) { text(line, cx, y, o); line = ch; y += lh; } else line += ch; } if (line) text(line, cx, y, o); return y + lh; }

  function render() {
    const S = STYLES[M.style]; seed = 7; x.clearRect(0, 0, CW, CH);
    x.fillStyle = S.paper; x.fillRect(0, 0, CW, CH);
    if (S.grid) { x.strokeStyle = S.grid; x.lineWidth = 1; for (let i = 0; i < CW; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, CH); x.stroke(); } for (let i = 0; i < CH; i += 40) { x.beginPath(); x.moveTo(0, i); x.lineTo(CW, i); x.stroke(); } }
    x.strokeStyle = S.ink; x.lineWidth = 3; x.strokeRect(20, 20, CW - 40, CH - 40); x.lineWidth = 1; x.strokeRect(28, 28, CW - 56, CH - 56);
    // 標題
    text(M.title || '（還沒有標題）', FR.x, 92, { size: 46, b: true, color: M.title ? S.ink : S.soft });
    // 地圖框
    x.save(); x.beginPath(); x.rect(FR.x, FR.y, FR.w, FR.h); x.clip();
    if (M.base === '1966') { x.fillStyle = S.wash; x.fillRect(FR.x, FR.y, FR.w, FR.h);
      C.network.edges.filter(e => e.from <= YEAR && (e.to == null || e.to > YEAR)).forEach(e => path([C.network.nodes[e.a], C.network.nodes[e.b]], { color: S.soft, w: e.id === 'e7' ? 2 : 4, dash: e.id === 'e7' ? [10, 8] : [] }));
      C.landmarks.forEach(l => { const [a, b] = P(l.ref); x.fillStyle = S.soft; x.fillRect(a - 4, b - 4, 8, 8); }); }
    const on = M.layers;
    if (on.buf) { const [sx, sy] = P(C.station); x.beginPath(); x.arc(sx, sy, L.rStation * SC, 0, Math.PI * 2); x.fillStyle = S.buf; x.fill(); x.setLineDash([12, 8]); x.strokeStyle = S.soft; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
      const [r0, r1] = C.railRef; path([[r0[0], r0[1] + L.rRail], [r1[0], r1[1] + L.rRail], [r1[0], r1[1] - L.rRail], [r0[0], r0[1] - L.rRail]], { close: true, fill: S.buf, color: S.soft, w: 1.5, dash: [6, 6] }); }
    if (on.change) ['A', 'B'].forEach(z => { const o = C.zones[z].origin, r = F.ratio(z); path([o, [o[0] + 100, o[1]], [o[0] + 100, o[1] + 100], [o[0], o[1] + 100]], { close: true, fill: r > L.num / L.den ? 'rgba(165,40,28,.22)' : 'rgba(120,120,120,.18)', color: S.acc, w: 2 });
      const [a, b] = P([o[0], o[1] + 50]); text(`${z}：建物→空地 ${F.pct(r)}`, a - 10, b + 6, { size: 18, halo: true, b: true, align: 'right' }); });
    if (on.rail) { path(C.railRef, { w: 7 }); path(C.railRef, { w: 3, color: S.paper, dash: [16, 14], jit: 0 }); }
    if (on.walk) ['A', 'B'].forEach(z => { let r; try { r = G.shortestPath(C.network, YEAR, 'S', z); } catch (e) { return; } if (r.reachable) path(r.nodes.map(n => C.network.nodes[n]), { color: S.walk, w: 5, dash: [2, 9] }); });
    if (on.resid) { const a = C.sites.find(s => s.id === 'A'), n = a.sketchNoise, k = 9; const [sx, sy] = P(a.ref), [tx, ty] = [sx + n[0] * k, sy + n[1] * k];
      x.strokeStyle = S.acc; x.lineWidth = 3; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(sx, sy); x.lineTo(tx, ty); x.stroke(); x.setLineDash([]);
      const ang = Math.atan2(ty - sy, tx - sx); x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx - 14 * Math.cos(ang - .45), ty - 14 * Math.sin(ang - .45)); x.lineTo(tx - 14 * Math.cos(ang + .45), ty - 14 * Math.sin(ang + .45)); x.closePath(); x.fillStyle = S.acc; x.fill();
      text('記憶偏差（放大 9 倍；原因是推測）', tx + 12, ty + 30, { size: 16, halo: true, color: S.acc }); }
    // 車站（一直畫：是比例與位置的基準）
    { const [a, b] = P(C.station); x.fillStyle = S.ink; x.fillRect(a - 9, b - 9, 18, 18); }
    if (on.cands) C.sites.forEach(s => { const [a, b] = P(s.ref); x.beginPath(); x.arc(a, b, 12, 0, Math.PI * 2); x.strokeStyle = S.acc; x.lineWidth = 3; x.stroke(); x.beginPath(); x.arc(a, b, 3.5, 0, Math.PI * 2); x.fillStyle = S.acc; x.fill(); });
    // 地點標籤（玩家選）
    PLACES.filter(p => M.labels[p.id]).forEach(p => { const [a, b] = P(p.xy); text(p.t, a + 12, b - 10, { size: 20, halo: true }); });
    C.sites.filter(s => M.labels[s.id]).forEach(s => { const [a, b] = P(s.ref); text(s.id, a + 16, b + 26, { size: 26, b: true, halo: true, color: S.acc }); });
    // 會合符號（B2 極簡版：小棚＋長椅，向量）
    if (M.sym) { const s = C.sites.find(q => q.id === M.sym), [a, b] = P(s.ref); x.save(); x.translate(a, b - 30);
      x.fillStyle = S.acc; x.strokeStyle = S.paper; x.lineWidth = 3; x.beginPath(); x.moveTo(-26, 0); x.lineTo(0, -22); x.lineTo(26, 0); x.closePath(); x.fill(); x.stroke();
      x.fillRect(-20, 0, 4, 22); x.fillRect(16, 0, 4, 22); x.fillRect(-12, 12, 24, 4); x.restore();
      text('會合棚（本案判定・虛構案件）', a, b - 66, { size: 19, b: true, halo: true, color: S.acc, align: 'center' }); }
    x.restore(); x.strokeStyle = S.ink; x.lineWidth = 2; x.strokeRect(FR.x, FR.y, FR.w, FR.h);
    margin(S);
  }
  // ---------- 自動欄位：指北、比例尺、圖例、座標、來源、限制（玩家不能改） ----------
  function margin(S) {
    const X0 = 1130, w = 410; let y = 150;
    // 指北
    x.save(); x.translate(X0 + 40, y + 34); x.fillStyle = S.ink; x.beginPath(); x.moveTo(0, -34); x.lineTo(14, 18); x.lineTo(0, 8); x.lineTo(-14, 18); x.closePath(); x.fill(); x.restore(); text('北', X0 + 40, y - 6, { size: 18, align: 'center', b: true });
    text('案件參考圖的北方', X0 + 76, y + 40, { size: 15, color: S.soft });
    // 比例尺（依實際 px/m 算出整數公尺）
    y += 92; const m = [50, 100, 200].find(v => v * SC >= 140) || 200, len = m * SC; x.fillStyle = S.ink; x.fillRect(X0, y, len / 2, 10); x.strokeStyle = S.ink; x.lineWidth = 2; x.strokeRect(X0, y, len, 10);
    text('0', X0, y + 32, { size: 15, align: 'center' }); text(`${m} m`, X0 + len, y + 32, { size: 15, align: 'center' }); text(`比例尺（1 格 ${m / 2} m）`, X0 + len + 34, y + 12, { size: 15, color: S.soft });
    // 圖例（只列畫在圖上的）
    y += 70; text('圖例', X0, y, { size: 22, b: true }); y += 14;
    const leg = [];
    leg.push(['sq', '車站']);
    if (M.base === '1966') leg.push(['line-soft', `${YEAR} 年道路（案件參考圖）`], ['dash-soft', '高架便道（和路面不相通）']);
    if (M.layers.rail) leg.push(['rail', '鐵道']);
    if (M.layers.buf) leg.push(['wash', `車站 ${L.rStation} m／鐵道 ${L.rRail} m 環域`]);
    if (M.layers.walk) leg.push(['dots', `${YEAR} 年步行路線（車站→A、B）`]);
    if (M.layers.change) leg.push(['red', `建物→空地超過三分之二`], ['grey', '未超過三分之二']);
    if (M.layers.resid) leg.push(['arrow', '手繪圖偏差（推測原因）']);
    if (M.layers.cands) leg.push(['ring', '手繪圖上的候選記號']);
    if (M.sym) leg.push(['sym', '會合棚（本案判定）']);
    leg.forEach(([k, t]) => { y += 30; const cx = X0 + 18, cy = y - 7; x.save();
      if (k === 'sq') { x.fillStyle = S.ink; x.fillRect(cx - 8, cy - 8, 16, 16); }
      else if (k === 'line-soft') { x.strokeStyle = S.soft; x.lineWidth = 4; x.beginPath(); x.moveTo(cx - 16, cy); x.lineTo(cx + 16, cy); x.stroke(); }
      else if (k === 'dash-soft') { x.strokeStyle = S.soft; x.lineWidth = 2; x.setLineDash([8, 6]); x.beginPath(); x.moveTo(cx - 16, cy); x.lineTo(cx + 16, cy); x.stroke(); }
      else if (k === 'rail') { x.strokeStyle = S.ink; x.lineWidth = 7; x.beginPath(); x.moveTo(cx - 16, cy); x.lineTo(cx + 16, cy); x.stroke(); x.strokeStyle = S.paper; x.lineWidth = 3; x.setLineDash([8, 6]); x.stroke(); }
      else if (k === 'wash') { x.fillStyle = S.buf; x.fillRect(cx - 16, cy - 9, 32, 18); x.setLineDash([6, 5]); x.strokeStyle = S.soft; x.strokeRect(cx - 16, cy - 9, 32, 18); }
      else if (k === 'dots') { x.strokeStyle = S.walk; x.lineWidth = 5; x.setLineDash([2, 8]); x.beginPath(); x.moveTo(cx - 16, cy); x.lineTo(cx + 16, cy); x.stroke(); }
      else if (k === 'red' || k === 'grey') { x.fillStyle = k === 'red' ? 'rgba(165,40,28,.3)' : 'rgba(120,120,120,.25)'; x.fillRect(cx - 16, cy - 9, 32, 18); x.strokeStyle = S.acc; x.strokeRect(cx - 16, cy - 9, 32, 18); }
      else if (k === 'arrow') { x.strokeStyle = S.acc; x.lineWidth = 3; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(cx - 16, cy); x.lineTo(cx + 12, cy); x.stroke(); x.setLineDash([]); x.fillStyle = S.acc; x.beginPath(); x.moveTo(cx + 18, cy); x.lineTo(cx + 8, cy - 6); x.lineTo(cx + 8, cy + 6); x.fill(); }
      else if (k === 'ring') { x.strokeStyle = S.acc; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, 9, 0, 7); x.stroke(); }
      else if (k === 'sym') { x.fillStyle = S.acc; x.beginPath(); x.moveTo(cx - 14, cy + 2); x.lineTo(cx, cy - 10); x.lineTo(cx + 14, cy + 2); x.fill(); x.fillRect(cx - 11, cy + 2, 3, 9); x.fillRect(cx + 8, cy + 2, 3, 9); }
      x.restore(); text(t, X0 + 46, y, { size: 17 }); });
    // 座標、來源、限制
    y += 44; text('座標與資料', X0, y, { size: 20, b: true }); y += 26;
    y = wrap('座標：虛構案件平面座標（公尺，原點＝虛構車站）；不是經緯度，也不是 EPSG:3826。', X0, y, w, 23, { size: 15 });
    const src = LAYERS.filter(l => M.layers[l.id]).map(l => l.src); y = wrap('來源：' + (src.length ? src.join('；') : '（沒有選證據圖層）') + '。', X0, y + 4, w, 23, { size: 15 });
    const lim = [`會合棚與候選地點都是虛構案件，不是大林的真實位置`, `${YEAR} 年道路與土地資料為虛構`];
    if (M.layers.resid) lim.push('手繪圖偏差只說明她畫得準不準，不能證明位置；偏差的原因是推測');
    y = wrap('限制：' + lim.join('；') + '。', X0, y + 4, w, 23, { size: 15, color: S.soft });
    // 一句話（便條）
    if (M.note) { const ny = Math.max(y + 16, 880); x.save(); x.fillStyle = M.style === 'blue' ? 'rgba(255,255,255,.12)' : 'rgba(245,231,184,.85)'; x.translate(X0 + w / 2, ny + 50); x.rotate(-.02); x.fillRect(-w / 2, -50, w, 110); x.restore();
      text(`給${M.to}：`, X0 + 14, ny + 30, { size: 17, color: S.soft }); wrap(M.note, X0 + 14, ny + 64, w - 28, 30, { size: 24, b: true }); }
    text('製圖：黃昏事務所・第五日', X0, CH - 52, { size: 15, color: S.soft });
  }

  // ---------- 側欄（選項，順序自由） ----------
  function side() {
    const chip = (k, v, t, on) => `<button type="button" class="chip ${on ? 'on' : ''}" data-${k}="${v}" aria-pressed="${!!on}">${t}</button>`;
    $('#side').innerHTML = `
      <section><h3><i>1</i>地圖的名字</h3><input id="in-title" maxlength="16" placeholder="自己取，或選一個（16 字內）" value="${esc(M.title)}"><div class="chips">${TITLES.map(t => chip('title', t, t, M.title === t)).join('')}</div></section>
      <section><h3><i>2</i>底圖</h3><div class="chips">${chip('base', '1966', `${YEAR} 年案件參考圖`, M.base === '1966')}${chip('base', 'paper', '素紙（只畫證據）', M.base === 'paper')}</div></section>
      <section><h3><i>3</i>放上哪些調查成果</h3><div class="layers">${LAYERS.map(l => `<label class="lay ${M.layers[l.id] ? 'on' : ''}"><input type="checkbox" data-layer="${l.id}" ${M.layers[l.id] ? 'checked' : ''}><b>${l.t}</b><small>${l.src}</small></label>`).join('')}</div></section>
      <section><h3><i>4</i>標出哪些地點</h3><div class="chips">${PLACES.map(p => chip('label', p.id, p.t, M.labels[p.id])).join('')}${C.sites.map(s => chip('label', s.id, '記號 ' + s.id, M.labels[s.id])).join('')}</div></section>
      <section><h3><i>5</i>會合棚在哪裡</h3><p class="small">${M.sym ? `已放在 ${M.sym}。要移動就再點地圖。` : '在地圖上點一下，放下會合符號（會貼到最近的記號）。'}</p></section>
      <section><h3><i>6</i>樣式</h3><div class="chips">${Object.entries(STYLES).map(([k, s]) => `<button type="button" class="chip sw sw-${k} ${M.style === k ? 'on' : ''}" data-style="${k}">${s.t}</button>`).join('')}</div></section>
      <section><h3><i>7</i>留一句話（可不寫）</h3><div class="chips">${['林以安', '林月琴'].map(n => chip('to', n, '給' + n, M.to === n)).join('')}</div>
        <input id="in-note" maxlength="30" placeholder="30 字內" value="${esc(M.note)}"><div class="chips">${NOTES[M.to].map(t => chip('note', t, t, M.note === t)).join('')}</div></section>
      <div class="acts"><button type="button" class="primary" id="b-done">完成地圖（請小蘭看看）</button><button type="button" id="b-png">存成圖片（PNG）</button><button type="button" id="b-book">放進黃昏手帖（預覽）</button><button type="button" class="ghost" id="b-reset">重新開始</button></div>`;
    const set = f => { f(); M.done = false; keep(); render(); side(); };
    $$('[data-title]').forEach(b => b.onclick = () => { sfx('pencil'); set(() => { M.title = b.dataset.title; }); });
    $('#in-title').oninput = e => { M.title = e.target.value.slice(0, 16); M.done = false; keep(); render(); };
    $$('[data-base]').forEach(b => b.onclick = () => { sfx('paper'); set(() => { M.base = b.dataset.base; }); });
    $$('[data-layer]').forEach(b => b.onchange = () => { sfx('card'); set(() => { M.layers[b.dataset.layer] = b.checked; }); if (b.dataset.layer === 'resid' && b.checked) say('偏差箭頭會標成「原因是推測」。它讓人注意 A，但不能證明會合棚在那裡。', 'Thinking'); });
    $$('[data-label]').forEach(b => b.onclick = () => { sfx('pencil'); set(() => { M.labels[b.dataset.label] = !M.labels[b.dataset.label]; }); });
    $$('[data-style]').forEach(b => b.onclick = () => { sfx('paper'); set(() => { M.style = b.dataset.style; }); });
    $$('[data-to]').forEach(b => b.onclick = () => set(() => { M.to = b.dataset.to; }));
    $$('[data-note]').forEach(b => b.onclick = () => { sfx('pencil'); set(() => { M.note = b.dataset.note; }); });
    $('#in-note').oninput = e => { M.note = e.target.value.slice(0, 30); M.done = false; keep(); render(); };
    $('#b-done').onclick = review; $('#b-png').onclick = png; $('#b-book').onclick = book;
    $('#b-reset').onclick = () => { M = fresh(); keep(); render(); side(); say('重新來過。先替這張地圖想個名字吧。', 'Curious'); };
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- 放會合符號：點地圖 → 貼到最近的記號 ----------
  cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), cx = (e.clientX - r.left) * CW / r.width, cy = (e.clientY - r.top) * CH / r.height;
    if (cx < FR.x || cx > FR.x + FR.w || cy < FR.y || cy > FR.y + FR.h) return; const w = W([cx, cy]);
    const near = C.sites.map(s => ({ s, d: Math.hypot(s.ref[0] - w[0], s.ref[1] - w[1]) })).sort((a, b) => a.d - b.d)[0];
    if (near.d > 70) return say('會合符號要放在手繪圖的記號上（A、B 或 C）。再點近一點。', 'Thinking');
    sfx('place'); M.sym = near.s.id; M.done = false; keep(); render(); side();
    say(M.sym === F.answer ? `放在 ${M.sym}。和推理板上的結論一致。` : `放在 ${M.sym}……可是推理板上，${M.sym} 已經被證據排除了。地圖要和推理一致喔。`, M.sym === F.answer ? 'Normal' : 'Thinking'); });

  // ---------- 完成：小蘭看一看（對話，不是清單）；必要的才擋 ----------
  function review() {
    if (!M.title.trim()) return say('地圖還沒有名字。林以安打開時，第一眼會看到什麼呢？', 'Curious');
    if (!M.sym) return say('會合棚在哪裡，地圖上還沒標。點一下地圖放上去吧。', 'Curious');
    if (M.sym !== F.answer) return say(`會合符號在 ${M.sym}，可是推理的結論不是那裡。地圖要和證據說的一樣。`, 'Thinking');
    if (!['buf', 'walk', 'change'].some(k => M.layers[k])) return say('林以安看到這張圖，看得懂「為什麼是這裡」嗎？至少放一層調查成果吧（環域、步行路線或土地變遷）。', 'Thinking');
    const n = Object.values(M.layers).filter(Boolean).length + Object.values(M.labels).filter(Boolean).length;
    M.done = true; keep(); sfx('stamp'); render(); side(); try { localStorage.setItem('dalin2-proto-map-png', cv.toDataURL('image/png')); } catch (e) { /* 空間不足：結案原型改用預設圖 */ }
    say(n > 12 ? '完成了！東西有點多——林以安會不會一下子看不清楚？想精簡也可以，不改也很好。' : !M.note ? '完成了！比例尺、圖例、來源我都幫你寫好了。要不要再留一句話給她？（不寫也可以）' : `完成了！「${M.note}」——她一定會懂的。`, 'Surprised');
  }
  function png() { const a = document.createElement('a'); a.download = `${(M.title || '調查地圖').replace(/[\\/:*?"<>|]/g, '')}.png`; a.href = cv.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove(); sfx('paper'); say('存好了。地圖上的「虛構案件」標示會跟著圖片一起留著。', 'Normal'); }
  function book() { const img = cv.toDataURL('image/png'), m = $('#modal'); m.hidden = false;
    m.innerHTML = `<div class="book"><div class="pg"><small>黃昏手帖・調查地圖</small><h4>${esc(M.title || '（未命名）')}</h4><img src="${img}" alt="玩家的地圖"><p>${M.done ? '已完成・可在通關後重新查看' : '草稿（尚未請小蘭看過）'}</p></div>
      <div class="pg rep"><small>結案報告書（預覽）</small><h4>本次委託的調查地圖</h4><img src="${img}" alt=""><p>製圖：偵探・第五日<br>本案判定：${M.sym || '—'}（虛構案件）</p></div><button type="button" id="b-close">闔上</button></div>`;
    $('#b-close').onclick = () => { m.hidden = true; }; sfx('paper'); }
  $('#b-hint').onclick = () => { const k = !M.title ? 0 : !M.sym ? 1 : !['buf', 'walk', 'change'].some(q => M.layers[q]) ? 2 : 3;
    say(['先替地圖取個名字：這張圖是要給誰看的？', '會合棚在哪裡？推理板上的結論，要放上地圖。點記號放下會合符號。', '想想林以安：她要怎麼看懂「為什麼是這裡」？放一層調查成果吧。', '底圖、樣式、要標的地點都由你決定。比例尺和來源我會自動寫好，不會出錯。'][k], 'Thinking'); };
  if (window.Sfx) { $('#snd').innerHTML = Sfx.control({ text: true }); Sfx.wire($('#snd')); }
  window.__mp = { get M() { return M; }, render, review };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { render(); side(); say('最後一件事：為她畫一張地圖。標題、底圖、要放的調查成果、樣式都由你決定；比例尺、圖例、來源我會自動寫好。', 'Curious'); });
})();
