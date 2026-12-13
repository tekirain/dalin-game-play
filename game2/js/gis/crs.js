/* 黃昏事務所 2.0｜座標系統與座標轉換（G2CRS；第一日 R-D1「兩張座標卡」）
   - 橫麥卡托投影正算／反算（Snyder《Map Projections—A Working Manual》USGS PP1395 第 8 章級數公式；3 度分帶內誤差在公分以下）。
   - 單元測試以 EPSG Guidance Note 7-2 的 OSGB 範例驗算（tests/unit.mjs CRS01）。
   - TWD97／TM2 121（EPSG:3826）：GRS80 橢球、中央經線 121°E、尺度 0.9999、東偏 250,000 m。
     TWD97 與 WGS84 在本遊戲尺度可視為同一基準（差異在公尺以下，不另做基準轉換），畫面會說明。
   - 原始座標不覆寫：convert() 只回傳新值。 */
(function (root) {
  'use strict';
  const D2R = Math.PI / 180;
  const GRS80 = { a: 6378137, f: 1 / 298.257222101 };
  /** 投影定義（遊戲內可選的座標系統） */
  const SYS = {
    'EPSG:4326': { id: 'EPSG:4326', name: 'WGS84 經緯度', unit: '度', geo: true },
    'EPSG:3826': { id: 'EPSG:3826', name: 'TWD97／TM2 121（臺灣本島）', unit: '公尺', ell: GRS80, lon0: 121, lat0: 0, k0: 0.9999, fe: 250000, fn: 0 },
    'EPSG:3825': { id: 'EPSG:3825', name: 'TWD97／TM2 119（澎湖、金馬）', unit: '公尺', ell: GRS80, lon0: 119, lat0: 0, k0: 0.9999, fe: 250000, fn: 0 },
  };
  function consts(ell) { const e2 = ell.f * (2 - ell.f); return { a: ell.a, e2, e4: e2 * e2, e6: e2 * e2 * e2, ep2: e2 / (1 - e2) }; }
  function mer(c, p) {
    return c.a * ((1 - c.e2 / 4 - 3 * c.e4 / 64 - 5 * c.e6 / 256) * p - (3 * c.e2 / 8 + 3 * c.e4 / 32 + 45 * c.e6 / 1024) * Math.sin(2 * p)
      + (15 * c.e4 / 256 + 45 * c.e6 / 1024) * Math.sin(4 * p) - (35 * c.e6 / 3072) * Math.sin(6 * p));
  }
  /** 經緯度（度）→ 投影座標 [E, N]（公尺） */
  function forward(P, lon, lat) {
    const c = consts(P.ell), p = lat * D2R, sp = Math.sin(p), cp = Math.cos(p), tp = Math.tan(p);
    const N = c.a / Math.sqrt(1 - c.e2 * sp * sp), T = tp * tp, C = c.ep2 * cp * cp, A = (lon - P.lon0) * D2R * cp;
    const M = mer(c, p), M0 = mer(c, P.lat0 * D2R);
    const x = P.k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * c.ep2) * A ** 5 / 120);
    const y = P.k0 * (M - M0 + N * tp * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * c.ep2) * A ** 6 / 720));
    return [P.fe + x, P.fn + y];
  }
  /** 投影座標 [E, N] → 經緯度 [lon, lat]（度） */
  function inverse(P, E, Nn) {
    const c = consts(P.ell), M = mer(c, P.lat0 * D2R) + (Nn - P.fn) / P.k0;
    const mu = M / (c.a * (1 - c.e2 / 4 - 3 * c.e4 / 64 - 5 * c.e6 / 256)), e1 = (1 - Math.sqrt(1 - c.e2)) / (1 + Math.sqrt(1 - c.e2));
    const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
      + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
    const s1 = Math.sin(p1), c1 = Math.cos(p1), t1 = Math.tan(p1), C1 = c.ep2 * c1 * c1, T1 = t1 * t1;
    const N1 = c.a / Math.sqrt(1 - c.e2 * s1 * s1), R1 = c.a * (1 - c.e2) / Math.pow(1 - c.e2 * s1 * s1, 1.5), D = (E - P.fe) / (N1 * P.k0);
    const lat = p1 - (N1 * t1 / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * c.ep2) * D ** 4 / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * c.ep2 - 3 * C1 * C1) * D ** 6 / 720);
    const lon = P.lon0 * D2R + (D - (1 + 2 * T1 + C1) * D ** 3 / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * c.ep2 + 24 * T1 * T1) * D ** 5 / 120) / c1;
    return [lon / D2R, lat / D2R];
  }
  /** 把「以 from 系統解讀的數值」轉成 to 系統；回傳 { ok, xy, why }。數值不合理（例如把公尺當經緯度）→ ok:false */
  function convert(xy, from, to) {
    const F = SYS[from], T = SYS[to]; if (!F || !T) return { ok: false, why: '不認得的座標系統' };
    let ll;
    if (F.geo) { if (Math.abs(xy[0]) > 180 || Math.abs(xy[1]) > 90) return { ok: false, why: `經度要在 ±180、緯度要在 ±90 之間；${xy[0]}、${xy[1]} 不可能是經緯度。` }; ll = xy.slice(); }
    else { if (Math.abs(xy[0]) < 1000 && Math.abs(xy[1]) < 1000) return { ok: false, why: '這組數字太小，不像以公尺為單位的投影座標。' }; ll = inverse(F, xy[0], xy[1]); }
    return { ok: true, xy: T.geo ? ll : forward(T, ll[0], ll[1]) };
  }
  /** 兩個經緯度點的地表距離（公尺；球面近似，半徑 6,371,008.8 m） */
  function dist(a, b) {
    const R = 6371008.8, p1 = a[1] * D2R, p2 = b[1] * D2R, dp = p2 - p1, dl = (b[0] - a[0]) * D2R;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  root.G2CRS = { SYS, GRS80, forward, inverse, convert, dist };
})(typeof window !== 'undefined' ? window : globalThis);
