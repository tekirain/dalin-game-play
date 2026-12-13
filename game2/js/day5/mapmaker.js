/* 黃昏事務所 2.0｜第五日製圖引擎（UR-029 §五；由隔離原型 proto/map 移植為正式模組）
   - 只負責「依玩家選項＋玩家自己的證據」把地圖畫到 canvas，以及判斷能不能完成。不碰存檔、不碰畫面框架。
   - 資料來源：CASE 幾何、GIS 路網、玩家第四日的結案快照（s.closure：place、zones[z].ratio）、證據狀態（EV.status）。
     不讀真值、不改答案／幾何／門檻；結案快照沒有指出唯一地點時，製圖不能完成（43 號 §6「資料需要檢查」）。
   - 全部是向量繪圖：file:// 也能 toDataURL 匯出 PNG。
   - 必要條件（製作人 12-13 核准四項；12-13 補充：證據圖層須足以支持 E14～E17）：標題、會合符號、符號在玩家推理結論、證據圖層＝候選記號＋土地變遷＋（環域或步行路線）。其餘只給建議。 */
(function (root) {
  'use strict';
  const C = root.CASE, G = root.GIS;
  const CW = 1600, CH = 1100, FR = { x: 40, y: 130, w: 1060, h: 900 };
  const [ex0, ey0, ex1, ey1] = C.extent, SC = Math.min(FR.w / (ex1 - ex0), FR.h / (ey1 - ey0));
  const OX = FR.x + (FR.w - (ex1 - ex0) * SC) / 2, OY = FR.y + (FR.h - (ey1 - ey0) * SC) / 2;
  const P = ([wx, wy]) => [OX + (wx - ex0) * SC, OY + (ey1 - wy) * SC];   // y 向上＝案件圖北方
  const W = ([cx, cy]) => [(cx - OX) / SC + ex0, ey1 - (cy - OY) / SC];
  const L = C.letter, YEAR = C.referenceYear;
  // 圖層 ↔ 證據：只有該證據有效時才能放上地圖（不讓玩家畫出沒有調查過的東西）
  const LAYERS = [
    { id: 'rail', t: '鐵道', ev: ['E07'], src: '第三日修正後的鐵道', def: true },
    { id: 'buf', t: '車站與鐵道環域', ev: ['E08'], src: `第三日雙環域：車站 ${L.rStation} m、鐵道 ${L.rRail} m`, proof: true },
    { id: 'walk', t: `${YEAR} 年步行路線`, ev: ['E09'], src: '第三日年代路網', proof: true },
    { id: 'change', t: '土地變遷', ev: ['E12', 'E13'], src: '第四日面積比', proof: true },
    { id: 'resid', t: '手繪圖的偏差', ev: ['E05'], src: '第二日配準的偏差；位置偏差是量測結果，原因是推測' },
    { id: 'cands', t: '三個候選記號', ev: ['E04'], src: '第二日記憶手繪圖配準', def: true },
  ];
  const PLACES = C.landmarks.map(l => ({ id: l.id, t: l.name, xy: l.ref })).concat(C.checks.map(k => ({ id: k.id, t: k.name, xy: k.ref })));
  const TITLES = ['我們一起回家的路', '外婆的會合棚', '一九六六・大林記憶地圖'];
  const NOTES = { 林以安: ['外婆等過的地方，在這裡。', '下次，我們一起走這條路。'], 林月琴: ['我們替您看過了，那個地方還在。', '您畫的路，我們找到了。'] };
  const STYLES = {
    ink: { t: '墨線', paper: '#f4ead2', ink: '#2b2018', soft: '#7a6650', acc: '#a5281c', wash: 'rgba(120,90,60,.10)', buf: 'rgba(60,40,30,.08)', walk: '#2b2018', grid: null, jit: 0, font: "'Hina Mincho','Noto Serif TC',serif" },
    pencil: { t: '色鉛筆', paper: '#f8f1e2', ink: '#5a4636', soft: '#9a8670', acc: '#c0392b', wash: 'rgba(210,150,90,.18)', buf: 'rgba(90,150,200,.16)', walk: '#3f7d4e', grid: null, jit: 1.6, font: "'Hina Mincho','Noto Serif TC',serif" },
    blue: { t: '藍圖', paper: '#1f4a72', ink: '#eef4fb', soft: '#a9c3dc', acc: '#ffd27a', wash: 'rgba(255,255,255,.08)', buf: 'rgba(255,255,255,.10)', walk: '#bfe3ff', grid: 'rgba(255,255,255,.10)', jit: 0, font: "'ThenKhung','Noto Serif TC',serif" },
  };
  const fresh = () => ({ title: '', base: '1966', layers: Object.fromEntries(LAYERS.map(l => [l.id, !!l.def])), labels: { L1: true }, sym: null, style: 'ink', to: '林以安', note: '' });
  const FRAC = L.num / L.den;

  /** 從存檔取出製圖需要的事實（全部是玩家自己的成果） */
  function facts(s) {
    const EV = root.G2Evidence, ok = k => EV.status(s, k) === '有效' && !EV.isStub(s, k);
    const cl = s.closure, solved = !!(cl && EV.closureStatus(s) === '有效' && cl.ending === 'solved');
    return { answer: solved ? cl.place : null, solved, ratio: z => cl && cl.zones && cl.zones[z] ? cl.zones[z].ratio : null, cands: cl && cl.cands ? cl.cands : ['A', 'B'],
      avail: Object.fromEntries(LAYERS.map(l => [l.id, l.ev.every(ok)])) };
  }
  /** 必要條件（四項）；回傳 null＝可以完成，否則回傳原因代碼 */
  function block(M, F) {
    if (!F.solved) return 'data';
    if (!String(M.title || '').trim()) return 'title';
    if (!M.sym) return 'sym';
    if (M.sym !== F.answer) return 'wrongsym';
    // 證據鏈（UR-029 §四）：E14 ← E04＋E13。地圖要能說明「為什麼是這裡、不是另外兩處」：
    //   候選記號（E04）＋土地變遷（E13，分出 A／B）＋車站與鐵道環域或步行路線（E08／E09，排除 C）。只放一層不能完成。
    const on = id => M.layers[id] && F.avail[id];
    if (!on('cands')) return 'nocands';
    if (!on('change')) return 'nochange';
    if (!on('buf') && !on('walk')) return 'nodist';
    return null;
  }
  const pct = r => r == null ? '—' : (r * 100).toFixed(1) + '%';

  function draw(cv, M, F) {
    cv.width = CW; cv.height = CH; const x = cv.getContext('2d'), S = STYLES[M.style] || STYLES.ink, on = id => M.layers[id] && F.avail[id];
    let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280 - .5);
    const path = (pts, o = {}) => { const j = o.jit != null ? o.jit : S.jit; x.beginPath();
      const go = () => { pts.forEach((p, i) => { const [a, b] = P(p); i ? x.lineTo(a + rnd() * j, b + rnd() * j) : x.moveTo(a + rnd() * j, b + rnd() * j); }); if (o.close) x.closePath(); };
      go(); if (o.fill) { x.fillStyle = o.fill; x.fill(); } if (o.stroke !== false) { x.strokeStyle = o.color || S.ink; x.lineWidth = o.w || 2; x.setLineDash(o.dash || []); x.stroke(); if (j) { x.globalAlpha = .45; x.beginPath(); go(); x.stroke(); x.globalAlpha = 1; } x.setLineDash([]); } };
    const text = (t, cx, cy, o = {}) => { x.font = `${o.b ? 700 : 400} ${o.size || 20}px ${S.font}`; x.fillStyle = o.color || S.ink; x.textAlign = o.align || 'left'; x.textBaseline = 'alphabetic';
      if (o.halo) { x.lineWidth = 5; x.strokeStyle = S.paper; x.strokeText(t, cx, cy); } x.fillText(t, cx, cy); };
    const wrap = (t, cx, cy, w, lh, o = {}) => { let line = '', y = cy; x.font = `${o.b ? 700 : 400} ${o.size || 18}px ${S.font}`;
      for (const ch of t) { if (x.measureText(line + ch).width > w) { text(line, cx, y, o); line = ch; y += lh; } else line += ch; } if (line) text(line, cx, y, o); return y + lh; };
    x.fillStyle = S.paper; x.fillRect(0, 0, CW, CH);
    if (S.grid) { x.strokeStyle = S.grid; x.lineWidth = 1; for (let i = 0; i < CW; i += 40) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, CH); x.stroke(); } for (let i = 0; i < CH; i += 40) { x.beginPath(); x.moveTo(0, i); x.lineTo(CW, i); x.stroke(); } }
    x.strokeStyle = S.ink; x.lineWidth = 3; x.strokeRect(20, 20, CW - 40, CH - 40); x.lineWidth = 1; x.strokeRect(28, 28, CW - 56, CH - 56);
    text(M.title || '（還沒有標題）', FR.x, 92, { size: 46, b: true, color: M.title ? S.ink : S.soft });
    x.save(); x.beginPath(); x.rect(FR.x, FR.y, FR.w, FR.h); x.clip();
    if (M.base === '1966') { x.fillStyle = S.wash; x.fillRect(FR.x, FR.y, FR.w, FR.h);
      C.network.edges.filter(e => e.from <= YEAR && (e.to == null || e.to > YEAR)).forEach(e => path([C.network.nodes[e.a], C.network.nodes[e.b]], { color: S.soft, w: e.id === 'e7' ? 2 : 4, dash: e.id === 'e7' ? [10, 8] : [] }));
      C.landmarks.forEach(l => { const [a, b] = P(l.ref); x.fillStyle = S.soft; x.fillRect(a - 4, b - 4, 8, 8); }); }
    if (on('buf')) { const [sx, sy] = P(C.station); x.beginPath(); x.arc(sx, sy, L.rStation * SC, 0, Math.PI * 2); x.fillStyle = S.buf; x.fill(); x.setLineDash([12, 8]); x.strokeStyle = S.soft; x.lineWidth = 2; x.stroke(); x.setLineDash([]);
      const [r0, r1] = C.railRef; path([[r0[0], r0[1] + L.rRail], [r1[0], r1[1] + L.rRail], [r1[0], r1[1] - L.rRail], [r0[0], r0[1] - L.rRail]], { close: true, fill: S.buf, color: S.soft, w: 1.5, dash: [6, 6] }); }
    if (on('change')) F.cands.forEach(z => { const o = C.zones[z].origin, r = F.ratio(z); path([o, [o[0] + 100, o[1]], [o[0] + 100, o[1] + 100], [o[0], o[1] + 100]], { close: true, fill: r > FRAC ? 'rgba(165,40,28,.22)' : 'rgba(120,120,120,.18)', color: S.acc, w: 2 });
      const [a, b] = P([o[0], o[1] + 50]); text(`${z}：建物→空地 ${pct(r)}`, a - 10, b + 6, { size: 18, halo: true, b: true, align: 'right' }); });
    if (on('rail')) { path(C.railRef, { w: 7 }); path(C.railRef, { w: 3, color: S.paper, dash: [16, 14], jit: 0 }); }
    if (on('walk')) F.cands.forEach(z => { let r; try { r = G.shortestPath(C.network, YEAR, 'S', z); } catch (e) { return; } if (r.reachable) path(r.nodes.map(n => C.network.nodes[n]), { color: S.walk, w: 5, dash: [2, 9] }); });
    if (on('resid')) { const a = C.sites.find(s => s.id === 'A'), n = a.sketchNoise, k = 9; const [sx, sy] = P(a.ref), tx = sx + n[0] * k, ty = sy + n[1] * k;
      x.strokeStyle = S.acc; x.lineWidth = 3; x.setLineDash([6, 5]); x.beginPath(); x.moveTo(sx, sy); x.lineTo(tx, ty); x.stroke(); x.setLineDash([]);
      const ang = Math.atan2(ty - sy, tx - sx); x.beginPath(); x.moveTo(tx, ty); x.lineTo(tx - 14 * Math.cos(ang - .45), ty - 14 * Math.sin(ang - .45)); x.lineTo(tx - 14 * Math.cos(ang + .45), ty - 14 * Math.sin(ang + .45)); x.closePath(); x.fillStyle = S.acc; x.fill();
      text('記憶偏差（放大 9 倍；原因是推測）', tx + 12, ty + 30, { size: 16, halo: true, color: S.acc }); }
    { const [a, b] = P(C.station); x.fillStyle = S.ink; x.fillRect(a - 9, b - 9, 18, 18); }
    if (on('cands')) C.sites.forEach(s => { const [a, b] = P(s.ref); x.beginPath(); x.arc(a, b, 12, 0, Math.PI * 2); x.strokeStyle = S.acc; x.lineWidth = 3; x.stroke(); x.beginPath(); x.arc(a, b, 3.5, 0, Math.PI * 2); x.fillStyle = S.acc; x.fill(); });
    PLACES.filter(p => M.labels[p.id]).forEach(p => { const [a, b] = P(p.xy); text(p.t, a + 12, b - 10, { size: 20, halo: true }); });
    C.sites.filter(s => M.labels[s.id]).forEach(s => { const [a, b] = P(s.ref); text(s.id, a + 16, b + 26, { size: 26, b: true, halo: true, color: S.acc }); });
    if (M.sym) { const s = C.sites.find(q => q.id === M.sym), [a, b] = P(s.ref); x.save(); x.translate(a, b - 30);
      x.fillStyle = S.acc; x.strokeStyle = S.paper; x.lineWidth = 3; x.beginPath(); x.moveTo(-26, 0); x.lineTo(0, -22); x.lineTo(26, 0); x.closePath(); x.fill(); x.stroke();
      x.fillRect(-20, 0, 4, 22); x.fillRect(16, 0, 4, 22); x.fillRect(-12, 12, 24, 4); x.restore();
      text('會合棚', a, b - 66, { size: 20, b: true, halo: true, color: S.acc, align: 'center' }); }
    x.restore(); x.strokeStyle = S.ink; x.lineWidth = 2; x.strokeRect(FR.x, FR.y, FR.w, FR.h);
    // ---- 自動欄位（玩家不能改壞）：指北、比例尺、圖例、座標、來源、限制 ----
    const X0 = 1130, w = 410; let y = 150;
    x.save(); x.translate(X0 + 40, y + 34); x.fillStyle = S.ink; x.beginPath(); x.moveTo(0, -34); x.lineTo(14, 18); x.lineTo(0, 8); x.lineTo(-14, 18); x.closePath(); x.fill(); x.restore(); text('北', X0 + 40, y - 6, { size: 18, align: 'center', b: true });
    text('案件參考圖的北方', X0 + 76, y + 40, { size: 15, color: S.soft });
    y += 92; const m = [50, 100, 200].find(v => v * SC >= 140) || 200, len = m * SC; x.fillStyle = S.ink; x.fillRect(X0, y, len / 2, 10); x.strokeStyle = S.ink; x.lineWidth = 2; x.strokeRect(X0, y, len, 10);
    text('0', X0, y + 32, { size: 15, align: 'center' }); text(`${m} m`, X0 + len, y + 32, { size: 15, align: 'center' }); text(`比例尺（1 格 ${m / 2} m）`, X0 + len + 34, y + 12, { size: 15, color: S.soft });
    y += 70; text('圖例', X0, y, { size: 22, b: true }); y += 14;
    const leg = [['sq', '車站']];
    if (M.base === '1966') leg.push(['line-soft', `${YEAR} 年道路（案件參考圖）`], ['dash-soft', '高架便道（和路面不相通）']);
    if (on('rail')) leg.push(['rail', '鐵道']);
    if (on('buf')) leg.push(['wash', `車站 ${L.rStation} m／鐵道 ${L.rRail} m 環域`]);
    if (on('walk')) leg.push(['dots', `${YEAR} 年步行路線（車站→候選地塊）`]);
    if (on('change')) leg.push(['red', '建物→空地超過三分之二'], ['grey', '未超過三分之二']);
    if (on('resid')) leg.push(['arrow', '手繪圖偏差（原因是推測）']);
    if (on('cands')) leg.push(['ring', '手繪圖上的候選記號']);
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
    y += 44; text('座標與資料', X0, y, { size: 20, b: true }); y += 26;
    y = wrap('座標：案件平面座標（公尺，原點＝車站）；不是經緯度，也不是 EPSG:3826。', X0, y, w, 23, { size: 15 });
    const src = LAYERS.filter(l => on(l.id)).map(l => l.src); y = wrap('來源：' + (src.length ? src.join('；') : '（沒有選證據圖層）') + '。', X0, y + 4, w, 23, { size: 15 });
    const lim = ['會合棚與候選地點屬於遊戲案件，不是大林的真實位置', `${YEAR} 年道路與土地資料為案件資料`];
    if (on('resid')) lim.push('手繪圖偏差只說明她畫得準不準，不能證明位置；偏差的原因是推測');
    y = wrap('限制：' + lim.join('；') + '。', X0, y + 4, w, 23, { size: 15, color: S.soft });
    if (M.note) { const ny = Math.max(y + 16, 880); x.save(); x.fillStyle = M.style === 'blue' ? 'rgba(255,255,255,.12)' : 'rgba(245,231,184,.85)'; x.translate(X0 + w / 2, ny + 50); x.rotate(-.02); x.fillRect(-w / 2, -50, w, 110); x.restore();
      text(`給${M.to}：`, X0 + 14, ny + 30, { size: 17, color: S.soft }); wrap(M.note, X0 + 14, ny + 64, w - 28, 30, { size: 24, b: true }); }
    text('製圖：黃昏事務所・第五日', X0, CH - 52, { size: 15, color: S.soft });
    return cv;
  }
  /** 地圖畫布座標 → 最近的候選記號（70 m 內），用來放會合符號 */
  function pick(cv, clientX, clientY) { const r = cv.getBoundingClientRect(), cx = (clientX - r.left) * CW / r.width, cy = (clientY - r.top) * CH / r.height;
    if (cx < FR.x || cx > FR.x + FR.w || cy < FR.y || cy > FR.y + FR.h) return null; const w = W([cx, cy]);
    const near = C.sites.map(s => ({ id: s.id, d: Math.hypot(s.ref[0] - w[0], s.ref[1] - w[1]) })).sort((a, b) => a.d - b.d)[0]; return near.d > 70 ? { far: true } : { id: near.id }; }
  /** 畫面座標（給測試與鍵盤）：某個記號在畫布上的位置（0～1） */
  const siteAt = id => { const s = C.sites.find(q => q.id === id), [a, b] = P(s.ref); return [a / CW, b / CH]; };
  root.G2MapMaker = { LAYERS, PLACES, TITLES, NOTES, STYLES, fresh, facts, block, draw, pick, siteAt, CW, CH };
})(window);
