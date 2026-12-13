/* 黃昏事務所 2.0｜R3.1 F5：GIS 白話名詞（黃昏手帖「名詞」分頁）
   依日解鎖（到了那一天才出現；結案後全部可看）。沒有測驗，也不是通關條件。
   已看過的解鎖日記在存檔選填欄位 flags.glossSeen（數字），只用來決定手帖按鈕上的「新」小標。 */
(function (root) {
  'use strict';
  const TERMS = [
    { id: 'meta', day: 1, name: '詮釋資料', formal: '詮釋資料（Metadata）', tool: 'T01', plain: '「資料的資料」：這份資料是誰做的、哪一年、用什麼方法、涵蓋哪裡、準確到什麼程度。' },
    { id: 'crs', day: 1, name: '座標參考系統', formal: '座標參考系統（CRS，Coordinate Reference System）', tool: 'T02', plain: '說明一組座標數字代表地球上哪個位置的規則：地球用什麼形狀來量（基準），又怎麼攤平成平面（投影）。' },
    { id: 'wgs84', day: 1, name: 'WGS84', formal: 'WGS84 經緯度（EPSG:4326）', tool: 'T02', plain: '全世界通用的經緯度系統，手機 GPS 用的就是它；單位是「度」，不是公尺。' },
    { id: 'twd97', day: 1, name: 'TWD97／TM2', formal: 'TWD97 二度分帶橫麥卡托投影（TM2；臺灣本島常用 EPSG:3826）', tool: 'T02', plain: '臺灣常用的平面座標：以 TWD97 為基準、用 TM2 投影攤平，單位是公尺，方便量距離和面積。' },
    { id: 'transform', day: 1, name: '座標轉換', formal: '座標轉換（Coordinate Transformation）', tool: 'T02', plain: '把同一個位置從一種座標系統換算到另一種，例如經緯度（度）換成 TM2（公尺）。換的是數字的寫法，地點本身沒有移動。' },
    { id: 'georef', day: 2, name: '配準', formal: '地理配準（Georeferencing）', tool: 'T03', plain: '把沒有座標的圖（掃描的舊地圖、手繪圖）對到有座標的參考圖上，讓圖上每一點都有座標。' },
    { id: 'gcp', day: 2, name: '控制點', formal: '控制點（GCP，Ground Control Point）', tool: 'T03', plain: '兩張圖上都認得出來的同一個地方，例如路口或車站。用它們算出一張圖要怎麼縮放、旋轉、移動，才能對上另一張。' },
    { id: 'check', day: 2, name: '獨立檢核點', formal: '獨立檢核點（Independent Check Point）', tool: 'T03', plain: '刻意不拿來計算、只用來檢查對得準不準的點。控制點對得好，不代表別的地方也準，所以要另外驗。' },
    { id: 'resid', day: 2, name: '殘差', formal: '殘差（Residual）與均方根誤差（RMSE）', tool: 'T03', plain: '算出來的位置和實際位置差多遠。很多點的殘差可以合成一個數字（RMSE），看整體誤差有多大。' },
    { id: 'digit', day: 3, name: '數化', formal: '數化（Digitizing）', tool: 'T05', plain: '沿著圖上的線或範圍描下來，變成電腦能計算的點、線、面。描得歪，後面的距離和面積也會跟著錯。' },
    { id: 'buffer', day: 3, name: '環域分析', formal: '環域分析（Buffer）', tool: 'T06', plain: '以一個點、一條線或一塊面為中心，畫出固定距離以內的範圍，例如「車站 500 公尺內」。' },
    { id: 'network', day: 3, name: '路網分析', formal: '網路分析（Network Analysis）', tool: 'T07', plain: '沿著道路、鐵道實際能走的路線算距離或最短路徑；和直線距離不一樣。' },
    { id: 'landuse', day: 4, name: '土地利用變遷', formal: '土地利用變遷（Land Use Change）', tool: 'T08', plain: '比較同一塊地在不同年代被拿來做什麼（農田、工廠、住宅……），找出哪裡變了、怎麼變。' },
    { id: 'overlay', day: 4, name: '圖層疊合', formal: '疊圖分析（Overlay）', tool: 'T08', plain: '把不同主題或不同年代的圖層疊在一起，找出同時符合幾個條件、或互相重疊的地方。' },
  ];
  const all = s => !!(s.milestones && s.milestones.caseClosed) || (s.day || 0) >= 5;
  const open = s => TERMS.filter(t => all(s) || (s.day || 0) >= t.day);
  const top = s => open(s).reduce((m, t) => Math.max(m, t.day), 0);
  /** 這一天有還沒看過的新名詞嗎（只用於「新」小標；不強制開啟） */
  const fresh = s => top(s) > ((s.flags && s.flags.glossSeen) || 0) ? open(s).filter(t => t.day > ((s.flags && s.flags.glossSeen) || 0)).length : 0;
  const markSeen = s => { s.flags = s.flags || {}; s.flags.glossSeen = Math.max(top(s), s.flags.glossSeen || 0); };
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function html(s) {
    const seen = (s.flags && s.flags.glossSeen) || 0, tools = root.G2_TOOLS || [], L = open(s), left = TERMS.length - L.length;
    const tn = id => { const t = tools.find(x => x.id === id); return t ? t.name : id; };
    return `<p class="tmpnote">GIS 白話名詞：隨調查進度逐日加入。只是說明，不考試，也不影響結案。</p>
      <div class="gloss">${L.map(t => `<div class="gl-it" data-term="${t.id}"><b>${esc(t.name)}${t.day > seen ? ' <span class="tag gl-new">新</span>' : ''}</b>
        <p>${esc(t.plain)}</p><small>正式名稱：${esc(t.formal)}　｜　相關工具：${esc(tn(t.tool))}</small></div>`).join('')}</div>
      ${left ? `<p class="tmpnote">還有 ${left} 個名詞，會在之後的日子出現。</p>` : ''}`;
  }
  root.G2Gloss = { TERMS, open, fresh, markSeen, html };
})(typeof window !== 'undefined' ? window : globalThis);
