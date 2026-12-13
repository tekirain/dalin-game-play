/* 複製自 prototypes/gis/gislib.js（2026-12-05；原有函式內容未修改，已由 prototypes/gis/tests 驗證）。2026-12-11 新增 directedHausdorff、segmentsOff（第三日鐵道逐段判定，製作人核准）。 */
/* GIS 技術原型｜平面幾何函式庫（自寫，無外部依賴）。
   座標一律是「虛構案件平面公尺座標」，不是經緯度，也不是 EPSG:3826。
   一般 <script> 載入（file:// 可用），掛在 window.GIS；Node 測試用 vm 載入。 */
(function (root) {
  'use strict';
  const EPS = 1e-9;

  // ---------- 基本 ----------
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  function distPointSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (L2 === 0) return dist(p, a);
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function distPointLine(p, line) {
    if (!line || line.length < 2) throw new Error('線圖徵至少要 2 個頂點');
    let m = Infinity; for (let i = 0; i < line.length - 1; i++) m = Math.min(m, distPointSeg(p, line[i], line[i + 1])); return m;
  }
  const lineLength = line => line.slice(1).reduce((s, p, i) => s + dist(line[i], p), 0);
  /** 兩條折線的 Hausdorff 距離（每公尺取樣的近似值，用於「是否沿參考圖修正」的檢核） */
  function hausdorff(a, b, step = 1) {
    const sample = l => { const out = []; for (let i = 0; i < l.length - 1; i++) { const n = Math.max(1, Math.ceil(dist(l[i], l[i + 1]) / step)); for (let k = 0; k < n; k++) out.push([l[i][0] + (l[i + 1][0] - l[i][0]) * k / n, l[i][1] + (l[i + 1][1] - l[i][1]) * k / n]); } out.push(l[l.length - 1]); return out; };
    const d = (x, y) => Math.max(...sample(x).map(p => distPointLine(p, y)));
    return Math.max(d(a, b), d(b, a));
  }
  /** R3.1（2026-12-11 製作人核准）單向 Hausdorff 距離 h(a→b)＝ max_{p∈a} min_{q∈b} |p−q|：a 上每一點到 b 的最近距離取最大。
      a 的每一段沿弧長做分支定界：點到折線的距離對弧長是 1-Lipschitz，所以區間 [s0,s1] 內的最大值不超過 (f0+f1+(s1−s0))/2；
      上界不超過目前最大值＋eps 的區間就不再細分。回傳實際取到的最大值，真值在 [回傳值, 回傳值＋eps]。不是只比端點。 */
  function directedHausdorff(a, b, eps = 1e-3) {
    if (!a || a.length < 2 || !b || b.length < 2) throw new GISError('LINE', '線圖徵至少要 2 個頂點');
    let best = 0;
    for (let i = 0; i < a.length - 1; i++) {
      const A = a[i], B = a[i + 1], L = dist(A, B), at = s => L ? [A[0] + (B[0] - A[0]) * s / L, A[1] + (B[1] - A[1]) * s / L] : A, f = s => distPointLine(at(s), b);
      const f0 = f(0), f1 = f(L); best = Math.max(best, f0, f1);
      const st = [[0, L, f0, f1]];
      while (st.length) { const [s0, s1, g0, g1] = st.pop(); if ((g0 + g1 + (s1 - s0)) / 2 <= best + eps) continue;
        const m = (s0 + s1) / 2, gm = f(m); if (gm > best) best = gm; st.push([s0, m, g0, gm], [m, s1, gm, g1]); }
    }
    return best;
  }
  /** 折線逐段和參考線比：每段的單向 Hausdorff（段→參考）大於 tol 才算「對不上」。all＝true 時回傳全部段 */
  function segmentsOff(line, ref, tol, all = false) {
    const r = line.slice(1).map((p, i) => { const d = directedHausdorff([line[i], p], ref); return { i, d, off: d > tol }; });
    return all ? r : r.filter(x => x.off);
  }

  // ---------- 仿射配準（最小平方法） ----------
  // 原稿座標 (u,v) → 參考圖座標 (x,y)：x = a·u + b·v + c；y = d·u + e·v + f
  function solve3(M, r) {   // 3×3 高斯消去（部分主元）
    const A = M.map((row, i) => row.concat([r[i]]));
    for (let c = 0; c < 3; c++) {
      let p = c; for (let i = c + 1; i < 3; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      if (Math.abs(A[p][c]) < 1e-12) throw new Error('矩陣退化');
      [A[c], A[p]] = [A[p], A[c]];
      for (let i = 0; i < 3; i++) if (i !== c) { const f = A[i][c] / A[c][c]; for (let k = c; k < 4; k++) A[i][k] -= f * A[c][k]; }
    }
    return [0, 1, 2].map(i => A[i][3] / A[i][i]);
  }
  /** pairs: [{src:[u,v], dst:[x,y]}]。拒絕：點數 < 3、共線或分布退化。回傳參數、殘差、RMSE。 */
  function fitAffine(pairs) {
    if (!Array.isArray(pairs) || pairs.length < 3) throw new GISError('POINTS', `控制點不足：需要至少 3 組（建議 4 組以上），目前 ${pairs ? pairs.length : 0} 組`);
    const n = pairs.length, mu = [0, 0];
    pairs.forEach(p => { mu[0] += p.src[0] / n; mu[1] += p.src[1] / n; });
    // 分布檢查：中心化後的共變異矩陣特徵值比
    let sxx = 0, syy = 0, sxy = 0;
    pairs.forEach(p => { const u = p.src[0] - mu[0], v = p.src[1] - mu[1]; sxx += u * u; syy += v * v; sxy += u * v; });
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const lmax = tr / 2 + disc, lmin = tr / 2 - disc;
    if (lmax <= EPS || lmin / lmax < 1e-6) throw new GISError('COLLINEAR', '控制點共線（或重疊），無法求解仿射轉換。請選擇分散、不在同一直線上的點');
    const N = [[sxx, sxy, 0], [sxy, syy, 0], [0, 0, n]];
    const rx = [0, 0, 0], ry = [0, 0, 0];
    pairs.forEach(p => { const u = p.src[0] - mu[0], v = p.src[1] - mu[1]; rx[0] += u * p.dst[0]; rx[1] += v * p.dst[0]; rx[2] += p.dst[0]; ry[0] += u * p.dst[1]; ry[1] += v * p.dst[1]; ry[2] += p.dst[1]; });
    const [a, b, c0] = solve3(N, rx), [d, e, f0] = solve3(N, ry);
    const P = { a, b, c: c0 - a * mu[0] - b * mu[1], d, e, f: f0 - d * mu[0] - e * mu[1] };
    const res = pairs.map(p => { const q = applyAffine(P, p.src); return { id: p.id, pred: q, dx: q[0] - p.dst[0], dy: q[1] - p.dst[1], r: dist(q, p.dst) }; });
    const rmse = n > 3 ? Math.sqrt(res.reduce((s, x) => s + x.r * x.r, 0) / n) : 0;
    const spreadRatio = Math.sqrt(lmin / lmax);   // 0～1，越接近 1 分布越均勻
    return { params: P, residuals: res, rmse, n, exact: n === 3, spreadRatio, warnSpread: spreadRatio < 0.25 };
  }
  const applyAffine = (P, p) => [P.a * p[0] + P.b * p[1] + P.c, P.d * p[0] + P.e * p[1] + P.f];
  /** 獨立檢核點：不參與擬合，只用來估計誤差 */
  function checkpoints(P, list) {
    const res = list.map(k => { const q = applyAffine(P, k.src); return { id: k.id, pred: q, dx: q[0] - k.dst[0], dy: q[1] - k.dst[1], r: dist(q, k.dst) }; });
    return { residuals: res, rmse: res.length ? Math.sqrt(res.reduce((s, x) => s + x.r * x.r, 0) / res.length) : null };
  }
  /** 參數拆解（給玩家看的旋轉、縮放、斜切） */
  function describeAffine(P) {
    const sx = Math.hypot(P.a, P.d), rot = Math.atan2(P.d, P.a), shear = (P.a * P.b + P.d * P.e) / (sx * sx), sy = (P.a * P.e - P.b * P.d) / sx;
    return { rotDeg: rot * 180 / Math.PI, scaleX: sx, scaleY: sy, shear, tx: P.c, ty: P.f };
  }

  // ---------- 環域（Buffer）：以精確距離判定點位，畫面以等距外框呈現 ----------
  function bufferSelect(points, station, rail, rStation, rRail) {
    [rStation, rRail].forEach(r => { if (!(typeof r === 'number' && isFinite(r) && r > 0)) throw new GISError('RADIUS', `環域半徑必須是正數（目前 ${r}）`); });
    return points.map(p => { const ds = dist(p.xy, station), dr = distPointLine(p.xy, rail);
      return { id: p.id, dStation: ds, dRail: dr, inStation: ds <= rStation + EPS, inRail: dr <= rRail + EPS, pass: ds <= rStation + EPS && dr <= rRail + EPS }; });
  }

  // ---------- 年代路網（Dijkstra）：只有共用節點才連通，幾何交叉不會自動連通 ----------
  function edgeActive(e, year) { return (e.from == null || year >= e.from) && (e.to == null || year <= e.to); }
  function buildGraph(net, year) {
    const nodes = net.nodes, adj = {};
    Object.keys(nodes).forEach(k => { adj[k] = []; });
    net.edges.forEach(e => {
      if (!(e.a in nodes) || !(e.b in nodes)) throw new GISError('NODE', `路段 ${e.id} 參照不存在的節點 ${!(e.a in nodes) ? e.a : e.b}`);
      if (!edgeActive(e, year)) return;
      const w = e.len != null ? e.len : dist(nodes[e.a], nodes[e.b]);
      if (!(w >= 0)) throw new GISError('WEIGHT', `路段 ${e.id} 長度不合法`);
      adj[e.a].push({ to: e.b, w, id: e.id }); adj[e.b].push({ to: e.a, w, id: e.id });
    });
    return adj;
  }
  function shortestPath(net, year, s, t) {
    if (!(s in net.nodes) || !(t in net.nodes)) throw new GISError('NODE', `起點或終點不存在：${s}→${t}`);
    const adj = buildGraph(net, year), D = {}, prev = {}, done = new Set();
    Object.keys(adj).forEach(k => { D[k] = Infinity; }); D[s] = 0;
    for (;;) {
      let u = null; for (const k in D) if (!done.has(k) && D[k] < Infinity && (u === null || D[k] < D[u])) u = k;
      if (u === null || u === t) break;
      done.add(u);
      adj[u].forEach(({ to, w, id }) => { if (D[u] + w < D[to] - EPS) { D[to] = D[u] + w; prev[to] = { n: u, e: id }; } });
    }
    if (D[t] === Infinity) return { reachable: false, length: null, nodes: [], edges: [] };
    const nodes = [t], edges = []; let k = t; while (prev[k]) { edges.unshift(prev[k].e); k = prev[k].n; nodes.unshift(k); }
    return { reachable: true, length: D[t], nodes, edges };
  }

  // ---------- 多邊形：面積、檢核、三角化、凸多邊形裁切、相交面積 ----------
  const signedArea = poly => { let s = 0; for (let i = 0, n = poly.length; i < n; i++) { const p = poly[i], q = poly[(i + 1) % n]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  const area = poly => Math.abs(signedArea(poly));
  const ccw = poly => signedArea(poly) < 0 ? poly.slice().reverse() : poly.slice();
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function segX(p1, p2, p3, p4) {   // 兩線段是否相交（含接觸）
    const d1 = cross(p3, p4, p1), d2 = cross(p3, p4, p2), d3 = cross(p1, p2, p3), d4 = cross(p1, p2, p4);
    if (((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) && ((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))) return true;
    const on = (a, b, p, d) => Math.abs(d) <= EPS && Math.min(a[0], b[0]) - EPS <= p[0] && p[0] <= Math.max(a[0], b[0]) + EPS && Math.min(a[1], b[1]) - EPS <= p[1] && p[1] <= Math.max(a[1], b[1]) + EPS;
    return on(p3, p4, p1, d1) || on(p3, p4, p2, d2) || on(p1, p2, p3, d3) || on(p1, p2, p4, d4);
  }
  /** 多邊形有效性：頂點數、面積、自相交 */
  function validatePolygon(poly) {
    if (!Array.isArray(poly) || poly.length < 3) return { ok: false, why: '頂點少於 3 個' };
    if (poly.some(p => !Array.isArray(p) || !isFinite(p[0]) || !isFinite(p[1]))) return { ok: false, why: '座標不是有限數值' };
    if (area(poly) < 1e-6) return { ok: false, why: '面積為 0（退化）' };
    const n = poly.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;   // 相鄰邊
      if (segX(poly[i], poly[(i + 1) % n], poly[j], poly[(j + 1) % n])) return { ok: false, why: `邊 ${i + 1} 與邊 ${j + 1} 自相交` };
    }
    return { ok: true };
  }
  /** 耳切法三角化（支援凹多邊形；先去掉共線頂點） */
  function triangulate(poly0) {
    let P = ccw(poly0).filter((p, i, a) => dist(p, a[(i + 1) % a.length]) > EPS);
    P = P.filter((p, i, a) => Math.abs(cross(a[(i - 1 + a.length) % a.length], p, a[(i + 1) % a.length])) > EPS);
    const tris = []; let guard = 0;
    while (P.length > 3 && guard++ < 10000) {
      let cut = false;
      for (let i = 0; i < P.length; i++) {
        const a = P[(i - 1 + P.length) % P.length], b = P[i], c = P[(i + 1) % P.length];
        if (cross(a, b, c) <= EPS) continue;
        const inside = P.some(p => p !== a && p !== b && p !== c && cross(a, b, p) >= -EPS && cross(b, c, p) >= -EPS && cross(c, a, p) >= -EPS);
        if (inside) continue;
        tris.push([a, b, c]); P.splice(i, 1); cut = true; break;
      }
      if (!cut) throw new GISError('TRIANGULATE', '無法三角化（多邊形可能自相交）');
    }
    if (P.length === 3) tris.push(P);
    return tris;
  }
  /** Sutherland–Hodgman：subject（凸）被凸多邊形 clip（CCW）裁切 */
  function clipConvex(subject, clip) {
    let out = subject;
    for (let i = 0; i < clip.length && out.length; i++) {
      const A = clip[i], B = clip[(i + 1) % clip.length], inp = out; out = [];
      const ins = p => cross(A, B, p) >= -EPS;
      const X = (p, q) => { const a1 = cross(A, B, p), a2 = cross(A, B, q), t = a1 / (a1 - a2); return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
      for (let k = 0; k < inp.length; k++) { const P = inp[k], Q = inp[(k + 1) % inp.length];
        if (ins(Q)) { if (!ins(P)) out.push(X(P, Q)); out.push(Q); } else if (ins(P)) out.push(X(P, Q)); }
    }
    return out.length >= 3 && area(out) > 1e-9 ? out : null;
  }
  /** 兩組凸片（多邊形三角化結果）的相交：回傳凸片陣列 */
  function intersectPieces(A, B) { const out = []; A.forEach(a => B.forEach(b => { const c = clipConvex(ccw(a), ccw(b)); if (c) out.push(c); })); return out; }
  const piecesArea = pcs => pcs.reduce((s, p) => s + area(p), 0);
  const intersectionArea = (p, q) => piecesArea(intersectPieces(triangulate(p), triangulate(q)));

  /** 兩期土地利用相交：回傳轉換矩陣、無資料、重疊、地塊片段（可在地圖反白） */
  function overlay(zone, early, late, classes) {
    const errs = [];
    [['早期', early], ['後期', late]].forEach(([nm, L]) => L.forEach(f => { const v = validatePolygon(f.poly); if (!v.ok) errs.push(`${nm} ${f.id}：${v.why}`); if (!classes.includes(f.cls)) errs.push(`${nm} ${f.id}：類別「${f.cls}」不在圖例中`); }));
    if (errs.length) return { ok: false, errors: errs };
    const zT = triangulate(zone), zA = area(zone);
    const clipZ = L => L.map(f => ({ id: f.id, cls: f.cls, pcs: intersectPieces(triangulate(f.poly), zT) }));
    const E = clipZ(early), Lt = clipZ(late);
    const layerQA = (L, nm) => { let cov = 0, ov = 0; L.forEach(f => { cov += piecesArea(f.pcs); });
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = piecesArea(intersectPieces(L[i].pcs, L[j].pcs)); if (a > 1e-6) { ov += a; errs.push(`${nm} ${L[i].id} 與 ${L[j].id} 重疊 ${a.toFixed(2)} m²（分類必須互斥）`); } }
      return { covered: cov - ov, overlap: ov, noData: Math.max(0, zA - (cov - ov)) }; };
    const qaE = layerQA(E, '早期'), qaL = layerQA(Lt, '後期');
    const M = {}; classes.forEach(a => { M[a] = {}; classes.forEach(b => { M[a][b] = 0; }); });
    const cells = [];
    E.forEach(e => Lt.forEach(l => { const pcs = intersectPieces(e.pcs, l.pcs), a = piecesArea(pcs); if (a > 1e-9) { M[e.cls][l.cls] += a; cells.push({ from: e.cls, to: l.cls, e: e.id, l: l.id, area: a, pcs }); } }));
    const rowSum = c => classes.reduce((s, b) => s + M[c][b], 0), colSum = c => classes.reduce((s, a) => s + M[a][c], 0);
    const total = classes.reduce((s, c) => s + rowSum(c), 0);
    const earlyArea = {}; E.forEach(f => { earlyArea[f.cls] = (earlyArea[f.cls] || 0) + piecesArea(f.pcs); });
    const lateArea = {}; Lt.forEach(f => { lateArea[f.cls] = (lateArea[f.cls] || 0) + piecesArea(f.pcs); });
    const changed = classes.reduce((s, a) => s + classes.reduce((t, b) => t + (a !== b ? M[a][b] : 0), 0), 0);
    return { ok: errs.length === 0, errors: errs, zoneArea: zA, matrix: M, rowSum: Object.fromEntries(classes.map(c => [c, rowSum(c)])), colSum: Object.fromEntries(classes.map(c => [c, colSum(c)])),
      total, changed, changedPct: total ? changed / total * 100 : 0, earlyArea, lateArea, qa: { early: qaE, late: qaL }, cells };
  }
  /** 晚期附註判定：（早期 from ∩ 後期 to）÷ 早期 from 面積 是否「超過」門檻（恰好等於不算） */
  function conversionTest(ov, from, to, num, den) {
    if (!ov.ok) return { decided: false, why: '資料不完整或分類無效：' + ov.errors.join('；') };
    const base = ov.earlyArea[from] || 0;
    if (base <= 0) return { decided: false, why: `早期沒有「${from}」` };
    if (ov.qa.late.noData > 1e-6 || ov.qa.early.noData > 1e-6) return { decided: false, why: `研究範圍內有無資料區（早期 ${ov.qa.early.noData.toFixed(1)}、後期 ${ov.qa.late.noData.toFixed(1)} m²），不得當成不變` };
    const conv = ov.matrix[from][to], lhs = conv * den, rhs = base * num;
    return { decided: true, converted: conv, base, ratio: conv / base, pass: lhs - rhs > 1e-6 * Math.max(1, rhs), equal: Math.abs(lhs - rhs) <= 1e-6 * Math.max(1, rhs) };
  }

  class GISError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
  root.GIS = { EPS, dist, distPointSeg, distPointLine, lineLength, hausdorff, directedHausdorff, segmentsOff, fitAffine, applyAffine, checkpoints, describeAffine,
    bufferSelect, shortestPath, buildGraph, edgeActive, signedArea, area, ccw, validatePolygon, triangulate, clipConvex, intersectPieces, piecesArea, intersectionArea,
    overlay, conversionTest, GISError };
})(typeof window !== 'undefined' ? window : globalThis);
