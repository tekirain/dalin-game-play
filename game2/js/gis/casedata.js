/* 複製自 prototypes/gis/casedata.js（2026-12-05，內容未修改；已由 prototypes/gis/tests 驗證）。 */
/* 【虛構案件測試資料】GIS 技術原型專用。
   - 全部是獨立平面公尺座標（原點＝虛構車站），不是經緯度，也不是 EPSG:3826，不得套上真實底圖。
   - 依 GDD V0.3 第 13 章（第三日樣本）與 GDD V0.3.1 §2–3（第四日雙胞胎地塊、分軌、單次配準）建立；不是大林真實位置、路線或土地利用。
   - 真實研究圖目前沒有資料（等組員 QGIS 成果與授權），原型不以虛構資料代替。 */
(function (root) {
  'use strict';
  const LABEL = '虛構案件測試資料（平面公尺座標，非真實地理）';

  // ---------- 參考圖（虛構案件參考圖，1966 設定）地標 ----------
  const landmarks = [
    { id: 'L1', name: '車站', ref: [0, 0], noise: [0, 0] },
    { id: 'L2', name: '水塔', ref: [380, -40], noise: [1.2, -0.8] },
    { id: 'L3', name: '廟', ref: [200, 260], noise: [-0.9, 0.6] },
    { id: 'L4', name: '石橋', ref: [-90, 140], noise: [0.7, 1.0] },
    { id: 'L5', name: '學校', ref: [330, 210], noise: [-1.1, -0.5] },
    { id: 'L6', name: '倉庫', ref: [-60, -140], noise: [0.4, -0.9] },
  ];
  // 獨立檢核點：不能拿來當控制點
  const checks = [
    { id: 'CP1', name: '郵局', ref: [130, -90], noise: [0.8, 0.5] },
    { id: 'CP2', name: '碾米廠', ref: [-10, 255], noise: [-0.6, 0.9] },
  ];
  // 記憶手繪圖的「真實」變形（參考圖 → 原稿紙面座標，單位：紙面 mm，y 向下）。玩家要反求它的逆轉換。
  const SKETCH_T = { K: [[0.40, 0.09], [0.05, -0.44]], t: [150, 160] };
  const toSketch = p => [SKETCH_T.K[0][0] * p[0] + SKETCH_T.K[0][1] * p[1] + SKETCH_T.t[0], SKETCH_T.K[1][0] * p[0] + SKETCH_T.K[1][1] * p[1] + SKETCH_T.t[1]];
  const add = (p, d) => [p[0] + d[0], p[1] + d[1]];

  // 候選地點：信中三處（第三日樣本）。手繪圖上 A 有明顯局部失真（記憶誇大，D5 伏筆，殘差只當線索）
  const sites = [
    { id: 'A', ref: [240, 60], sketchNoise: [5, -4] },
    { id: 'B', ref: [300, -60], sketchNoise: [0.5, 0.5] },
    { id: 'C', ref: [0, 180], sketchNoise: [-0.4, 0.6] },
  ];

  // ---------- 鐵道 ----------
  const railRef = [[-100, 0], [400, 0]];                         // 虛構歷史參考圖上的鐵道（GDD 13：y=0，x -100～400）
  const railStart = [[-100, 0], [120, 0], [200, -70], [400, 0]];   // 記憶描出的錯誤線（200,-70 的彎折是錯的）

  // ---------- 年代路網（GDD 13）：兩條支線只在 S 接通；X1–X2 便道幾何上穿過兩條支線，但沒有共用節點 ----------
  const network = {
    nodes: { S: [0, 0], N1: [0, 170], N2: [240, 170], A: [240, 60], M1: [0, -120], M2: [300, -120], B: [300, -60], X1: [100, 230], X2: [100, -180] },
    edges: [
      { id: 'e1', a: 'S', b: 'N1', from: 1950, to: null, src: '虛構' },
      { id: 'e2', a: 'N1', b: 'N2', from: 1950, to: 1975, src: '虛構（1975 後封閉）' },
      { id: 'e3', a: 'N2', b: 'A', from: 1950, to: null, src: '虛構' },
      { id: 'e4', a: 'S', b: 'M1', from: 1950, to: null, src: '虛構' },
      { id: 'e5', a: 'M1', b: 'M2', from: 1950, to: null, src: '虛構' },
      { id: 'e6', a: 'M2', b: 'B', from: 1950, to: null, src: '虛構' },
      { id: 'e7', a: 'X1', b: 'X2', from: 1960, to: null, src: '虛構（高架便道，與路面不相通）' },
    ],
    years: [1966, 1985],
  };

  // ---------- 第四日：兩期土地利用（GDD V0.3.1 D1） ----------
  const CLASSES = ['建物', '空地', '其他'];
  const zones = { A: { origin: [190, 10] }, B: { origin: [250, -110] } };   // 各 100×100 m，中心＝候選點
  const R = (o, x0, x1) => [[o[0] + x0, o[1]], [o[0] + x1, o[1]], [o[0] + x1, o[1] + 100], [o[0] + x0, o[1] + 100]];
  /** 依 GDD V0.3.1 §2.2「雙胞胎地塊」產生一區兩期圖層。早期：建物 [0,60]、其他 [60,100]。
      後期：建物 [0,a]、空地 [a,a+60]、建物 [a+60,90]、其他 [90,100]（a≤30）。兩區各類總量永遠相同（空地 6000、建物 3000、其他 1000），
      只有 a 不同 → 建物→空地 =（60−a）×100。A：a=12 → 4800（80%）；B：a=30 → 3000（50%）。cutA：描圖練習時圖層第一條邊界的位置。 */
  function zoneLayers(z, a, cut) {
    if (!(a >= 0 && a <= 30)) throw new Error('a 必須在 0～30');
    const o = zones[z].origin, c1 = cut != null ? cut : a;
    const late = [{ id: z + '-L1', cls: '建物', poly: R(o, 0, c1) }, { id: z + '-L2', cls: '空地', poly: R(o, c1, a + 60) },
                  { id: z + '-L3', cls: '建物', poly: R(o, a + 60, 90) }, { id: z + '-L4', cls: '其他', poly: R(o, 90, 100) }].filter(f => Math.abs(f.poly[1][0] - f.poly[0][0]) > 1e-9);
    return { zone: R(o, 0, 100), early: [{ id: z + '-E1', cls: '建物', poly: R(o, 0, 60) }, { id: z + '-E2', cls: '其他', poly: R(o, 60, 100) }], late };
  }
  const aFor = conv => 60 - conv / 100;   // 建物→空地面積 → a
  // 情境：truth＝合成影像使用的幾何；layer＝玩家拿到的分類圖層（描圖練習時兩者不同）
  const scenarios = {
    standard: { name: '標準（A 80%、B 50%）', A: 4800, B: 3000 },
    bmatch: { name: 'B 符合（A 50%、B 80%）', A: 3000, B: 4800 },
    both: { name: '兩者皆符合（A 80%、B 70%）', A: 4800, B: 4200 },
    neither: { name: '兩者皆不符合（A 60%、B 50%）', A: 3600, B: 3000 },
    boundary: { name: '邊界（A 恰好 2/3、B 50%）', A: 4000, B: 3000 },
    practice: { name: '描圖修正練習（A 圖層邊界描錯）', A: 4800, B: 3000, layerCutA: 20 },
  };
  function scenarioData(key) {
    const s = scenarios[key]; if (!s) throw new Error('沒有這個情境：' + key);
    const out = {};
    ['A', 'B'].forEach(z => { const truth = zoneLayers(z, aFor(s[z])); const layer = zoneLayers(z, aFor(s[z]), z === 'A' && s.layerCutA != null ? s.layerCutA : null);
      // 描圖練習：A 圖層第一條建物／空地邊界描在 x=20（真實是 12）；早期圖層兩者相同
      out[z] = { zone: truth.zone, truthLate: truth.late, early: layer.early, late: layer.late }; });
    return out;
  }

  root.CASE = {
    LABEL, landmarks, checks, sites, SKETCH_T, toSketch,
    sketch: {   // 原稿（唯讀）：由參考圖幾何經真實變形加上手繪誤差生成
      landmarks: landmarks.map(l => ({ id: l.id, name: l.name, uv: add(toSketch(l.ref), l.noise) })),
      checks: checks.map(k => ({ id: k.id, name: k.name, uv: add(toSketch(k.ref), k.noise) })),
      sites: sites.map(s => ({ id: s.id, uv: add(toSketch(s.ref), s.sketchNoise) })),
      rail: railRef.map(toSketch),
      roads: network.edges.filter(e => e.id !== 'e7').map(e => [toSketch(network.nodes[e.a]), toSketch(network.nodes[e.b])]),
    },
    railRef, railStart, network, CLASSES, zones, scenarios, scenarioData,
    station: [0, 0], // year：相容性欄位，語意＝調查參考年代（新程式碼請讀 referenceYear）；E09 判定讀它，原名原值不改。
    // writtenYear：林月琴寫信的年份，只供文字顯示，任何 GIS 判定都不得讀取（報告 44，2026-12-11 製作人確認）。
    letter: { rStation: 400, rRail: 100, walkMax: 600, year: 1966, writtenYear: 1990, convFrom: '建物', convTo: '空地', num: 2, den: 3 },
    referenceYear: 1966,
    snapTol: 40, railTol: 5, digitizeTol: 0.02,
    extent: [-140, -220, 440, 310],
  };
})(typeof window !== 'undefined' ? window : globalThis);
