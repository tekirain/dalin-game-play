/* 黃昏事務所 2.0｜GIS 調查台（正式共用元件，GDD V0.3.3-5；由 R2.6a 原型 prototypes/gisdesk 整合）
   - R- 真實地方調查：Leaflet 真實圖資（沿用 v5.1 js/map.js 的底圖、捲簾；第一次打開才載入，不拖慢遊戲啟動）。
   - 成果只寫研究紀錄（G2Research），不碰 E01–E17。進出調查台不占行程格；中途離開，已完成的任務保留。
   - 四種資料狀態（V0.3.3-3）：只有「位置已確認」的參考點位可判對錯；其餘一律「觀察・待考證」。
   - 讀不到圖資：提示哪一份，可重試或改用「練習圖・DEMO」；練習成果標「練習」，不算研究成果。
   - 工具依取得狀態開放（捲簾＝T03、圖釘＝T04、描線與量測＝T05）。圖層只列大林有涵蓋的圖資（不含 1944 地形圖）。
   用法：G2Desk.open({ X, day, title, toolId, tasks, left, right, intro }) → Promise（離開時 resolve） */
(function (root) {
  'use strict';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const R = () => root.G2Research;
  const say = (t, mood) => root.G2Vn.say([['alan', t, mood || 'Normal']], { kind: 'guide' });
  const sfx = n => root.Sfx && root.Sfx.play(n);
  // 年份只寫詮釋資料有的；現代圖資年份未確認，標「現代」
  const YEAR = { PHOTO2: ['現代', '拍攝年份依國土測繪中心詮釋資料，未確認'], EMAP: ['現代', '版本年份未確認'], OSM: ['現代', '持續更新的社群地圖'] };
  // 參考點位的資料狀態（V0.3.3-3）。station：2026-12-08 製作人確認「位置已確認」
  const REF = {
    station: { name: '臺鐵大林站', verify: 'confirmed', src: '臺鐵車站點位圖層（民國 114 年整理）', note: '位置已確認（與國土測繪中心電子地圖目視核對）' },
    factory: { name: '大林糖廠代表點', verify: 'observe', src: '1939 年糖廠圖層（研究小組數化）', note: '研究小組點位・待驗證：只作觀察與量測參考' },
  };
  const ICON = {
    swipe: '<path d="M12 3v18M5 7l-3 5 3 5M19 7l3 5-3 5"/><rect x="4" y="5" width="16" height="14" rx="1.5" opacity=".45"/>',
    side: '<rect x="3" y="5" width="8" height="14" rx="1"/><rect x="13" y="5" width="8" height="14" rx="1"/><path d="M9 12h6M13 10l2 2-2 2"/>',
    pin: '<path d="M12 21s-6-6.2-6-10.5A6 6 0 0 1 18 10.5C18 14.8 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>',
    draw: '<path d="M4 20l3-1L19 7l-2-2L5 17z"/><path d="M15 6l3 3"/><path d="M4 20l1-3"/>',
    measure: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
    panel: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M14 4v16M16.5 8h1.5M16.5 11h1.5M16.5 14h1.5"/>',
    box: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M9 8V5.5h6V8M3 13h18M11 13v2h2v-2"/>',
    hint: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6"/><circle cx="12" cy="17" r=".6"/>',
    back: '<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-2"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  const TOOL_NEED = { swipe: 'T03', side: 'T03', pin: 'T04', draw: 'T05', measure: 'T05' };

  // ---------- 第一次打開才載入地圖程式與資料（本機檔案，不需網路） ----------
  let LIB = null;
  function loadLib() {
    if (LIB) return LIB;
    const js = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('讀不到 ' + src)); document.head.appendChild(s); });
    if (!document.querySelector('link[data-leaflet]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '../vendor/leaflet/leaflet.css'; l.dataset.leaflet = '1'; document.head.appendChild(l); }
    LIB = (async () => {
      if (!root.L) await js('../vendor/leaflet/leaflet.js');
      if (!root.__BUNDLE) await js('../js/data_bundle.js');
      if (!root.Game) await js('../js/core.js');
      if (!root.GameMap) await js('../js/map.js');
      const cfg = await root.GameMap.loadBasemaps();
      const places = await root.Game.loadJSON('data/gis/context/places.geojson');
      const rail = await root.Game.loadJSON('data/gis/context/rail_1939_1953.geojson');
      return { cfg, places, rail };
    })();
    LIB.catch(() => { LIB = null; });
    return LIB;
  }

  const ui = { view: null, layers: {} };   // 只在這次遊玩中記住視角與圖層（不寫存檔）
  let A = null;   // 進行中的調查台

  function open(o) {
    if (A) return Promise.resolve('busy');
    const X = o.X, S = X.S;
    const lay = document.createElement('div'); lay.className = 'gd'; lay.id = 'gd'; document.body.appendChild(lay);
    const q = s => lay.querySelector(s), qq = s => lay.querySelectorAll(s);
    const OFF = !!(root.G2_SITE && root.G2_SITE.offlineTiles);   // 公開試玩版：不連線讀圖磚（見 js/site.js）
    let D, mapA = null, mapB = null, swipe = null, mode = 'swipe', tool = null, practice = OFF, t0 = Date.now(), tab = null, draft = [], meas = [], busy = false;
    const health = {};
    const L0 = ui.layers[o.day] || (ui.layers[o.day] = { left: o.left[0], right: o.right[0], rail: false, ref: false });
    const has = k => !TOOL_NEED[k] || !!(S.tools[TOOL_NEED[k]] && S.tools[TOOL_NEED[k]].got);
    const rec = id => R().get(S, id), isDone = t => R().done(S, t.id);
    const cur = () => o.tasks.find(t => !isDone(t)) || null;
    const bm = id => (D && D.cfg.basemaps[id]) || {};
    const yr = id => YEAR[id] ? YEAR[id][0] : (bm(id).year_label || '年代未標示');
    const nm = id => { const n = bm(id).name || id, y = yr(id); return n.startsWith(y) ? n.slice(y.length).replace(/^[：:\s]+/, '') : n; };
    const lic = id => bm(id).license_status === 'verified' ? '使用授權已確認' : '只在線上瀏覽（不下載、不保存）；使用授權確認中';
    const feat = k => D.places.features.find(f => k === 'station' ? /站/.test(f.properties.name || '') : /糖廠/.test(f.properties.name || ''));
    const ll = k => { const f = feat(k); return root.L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0]); };

    lay.innerHTML = `<header class="gd-top"><img class="gd-entry-art" src="art/tools/${o.toolId}.webp" alt="" width="34" height="34">
        <div class="gd-entry"><b>GIS 調查台</b><span>${esc(o.title)}</span></div><p class="gd-goal" id="gd-goal"></p><span class="gd-track" id="gd-track"></span></header>
      <nav class="gd-tools" aria-label="調查工具"></nav>
      <main class="gd-map-wrap"><div class="gd-maps" id="gd-maps"><div id="gd-ma" class="gd-map"></div><div id="gd-mb" class="gd-map" hidden></div></div>
        <div class="gd-alert" id="gd-alert" hidden role="alertdialog"></div>
        <button type="button" class="gd-chip gd-back" id="gd-backchip" hidden>↩ 回到調查區域</button>
        <div class="gd-pinbar" id="gd-pinbar" hidden><span>圖釘草稿：可拖曳調整</span><button type="button" class="gd-btn" id="gd-pin-del">拿掉</button><button type="button" class="gd-btn primary" id="gd-pin-ok">釘在這裡</button></div>
        <div class="gd-load" id="gd-load" hidden><img src="art/tools/T03.webp" alt=""><span>正在攤開圖資……</span><small>線上歷史圖磚，第一次需要幾秒</small></div></main>
      <aside class="gd-side"><div class="gd-tabs" role="tablist">${[['task', '任務'], ['layer', '圖層'], ['note', '筆記']].map(([k, t]) => `<button type="button" role="tab" data-tab="${k}">${t}</button>`).join('')}<button type="button" class="gd-fold" id="gd-fold" aria-label="收合面板">»</button></div>
        <section class="gd-pane" data-pane="task" hidden></section><section class="gd-pane" data-pane="layer" hidden></section><section class="gd-pane" data-pane="note" hidden></section></aside>
      <footer class="gd-foot"><span id="gd-coord">點地圖查看經緯度</span><span id="gd-status"></span></footer>
      <div class="gd-intro" id="gd-intro" aria-hidden="true"><img src="art/props/TL-03.webp" alt=""></div>`;
    const kinds = new Set(o.tasks.map(t => t.kind));
    // R3.1 UX07：情境工具列只放本次任務用得到的；「工具箱」展開後列出全部 GIS 工具（用不到的會說明，不改變任務判定）
    const CTX = { pin: kinds.has('pin'), draw: kinds.has('line'), measure: kinds.has('measure') };
    const ALL = [['pin', '圖釘'], ['draw', '描線'], ['measure', '量測']];
    const TOOLS = [['swipe', '捲簾'], ['side', '並排']].concat(ALL, [['home', '回原位'], ['panel', '面板'], ['box', '工具箱'], ['hint', '問小蘭'], ['back', '離開']]);
    q('.gd-tools').innerHTML = TOOLS.map(([k, t]) => `<button type="button" data-tool="${k}" class="${k === 'swipe' ? 'on' : ''} ${has(k) ? '' : 'locked'} ${k in CTX && !CTX[k] ? 'gd-extra' : ''}" title="${t}${has(k) ? '' : '（尚未取得）'}" aria-label="${t}${has(k) ? '' : '（尚未取得）'}">${svg(k)}<span>${has(k) ? t : '未取得'}</span></button>`).join('');

    return new Promise(resolve => {
      A = { lay, hint, get practice() { return practice; }, get maps() { return [mapA, mapB]; }, health, tasks: o.tasks, setTool: k => setTool(k), click: p => onClick(p && p.distanceTo ? p : L.latLng(p), true), finishLine: () => finishLine(), toPractice: () => toPractice(), checkFail: () => checkFail() };
      root.__desk = A;   // 測試掛鉤 click：接受 {lat,lng}，轉成與實際地圖點擊相同的 L.LatLng
      // ---------- 地圖 ----------
      function tile(id, pane, map) {
        if (OFF) return null; const l = root.GameMap.baseLayer(id, pane); if (!l) return null;
        const h = health[id] || (health[id] = { good: 0, bad: 0 });
        l.on('tileload', () => { h.good++; status(); q('#gd-load').hidden = true; }); l.on('tileerror', () => { h.bad++; status(); checkFail(); });
        l.addTo(map); return l;
      }
      const mkMap = el => { const m = root.GameMap.createMap(el, Object.assign({}, D.cfg, { default_center: ui.view ? ui.view.c : D.cfg.default_center, default_zoom: ui.view ? ui.view.z : 15 }), { maxZoom: 18 });
        root.L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(m); m.attributionControl.setPrefix(false); return m; };
      function build() {
        [mapA, mapB].forEach(m => m && m.remove()); mapA = mapB = swipe = null;
        ['#gd-ma', '#gd-mb'].forEach(s => { q(s).innerHTML = ''; q(s).className = 'gd-map'; });
        const side = mode === 'side' && !practice;
        q('#gd-mb').hidden = !side; q('#gd-maps').classList.toggle('side', side);
        mapA = mkMap(q('#gd-ma'));
        if (practice) mapA.getContainer().classList.add('practice');
        else if (!side) { swipe = new root.GameMap.Swipe(mapA); tile(L0.left, 'swipeLeft', mapA); tile(L0.right, 'swipeRight', mapA); label(swipe.labelL, L0.left); label(swipe.labelR, L0.right); }
        else {
          tile(L0.left, 'tilePane', mapA); label(root.L.DomUtil.create('div', 'swipe-label left', mapA.getContainer()), L0.left);
          mapB = mkMap(q('#gd-mb')); tile(L0.right, 'tilePane', mapB); label(root.L.DomUtil.create('div', 'swipe-label right', mapB.getContainer()), L0.right);
          sync(mapA, mapB); sync(mapB, mapA);
        }
        [mapA, mapB].filter(Boolean).forEach(m => {
          m.on('click', e => { q('#gd-coord').textContent = `緯度 ${e.latlng.lat.toFixed(5)}、經度 ${e.latlng.lng.toFixed(5)}（WGS84）`; onClick(e.latlng); });
          m.on('moveend', () => { ui.view = { c: [m.getCenter().lat, m.getCenter().lng], z: m.getZoom() };
            const far = m.getCenter().distanceTo(root.L.latLng(D.cfg.default_center)) > 1500 || m.getZoom() < 13; q('#gd-backchip').hidden = !far; });   // UR-048 C：離開調查區域太遠時出現「回到調查區域」
        });
        clearPin(); q('#gd-load').hidden = OFF || practice;   // UR-048 C：線上圖磚載入中提示（階段 A 回報的「黑畫面 2 秒」）
        drawOv(); renderAll(); setTimeout(checkFail, 9000);
      }
      let syncing = false;
      const sync = (a, b) => a.on('move', () => { if (syncing) return; syncing = true; b.setView(a.getCenter(), a.getZoom(), { animate: false }); syncing = false; });
      const label = (el, id) => { el.innerHTML = `<b>${esc(yr(id))}</b>${esc(nm(id))}`; };
      function drawOv() {
        const Lf = root.L;
        [mapA, mapB].filter(Boolean).forEach(m => {
          (m._gd || []).forEach(l => m.removeLayer(l)); m._gd = [];
          const add = l => { l.addTo(m); m._gd.push(l); };
          const showRef = L0.ref || practice || o.tasks.some(t => t.kind === 'measure' && !isDone(t) && cur() === t);
          if (showRef) ['station', 'factory'].forEach(k => add(Lf.circleMarker(ll(k), { radius: 6, color: REF[k].verify === 'confirmed' ? '#2f5d57' : '#7a2f26', weight: 2, fillColor: '#f3d29a', fillOpacity: .9 }).bindTooltip(`${esc(REF[k].name)}（${REF[k].verify === 'confirmed' ? '位置已確認' : '待驗證'}）`, { direction: 'top' })));
          if (L0.rail || practice) add(Lf.geoJSON(D.rail, { style: f => ({ color: /1953/.test(f.properties.layer) ? '#8a4b1f' : '#3b2416', weight: 3, opacity: .75, dashArray: '6 5' }) }));
          o.tasks.forEach(t => { const r = rec(t.id); if (!r || r.status !== 'done' || !r.geom) return;
            const cls = r.mode === 'practice' ? ' practice' : r.verify === 'confirmed' ? '' : ' obs';
            if (r.geom.type === 'Point') add(Lf.marker([r.geom.coordinates[1], r.geom.coordinates[0]], { icon: Lf.divIcon({ className: 'gd-pinmk' + cls, html: svg('pin'), iconSize: [30, 30], iconAnchor: [15, 28] }) }).bindTooltip(esc(t.short || t.id)));
            if (r.geom.type === 'LineString') add(Lf.polyline(r.geom.coordinates.map(p => [p[1], p[0]]), { color: r.mode === 'practice' ? '#7a7a7a' : '#9c4337', weight: 4 }).bindTooltip(esc(t.short || t.id))); });
          if (draft.length) { add(Lf.polyline(draft, { color: '#e07a2f', weight: 4, dashArray: '8 5' })); draft.forEach(p => add(Lf.circleMarker(p, { radius: 5, color: '#e07a2f', fillColor: '#fff', fillOpacity: 1, weight: 2 }))); }
          if (meas.length) { add(Lf.polyline(meas, { color: '#2f5d57', weight: 3 })); meas.forEach(p => add(Lf.circleMarker(p, { radius: 5, color: '#2f5d57', fillColor: '#fff', fillOpacity: 1, weight: 2 }))); }
        });
      }
      // ---------- 讀不到圖資 ----------
      function checkFail() {
        if (practice || !lay.isConnected) return;
        const bad = [L0.left, L0.right].filter(id => health[id] && health[id].good === 0 && (health[id].bad >= 4 || Date.now() - t0 > 8500));
        if (!bad.length) return;
        alertBox(`<h3>目前無法取得真實圖資</h3><p>${bad.map(id => `「${esc(bm(id).name)}」`).join('、')}讀不到（網路或圖資服務中斷）。</p>
          <p>可以稍後重試，或先用練習圖熟悉操作。練習成果會標「練習」，不算真實研究成果，也不影響案件主線。也可以直接離開：今天的真實調查會記為「待補」。</p>`,
          [['retry', '重試'], ['practice', '改用練習圖', true]]);
      }
      function alertBox(html, btns) {
        const a = q('#gd-alert'); a.hidden = false; q('#gd-load').hidden = true;
        a.innerHTML = `<div class="gd-alert-in">${html}<div class="gd-alert-row">${btns.map(([id, t, p]) => `<button type="button" class="${p ? 'primary' : ''}" data-al="${id}">${t}</button>`).join('')}</div></div>`;
        a.querySelectorAll('[data-al]').forEach(b => b.onclick = () => ({ retry, practice: toPractice, real: toReal, close: () => { a.hidden = true; }, leave: () => close() })[b.dataset.al]());
      }
      function retry() { q('#gd-alert').hidden = true; Object.keys(health).forEach(k => delete health[k]); t0 = Date.now(); build(); }
      function toPractice() { practice = true; q('#gd-alert').hidden = true; build(); say('現在是練習圖：沒有影像，只有本機的點位和鐵路。在這裡做的都會記成「練習」。'); }
      function toReal() { if (OFF) return; practice = false; retry(); }
      function status() {
        const s = id => { const h = health[id]; return h ? (h.good ? '已載入' : h.bad ? '載入失敗' : '載入中') : '—'; };
        q('#gd-status').textContent = practice ? '資料：練習圖' : `資料：左 ${s(L0.left)}／右 ${s(L0.right)}・線上圖磚`;
      }
      // ---------- 操作 ----------
      function setTool(k) {
        if (!has(k)) return say(`這個工具還沒拿到喔。${k === 'pin' ? '記憶圖釘' : k === 'swipe' || k === 'side' ? '時空透視鏡' : '描圖筆'}要等到調查進行到那一天才會收到。`, 'Thinking');
        const t = cur(); const need = { pin: 'pin', draw: 'line', measure: 'measure' }[k];
        if (need && (!t || t.kind !== need)) return say(t ? `現在的任務不用${k === 'pin' ? '放圖釘' : k === 'draw' ? '描線' : '量測'}。看看「任務」分頁。` : '今天的任務都完成了！');
        tool = tool === k ? null : k; draft = []; meas = []; clearPin();
        if (tool === 'pin') say('點地圖先放一枚圖釘草稿：可以拖曳調整，或按「拿掉」重放；確定了再按「釘在這裡」。');
        qq('[data-tool=pin],[data-tool=draw],[data-tool=measure]').forEach(b => b.classList.toggle('on', b.dataset.tool === tool));
        lay.classList.toggle('pinning', !!tool); drawOv(); renderPanes();
        if (tool === 'draw') say('沿著舊地圖上的鐵道，一點一點點下去；至少兩個點。描好按「完成這條線」。');
        if (tool === 'measure') say('先點車站，再點糖廠。兩點之間的直線距離會顯示出來。');
      }
      const rnd = p => [Math.round(p.lng * 1e6) / 1e6, Math.round(p.lat * 1e6) / 1e6];
      const src = () => practice ? ['練習圖'] : [L0.left, L0.right];
      // UR-048 C：圖釘先放「草稿」（可拖曳、可拿掉），按「釘在這裡」才判定（判定與門檻不變）；誤觸不再直接算一次。
      // 測試掛鉤 __desk.click 仍然一次完成（等同放下並確認）。
      let pinDraft = null;
      function clearPin() { if (pinDraft) { pinDraft.m.remove(); pinDraft = null; } const b = q('#gd-pinbar'); if (b) b.hidden = true; }
      function placeDraft(p) {
        const Lf = root.L; if (pinDraft) { pinDraft.m.setLatLng(p); } else {
          const m = Lf.marker(p, { draggable: true, autoPan: true, icon: Lf.divIcon({ className: 'gd-pinmk draft', html: svg('pin'), iconSize: [36, 36], iconAnchor: [18, 34] }) }).addTo(mapA); pinDraft = { m }; }
        const b = q('#gd-pinbar'); b.hidden = false; sfx('place');
      }
      function onClick(p, confirm) {
        const t = cur(); if (!tool || !t || busy) return;
        if (tool === 'pin' && t.kind === 'pin' && !confirm) return placeDraft(p);
        if (tool === 'pin' && t.kind === 'pin') {
          clearPin(); setTool('pin');
          const ref = REF[t.target], d = p.distanceTo(ll(t.target));
          if (practice) return record(t, { mode: 'practice', verify: 'practice', judge: null, obs: `練習：圖釘距${ref.name}約 ${Math.round(d)} m`, geom: { type: 'Point', coordinates: rnd(p) } }, '記下了（練習）。');
          if (ref.verify !== 'confirmed' || t.observe) return record(t, { mode: 'real', verify: 'observe', judge: 'observe', obs: t.note ? t.note(d) : `觀察・待考證：距${ref.name}約 ${Math.round(d)} m（參考點位待驗證）`, geom: { type: 'Point', coordinates: rnd(p) } }, t.note ? t.note(d) : '記成觀察・待考證。');
          if (d > t.radius) return say(`${t.no}（這一點離${ref.name}的點位約 ${Math.round(d)} m；${t.radius} m 內算找到。）`, 'Thinking');   // 4A：距離回饋（門檻不變）
          return record(t, { mode: 'real', verify: 'confirmed', judge: 'ok', obs: `${t.ok}（距${ref.name}現代點位約 ${Math.round(d)} m）`, geom: { type: 'Point', coordinates: rnd(p) } }, `${t.ok}（距點位約 ${Math.round(d)} m）。精度說明：點位只是站房附近的一個點，照片也沒有 GPS；${t.radius} m 是「找對地方」的容許範圍，不代表拍攝位置的精度。`);
        }
        if (tool === 'draw' && t.kind === 'line') { if (draft.length >= 20) return say('最多 20 個點就夠了。按「完成這條線」。'); draft.push(p); sfx('pencil'); drawOv(); renderPanes(); return; }
        if (tool === 'measure' && t.kind === 'measure') {
          meas.push(p); if (meas.length > 2) meas = [p]; drawOv();
          if (meas.length === 2) {
            const dd = meas[0].distanceTo(meas[1]), near = (x, k) => x.distanceTo(ll(k)) <= 150;
            const ok = (near(meas[0], 'station') && near(meas[1], 'factory')) || (near(meas[1], 'station') && near(meas[0], 'factory'));
            q('#gd-coord').textContent = `量測：直線距離約 ${Math.round(dd)} 公尺`;
            if (!ok) return say(`直線距離約 ${Math.round(dd)} 公尺。不過要量的是車站到糖廠：兩端要點在參考點位附近。`, 'Thinking');
            setTool('measure');
            const pr = practice;
            return record(t, { mode: pr ? 'practice' : 'real', verify: pr ? 'practice' : 'observe', judge: pr ? null : 'observe', obs: `車站到糖廠代表點，直線約 ${Math.round(dd)} m（糖廠點位待驗證，只作參考）`,
              geom: { type: 'LineString', coordinates: meas.map(rnd) } }, pr ? `練習：直線約 ${Math.round(dd)} 公尺。` : `直線大約 ${Math.round(dd)} 公尺。糖廠的點位還沒驗證，所以這個數字先記成參考。`);
          }
        }
      }
      function finishLine() {
        const t = cur(); if (!t || t.kind !== 'line') return;
        const pts = draft.slice(), segs = pts.slice(1).map((p, i) => pts[i].distanceTo(p)), len = segs.reduce((a, b) => a + b, 0);
        if (pts.length < 2) return say('一條線至少要兩個點。', 'Thinking');
        if (segs.some(s => s < 3)) return say('有兩個點疊在一起了。按「退一步」拿掉一個。', 'Thinking');
        if (len < 50) return say('這條線太短了，沿著鐵道多描一段吧（至少 50 公尺）。', 'Thinking');
        if (selfX(pts)) return say('線自己交叉了。鐵道不會打結，退一步重描。', 'Thinking');
        const pr = practice; setTool('draw');
        record(t, { mode: pr ? 'practice' : 'real', verify: pr ? 'practice' : 'observe', judge: pr ? null : 'observe', obs: `${pr ? '練習圖上' : '1921 堡圖上'}描了 ${pts.length} 個點的線，長約 ${Math.round(len)} m（練習數化，不判線位對錯）`,
          geom: { type: 'LineString', coordinates: pts.map(rnd) } }, pr ? '描好了（練習）。' : `描好了！${pts.length} 個點、約 ${Math.round(len)} 公尺。這是數化練習：舊地圖上的線本身也有誤差，所以不判對錯。`);
      }
      function selfX(pts) { const P = pts.map(p => [p.lng, p.lat]); const X2 = (a, b, c, d) => { const o = (p, q2, r) => Math.sign((q2[0] - p[0]) * (r[1] - p[1]) - (q2[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
        for (let i = 0; i < P.length - 1; i++) for (let j = i + 2; j < P.length - 1; j++) if (X2(P[i], P[i + 1], P[j], P[j + 1])) return true; return false; }
      function record(t, r, msg) {
        R().put(S, t.id, Object.assign({ status: 'done', src: src().concat(t.src || []) }, r)); X.save(); sfx('stamp');
        draft = []; meas = []; drawOv(); renderAll(); say(msg, r.judge === 'ok' ? 'Surprised' : 'Normal');
        if (!cur()) setTimeout(() => say('今天的真實地方調查完成了！這些紀錄會寫在晚報的「你的調查成果」。'), 50);
      }
      const hl = {};
      function hint() {
        const t = cur(); if (!t) return say('今天的真實地方調查都完成了！可以離開調查台了。');
        const n = hl[t.id] = (hl[t.id] || 0) % 3 + 1; say(t.hints[n - 1]);
        if (n === 3 && t.cue) t.cue({ ll, maps: [mapA, mapB], L0, drawOv, renderPanes });
      }
      // ---------- 面板 ----------
      function renderAll() {
        const t = cur();
        q('#gd-goal').innerHTML = t ? esc(t.title(practice)) : '今天的真實地方調查完成了。';
        q('#gd-track').textContent = practice ? '練習圖' : '真實研究資料'; q('#gd-track').classList.toggle('practice', practice);
        renderPanes(); status();
      }
      function renderPanes() {
        const c = cur();
        q('[data-pane=task]').innerHTML = `<ol class="gd-tasks">${o.tasks.map(t => { const r = rec(t.id), lb = R().label(r);
          return `<li class="${isDone(t) ? 'done' : ''} ${t === c ? 'cur' : ''}">${esc(t.title(practice))}${isDone(t) ? ` <span class="tag ${lb.k}">${lb.t}</span>` : ''}
          ${t === c && (t.find || t.why) ? `<dl class="gd-why">${t.find ? `<dt>要找</dt><dd>${esc(t.find)}</dd>` : ''}${t.why ? `<dt>為什麼</dt><dd>${esc(t.why)}</dd>` : ''}</dl>` : ''}
          ${t === c ? `<button type="button" class="gd-btn gd-askhint" id="gd-askhint">需要提示嗎？（${(hl[t.id] || 0) % 3 + 1}／3，自己決定要不要看）</button>` : ''}
          ${t.photo ? `<button type="button" class="gd-photo" data-photo="${t.id}"><img src="${t.photo.img}" alt=""><span>現場照片・${esc(t.photo.title)}<small>${esc(t.photo.when)}</small></span></button>` : ''}
          ${t === c && t.kind === 'check' ? `<div class="gd-changes">${t.options.map((x, i) => `<label><input type="checkbox" data-ch="${i}"> ${esc(x)}</label>`).join('')}<button type="button" class="gd-btn" id="gd-chk-ok">記下觀察</button></div>` : ''}
          ${t === c && t.kind === 'line' ? `<div class="gd-row"><span class="small">已描 ${draft.length} 點</span><button type="button" class="gd-btn" id="gd-undo" ${draft.length ? '' : 'disabled'}>退一步</button><button type="button" class="gd-btn primary" id="gd-fin" ${draft.length >= 2 ? '' : 'disabled'}>完成這條線</button></div>` : ''}</li>`; }).join('')}</ol>
          <p class="gd-src">判定只用「位置已確認」的點位；其他記為「觀察・待考證」。研究紀錄和案件證據分開。</p>`;
        qq('[data-photo]').forEach(b => b.onclick = () => openPhoto(o.tasks.find(t => t.id === b.dataset.photo)));
        const ck = q('#gd-chk-ok'); if (ck) ck.onclick = () => { const v = [...qq('[data-ch]')].filter(x => x.checked).map(x => c.options[+x.dataset.ch]);
          if (!v.length) return say('先勾選你看到的東西。沒有標準答案，看到什麼就記什麼。');
          record(c, { mode: practice ? 'practice' : 'real', verify: practice ? 'practice' : 'observe', judge: practice ? null : 'observe', obs: v.join('、'), geom: null }, practice ? '記下了（練習）。' : '記下了。只看影像不能確定原因，所以記成「觀察・待考證」。'); };
        const ah = q('#gd-askhint'); if (ah) ah.onclick = () => { hint(); renderPanes(); };   // UR-048 C：任務卡上的自選提示（內容與「問小蘭」相同，不標答案）
        const ud = q('#gd-undo'); if (ud) ud.onclick = () => { draft.pop(); drawOv(); renderPanes(); };
        const fn = q('#gd-fin'); if (fn) fn.onclick = finishLine;
        const opt = (ids, v) => ids.map(id => `<option value="${id}" ${id === v ? 'selected' : ''}>${esc(yr(id))}｜${esc(nm(id))}</option>`).join('');
        const srcD = id => `<details><summary><b>${esc(yr(id))}</b> ${esc(nm(id))}</summary><p>年份：${esc(YEAR[id] ? YEAR[id][1] : yr(id) + ' 年版（依圖資名稱）')}<br>來源：${bm(id).attribution || '本機'}<br>${esc(lic(id))}${id === 'TM150K_1953' ? '<br>小比例尺的概略圖：只看歷史分布，不作精確數化依據。' : ''}</p></details>`;
        q('[data-pane=layer]').innerHTML = practice
          ? `<p class="gd-demo">練習圖：沒有影像，只有本機向量。成果只記為「練習」。</p>${OFF ? '' : '<button type="button" class="gd-btn" data-al2="real">回到真實圖資</button>'}
             <h4>圖例</h4><ul class="gd-legend"><li><i class="lg-pt"></i>參考點位</li><li><i class="lg-ln"></i>1939／1953 鐵路（組員數化・待驗證）</li></ul>`
          : `<label>左／早期<select id="gd-sl">${opt(o.left, L0.left)}</select></label><label>右／現代<select id="gd-sr">${opt(o.right, L0.right)}</select></label>
             <label class="gd-chk"><input type="checkbox" id="gd-ov-rail" ${L0.rail ? 'checked' : ''}> 參考：1939／1953 鐵路（組員數化・待驗證，不作答案）</label>
             <label class="gd-chk"><input type="checkbox" id="gd-ov-ref" ${L0.ref ? 'checked' : ''}> 參考點位：臺鐵大林站（位置已確認）、糖廠代表點（待驗證）</label>
             <h4>圖例與來源</h4>${srcD(L0.left)}${srcD(L0.right)}
             <details><summary><i class="lg-pt"></i> 參考點位</summary><p>${['station', 'factory'].map(k => `${esc(REF[k].name)}：${esc(REF[k].note)}；來源 ${esc(REF[k].src)}`).join('<br>')}</p></details>
             <details><summary><i class="lg-ln"></i> 1939／1953 鐵路</summary><p>組員依歷史地圖數化；數化依據、是否糖鐵都待考證。只作參考圖層。</p></details>`;
        const a2 = q('[data-al2]'); if (a2) a2.onclick = toReal;
        if (q('#gd-sl')) {
          q('#gd-sl').onchange = e => { L0.left = e.target.value; t0 = Date.now(); build(); };
          q('#gd-sr').onchange = e => { L0.right = e.target.value; t0 = Date.now(); build(); };
          q('#gd-ov-rail').onchange = e => { L0.rail = e.target.checked; drawOv(); };
          q('#gd-ov-ref').onchange = e => { L0.ref = e.target.checked; drawOv(); };
        }
        const rows = o.tasks.map(t => { const r = rec(t.id); if (!r || r.status !== 'done') return ''; const lb = R().label(r);
          return `<li><span class="tag ${lb.k}">${lb.t}</span>${esc(R().TASKS[t.id].name)}<small>${esc(r.obs)}</small></li>`; }).join('');
        q('[data-pane=note]').innerHTML = rows ? `<ul class="gd-notes">${rows}</ul>` : '<p class="gd-empty">還沒有紀錄。</p>';
      }
      function openTab(t) {
        tab = tab === t ? null : t;
        lay.classList.toggle('panel-open', !!tab);
        qq('[data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab); });
        qq('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== tab; });
        setTimeout(() => [mapA, mapB].filter(Boolean).forEach(m => m.invalidateSize()), 260);
      }
      async function openPhoto(t) {
        const P = t.photo;
        const r = await root.G2View.open({ kind: 'photo', kicker: '<span class="tag">現場照片</span>', title: P.title, img: P.img, alt: P.title, html: P.html, note: `${esc(P.when)}｜${esc(P.note)}`,
          actions: [{ id: 'find', label: '到地圖上找', primary: true }, { id: 'back', label: '關閉' }] });
        if (r === 'find' && cur() === t) { if (innerWidth <= 760 && tab) openTab(tab); if (tool !== 'pin') setTool('pin'); }
      }
      function close() { if (!A) return; [mapA, mapB].forEach(m => m && m.remove()); lay.remove(); A = null; delete root.__desk; X.save(); resolve('leave'); }
      // ---------- 啟動 ----------
      const T = k => q(`[data-tool=${k}]`);
      ['swipe', 'side'].forEach(k => T(k).onclick = () => { if (!has(k)) return setTool(k); if (practice) return say('練習圖只有一張，不能比較兩個年代。'); mode = k; T('swipe').classList.toggle('on', k === 'swipe'); T('side').classList.toggle('on', k === 'side'); t0 = Date.now(); build(); });
      ['pin', 'draw', 'measure'].forEach(k => { if (T(k)) T(k).onclick = () => { if (!CTX[k]) return say(`這次的任務用不到「${ALL.find(a => a[0] === k)[1]}」。工具箱裡的工具都在，需要時會亮在工具列上。`); setTool(k); }; });
      T('box').onclick = () => { const on = lay.classList.toggle('gd-full'); T('box').classList.toggle('on', on); T('box').setAttribute('aria-expanded', String(on)); };
      T('box').setAttribute('aria-expanded', 'false');
      T('home').onclick = () => mapA && mapA.setView(D.cfg.default_center, 15);
      q('#gd-backchip').onclick = () => { if (mapA) mapA.setView(D.cfg.default_center, 15); q('#gd-backchip').hidden = true; };
      q('#gd-pin-del').onclick = () => clearPin();
      q('#gd-pin-ok').onclick = () => { if (pinDraft) onClick(pinDraft.m.getLatLng(), true); };
      T('panel').onclick = () => openTab(tab || 'task');
      T('hint').onclick = hint;
      T('back').onclick = close;
      qq('[data-tab]').forEach(b => b.onclick = () => openTab(b.dataset.tab)); q('#gd-fold').onclick = () => openTab(tab);
      const intro = q('#gd-intro');
      const go = () => { intro.remove(); if (o.intro && !practice && q('#gd-alert').hidden) { const k = 'deskIntro' + o.day; if (!X.S.flags[k]) { X.S.flags[k] = true; X.save(); root.G2Vn.say(o.intro, { kind: 'guide' }); } } };
      loadLib().then(d => { D = d; build(); if (OFF) alertBox(`<h3>公開試玩版：使用練習圖</h3><p>真實歷史圖磚的公開展示授權尚未確認，試玩版不連線讀取。</p><p>這裡的操作都記為「練習」，不是正式研究成果；也可以直接離開，今天的真實調查會記為「待補」。兩種做法都不影響案件主線與結案。</p>`, [['practice', '用練習圖調查', true], ['leave', '離開']]); if (document.documentElement.dataset.motion === 'reduce') go(); else { intro.classList.add('play'); setTimeout(go, 1300); } })
        .catch(e => { intro.remove(); alertBox(`<h3>調查台讀取失敗</h3><p>${esc(e.message)}</p><p>可以先離開；今天的真實調查會記為「待補」，不影響案件。</p>`, [['leave', '離開']]); });
    });
  }
  root.G2Desk = { open, REF, active: () => !!A, hint: () => (A ? (A.hint(), true) : false), loadLib };
})(typeof window !== 'undefined' ? window : globalThis);
