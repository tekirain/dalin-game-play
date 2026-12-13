/* 黃昏事務所 2.0｜原型共用：案件事實（隔離原型用，不接正式流程）
   所有數字都由正式遊戲引擎即時計算（js/gis/gislib.js、casedata.js、day4/logic.js），原型不寫死任何答案或幾何。
   不改 CUT_ERR、SNAP、門檻、證據相依、路網、候選位置。 */
(function (root) {
  'use strict';
  const G = root.GIS, C = root.CASE, D = root.Day4;
  const L = C.letter, ids = C.sites.map(s => s.id);
  const buf = G.bufferSelect(C.sites.map(s => ({ id: s.id, xy: s.ref })), C.station, C.railRef, L.rStation, L.rRail);
  const walk = ids.map(id => { let r = { reachable: false, length: null }; try { r = G.shortestPath(C.network, L.year, 'S', id); } catch (e) { /* 不在路網上 */ } return { id, reachable: !!r.reachable, length: r.length, onNet: !!C.network.nodes[id] }; });
  const sc = 'standard', an = D.analyze(sc, { cut: D.truthCut(sc), cls: '空地' }, ['A', 'B']);
  const ratio = id => (an.zones[id] ? an.zones[id].ratio : null);
  const resid = id => { const n = C.sites.find(s => s.id === id).sketchNoise; return Math.hypot(n[0], n[1]); };
  const pct = x => (x * 100).toFixed(0) + '%', m = x => Math.round(x) + ' m';
  /** 每個條件：哪些候選「不符合」（由引擎結果推出）；measured＝這張證據有沒有量到該候選 */
  const COND = {
    dist: { ev: 'E08', fail: id => !buf.find(b => b.id === id).pass, measured: () => true },
    walk: { ev: 'E09', fail: id => { const w = walk.find(x => x.id === id); return !w.reachable || w.length > L.walkMax; }, measured: () => true },
    change: { ev: 'E13', fail: id => ratio(id) !== null && ratio(id) <= L.num / L.den, measured: id => ratio(id) !== null },
  };
  root.ProtoFacts = {
    ids, L, buf, walk, ratio, resid, COND, pct, m, answer: an.answer,
    /** 證據卡上的數字列（只是量測結果，不寫結論） */
    rows: {
      E08: () => buf.map(b => [b.id, `離車站 ${m(b.dStation)}・離鐵道 ${m(b.dRail)}`]),
      E09: () => walk.map(w => [w.id, w.reachable ? `${L.year} 年沿舊路 ${m(w.length)}` : (w.onNet ? '路斷了，走不到' : '不在舊路網上')]),
      E13: () => ids.map(id => [id, ratio(id) === null ? '沒有量（第四日只量 A、B）' : `原本的建物 ${pct(ratio(id))} 變成空地`]),
      E05: () => ids.map(id => [id, `手繪位置偏了 ${resid(id).toFixed(1)} mm`]),
    },
    /** 迷你位置圖：鐵道、車站、候選點（案件平面座標，y 向上） */
    miniMap(id) {
      const s = C.sites.find(x => x.id === id).ref, X = x => (x + 130) / 560 * 100, Y = y => (230 - y) / 460 * 100;
      return `<svg viewBox="0 0 100 100" class="mini" aria-hidden="true"><rect width="100" height="100" fill="#efe3c6"/>
        <line x1="${X(-100)}" y1="${Y(0)}" x2="${X(400)}" y2="${Y(0)}" stroke="#5a4a3a" stroke-width="2.2"/><line x1="${X(-100)}" y1="${Y(0)}" x2="${X(400)}" y2="${Y(0)}" stroke="#efe3c6" stroke-width="1" stroke-dasharray="3 3"/>
        <rect x="${X(0) - 3}" y="${Y(0) - 3}" width="6" height="6" fill="#7a2f22"/><circle cx="${X(s[0])}" cy="${Y(s[1])}" r="5.5" fill="none" stroke="#a5281c" stroke-width="2"/><circle cx="${X(s[0])}" cy="${Y(s[1])}" r="1.6" fill="#a5281c"/></svg>`;
    },
  };
})(typeof window !== 'undefined' ? window : globalThis);
