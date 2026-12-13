/* A02 地圖室：地圖收納櫃 → 封套 → 調查桌 → 圓形時空透視鏡 → 研究位置圖釘 → 歷史地圖判讀紙 → 收進調查資料夾（I02 紀錄）。
   六步全部完成才回傳 done（引擎才發 C02、I02）。進度存在 S.drafts[act.id]，中途離開可以接著做；重看（replay）不存、不寫紀錄。
   不畫任何歷史工場範圍。圖釘判定是明確標示的 DEMO 規則（現代糖廠代表點周邊 350 公尺），不是 1921 年工場廠界。 */
(function () {
  const E = () => window.Engine;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const blank = () => ({ opened: [], read: [], desk: [], placed: null, tried: [], view: null, saidReady: false,
    lens: { hist: null, modern: null, on: false, used: false, r: 110, cx: .5, cy: .5 }, pin: null, paper: {}, showDemo: false, said: {} });
  const touchMode = () => window.matchMedia('(max-width:760px), (pointer:coarse)').matches;
  const KX = 102016, KY = 110574;   // 大林緯度附近每度的公尺數（近似）
  const dist = (a, b) => Math.hypot((a.lng - b.lng) * KX, (a.lat - b.lat) * KY);

  // =====================================================================
  // 透視鏡地圖：同一張 Leaflet 地圖，現況圖在一般圖磚層，歷史圖在 lensHist 圖層，
  // 用 clip-path 只露出圓形鏡片內的部分。兩張圖共用同一套地理座標，縮放、平移都不會錯位。
  // =====================================================================
  async function lensMap(box, o) {
    const cfg = await GameMap.loadBasemaps();
    const map = GameMap.createMap(box, cfg, { center: o.view.center, zoom: o.view.zoom, minZoom: 12, maxZoom: 18 });
    const pane = map.createPane('lensHist'); pane.style.zIndex = 250; pane.classList.add('lens-pane');
    // 鏡框放在地圖自己的圖層（z 450）：在歷史圖之上、圖釘與 DEMO 判定區標籤之下，標記不會被鏡框遮住
    const rp = map.createPane('lensRim'); rp.style.zIndex = 450; rp.style.pointerEvents = 'none';
    rp.insertAdjacentHTML('beforeend', `<svg class="lens-svg" aria-hidden="true"><circle class="lens-shade"/><circle class="lens-rim"/><circle class="lens-rim-in"/></svg>`);
    box.insertAdjacentHTML('beforeend', `<div class="lens-fail" hidden>這張史料的圖磚沒有載入，鏡片裡看到的不是史料。</div>`);
    const svg = box.querySelector('.lens-svg'), rim = svg.querySelector('.lens-rim'), rimIn = svg.querySelector('.lens-rim-in'), shade = svg.querySelector('.lens-shade'), fail = box.querySelector('.lens-fail');
    const L0 = { base: null, hist: null }, state = { base: '', hist: '' };
    let lens = Object.assign({ on: false, r: 110, cx: .5, cy: .5 }, o.lens), fixed = !!o.fixed;
    function tileLayer(id, pane, key) {
      if (!id) return null;
      const c = cfg.basemaps[id], ly = GameMap.baseLayer(id, pane);
      if (!ly) return null;
      let bad = 0, good = 0, swapped = false;
      state[key] = 'loading'; o.onTile && o.onTile(key, 'loading');
      // 「已顯示」只看真的有影像的圖磚（naturalWidth > 0），不是圖層建立就算。
      // 測試或預覽環境換成替代圖磚時會宣告 window.__PLACEHOLDER_TILES，這時一律標成「測試替代圖」，不能當成史料。
      ly.on('tileload', e => {
        const img = e && e.tile; if (!img || !img.naturalWidth) return;
        good++;
        const s = window.__PLACEHOLDER_TILES ? 'placeholder' : 'ok';
        if (state[key] !== s) { state[key] = s; o.onTile && o.onTile(key, s); upd(); }
      });
      ly.on('tileerror', () => {
        bad++;
        if (c.alt_url && !swapped && !good && bad >= 3) { swapped = true; bad = 0; ly.setUrl(c.alt_url); return; }   // 圖磚格式未確認：換格式再試一次
        if (!good && bad >= 3 && state[key] !== 'fail') { state[key] = 'fail'; o.onTile && o.onTile(key, 'fail'); upd(); }
      });
      return ly;
    }
    function setLayers(baseId, histId) {
      [L0.base, L0.hist].forEach(l => l && map.removeLayer(l));
      L0.base = tileLayer(baseId, 'tilePane', 'base'); if (L0.base) L0.base.addTo(map); else state.base = '';
      L0.hist = tileLayer(histId, 'lensHist', 'hist'); if (L0.hist) L0.hist.addTo(map); else state.hist = '';
      upd();
    }
    function center() { const s = map.getSize(); return fixed ? L.point(s.x / 2, s.y / 2) : L.point(lens.cx * s.x, lens.cy * s.y); }
    function upd() {
      const s = map.getSize(), c = center(), r = Math.max(20, Math.min(lens.r, Math.min(s.x, s.y) / 2 - 6));
      if (!s.x || !s.y) return;   // 還沒排版好（尺寸 0）時先不畫
      svg.style.display = lens.on ? '' : 'none';
      const bad = lens.on && (state.hist === 'fail' || state.hist === 'placeholder');
      fail.hidden = !bad;
      if (bad) fail.textContent = state.hist === 'fail' ? '史料圖磚沒有載入。現在是 DEMO 練習。' : '這是測試替代圖磚，不是史料。現在是 DEMO 練習。';
      if (!lens.on) { pane.style.clipPath = 'none'; return; }
      const lp = map.containerPointToLayerPoint(c);
      pane.style.clipPath = `circle(${r}px at ${lp.x}px ${lp.y}px)`;
      svg.setAttribute('width', s.x); svg.setAttribute('height', s.y);
      const o0 = map.containerPointToLayerPoint([0, 0]); svg.style.left = o0.x + 'px'; svg.style.top = o0.y + 'px';
      [rim, rimIn].forEach(e => { e.setAttribute('cx', c.x); e.setAttribute('cy', c.y); });
      rim.setAttribute('r', r + 7); rimIn.setAttribute('r', r);
      shade.setAttribute('cx', c.x); shade.setAttribute('cy', c.y); shade.setAttribute('r', r + 2000); shade.setAttribute('stroke-width', 4000 - 4);
      // 第二輪修正（N11）：DEMO 訊息放在鏡片上緣外側（上方放不下就放下緣外側），不蓋住鏡片中央的圖釘
      const above = c.y - r - 10 - fail.offsetHeight >= 4;
      fail.style.left = c.x + 'px'; fail.style.top = (above ? c.y - r - 10 : c.y + r + 10) + 'px'; fail.dataset.at = above ? 'top' : 'bottom';
      box.dataset.lens = `${c.x.toFixed(1)},${c.y.toFixed(1)},${r}`;   // 給自動測試核對對位
    }
    map.on('move zoom zoomend viewreset resize', upd);
    // 桌機：抓住黃銅鏡框拖動（滑鼠、觸控筆都用 pointer 事件）
    rim.addEventListener('pointerdown', e => {
      if (fixed || !lens.on) return;
      e.preventDefault(); e.stopPropagation(); map.dragging.disable();
      const s = map.getSize(), c0 = center(), x0 = e.clientX, y0 = e.clientY;   // 抓住鏡框的哪裡就跟著哪裡移動，不會跳到游標
      const mv = ev => { lens.cx = Math.min(.95, Math.max(.05, (c0.x + ev.clientX - x0) / s.x)); lens.cy = Math.min(.95, Math.max(.05, (c0.y + ev.clientY - y0) / s.y)); upd(); };
      const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); map.dragging.enable(); o.onLens && o.onLens(Object.assign({}, lens), 'drag'); };
      window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
    });
    setLayers(o.base, o.hist);
    setTimeout(() => { map.invalidateSize(); upd(); }, 60);
    // 版面改變（例如標籤換行）時，地圖重新量尺寸，鏡片與圖層一起更新
    const ro = window.ResizeObserver ? new ResizeObserver(() => { map.invalidateSize({ pan: false }); upd(); }) : null;
    if (ro) ro.observe(box);
    return {
      map, setLayers, upd, center,
      latlng: () => map.containerPointToLatLng(center()),
      setLens(x) { lens = Object.assign(lens, x); upd(); },
      get lens() { return Object.assign({}, lens); },
      get state() { return Object.assign({}, state); },
      destroy() { if (ro) ro.disconnect(); map.remove(); }
    };
  }

  // =====================================================================
  // 道具紀錄（I02 等）：每個事件各自加一筆，不覆蓋別人的。
  // A21 之後讀取時用 rankRecords：先看驗證狀態（已驗證 > 待考證 > DEMO），同狀態才比時間；
  // DEMO 紀錄永遠是 DEMO，正式資料更新後保留舊紀錄、另外加新的。
  // =====================================================================
  const RANK = { '已驗證': 3, '待考證': 2, 'DEMO': 1 };
  function records(item) { const S = E().S; return ((S.itemData || {})[item] || {}).records || []; }
  function addRecord(item, rec) {
    const S = E().S; S.itemData = S.itemData || {};
    const box = S.itemData[item] = S.itemData[item] || { v: 1, records: [] };
    box.records.push(rec); E().save(); return rec;
  }
  const rankRecords = list => list.slice().sort((a, b) => (RANK[b.status] || 0) - (RANK[a.status] || 0) || String(b.at).localeCompare(String(a.at)));

  async function maproom(el, ctx, act) {
    const R = act.maproom, S = E().S;
    const BM = window.GameMap ? ((await GameMap.loadBasemaps().catch(() => null)) || {}).basemaps || {} : {};
    S.drafts = S.drafts || {};
    const st = ctx.replay ? blank() : (S.drafts[act.id] = Object.assign(blank(), S.drafts[act.id] || {}));
    window.__mrst = st;   // 給自動測試讀目前的調查狀態（重看時不寫進存檔）
    st.lens = Object.assign(blank().lens, st.lens || {}); st.said = st.said || {}; st.paper = st.paper || {};
    // 修正前的草稿：確認過的圖釘沒記下「當時圖磚是否真的顯示」，要重新確認一次才知道是正常調查還是 DEMO 練習
    if (st.pin && st.pin.confirmed && !st.pin.mode) st.pin.confirmed = false;
    if (st.paper.obs === 'demo' && !(st.pin && st.pin.mode === 'demo')) delete st.paper.obs;
    const save = () => { if (!ctx.replay) E().save(); };
    const sfx = n => window.Sfx && Sfx.play(n);
    const env = id => R.maps.find(m => m.id === id);
    const deskHas = f => st.desk.some(id => f(env(id)));
    const isDemo = () => !!(st.pin && st.pin.mode === 'demo');
    // DEMO 練習：觀察那一格只能是「沒有實際觀察」；正常調查：照實記錄（任何一張都可以，「看不出來」也是結果）
    const paperOk = () => R.paper.rows.every(r => { const v = st.paper[r.k]; if (v == null) return false; if (r.k === 'obs') return isDemo() ? v === 'demo' : v !== 'demo'; return r.any ? true : !!(R.paper.strips[r.k][v] || {}).ok; }) && st.paper.src === (st.pin && st.pin.hist);
    function stage() {
      if (!st.read.some(id => env(id).fit) || !deskHas(m => m.hist)) return 'cab';
      if (!deskHas(m => !m.hist)) return 'modern';
      if (!st.lens.on || !st.lens.used) return 'desk';
      if (!st.pin) return 'lens';
      if (!st.pin.confirmed) return 'confirm';
      if (!paperOk()) return 'paper';
      return 'save';
    }
    const sayOnce = (k, t) => { if (st.said[k]) return; st.said[k] = true; save(); bubble(t); };
    let fresh = null, LM = null, pinM = null, demoL = null, tileSt = { base: '', hist: '' };

    el.innerHTML = `<div class="arc mr" data-act="${act.id}">
      <div class="arc-stage mr-stage">
        <img class="arc-bg" src="assets/img/maproom.svg" alt="地圖室（插畫，不代表特定建築）">
        <button type="button" class="arc-hot mr-cab" id="mr-cab" aria-label="地圖收納櫃"><span class="brass-plate">歷史圖資</span></button>
        <button type="button" class="arc-hot mr-desk" id="mr-desk" data-tip="調查桌"><span class="mr-pile"></span></button>
        <button type="button" class="arc-hot mr-log" id="mr-log" data-tip="查閱紀錄"><span class="mr-log-paper"><b>查閱紀錄</b><i id="mr-log-n"></i></span></button>
        <button type="button" class="arc-hot mr-rub" id="mr-rub" data-tip="${esc(R.glyph)}">${window.Glyphs ? Glyphs.svg('frame') : ''}</button>
        <p class="arc-say" id="mr-say" role="status" hidden></p>
        <div class="arc-ov" id="mr-ov" hidden></div>
      </div>
      <div class="mr-goal" id="mr-goal" role="status" aria-live="polite"></div>
      <nav class="arc-dock" aria-label="地圖室的物件">${[['mr-cab', '地圖收納櫃'], ['mr-desk', '調查桌'], ['mr-log', '查閱紀錄'], ['mr-rub', '刻紋拓印']].map(([id, t]) => `<button type="button" data-for="${id}">${t}</button>`).join('')}</nav>
      ${Hud.hint('mr-hint', S.hintLog[act.id] || 0)}
      <button type="button" class="plate hud-act" id="mr-done" hidden>收進調查資料夾<small></small></button>
    </div>`;   // 電腦版第二輪：拿掉底部工具列。六格步驟併進上方目標條；「收進調查資料夾」在右下；左下只留「提示」；音量與結束在「設置」
    const $ = s => el.querySelector(s), ov = $('#mr-ov'), stg = $('.mr-stage');
    if (window.Sfx) Sfx.wire(el);
    let bubbleT;
    // 角色台詞用統一的對話框（js/cast.js），依角色 ID 顯示名牌與頭像；字多就留久一點
    // 場景裡的角色台詞也用統一的角色對話（背景柔化、立繪、對話框）；正在對話時接在後面說，不另開對話框
    const bubble = (t, who = 'alan') => { ctx.say([[who, t]], { kind: 'guide' }); };   // 地圖室裡的說明：教學提示模式（不模糊）
    // 操作回饋（2026-12-01 依語意分類）：放好地圖、圖釘位置、判讀紙完成、等圖磚等狀態只用簡短通知；
    // 版本年份的概念、第一次用透視鏡、地圖適不適合判讀的理由、紙條的判讀理由、DEMO 練習的說明仍由小蘭說。
    const note = t => ctx.toast(t);
    // 手機直向的操作卡（第二輪修正 ART-12）：點卡片＝點場景裡的同一個物件；發亮狀態跟著物件
    const dockSync = () => el.querySelectorAll('.arc-dock [data-for]').forEach(b => { const h = $('#' + b.dataset.for); b.disabled = !!(h && h.disabled); b.classList.toggle('glow', !!(h && h.classList.contains('glow'))); });
    el.querySelectorAll('.arc-dock [data-for]').forEach(b => b.onclick = () => { const h = $('#' + b.dataset.for); if (h && !h.disabled) h.click(); });
    const glow = sel => { el.querySelectorAll('.glow').forEach(x => x.classList.remove('glow')); if (sel) el.querySelectorAll(sel).forEach(x => x.classList.add('glow')); dockSync(); };
    if (!st.seenRoom) { const c0 = $('#mr-cab'); c0.classList.add('first-glow'); setTimeout(() => c0.classList.remove('first-glow'), 2600); st.seenRoom = true; save(); }

    const killMap = () => { if (LM) { LM.destroy(); LM = null; pinM = null; demoL = null; window.__map = null; } };
    // 場景切換：地圖室全景 → 地圖櫃（封套局部展開）→ 地圖調查桌（透視鏡、圖釘）→ 判讀紀錄；左上角返回上一個場景
    const sc = SceneKit.make({ el: $('.mr'), stage: stg, ov, root: '地圖室', onLeave: killMap, onClose: () => { if (window.Guide) Guide.hide(); refresh(); }, sfx });
    const close = () => sc.close();
    const LABEL = { cabinet: '地圖收納櫃', desk: '地圖調查桌', 'note mr-paperov': '判讀紀錄', 'note mr-logov': '查閱紀錄', cardz: '刻紋拓印' };
    const open = (cls, html) => sc.open(cls, html, { label: LABEL[cls] || LABEL[cls.split(' ')[0]], back: cls === 'note mr-paperov' ? { label: '地圖調查桌', fn: () => openDesk() } : undefined });
    const G = R.guide || {}, guide = (k, o) => window.Guide ? Guide.show(k, Object.assign({ ctx, lines: (G[k] || {}).lines, desk: (G[k] || {}).desk, touch: (G[k] || {}).touch, root: el }, o)) : null;
    const learned = k => window.Guide && Guide.done(k, (G[k] || {}).ok);

    const STEPS = [['cab', '選圖'], ['modern', '上桌'], ['desk', '透視鏡'], ['lens', '圖釘'], ['paper', '判讀紙'], ['save', '保存']];
    // 每一步的任務目標（11-30 最終指示）：畫面上方一直寫著現在要做什麼
    const GOAL = {
      1: ['選擇史料圖', '到地圖收納櫃讀封套，找一張日治時期、比例尺夠大的歷史地圖。'],
      2: ['將史料圖放上調查桌', '把選好的歷史地圖放上調查桌，再放一張現況圖當對照。'],
      3: ['使用透視鏡比對史料圖與現況圖', '到調查桌拿起透視鏡，移動鏡片，比對同一個地方的新舊樣子。'],
      4: ['在疑似工場位置放置圖釘', '用現況地標對位，在糖廠一帶放下圖釘，再按「確認位置」。'],
      5: ['填寫判讀紙', '把觀察和判斷寫成判讀紙，每一格貼一張紙條。'],
      6: ['保存紀錄', '按「收進調查資料夾」，把判讀紀錄存起來。'] };
    const stepNo = () => ({ cab: st.read.some(id => env(id).fit && env(id).hist) ? 2 : 1, modern: 2, desk: 3, lens: 4, confirm: 4, paper: 5, save: 6 })[stage()];
    function refresh() {
      $('.mr-pile').innerHTML = st.desk.map(id => `<i class="${id === st.lens.hist || id === st.lens.modern ? 'on' : ''}${fresh === id ? ' drop' : ''}"></i>`).join('');
      fresh = null;
      $('#mr-log-n').textContent = st.read.length ? `${st.read.length} 份` : '';
      // 目標條（電腦版第二輪）：第一行是六個小點＋「步驟 n／6　目標」，第二行是說明；原本底部的六格步驟列併到這裡
      // 第二輪修正（N1）：DEMO 練習時照實寫——按「存成 DEMO 練習紀錄」，這次不算完成（判定不變）
      const k = stepNo(), g = k === 6 && isDemo() ? ['存成 DEMO 練習紀錄', '按「存成 DEMO 練習紀錄」。這次不算完成，圖磚能顯示後再正式調查。'] : GOAL[k];
      const dots = STEPS.map(([, t], i) => `<i class="${i + 1 < k ? 'ok' : i + 1 === k ? 'now' : ''}"></i>`).join('');
      $('#mr-goal').innerHTML = `<b><span class="mr-dots" role="img" aria-label="調查步驟：${STEPS.map(x => x[1]).join('、')}；目前第 ${k} 步">${dots}</span>步驟 ${k}／${STEPS.length}　${esc(g[0])}</b><span>${esc(g[1])}</span>`; $('#mr-goal').dataset.step = k;
      const wasHidden = $('#mr-done').hidden;
      $('#mr-done').hidden = stage() !== 'save';
      if (wasHidden && !$('#mr-done').hidden) { $('#mr-done').classList.remove('appear'); void $('#mr-done').offsetWidth; $('#mr-done').classList.add('appear'); }
      $('#mr-done').firstChild.textContent = isDemo() ? '存成 DEMO 練習紀錄' : '收進調查資料夾';
      lastStage = stage();
    }
    let lastStage = null;
    const chip = (t, cls) => `<i class="${cls}">${esc(t)}</i>`;
    // 四件事分開標：①圖層來源 ②圖磚是否真的顯示 ③圖上地物與工場位置是否考證 ④公開授權（另外標）
    const TILE = { loading: ['圖磚 載入中', 'wait'], ok: ['圖磚 已顯示', 'ok'], fail: ['圖磚 載入失敗', 'bad'], placeholder: ['圖磚 測試替代圖（非史料）', 'bad'] };
    const tileChip = s => chip((TILE[s] || TILE.loading)[0], 'tile ' + (TILE[s] || TILE.loading)[1]);
    const chips = (m, tiles) => `<span class="st-chips">${chip('圖層來源 已確認', 'ok')}${tiles != null ? tileChip(tiles) : ''}${m.hist ? chip('地物與工場位置 待考證', 'wait') : ''}<i class="lic ${m.lic === '已確認' ? 'ok' : 'wait'}">公開授權 ${esc(m.lic)}</i></span>`;
    // 目前鏡片裡的歷史圖：真的顯示＝正常調查；失敗或測試替代圖＝DEMO 練習；還在載入＝等一下
    const mode = () => tileSt.hist === 'ok' ? 'real' : (tileSt.hist === 'fail' || tileSt.hist === 'placeholder') ? 'demo' : 'wait';
    const MODE = { real: ['正常調查', '歷史圖磚已顯示'], demo: ['DEMO 練習模式', '沒有顯示史料圖磚，不能記錄觀察'], wait: ['', '歷史圖磚載入中'] };
    const modeHTML = () => { const m = MODE[mode()]; return `<b class="md-${mode()}">${m[0]}</b>${m[0] ? '｜' : ''}${m[1]}`; };

    // ---------- 收納櫃與封套 ----------
    function openCabinet(di, opening) {
      const list = di == null ? [] : R.maps.filter(m => m.d === di);
      // 地圖櫃近景：左邊整座地圖櫃（拉開的抽屜裡露出封套），右邊是讀封套的地圖桌
      const envBtn = m => `<button type="button" class="env ${st.read.includes(m.id) ? 'seen' : ''} ${st.desk.includes(m.id) ? 'took' : ''}" data-m="${m.id}"><span class="flap"></span><small>${esc(m.ed)}</small><b>${esc(m.title)}</b></button>`;
      open('cabinet mr-cabov', `<div class="cab-scene mr-cab-scene"><div class="cab-unit"><div class="cab-crown"><span class="brass-plate">歷史圖資</span></div>
        <div class="cab-big mr-drws">${R.drawers.map((n, i) => `<div class="drw-row ${i === di ? 'is-open' : ''}"><button type="button" class="drw flat ${i === di ? 'out' : ''}${i === opening ? ' opening' : ''} ${st.opened.includes(i) ? 'seen' : ''}" data-d="${i}" aria-expanded="${i === di}"><span class="plate-b">${esc(n)}</span><span class="knob"></span></button>${i === di ? `<div class="drw-in mr-envs">${list.map(envBtn).join('') || '<p class="mr-empty">（空的）</p>'}</div>` : ''}</div>`).join('')}</div>
        <div class="cab-base"></div></div>
        <div class="cab-desk mr-envdesk"><div class="desk-top"><span class="mr-loupe" aria-hidden="true"></span>
          <div class="env-big" id="env-big" hidden></div></div></div></div>`);
      ov.querySelectorAll('.drw').forEach(b => b.onclick = () => { const i = +b.dataset.d; if (!st.opened.includes(i)) { st.opened.push(i); save(); } sfx(i === di ? 'drawerClose' : 'drawer'); openCabinet(i === di ? null : i, i === di ? null : i); });
      ov.querySelectorAll('.env').forEach(b => b.onclick = () => readEnv(b.dataset.m));
      if (!st.read.length) guide('cabinet', { target: di == null ? '.drw' : '.env', noLines: true });
    }
    function readEnv(id) {
      const m = env(id), big = ov.querySelector('#env-big'), first = !st.read.length;
      learned('cabinet');
      if (!st.read.includes(id)) { st.read.push(id); save(); if (!ctx.replay && E().addCatalog(m.cat)) ctx.toast('已存進資料目錄'); }
      big.innerHTML = `<div class="env-paper"><p class="env-k">${m.hist ? '歷史圖資' : '現代圖資'}</p><h4>${esc(m.title)}</h4>
        <dl><dt>年代</dt><dd>${esc(m.ed)}</dd><dt>比例尺</dt><dd>${esc(m.scale)}</dd><dt>範圍</dt><dd>${esc(m.cover)}</dd><dt>來源</dt><dd>${esc(m.src)}</dd><dt>用途</dt><dd>${esc(m.use)}</dd></dl>
        ${m.note ? `<p class="env-note">✎ ${esc(m.note)}</p>` : ''}${chips(m)}
        <div class="row">${st.desk.includes(id) ? '<span class="took-tag">已在調查桌上</span><button type="button" class="b" id="env-go">到調查桌</button>' : `<button type="button" class="plate" id="env-take">放上調查桌</button>`}<button type="button" class="b ghost" id="env-put">放回</button></div></div>`;
      big.hidden = false; big.classList.remove('pull'); void big.offsetWidth; big.classList.add('pull'); sfx('paper');
      ov.querySelectorAll('.env.lifted').forEach(x => x.classList.remove('lifted'));
      const le = ov.querySelector(`.drw-in .env[data-m="${id}"]`); if (le) le.classList.add('lifted');
      if (matchMedia('(max-width:760px)').matches) { const r = big.getBoundingClientRect(), o = ov.getBoundingClientRect(); ov.scrollTo({ top: ov.scrollTop + r.top - o.top - 60, behavior: 'smooth' }); }
      big.querySelector('#env-put').onclick = () => { big.hidden = true; if (le) le.classList.remove('lifted'); sfx('card'); };
      const go = big.querySelector('#env-go'); if (go) go.onclick = () => { sfx('paper'); openDesk(); };
      const t = big.querySelector('#env-take');
      if (t) t.onclick = () => { if (!st.desk.includes(id)) st.desk.push(id); fresh = id; pick(id); save(); sfx('place'); openDesk(); };
      refresh();
      if (first) bubble(R.lines.first_read);
    }
    /** 放上（或在桌上點）一張圖：歷史圖進鏡片內，現況圖放鏡片外 */
    function pick(id) {
      const m = env(id), hadHist = deskHas(x => x.hist && x.id !== id) || st.lens.hist, hadModern = st.lens.modern;
      if (m.hist) st.lens.hist = id; else st.lens.modern = id;
      st.placed = id; if (!st.tried.includes(id)) st.tried.push(id);
      if (st.pin && !st.pin.confirmed) st.pin.hist = st.lens.hist;
      save();
      {
        if (m.hist && m.lens_note && st.lens.on) bubble(m.lens_note);
        else if (m.hist && !hadHist) note(st.lens.modern ? R.lines.lens_ready : R.lines.first_hist);
        else if (!m.hist && !hadModern) note(st.lens.hist ? R.lines.lens_ready : R.lines.modern);
      }
    }

    // ---------- 調查桌：透視鏡、圖釘 ----------
    let infoOpen = false;
    async function openDesk() {
      const H = st.lens.hist && env(st.lens.hist), M = st.lens.modern && env(st.lens.modern), canLens = !!(H && M);
      if (!canLens) st.lens.on = false;
      const hist = H && (st.lens.on || !M || st.placed === H.id);
      const shown = st.lens.on ? null : (hist ? H : M);
      const tray = (lab, f) => { const xs = st.desk.filter(x => f(env(x))); return `<p class="tray-h">${lab}</p>${xs.map(x => `<button type="button" class="env mini ${x === st.lens.hist || x === st.lens.modern ? 'on' : ''}" data-m="${x}"><span class="flap"></span><small>${esc(env(x).ed)}</small><b>${esc(env(x).title)}</b></button>`).join('') || '<p class="mr-empty">（還沒有）</p>'}`; };
      // 圖資詳細資訊（11-30）：展開後每一項都看得到，不截斷
      const LIC = { verified: '已確認', unconfirmed: '未確認，正式公開前要再確認' };
      const head = (lab, m, k) => { if (!m) return ''; const b = BM[m.id] || {};
        return `<section class="mh mi" data-k="${k}"><h5><span class="mh-k">${lab}</span>${esc(m.title)}</h5>
          <dl><dt>圖名</dt><dd>${esc(b.name || m.title)}</dd>
          <dt>年代</dt><dd>${esc(m.ed)}${m.note ? `<small>${esc(m.note)}</small>` : ''}</dd>
          <dt>來源</dt><dd>${esc(m.src)}</dd>
          <dt>圖磚／圖資</dt><dd>${esc(b.attribution || m.src)}（圖層代號 ${esc(m.id)}）</dd>
          <dt>比例尺</dt><dd>${esc(m.scale)}<small>${esc(m.cover)}。${esc(m.use)}</small></dd>
          <dt>公開授權</dt><dd>${esc(LIC[b.license_status] || m.lic)}</dd>
          <dt>鏡內／鏡外</dt><dd>${k === 'hist' ? '這張顯示在透視鏡的鏡片裡。' : '這張顯示在鏡片外，當作今天的對照。'}兩張共用同一套地理座標，同一個地點會疊在一起。</dd></dl>
          ${chips(m, '')}</section>`; };
      open('desk mr-deskov', `<div class="mr-table ${touchMode() ? 'touch' : ''}">
        <aside class="mr-tray">${tray('歷史圖（鏡片內）', m => m.hist)}${tray('現況圖（鏡片外）', m => !m.hist)}
          <button type="button" class="b ghost mr-more" id="mr-more">回收納櫃拿圖</button>
          <details class="mr-clues" ${st.pin && st.pin.confirmed ? '' : 'open'}><summary>判讀依據</summary><ol>
            <li><b>委託線索</b>卡片上寫著「新高製糖」。研究位置是今天的大林糖廠一帶。</li>
            <li><b>地標對位</b>先在現況圖找「臺鐵大林站」，再往北找「大林糖廠」。地圖上有兩個現況地標。</li>
            <li><b>新舊比對</b>把鏡片移到同一個位置，看舊圖有沒有文字、建物符號或鐵道線。看不出來也照實記錄。</li>
            <li><b>研究範圍</b>圖釘放在現代糖廠一帶；判定是 DEMO 規則，不是 1921 年的廠界。</li></ol></details></aside>
        <section class="mr-sheet ${H || M ? '' : 'empty'}">
          <header class="mr-sheet-h">${(() => { const hs = st.lens.on ? [['鏡片內', H, 'hist'], ['鏡片外', M, 'base']] : [['桌上', shown, shown && shown.hist ? 'hist' : 'base']];
            // 地圖是主角：上方只留圖名與狀態；比例尺、來源與四項驗證狀態收進「圖資詳細資訊」
            return `<p class="mh-line">${hs.filter(h => h[1]).map(([l, m]) => `<span class="mh-sum"><span class="mh-k">${l}</span><b>${esc(m.ed)} ${esc(m.title)}</b>${m.hist ? '<i class="wait">工場位置 待考證</i>' : ''}</span>`).join('')}</p>
              <details class="mr-info"${infoOpen ? ' open' : ''}><summary>圖資詳細資訊</summary><div class="mi-body">${hs.map(h => head(...h)).join('')}</div></details>`; })()}</header>
          <div class="mr-map" id="mr-map">${H || M ? '' : '<p>從收納櫃拿一張圖放上來</p>'}</div>
          <div class="mr-tools" data-vnkeep>
            ${canLens ? `<button type="button" class="b ${st.lens.on ? 'ghost' : ''}" id="mr-lensbtn">${st.lens.on ? '收起透視鏡' : '拿起透視鏡'}</button>` : '<span class="mr-tip">歷史圖和現況圖都放上桌，才能用透視鏡</span>'}
            ${st.lens.on ? `<span class="lens-size"><button type="button" class="b ghost" id="mr-lens-minus" aria-label="鏡片縮小">−</button><span>鏡片</span><button type="button" class="b ghost" id="mr-lens-plus" aria-label="鏡片放大">＋</button></span>
              ${touchMode() ? '<button type="button" class="b" id="mr-pin-center">在鏡片中心放圖釘</button>' : '<span class="mr-tip">點地圖放圖釘，圖釘可以拖動</span>'}` : ''}
            ${st.pin ? `<input id="mr-note" class="mr-note" maxlength="40" placeholder="簡短註記（可不寫）" value="${esc(st.pin.note || '')}">
              ${st.pin.confirmed ? '<button type="button" class="plate" id="mr-paperbtn">填寫判讀紙<small></small></button>' : '<button type="button" class="plate" id="mr-confirm">確認位置<small></small></button>'}` : ''}
          </div>
          ${st.lens.on ? `<p class="mr-mode" id="mr-mode">${modeHTML()}</p>` : ''}
          <p class="mr-judge" id="mr-judge">${judgeText()}</p>
          <footer class="mr-sheet-f" id="mr-legend">${legendHTML()}</footer>
        </section></div>`);
      refresh();
      const inf = ov.querySelector('.mr-info'); if (inf) inf.ontoggle = () => { infoOpen = inf.open; };
      ov.querySelectorAll('.mr-tray .env').forEach(b => b.onclick = () => { pick(b.dataset.m); sfx('paper'); openDesk(); });
      ov.querySelector('#mr-more').onclick = () => { sfx('drawer'); openCabinet(null); };
      const lb = ov.querySelector('#mr-lensbtn');
      if (lb) lb.onclick = () => { st.lens.on = !st.lens.on; save(); sfx(st.lens.on ? 'place' : 'card'); if (st.lens.on) sayOnce('lens_on', R.lines.lens_on); openDesk(); };
      const rs = d => () => { st.lens.r = Math.max(60, Math.min(220, st.lens.r + d)); st.lens.used = true; save(); LM && LM.setLens({ r: st.lens.r }); refresh(); };
      const mi = ov.querySelector('#mr-lens-minus'), pl = ov.querySelector('#mr-lens-plus');
      if (mi) mi.onclick = rs(-20); if (pl) pl.onclick = rs(20);
      const pc = ov.querySelector('#mr-pin-center'); if (pc) pc.onclick = () => LM && setPin(LM.latlng());
      const nt = ov.querySelector('#mr-note'); if (nt) nt.oninput = () => { st.pin.note = nt.value.slice(0, 40); save(); };
      const cf = ov.querySelector('#mr-confirm'); if (cf) cf.onclick = confirmPin;
      const pb = ov.querySelector('#mr-paperbtn'); if (pb) pb.onclick = () => { sfx('paper'); openPaper(); };
      if (!(H || M) || !window.GameMap) return;
      tileSt = { base: '', hist: '' };
      const base = st.lens.on ? M.id : (shown && !shown.hist ? shown.id : null), histId = st.lens.on ? H.id : (shown && shown.hist ? shown.id : null);
      LM = await lensMap(ov.querySelector('#mr-map'), {
        view: st.view || R.view, base, hist: histId, fixed: touchMode(),
        lens: { on: st.lens.on, r: st.lens.r, cx: st.lens.cx, cy: st.lens.cy },
        onTile: (k, s) => {
          tileSt[k] = s;
          if (k === 'hist' && s === 'ok' && histId) { const f = window.Engine.S.flags; if (!f['hist_seen_' + histId]) { f['hist_seen_' + histId] = true; window.Engine.save(); } }   // 真的看到史料圖磚（A23 補查 C02 要用）
          const mh = ov.querySelector(`.mi[data-k="${k}"] .st-chips`);
          const old = mh && mh.querySelector('.tile'); if (old) old.outerHTML = tileChip(s);
          const md = ov.querySelector('#mr-mode'); if (md && k === 'hist') md.innerHTML = modeHTML();
          const box = ov.querySelector('#mr-map'); if (box) box.classList.toggle('nodata', !st.lens.on && s === 'fail');
        },
        onLens: (l) => { Object.assign(st.lens, { cx: l.cx, cy: l.cy, used: true }); save(); refresh(); learned('lens'); }
      });
      window.__map = LM.map; window.__lens = LM;
      LM.map.on('moveend', () => { const c = LM.map.getCenter(); st.view = { center: [+c.lat.toFixed(5), +c.lng.toFixed(5)], zoom: LM.map.getZoom() }; if (st.lens.on && !st.lens.used) { st.lens.used = true; refresh(); } save(); });
      LM.map.on('dragend', () => { if (st.lens.on && touchMode()) learned('lens'); });   // 手機：鏡片固定，拖地圖就是在移動鏡片看的位置
      if (st.lens.on) LM.map.on('click', e => { if (!pinM || !pinM._dragging) setPin(e.latlng); });
      if (st.pin) drawPin();
      if (st.showDemo) drawDemo();
      drawMarks();
      // 操作引導：第一次拿起透視鏡教「移動鏡片」；學會之後，第一次放圖釘再教圖釘
      if (st.lens.on) {
        const lensKnown = window.Guide && Guide.learned('lens');
        // 第二輪修正（ART-21）：說明紙條固定在地圖右上（dock），不壓住地圖下方的鏡片控制列、註記欄與「確認位置」
        if (!lensKnown) guide('lens', { target: touchMode() ? '#mr-map' : '.lens-rim', dock: '#mr-map', until: () => window.Guide.learned('lens') });
        else if (!st.pin) guide('pin', { target: touchMode() ? '#mr-pin-center' : '#mr-map', dock: '#mr-map' });
      }
    }
    function judgeText() {
      if (!st.pin) return '';
      const p = `圖釘 ${st.pin.lat.toFixed(5)}, ${st.pin.lng.toFixed(5)}`;
      if (st.pin.confirmed) return `${p}｜<b class="ok">在 DEMO 示範判定區內</b>（不是 1921 年工場廠界）${st.pin.mode === 'demo' ? '｜<i class="demo">DEMO 練習</i>' : ''}`;
      if (st.pin.judge === 'demo_out') return `${p}｜<b class="no">在 DEMO 示範判定區外</b>，拖動圖釘再確認`;
      return `${p}｜尚未確認`;
    }
    // 圖例：金色圓框＝透視鏡、紅色圖釘＝你的標記、紅色虛線＝DEMO 示範判定區（出現時才列）
    const legendHTML = () => `<span class="mr-legend"><span><i class="lg lg-lens"></i>透視鏡</span><span><i class="lg lg-pin"></i>你的圖釘</span>${st.showDemo ? '<span><i class="lg lg-demo"></i>DEMO 示範判定區</span>' : ''}</span>${st.showDemo ? `<small>${esc(R.demo.note)}</small>` : ''}`;
    function setPin(ll) {
      learned('pin');
      const was = !!st.pin;
      st.pin = Object.assign(st.pin || { note: '' }, { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6), confirmed: false, judge: null, hist: st.lens.hist, modern: st.lens.modern });
      save(); sfx('place');
      if (!was) { openDesk(); return; }   // 第一次放：重畫工具列（出現註記與確認鈕）
      drawPin(); updTools();
    }
    function updTools() {
      const j = ov.querySelector('#mr-judge'); if (j) j.innerHTML = judgeText();
      const pb = ov.querySelector('#mr-paperbtn');
      if (pb && !st.pin.confirmed) { pb.outerHTML = '<button type="button" class="plate" id="mr-confirm">確認位置<small></small></button>'; ov.querySelector('#mr-confirm').onclick = confirmPin; }
      refresh();
    }
    function drawPin() {
      if (!LM) return;
      const icon = L.divIcon({ className: 'mr-pin-ic', html: '<span class="mr-pin"><i></i></span>', iconSize: [30, 42], iconAnchor: [15, 40] });
      if (pinM) LM.map.removeLayer(pinM);
      pinM = L.marker([st.pin.lat, st.pin.lng], { icon, draggable: true, autoPan: true, keyboard: true, title: '研究位置圖釘' }).addTo(LM.map);
      pinM.on('dragstart', () => { pinM._dragging = true; });
      pinM.on('dragend', () => { const ll = pinM.getLatLng(); setTimeout(() => { if (pinM) pinM._dragging = false; }, 50); Object.assign(st.pin, { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6), confirmed: false, judge: null }); save(); sfx('place'); updTools(); });
    }
    // 現況地標（判讀依據）：只標今天的位置（places.geojson，現代資料），不畫任何歷史工場範圍
    async function drawMarks() {
      const L0 = LM; if (!L0) return;
      const g = await Games._gis();
      if (LM !== L0) return;   // 等資料時換了地圖：不畫到舊地圖上
      [['臺鐵大林站', '臺鐵大林站（現況）'], ['大林糖廠', '大林糖廠（現況）']].forEach(([n, lab]) => {
        const f = g.places.features.find(x => x.properties.name === n); if (!f) return;
        L.marker([f.geometry.coordinates[1], f.geometry.coordinates[0]], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'mr-mark', html: `<i></i><span>${esc(lab)}</span>`, iconSize: [12, 12], iconAnchor: [6, 6] }) }).addTo(LM.map);
      });
    }
    async function drawDemo() {
      if (!LM || demoL) return;
      const g = await Games._gis(), f = g.places.features.find(x => x.properties.name === R.demo.place);
      if (!f || !LM) return;
      demoL = L.layerGroup([L.circle([f.geometry.coordinates[1], f.geometry.coordinates[0]], { radius: R.demo.radius, color: '#b8392f', weight: 2, dashArray: '7 6', fill: false, interactive: false }),
        L.marker([f.geometry.coordinates[1], f.geometry.coordinates[0]], { interactive: false, icon: L.divIcon({ className: 'mr-demo-lab', html: '<span>DEMO 示範判定區</span>', iconSize: [120, 20], iconAnchor: [60, -10] }) })]).addTo(LM.map);
    }
    function showDemo() {
      if (!st.showDemo) { st.showDemo = true; save(); }
      drawDemo();
      const lg = ov.querySelector('#mr-legend'); if (lg) lg.innerHTML = legendHTML();
    }
    async function confirmPin() {
      if (!st.pin) return;
      const H = env(st.lens.hist);
      st.pin.hist = st.lens.hist; st.pin.modern = st.lens.modern;
      if (!H || !H.fit) { bubble((H && H.lens_note) || R.lines.not_fit); return; }
      const md = st.lens.on ? mode() : 'wait';
      if (md === 'wait') { note(R.lines.tiles_wait); return; }
      const g = await Games._gis(), f = g.places.features.find(x => x.properties.name === R.demo.place);
      const d = dist(L.latLng(st.pin.lat, st.pin.lng), L.latLng(f.geometry.coordinates[1], f.geometry.coordinates[0]));
      st.pin.dist = Math.round(d);
      st.pin.mode = md; st.pin.tiles = tileSt.hist;   // 確認當下鏡片裡的歷史圖是否真的顯示
      if (md === 'demo') st.paper.obs = 'demo'; else if (st.paper.obs === 'demo') delete st.paper.obs;
      if (d <= R.demo.radius) { st.pin.judge = 'demo_in'; st.pin.confirmed = true; st.showDemo = true; save(); sfx('stamp'); if (md === 'demo') bubble(R.lines.pin_ok_demo); else note(R.lines.pin_ok); openDesk(); }
      else { st.pin.judge = 'demo_out'; save(); note(R.lines.pin_far); showDemo(); updTools(); }
    }

    // ---------- 歷史地圖判讀紙 ----------
    let hold = null;
    function openPaper() {
      const P = R.paper, H = env(st.pin.hist), held = (k, v) => hold && hold.k === k && hold.v === v ? 'held' : '';
      const srcStrips = st.tried.filter(id => env(id).hist && env(id).fit);
      const label = id => `${env(id).ed}｜${env(id).title}｜${env(id).scale}｜${env(id).src}`;
      const stripHTML = (k, v, t) => `<button type="button" class="strip ${k === 'src' ? 'srcstrip' : ''} ${held(k, v)}" data-k="${k}" data-v="${v}">${esc(t)}</button>`;
      const demoObs = isDemo();
      const pile = k => k === 'obs' && demoObs ? '' : k === 'src' ? srcStrips.filter(v => st.paper.src !== v).map(v => stripHTML('src', v, label(v))).join('') : P.strips[k].map((s, i) => st.paper[k] === i ? '' : stripHTML(k, i, s.t)).join('');
      const slot = (k, q) => { const v = st.paper[k];
        if (k === 'obs' && demoObs) return `<li class="pp-row"><p class="pp-q">${esc(q)}</p><div class="pp-slot fixed"><span class="strip set fixed">${esc(P.demo_obs)}</span></div></li>`;   // DEMO 練習：固定，不能換成「看到某種地物」
        const t = v == null ? '' : k === 'src' ? label(v) : P.strips[k][v].t, okv = v == null ? '' : k === 'src' ? (v === st.pin.hist ? 'ok' : 'no') : (P.rows.find(r => r.k === k).any || P.strips[k][v].ok) ? 'ok' : 'no';
        return `<li class="pp-row"><p class="pp-q">${esc(q)}</p><div class="pp-slot ${okv}" data-drop="${k}">${v == null ? '<em>把紙條貼在這裡</em>' : `<span class="strip set" data-un="${k}">${esc(t)}</span>`}</div></li>`; };
      open('note mr-paperov', `<div class="nb mr-paper"><section class="pg left">
          <p class="pp-h">紙條</p><div class="pile">${pile('src')}</div>
          ${P.rows.map(r => `<div class="pile">${pile(r.k)}</div>`).join('')}
          <p class="corner">✎ ${esc(demoObs ? P.demo_banner : P.obs_note)}</p></section>
        <section class="pg right"><h4>${esc(P.title)}</h4>${demoObs ? `<p class="pp-demo"><i class="demo">DEMO 練習</i>${esc(P.demo_banner)}</p>` : ''}
          <dl class="pp-auto"><dt>研究位置</dt><dd>${st.pin.lat.toFixed(5)}, ${st.pin.lng.toFixed(5)} <i class="demo">DEMO</i></dd>${st.pin.note ? `<dt>現場註記</dt><dd>${esc(st.pin.note)}</dd>` : ''}<dt>對照</dt><dd>鏡片外：${esc(env(st.pin.modern).title)}</dd></dl>
          <ol class="pp-rows">${slot('src', '使用的歷史圖資（版本年份、比例尺、來源）')}${P.rows.map(r => slot(r.k, r.q)).join('')}</ol>
          ${paperOk() ? '<span class="arc-stamp">判讀完成</span>' : ''}</section></div>`);
      ov.querySelectorAll('.strip[data-k]').forEach(b => grab(b, { k: b.dataset.k, v: b.dataset.k === 'src' ? b.dataset.v : +b.dataset.v }));
      ov.querySelectorAll('[data-un]').forEach(b => b.onclick = e => { e.stopPropagation(); if (hold) { drop(b.closest('[data-drop]')); return; } delete st.paper[b.dataset.un]; save(); openPaper(); refresh(); });   // 手上拿著紙條：直接換掉；空手：撕下來
      ov.querySelectorAll('[data-drop]').forEach(z => z.onclick = () => drop(z));
      if (st.paper.src == null) guide('strip', { target: '.strip[data-k="src"]' });
      void H;
    }
    function grab(b, item) {
      b.onclick = e => { e.stopPropagation(); if (b._dragged) { b._dragged = false; return; } hold = hold && hold.k === item.k && hold.v === item.v ? null : item; openPaper(); };
      b.onpointerdown = e => {
        if (e.button) return;
        const x0 = e.clientX, y0 = e.clientY; let ghost = null;
        const mv = ev => {
          if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          if (!ghost) { ghost = b.cloneNode(true); ghost.classList.add('drag-ghost'); ghost.style.width = b.offsetWidth + 'px'; document.body.appendChild(ghost); b.classList.add('lifting'); }
          ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
          ov.querySelectorAll('.over').forEach(z => z.classList.remove('over'));
          const z = document.elementFromPoint(ev.clientX, ev.clientY), dz = z && z.closest('[data-drop]'); if (dz) dz.classList.add('over');
        };
        const up = ev => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
          if (!ghost) return;
          ghost.remove(); b.classList.remove('lifting'); b._dragged = true;
          const z = document.elementFromPoint(ev.clientX, ev.clientY), dz = z && z.closest('[data-drop]');
          if (dz && ov.contains(dz)) { hold = item; drop(dz); } else openPaper();
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      };
    }
    function drop(z) {
      if (!hold || hold.k !== z.dataset.drop) { if (hold) note('這張紙條要貼在別的格子'); return; }
      const k = hold.k, v = hold.v, before = paperOk();
      st.paper[k] = v; hold = null; save(); sfx('place'); learned('strip');
      if (k === 'src' && v !== st.pin.hist) note('這不是鏡片裡用的那一張');
      else if (k !== 'src') { const s = R.paper.strips[k][v], row = R.paper.rows.find(r => r.k === k); if (!row.any && !s.ok) bubble(s.why); }
      openPaper(); refresh();
      if (!before && paperOk()) { sfx('stamp'); if (isDemo()) bubble(R.lines.paper_done_demo); else note(R.lines.paper_done); glow('#mr-done'); }
    }

    // ---------- 查閱紀錄、刻紋拓印 ----------
    function openLog() {
      open('note mr-logov', `<article class="mr-clip"><h4>查閱紀錄</h4>${st.read.length ? `<ol>${st.read.map(id => { const m = env(id); return `<li><b>${esc(m.title)}</b><span>${esc(m.ed)}｜${esc(m.scale)}</span><small>${esc(m.src)}</small>${st.tried.includes(id) ? '<i>✎ 放上桌過</i>' : ''}</li>`; }).join('')}</ol>` : '<p class="mr-empty">還沒有讀過封套</p>'}
        <p class="mr-clip-f">讀過的封套也會存進資料目錄。</p></article>`);
    }
    function openRub() { open('cardz', `<div class="old-card mr-rubbig">${window.Glyphs ? Glyphs.svg('frame') : ''}<b>${esc(R.glyph)}</b></div>`); }

    // ---------- 提示：一套三級，內容跟著目前的步驟 ----------
    // 按「提示」：小蘭依目前這一步與提示等級親自說明，說完才發亮或重看操作說明；地圖、圖釘都不動
    $('#mr-hint').onclick = async () => {
      let lv = E().S.hintLog[act.id] || 0;
      if (lv < 3) { lv++; E().useHint(act.id, lv); }
      Hud.dots($('#mr-hint'), lv);
      const k = stage(), h = k === 'save' && isDemo() ? ['練習寫好了，存成 DEMO 練習紀錄。', '#mr-done', '按「存成 DEMO 練習紀錄」。這次不算完成，圖磚能顯示後再正式調查。'] : R.hints[k];   // N1：DEMO 不說「算完成」
      const gk = { cab: 'cabinet', modern: 'cabinet', desk: null, lens: Guide.learned('lens') ? 'pin' : 'lens', confirm: 'pin', paper: 'strip' }[k];
      if (window.Guide) Guide.hide();
      await ctx.say([['alan', lv === 3 ? h[2] : lv === 2 ? '看看發亮的地方。' : h[0]]], { kind: 'guide' });   // N5：第 2 級換一句短台詞，接著讓物件發亮
      if (gk && window.Guide && !ov.hidden) Guide.replay(gk);
      if ((k === 'lens' || k === 'confirm') && lv >= 2) showDemo();
      if (lv === 1) glow(null); else glow(ov.hidden || !el.querySelector(h[1]) ? hotOf(k) : h[1]);
    };
    const hotOf = k => (k === 'cab' || k === 'modern') ? '#mr-cab' : k === 'save' ? '#mr-done' : '#mr-desk';

    $('#mr-cab').onclick = () => { glow(null); sfx('drawerClose'); openCabinet(null); };
    $('#mr-desk').onclick = () => { glow(null); sfx('paper'); openDesk(); };
    $('#mr-log').onclick = () => { glow(null); sfx('paper'); openLog(); };
    $('#mr-rub').onclick = () => { sfx('card'); openRub(); };
    refresh();
    if (!ctx.replay && (st.read.length || st.pin)) ctx.toast('接著上次的調查');
    return new Promise(res => {
      // 設置的「結束本次調查」（草稿保留版）：算未完成、用掉這一格；圖釘、桌上的圖、判讀紙都留在草稿裡
      Hud.exit({ keep: true, replay: ctx.replay, fn: () => { killMap(); if (window.Guide) Guide.hide(); res({ facts: [], done: false }); } });
      let saving = false;   // 收尾動畫期間再按一次，不會重複存紀錄或重複給道具
      $('#mr-done').onclick = async () => {
        if (saving || stage() !== 'save') return;
        saving = true; $('#mr-done').disabled = true;
        Hud.exit(null); Hud.scene(null);   // 存檔動畫期間：設置裡暫時沒有「結束本次調查」（R2-16）
        if (!ov.hidden) close();
        if (window.Guide) Guide.hide();
        glow(null); sfx('stamp');
        const H = env(st.pin.hist), M = env(st.pin.modern), demo = isDemo();
        const TL = { ok: '已顯示', fail: '載入失敗', placeholder: '測試替代圖磚（非史料）' };
        const rec = {
          id: act.id + '-' + Date.now().toString(36), by: act.id, at: new Date().toISOString(),
          // 正常調查：圖上地物與工場位置還沒查證 → 待考證。DEMO 練習：圖磚沒有顯示史料 → DEMO。之後查證也只會新增紀錄，不改這一筆
          status: demo ? 'DEMO' : '待考證', mode: demo ? 'demo' : 'real', observed: !demo,
          layer: H.id, compare: M.id, tried: st.tried.slice(),
          view: Object.assign({}, st.view || R.view, { lens_r: st.lens.r }),
          pins: [{ role: 'research', lat: st.pin.lat, lng: st.pin.lng, note: st.pin.note || '', judge: st.pin.judge, rule: R.demo.version, dist_m: st.pin.dist }],
          source: { title: H.title, edition: H.ed, scale: H.scale, src: H.src, compare: M.title, compare_src: M.src },
          reading: { obs: demo ? R.paper.demo_obs : R.paper.strips.obs[st.paper.obs].t, id: R.paper.strips.id[st.paper.id].t, edge: R.paper.strips.edge[st.paper.edge].t },
          verify: { layer_source: '已確認', tiles: TL[st.pin.tiles] || '未記錄', map_features: '待考證', position: 'DEMO', license: H.lic === '已確認' ? '已確認' : '未確認' }
        };
        if (demo) {
          // DEMO 練習：存一筆 DEMO 紀錄，事件不算完成、不給正式證據；讀過的封套與桌上的圖留著，之後圖磚能顯示時再調查
          stg.insertAdjacentHTML('beforeend', `<div class="arc-get"><div class="get-card demo-card"><b>DEMO 練習紀錄</b><span class="ok-stamp no">未取得證據</span></div></div>`);
          await new Promise(r => setTimeout(r, 950));
          if (!ctx.replay && !S.done.includes(act.id)) {
            addRecord('I02', rec);
            st.pin = null; st.paper = {}; st.showDemo = false; st.said.pin = false;
            S.drafts[act.id] = st; E().save();
            ctx.toast(R.lines.demo_saved);
          }
          res({ facts: [], done: false, demo: true });
          return;
        }
        const it = act.items && act.items[0] && E().item(act.items[0]);
        // 收尾：圖釘位置 → 判讀紙 → 收進調查資料夾（道具箱裡的 I02）
        if (it) { stg.insertAdjacentHTML('beforeend', `<div class="arc-get mr-get"><div class="get-card"><i class="get-pin" aria-hidden="true"></i><b>${esc(it.name)}</b><span class="ok-stamp">調查完成</span></div><div class="bag folder"><span>調查資料夾</span></div></div>`); sfx('item'); await new Promise(r => setTimeout(r, 1200)); }
        if (!ctx.replay) {
          if (!S.done.includes(act.id)) addRecord('I02', rec);   // 已完成的事件重玩：不重複取得證據，也不另加紀錄
          S.mapLog = S.mapLog || {}; S.mapLog[act.id] = { read: st.read.slice(), tried: st.tried.slice(), view: st.view };
          delete S.drafts[act.id]; E().save();
        }
        res({ facts: [], done: true });
      };
    });
  }

  // =====================================================================
  // I02 重新展開：每一筆紀錄各自一張，照存下的視角、鏡片大小與圖釘重畫
  // =====================================================================
  async function i02View(el) {
    const list = rankRecords(records('I02'));
    const nm = id => { const c = (window.GameMap && GameMap.config && GameMap.config.basemaps[id]) || {}; return c.name || id; };
    await GameMap.loadBasemaps();
    const act = id => E().act(id) || { title: id };
    // 判讀模式：修正前的紀錄沒有 mode 欄位，照實寫「未記錄」，不補、不升級
    const MODE = { real: '正常調查', demo: 'DEMO 練習（沒有顯示史料圖磚）' };
    const modeOf = r => MODE[r.mode] || '修正前的紀錄（判讀模式未記錄）';
    const V = (r, k) => (r.verify || {})[k] || '未記錄';
    el.innerHTML = `<div class="i02">${list.length ? list.map((r, i) => { const p = r.pins[0] || {}; return `<article class="i02-rec" data-status="${esc(r.status)}">
        <header><b>${esc(act(r.by).title)}</b><i class="st-${esc(r.status)} stt">${esc(r.status)}</i><span class="i02-mode">${esc(modeOf(r))}</span></header>
        <div class="i02-map" id="i02-map-${i}"></div>
        <p class="i02-pin"><i class="lg lg-pin"></i>${p.note ? `「${esc(p.note)}」` : '（沒有註記）'}</p>
        <details class="i02-more"><summary>詳細資料</summary><dl>
          <dt>時間</dt><dd>${esc(new Date(r.at).toLocaleString('zh-TW', { hour12: false }))}</dd>
          ${r.pins.map(q => `<dt>圖釘座標</dt><dd>${q.lat.toFixed(6)}, ${q.lng.toFixed(6)}</dd><dt>判定版本</dt><dd>${esc(q.rule)}｜${q.judge === 'demo_in' ? '在示範判定區內' : esc(q.judge || '—')}${q.dist_m != null ? `｜距代表點 ${q.dist_m} m` : ''}<br><small>DEMO 規則，不是 1921 年工場廠界</small></dd>`).join('')}
          <dt>地圖視角</dt><dd>${r.view.center.map(x => (+x).toFixed(5)).join(', ')}｜縮放 ${r.view.zoom}｜鏡片半徑 ${r.view.lens_r}px</dd>
          <dt>鏡片內</dt><dd>${esc(r.source.edition)} ${esc(r.source.title)}｜${esc(r.source.scale)}｜${esc(r.source.src)}<br><code>${esc(r.layer)}</code></dd>
          <dt>鏡片外</dt><dd>${esc(r.source.compare)}｜${esc(r.source.compare_src)}<br><code>${esc(r.compare)}</code></dd>
          <dt>試過的圖</dt><dd>${r.tried.map(t => esc(nm(t))).join('、')}</dd>
          <dt>判讀</dt><dd>${esc(r.reading.obs)}；${esc(r.reading.id)}；${esc(r.reading.edge)}</dd>
          <dt>驗證狀態</dt><dd>圖層來源 ${esc(V(r, 'layer_source'))}｜圖磚 ${esc(V(r, 'tiles'))}｜地物與工場位置 ${esc(V(r, 'map_features'))}｜研究位置 ${esc(V(r, 'position'))}</dd>
          <dt>公開授權</dt><dd>${esc(V(r, 'license'))}</dd>
          <dt>紀錄編號</dt><dd><code>${esc(r.id)}</code></dd></dl></details>
      </article>`; }).join('') : '<p class="mr-empty">還沒有地圖調查紀錄。</p>'}</div>`;
    for (let i = 0; i < list.length; i++) {
      const r = list[i], box = el.querySelector('#i02-map-' + i);
      const pv = r.pins[0] ? { center: [r.pins[0].lat, r.pins[0].lng], zoom: r.view.zoom } : r.view;   // 圖釘放在畫面中央，鏡片裡看得到它
      const LM = await lensMap(box, { view: pv, base: r.compare, hist: r.layer, fixed: true, lens: { on: true, r: Math.min(r.view.lens_r || 110, 130) } });
      r.pins.forEach(p => L.marker([p.lat, p.lng], { interactive: false, icon: L.divIcon({ className: 'mr-pin-ic', html: '<span class="mr-pin"><i></i></span>', iconSize: [30, 42], iconAnchor: [15, 40] }) }).addTo(LM.map));
      if (i === 0) { window.__map = LM.map; window.__lens = LM; }
    }
  }

  window.Games = Object.assign(window.Games || {}, { maproom, i02View, _records: records, _rankRecords: rankRecords });
})();
