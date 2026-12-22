/* 黃昏事務所 2.0｜遊戲外殼（R1 框架）：場景與日程、工具列、調查筆記本（含工具圖鑑）、每日結算、存檔。
   R1 不含任何一日的正式關卡與劇情：各日畫面是「暫代」，標示清楚；晚報與信件是佔位或 GDD 草案。
   開發者模式（?dev）使用獨立測試存檔 dalin2-dev-save，測試成果標 test，正式存檔讀入時會排除。 */
(function () {
  'use strict';
  const ST = window.G2Store, EV = window.G2Evidence, GS = window.G2State, TOOLS = window.G2_TOOLS, CARD = window.G2Cards;
  const $ = s => document.querySelector(s), app = $('#app');
  const DEV = /[?&]dev\b/.test(location.search);
  const store = ST.makeStore(localStorage, { key: DEV ? ST.DEV_KEY : ST.KEY });
  const ld = store.load();
  let S = ld.state ? GS.normalize(ld.state, { allowTest: DEV }) : GS.blank();
  const hasSave = !!ld.state;
  const save = () => { const r = store.save(S); if (r && r.ok === false && !r.skipped) toast(store.info().message); document.dispatchEvent(new CustomEvent('g2:saved')); };   // UR-048 A（P2-1）：通知目標便箋同步
  let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), Math.min(7000, Math.max(2600, 1400 + String(t).length * 110))); }   // UR-041：依字數給閱讀時間（2.6～7 秒），長句不會一閃而過
  const T = id => TOOLS.find(t => t.id === id);

  // GDD V0.3「五句信件（虛構台詞草案）」：各日結算揭曉；終章另定
  const LETTER = ['在那座舊工場附近……', '照著我記得的那張圖……', '離車站四百公尺內，離鐵道百公尺內，沿舊路走不過六百公尺……', '就在那處後來拆去、變成空地的會合棚。', '等我，我想把這些日子交給妳。'];

  // ---------- 畫面切換 ----------
  let showTitle = true;   // 載入時先顯示標題；「繼續調查」回到存檔中的場景
  function render() {
    tbMode();
    closeModal();
    if (showTitle || S.scene === 'title') return rTitle();
    if (S.scene === 'settle') return rSettle();
    return rDay();
  }
  function go(scene) { showTitle = false; S.scene = scene; save(); render(); }

  // 標題
  const canResume = () => S.scene !== 'title' || S.daysDone.length > 0;
  function rTitle() {
    document.body.classList.remove('in-day');
    const info = store.info(), bad = ['corrupt', 'unknown', 'newer', 'unavailable', 'write-failed'].includes(info.status);
    window.G2Front.menu({
      app, dev: DEV, canResume: canResume(),
      notice: bad ? info.message : '',
      blockNew: info.status === 'newer' ? '這份存檔來自較新的版本，不能在這裡覆蓋。請使用較新版本的遊戲開啟。' : info.status === 'unavailable' ? info.message : '',
      onCont: () => { showTitle = false; if (S.scene === 'title') S.scene = 'office'; render(); },
      onNew: () => {
        if (['corrupt', 'unknown'].includes(info.status)) { const r = store.resolveStartNew(); if (!r.ok) { toast(r.error); return render(); } }
        S = GS.blank(); enterDay(0); showTitle = false; save(); render(); opening();
      }
    });
  }

  /** R3.1：序章開場漫畫（G2Comic）。新遊戲播一次；繼續遊戲不重播；可在序章重看。看過記在 flags.seenOpening（選填，不改存檔格式） */
  async function opening(force) {
    if (!window.G2Comic || (!force && (S.flags.seenOpening || DEV))) return;   // 開發者測試存檔（?dev）不自動播放，可用序章的「重看開場漫畫」
    await window.G2Comic.play(window.G2Comic.OPENING);
    if (!S.flags.seenOpening) { S.flags.seenOpening = true; save(); }
  }
  // ---------- 日程：畫面框架（舊版 HUD：左上地點、右上銘牌按鈕）＋場景＋工具列 ----------
  const D4 = window.G2Day4, SC = window.G2Sched;
  // R2.3 排行程（GDD V0.3.2）：外勤格模式只在開發者模式可切換（A＝每天 1 格），正式玩家一律 C+
  const SCHED_MODE = DEV && localStorage.getItem('dalin2-dev-schedmode') === 'A' ? 'A' : 'C+';
  const KD = window.G2KDay;   // R3：第二、三日（js/days/kday.js）
  const D1 = window.G2Day1;   // R3.1 階段 3：序章、第一日（js/days/day1.js）
  const D5 = window.G2Day5;   // UR-029：第五日正式模組（js/day5/day5.js）
  const FIN = window.G2Finale;   // UR-030：終章與結案正式模組（js/finale/finale.js）
  const dayMod = d => d === 4 ? null : D1 && D1.handles(d) ? D1 : KD && KD.handles(d) ? KD : D5 && D5.handles(d) ? D5 : FIN && FIN.handles(d) ? FIN : null;
  const coreDone = d => d === 4 ? !!(S.d4 && S.d4.step === 'closed') : dayMod(d) ? dayMod(d).closed(d) : S.daysDone.includes(d);
  function endDayNow() { SC.close(); SC.closeWrap(); closeModal(); finishDay(S.day); go('settle'); }
  /** 核心完成後結束當天：行程上還有沒去的外勤 → 小蘭在調查日誌旁提醒（繼續調查／今日收工；外勤會留到之後） */
  function askEnd() {
    if (!coreDone(S.day)) return toast('核心調查完成後，才能結束今天。');
    if (!SC.pending(S, S.day).length) return endDayNow();
    closeModal(); SC.wrap(endDayNow);
  }
  function finishDay(d) { GS.endDay(S, d); if (d >= 1 && d <= 3) window.G2Stubs.fillDay(S, d); if (window.G2Research) window.G2Research.closeDay(S, d); }   // 沒完成的 R- 記為待補，不影響 K-
  /** 進入新的一天：第一～五日先播章節轉場（畫面全暗時才切換場景）；其他直接切換。重新整理／繼續遊戲不經過這裡，所以不重播。 */
  function chapter(d, mid) { const D = GS.DAYS[d]; if (d >= 1 && d <= 5 && window.G2Chapter) window.G2Chapter.play(D.label, D.title, mid); else mid(); }
  function enterDay(d) { GS.startDay(S, d); if (d === 4) { D4.ensure(); D4.recompute(); } if (dayMod(d)) dayMod(d).ensure(d); }
  function rDay() {
    const D = GS.DAYS[S.day];
    document.body.classList.add('in-day');
    app.innerHTML = `<header class="hud-bar"><div class="hud-title"><b>${D.label}</b><span>${D.title}</span><span class="hud-place" id="hud-place"></span></div>
      <div class="hud-btns"><button type="button" class="hud-set" id="b-hint">問小蘭</button><button type="button" class="hud-set hud-ico" id="b-note" aria-label="筆記本${window.G2Gloss && window.G2Gloss.fresh(S) ? '（有新名詞）' : ''}" title="筆記本">${window.G2Gloss && window.G2Gloss.fresh(S) ? '<span class="nb-new" aria-hidden="true">新</span>' : ''}<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M4 4.5c2.6-.9 5.3-.6 8 1v14c-2.7-1.6-5.4-1.9-8-1z M20 4.5c-2.6-.9-5.3-.6-8 1v14c2.7-1.6 5.4-1.9 8-1z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M6.3 8.2c1.4-.2 2.8 0 4.1.6M6.3 11.2c1.4-.2 2.8 0 4.1.6M17.7 8.2c-1.4-.2-2.8 0-4.1.6M17.7 11.2c-1.4-.2-2.8 0-4.1.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg></button><button type="button" class="hud-set hud-ico" id="b-menu" aria-label="設置" title="設置"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M12 2.8l1.6.2.5 2.2 1.4.6 1.9-1.2 2.3 2.3-1.2 1.9.6 1.4 2.2.5v3.2l-2.2.5-.6 1.4 1.2 1.9-2.3 2.3-1.9-1.2-1.4.6-.5 2.2h-3.2l-.5-2.2-1.4-.6-1.9 1.2-2.3-2.3 1.2-1.9-.6-1.4-2.2-.5v-3.2l2.2-.5.6-1.4-1.2-1.9 2.3-2.3 1.9 1.2 1.4-.6.5-2.2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button></div></header>
      <main id="scene" class="scene-wrap"></main>
      <nav class="toolbar" aria-label="工具列">${TOOLS.map(toolBtn).join('')}${bagBtn()}</nav>`;
    $('#b-note').onclick = () => { sfx('paper'); openNotebook(); };
    $('#b-menu').onclick = openSettings;
    const h = $('#b-hint'); if (h) h.onclick = () => window.G2Desk && window.G2Desk.active() ? window.G2Desk.hint() : window.G2Field && window.G2Field.active() ? window.G2Field.hint() : S.day === 4 ? D4.hint() : dayMod(S.day) ? dayMod(S.day).hint() : window.G2Vn.say([['alan', '這一天的調查還沒準備好，等正式關卡完成後，我再陪你想。', 'Normal']]);
    bindBar();
    if (S.day === 4) D4.render(); else if (dayMod(S.day)) dayMod(S.day).render(); else rPlaceholder();
  }
  /** 尚未實作的日子：同一間事務所（舊版房間美術），中央一張標「暫代」的紙卡 */
  function rPlaceholder() {
    const D = GS.DAYS[S.day], fin = S.day === 6, fr = fin ? EV.finaleReady(S) : null;
    setPlace('事務所');
    $('#scene').innerHTML = `<section class="room d0-room"><div class="box"><img class="bgimg" src="art/scenes/OFFICE-1.webp" alt="" aria-hidden="true">
        <img class="desk-item denv" src="../assets/img/envelope.svg" alt="" aria-hidden="true"><img class="desk-item jrn" src="../assets/img/journal.svg" alt="" aria-hidden="true"><img class="desk-item jrn-mark" src="../assets/img/jrn_mark.svg" alt="" aria-hidden="true"><div class="vignette" aria-hidden="true"></div></div>
      <div class="bubble d0-card"><div class="paper-kicker">${D.label}・${D.title}</div>
        <p>${fin ? '終章要把三張透明底片疊在你的地圖上。開箱前，所有證據都必須有效。' : `${D.label}的調查會在這裡展開。`}</p>
        ${fin && SC.free(S) ? `<div class="row"><button type="button" class="ornate" id="b-free">調查日誌・自由補查</button></div>` : ''}
        ${fin ? `<p class="tmpnote">開箱檢查：${fr.ok ? '全部有效' : `尚缺 ${fr.bad.length} 項（${fr.bad.slice(0, 6).join('、')}${fr.bad.length > 6 ? '…' : ''}）`}</p>
                 <div class="row"><button type="button" class="ornate" id="b-open" ${fr.ok ? '' : 'disabled'}>打開寶箱</button></div>`
              : `<div class="row"><button type="button" class="ornate" id="b-end">結束${D.label}</button></div>`}
        <p class="tmpnote"><span class="tag tmp">暫代</span> 本日正式關卡尚未實作${S.day >= 1 && S.day <= 3 ? '；結束時以案件資料產生「暫代」成果，讓第四日可以接著玩' : ''}。</p></div></section>`;
    const e = $('#b-end'); if (e) e.onclick = () => { finishDay(S.day); go('settle'); };
    const fr2 = $('#b-free'); if (fr2) fr2.onclick = () => SC.open();
    const o = $('#b-open'); if (o) o.onclick = () => toast('終章開箱演出於 R5 實作。');
  }
  // UR-033 ④：place(t, [章, 副題])——終章後段（箱內、結局、結案、通關後）頂列的章名跟著流程換，不再一直顯示「三張透明底片」
  function setPlace(t, head) { const e = $('#hud-place'); if (e) e.textContent = t ? '｜' + t : '';
    if (head) { const b = $('.hud-title b'), sp = $('.hud-title span:not(.hud-place)'); if (b) b.textContent = head[0]; if (sp) sp.textContent = head[1]; } }
  function toolbarCue(id) { let on = null; document.querySelectorAll('.toolbar .tool').forEach(b => { const c = !!id && b.dataset.tool === id; b.classList.toggle('cue', c); if (c) on = b; });
    const bar = $('.toolbar'); if (on && bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2; }
  function bindBar() { document.querySelectorAll('.toolbar [data-tool]').forEach(b => b.onclick = () => { const bar = $('.toolbar'); if (bar) bar.classList.remove('open'); useTool(b.dataset.tool); });
    const bg = $('#tool-bag'); if (bg) bg.onclick = () => { const bar = $('.toolbar'); const o = bar.classList.toggle('open'); bg.setAttribute('aria-expanded', String(o)); sfx('paper'); }; }
  /** 工具列樣式（試作，可逆；46 號文件 §4）：''＝A 原本、got＝B 只顯示已取得、bag＝C 偵探工具袋。存在 dalin2-toolbar（裝置偏好，不進存檔） */
  function tbMode() { let m = ''; try { m = localStorage.getItem('dalin2-toolbar') || ''; } catch (e) { /* 無痕模式 */ } let short = false; try { short = matchMedia('(hover: none) and (max-height: 560px) and (min-width: 761px)').matches; } catch (e) { /* 舊瀏覽器 */ }
    document.documentElement.dataset.toolbar = m || (short ? 'bag' : 'full'); return m; }   // 手機橫放：沒選過就用工具袋（整排工具會蓋住下半部場景）
  function bagBtn() { const got = TOOLS.filter(t => CARD.stateOf(S, t) !== 'locked').length, rest = TOOLS.length - got;
    return `<span class="tool-rest" aria-label="還有 ${rest} 件工具沒拿到">${rest ? `<span class="env"></span>×${rest}` : ''}</span><button type="button" class="tbag" id="tool-bag" aria-expanded="false" aria-label="偵探工具袋：${got} 件工具"><img src="../assets/img/toolbag.svg" alt=""><span>工具袋 ${got}</span></button>`; }
  /** R3.1：場景中取得工具後（G2Scene 發出 g2:tool）只重畫工具列，不重畫場景 */
  document.addEventListener('g2:tool', e => { const bar = $('.toolbar'); if (bar) { bar.innerHTML = TOOLS.map(toolBtn).join('') + bagBtn(); bindBar();
    // UR-048 A（P2-8）：新工具捲到看得見的地方並閃幾下（手機工具列要橫向捲動才看得到；D7、#52、#54）
    const id = e.detail && e.detail.id, b = id && bar.querySelector(`[data-tool="${id}"]`); if (b) { if (bar.scrollWidth > bar.clientWidth) bar.scrollLeft = b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2; const flash = (n = 0) => { if (document.body.classList.contains('talking') && n < 100) return setTimeout(() => flash(n + 1), 300);   // 對話時工具列隱藏：等對話結束才閃，玩家才看得到
      const tb = $('.toolbar'), x = tb && tb.querySelector(`[data-tool="${id}"]`); if (!x) return;   // 場景重畫後工具列可能換新，重新找按鈕
      if (tb.scrollWidth > tb.clientWidth) tb.scrollLeft = x.offsetLeft - (tb.clientWidth - x.offsetWidth) / 2; x.classList.add('fresh'); setTimeout(() => x.classList.remove('fresh'), 4200); }; b.classList.add('fresh'); flash(); } } });
  function toolBtn(t) {
    const st = CARD.stateOf(S, t);
    if (st === 'locked') return `<button type="button" class="tool locked" disabled aria-label="未取得的工具"><span class="env"></span><span>未開封</span></button>`;
    return `<button type="button" class="tool" data-tool="${t.id}" aria-label="${t.name}" title="${t.name}：${t.use}"><img src="art/tools/${t.id}.webp" alt=""><span>${t.name}</span></button>`;
  }
  function useTool(id) {
    if (window.G2Vn.busy()) return;
    if (id === 'T01') { GS.markFirstUse(S, 'T01', S.day); save(); sfx('paper'); return openNotebook('goal'); }
    if (S.day === 4 && D4.useTool(id)) return;
    if (dayMod(S.day) && dayMod(S.day).useTool(id)) return;
    const t = T(id); toast(`${t.name}：${t.use}（這一天的關卡尚未實作）`);
  }
  const sfx = n => window.Sfx && Sfx.play(n);
  function openSettings() {
    sfx('paper');
    const p = window.G2Front.paper('設置', `<div class="set-row"><span>音效</span>${window.Sfx ? Sfx.control({ text: true }) : ''}</div><div class="set-row"><span>背景音樂</span>${window.Bgm ? Bgm.control() : ''}</div><label class="op-check"><input type="checkbox" id="op-motion2" ${window.G2Front.reduced() ? 'checked' : ''}> 減少場景動畫</label><label class="set-row" for="op-toolbar"><span>工具列樣式</span><select id="op-toolbar">${[['', '全部格子（預設）'], ['got', '只顯示已取得的工具'], ['bag', '偵探工具袋（收在右下）']].map(([v, t]) => `<option value="${v}" ${tbMode() === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label class="op-check"><input type="checkbox" id="op-vnauto" ${window.G2Vn.auto() ? 'checked' : ''}> 對話自動播放</label><p class="small">對話中：點一下或按 Enter 繼續；看過的句子，按住對話框（或 Ctrl）可以快轉；在對話框往上滑、滑鼠滾輪往上或按 L，可以看對話紀錄。</p>${window.G2Comic ? '<div class="row"><button type="button" class="ghost" id="set-comic">重看開場漫畫</button></div>' : ''}<p class="small">進度會自動保存在這台瀏覽器（${DEV ? '測試存檔' : '2.0 存檔'}）。</p>`, [{ label: '回主選單' }, { label: '繼續調查', ghost: true }]);
    const m = document.querySelector('.op-modal:last-of-type'); if (m && window.Sfx) Sfx.wire(m); if (m && window.Bgm) Bgm.wire(m);
    const va = document.querySelector('#op-vnauto'); if (va) va.onchange = () => window.G2Vn.auto(va.checked);
    const sc = document.querySelector('#set-comic'); if (sc) sc.onclick = () => { const x = sc.closest('.op-modal').querySelector('.op-x'); if (x) x.click(); opening(true); };   // UR-001：從場景移到設定
    const tb = document.querySelector('#op-toolbar'); if (tb) tb.onchange = () => { try { localStorage.setItem('dalin2-toolbar', tb.value); } catch (e) {} tbMode(); const bar = $('.toolbar'); if (bar) { bar.innerHTML = TOOLS.map(toolBtn).join('') + bagBtn(); bindBar(); } };
    const mo = document.querySelector('#op-motion2'); if (mo) mo.onchange = () => { try { localStorage.setItem('dalin2-motion', mo.checked ? 'reduce' : 'full'); } catch (e) {} document.documentElement.dataset.motion = mo.checked ? 'reduce' : 'full'; document.documentElement.style.setProperty('--motion', mo.checked ? 0 : 1); };
    p.then(k => { if (k === 0) { save(); showTitle = true; render(); } });
  }

  // ---------- 調查筆記本 ----------
  let tab = 'goal';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /** R3.1 UX06：文件標記存在 S.notes.docs（選填）；手帖證據頁列出 */
  if (window.G2Doc) window.G2Doc.store = {
    has: id => !!(S && S.notes && S.notes.docs && S.notes.docs[id]),
    toggle: (id, label) => { const d = Object.assign({}, S.notes && S.notes.docs); if (d[id]) delete d[id]; else d[id] = label || id; S.notes = Object.assign({}, S.notes, { docs: d }); save(); sfx('pencil'); return !!d[id]; },
  };
  /** R3.1 UX04 人物頁：只列見過的人（依既有進度判斷，不新增存檔欄位） */
  const PEOPLE = [
    { name: '小蘭', role: '助手', note: '事務所的助手，會依你卡住的地方給提示。', met: () => true },
    { name: '林伯', role: '虛構角色・第三日', note: '記得早年的路和鐵道；來事務所說了一段往事。', met: () => !!(S.d3 && S.d3.lin) || !!S.collections.C05 },
    { name: '陳小姐', role: '虛構角色・文史工作室', note: '整理地方交通圖；提醒圖的年代和來源要一起記。', met: () => !!S.collections.C07 },
    { name: '黃阿姨', role: '虛構角色・第四日', note: '住在宿舍區，記得拆除整地前後的樣子。', met: () => !!(S.d4 && S.d4.seen && S.d4.seen.huang) || !!S.collections.C08 },
  ];
  function openNotebook(which) {
    if (which) tab = which;
    const refresh = () => { if (S.scene !== 'settle' && D1 && D1.handles(S.day) && $('#scene')) D1.render(); };
    const D = GS.DAYS[S.day];
    const sealTxt = k => { const on = EV.sealOk(S, k), stub = EV.SEALS[k].need.some(e => EV.isStub(S, e)); return on ? (stub ? '・暫代' : '・成立') : ''; };
    const body = {
      goal: () => S.day === 4 && S.d4 ? D4.goalHTML() : dayMod(S.day) && S['d' + S.day] ? dayMod(S.day).goalHTML() : `<div class="ev"><span>目前進度</span><b>${D.label}・${D.title}</b></div><p class="tmpnote"><span class="tag tmp">暫代</span> 本日的調查目標與線索頁於該日關卡實作時加入。</p>`,
      ev: () => `<div class="seals">${Object.entries(EV.SEALS).map(([k, v]) => `<span class="seal ${EV.sealOk(S, k) ? 'on' : ''}">${v.name}${sealTxt(k)}</span>`).join('')}
          <span class="seal ${EV.closureStatus(S) === '有效' ? 'on' : ''}">結案：${EV.closureStatus(S)}</span></div>
        ${S.notes && S.notes.docs && Object.keys(S.notes.docs).length ? `<p class="nb-docs"><b>已標記的文件：</b>${Object.values(S.notes.docs).map(esc).join('、')}</p>` : ''}
        <div class="evlist">${EV.ORDER.map(k => { const s = EV.status(S, k), r = S.evidence.results[k]; return `<div class="ev"><button type="button" class="nb-mark ${S.notes && S.notes.marks && S.notes.marks[k] ? 'on' : ''}" data-mark="${k}" aria-pressed="${!!(S.notes && S.notes.marks && S.notes.marks[k])}" aria-label="標記重點：${k}" title="標記重點">★</button><span>${k} ${EV.NODES[k].name}${r && r.test ? ' <span class="tag">測試</span>' : ''}${r && r.stub ? ' <span class="tag tmp">暫代</span>' : ''}</span><em class="s-${s}">${s}</em></div>`; }).join('')}</div>`,
      people: () => `<div class="nb-people">${PEOPLE.filter(p => p.met()).map(p => `<div class="nb-card"><b>${p.name}</b><small>${p.role}</small><p>${p.note}</p></div>`).join('')}</div><p class="tmpnote">只列出已經見過的人。人物都是虛構角色。</p>`,
      research: () => { const R = window.G2Research; const rows = R ? [1, 2, 3, 4, 5].flatMap(d => R.summary(S, d).map(x => Object.assign({ d }, x))) : [];
        return `<p class="tmpnote">真實地方調查（R-）與案件證據（K-）分開記錄；這裡的結果不影響結案。</p><div class="evlist">${rows.map(x => `<div class="ev"><span>第 ${x.d} 日・${x.name}${x.obs ? `<small class="nb-obs">${esc(x.obs)}</small>` : ''}</span><em class="r-${x.label.k}">${x.label.t}</em></div>`).join('') || '<p>還沒有研究紀錄。</p>'}</div>`; },
      coll: () => { const F = (window.G2Sched && window.G2Sched.FIELD) || [];
        return `<div class="evlist">${F.map(f => { const c = S.collections[f.coll]; return `<div class="ev"><span>${c ? f.collName : '？？？'}${c && c.practice ? ' <span class="tag">練習</span>' : ''}${c && c.stub ? ' <span class="tag tmp">暫代</span>' : ''}</span><em>${c ? `第 ${c.day} 日` : '未取得'}</em></div>`; }).join('')}</div><p class="tmpnote">外勤收藏與案件證據、工具卡分開計算；尚未開放的收藏不列入。</p>`; },
      gloss: () => { const G = window.G2Gloss; if (!G) return ''; const h = G.html(S); G.markSeen(S); save(); const bd = $('#b-note .nb-new'); if (bd) bd.remove(); return h; },   // R3.1 F5
      dex: () => `<div class="dex">${TOOLS.map(t => CARD.thumb(S, t)).join('')}</div><p class="tmpnote" style="text-align:center">點選已取得的工具，查看完整收藏卡。工具卡與十二項收藏分開計算。</p>`,
    }[tab]();
    const note = tab === 'goal' || tab === 'ev' ? `<label class="nb-note"><span>我的筆記（只給自己看，不會改變證據或判定）</span><textarea id="nb-note" rows="3" maxlength="2000" placeholder="記下推理、疑點或想再確認的地方……">${esc((S.notes && S.notes.text) || '')}</textarea></label>` : '';
    modal(`<h2>黃昏手帖</h2><div class="tabs" role="tablist">${[['goal', '案件'], ['ev', '證據'], ['people', '人物'], ['research', '研究'], ['coll', '收藏'], ['dex', '工具'], ['gloss', '名詞']].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${tab === k}">${n}</button>`).join('')}</div>${body}${note}`, () => {
      const nt = $('#nb-note'); if (nt) { let tm; nt.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { S.notes = Object.assign({}, S.notes, { text: nt.value.slice(0, 2000), at: new Date().toISOString() }); save(); }, 400); }; }
      document.querySelectorAll('[data-mark]').forEach(b => b.onclick = () => { const k = b.dataset.mark, m = Object.assign({}, S.notes && S.notes.marks); if (m[k]) delete m[k]; else m[k] = true; S.notes = Object.assign({}, S.notes, { marks: m }); save(); openNotebook('ev'); });
      document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sfx('card'); openNotebook(b.dataset.tab); });
      document.querySelectorAll('[data-card]').forEach(b => b.onclick = () => openCard(b.dataset.card));
      if (tab === 'gloss') { const n = document.querySelector('#modal .gl-new'); if (n) n.closest('.gl-it').scrollIntoView({ block: 'nearest' }); }   // F5：新名詞在下方時捲到第一個
      if (tab === 'goal' && S.day === 4 && S.d4) D4.bindGoal();
      if (tab === 'goal' && dayMod(S.day)) dayMod(S.day).bindGoal();
    }, refresh);
  }
  function openCard(id) {
    modal(`<h2>工具圖鑑</h2><div class="cardview">${CARD.html(S, T(id))}</div><div class="row" style="display:flex;justify-content:center"><button type="button" id="b-back">回到圖鑑</button></div>`, () => {
      CARD.bind($('#modal')); $('#b-back').onclick = () => openNotebook('dex');
    });
  }
  let onModalClose = null;
  function modal(html, bind, onClose) { const m = $('#modal'); m.hidden = false; m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><button type="button" class="x op-x" id="m-x" aria-label="關閉">×</button>${html}</div>`; onModalClose = onClose || null; $('#m-x').onclick = closeModal; bind && bind(); }
  // N10：Esc 關閉一般彈窗（對話進行中、或上層還有檢視器／對話紀錄時不關，交給上層）
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented) return; const m = $('#modal'); if (!m || m.hidden) return;
    if ((window.G2Vn && G2Vn.busy()) || document.querySelector('.ov-layer, #comic, .vn-log:not([hidden])')) return;
    e.preventDefault(); closeModal();
  });
  function closeModal() { const m = $('#modal'); if (m.hidden) return; m.hidden = true; m.innerHTML = ''; const f = onModalClose; onModalClose = null; f && f(); }

  // ---------- 每日結算（共用演出 js/settle.js；內容由各日提供，未實作的日子用暫代內容） ----------
  function rSettle() {
    const d = S.day, D = GS.DAYS[d], R = GS.settlement(S, d);
    const data = (d === 4 && D4 && D4.settleData(R.firstUsed, R.newTools)) || (dayMod(d) && dayMod(d).settleData(R.firstUsed, R.newTools)) || {
      talk: [], clue: null, seal: null, firstUsed: R.firstUsed, newTools: R.newTools,
      news: { head: `${D.label}・${D.title}`, body: '<span class="tag tmp">暫代</span> 晚報內文草稿待撰寫（劇情由製作人定稿）。' },
      letter: d !== 4 ? LETTER[d] || null : null, hook: [] };
    data.field = SC.today(S, d);   // R2.3 外勤收穫回顧
    if (d >= 1 && d <= 4 && window.G2Research) data.research = window.G2Research.summary(S, d);   // V0.3.3「今日真實發現」
    window.G2Settle.play({ app, S, day: d, data, cards: CARD, tools: TOOLS, save,
      nextLabel: d < 6 ? `前往${GS.DAYS[d + 1].label}` : '回到事務所',
      onRedo: () => { D4.reopen(); go('office'); },
      onNext: () => d < 6 ? chapter(d + 1, () => { enterDay(d + 1); go('office'); }) : go('office') });
  }

  // ---------- 開發者面板（獨立測試存檔；測試成果標 test） ----------
  function devPanel() {
    const p = document.createElement('div'); p.className = 'dev' + (innerWidth < 600 ? ' min' : ''); p.innerHTML = `<b>開發者（測試存檔 ${ST.DEV_KEY}）</b> <button id="d-min">收合</button><div class="body">
      <button id="d-ev">注入本日測試成果</button><button id="d-use">本日工具標記首次使用</button><button id="d-pairs">改變配對輸入</button><button id="d-re">自動重算</button><button id="d-cf">確認待確認</button>
      <br>跳到：${GS.DAYS.map(D => `<button data-jump="${D.id}">${D.label}</button>`).join('')}
      <br>第四日：情境 <select id="d4-sc">${Object.entries(window.CASE.scenarios).filter(([k]) => k !== 'practice').map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select>
      ${['office', 'maproom', 'desk', 'light', 'reason'].map(k => `<button data-d4="${k}">${k}</button>`).join('')}<button id="d4-fix">邊界設為真實值</button>
      <details style="display:inline-block;margin-left:4px"><summary>序章、一日</summary>${['look', 'name', 'crs', 'closed'].map(k => `<button data-d1="${k}">${k}</button>`).join('')}</details>
      <details style="display:inline-block;margin-left:4px"><summary>二、三日</summary>${['sketch', 'reg', 'pins', 'transit', 'rail', 'net', 'closed'].map(k => `<button data-kd="${k}">${k}</button>`).join('')}</details>
      <br>排行程：<button id="d-mode" title="切換 A（每天 1 格）／C+，會重新載入">外勤格 ${SCHED_MODE}</button><button id="d-closed">模擬結案</button>
      <br><button id="d-reset">重設測試存檔</button></div>`;
    document.body.appendChild(p);
    const act = (id, fn) => p.querySelector(id).onclick = () => { fn(); save(); render(); };
    p.querySelector('#d-min').onclick = () => p.classList.toggle('min');
    act('#d-ev', () => EV.ORDER.filter(k => EV.NODES[k].day <= Math.max(S.day, 1) || S.day === 6).forEach(k => { if (!S.evidence.results[k] || S.evidence.results[k].stub) EV.put(S, k, { result: { card: { rows: [['測試數值', String(S.evidence.inputs.in_pairs)]] } }, conclusion: { test: k }, test: true }); }));
    act('#d-use', () => { (GS.DAYS[S.day].need || []).forEach(k => GS.unlockTool(S, k, S.day)); GS.TOOL_IDS.forEach(k => { if (S.tools[k].got) GS.markFirstUse(S, k, S.day); }); });   // R3.1：本日要拾取的工具視同已取得
    act('#d-pairs', () => EV.bump(S, 'in_pairs'));
    act('#d-re', () => { const comp = Object.fromEntries(EV.ORDER.map(k => [k, s => ({ result: { card: { rows: [['測試數值', String(s.evidence.inputs.in_pairs)]] } }, conclusion: { test: k } })])); const r = EV.autoRecompute(S, comp); toast(`重算 ${r.recomputed.length}、待確認 ${r.needConfirm.length}、未處理 ${r.pending.length}`); });
    act('#d-cf', () => EV.ORDER.forEach(k => EV.confirm(S, k)));
    p.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => { const d = +b.dataset.jump; window.G2Vn.cancel(); chapter(d, () => { showTitle = false; for (let i = 0; i <= d; i++) { enterDay(i); if (i < d) finishDay(i); } save(); render(); }); });
    const sc = p.querySelector('#d4-sc'); if (S.d4) sc.value = S.d4.sc;
    sc.onchange = () => { if (S.day !== 4 || !S.d4) return toast('先跳到第四日'); const r = D4.dev.setScenario(sc.value); toast(`情境改變：重算 ${r.recomputed.length}、待確認 ${r.needConfirm.length}、未處理 ${r.pending.length}`); render(); };
    p.querySelectorAll('[data-d4]').forEach(b => b.onclick = () => { if (S.day !== 4) return toast('先跳到第四日'); D4.dev.fill(b.dataset.d4); save(); render(); });
    act('#d4-fix', () => { if (S.d4) D4.dev.fixCut(); });
    p.querySelectorAll('[data-d1]').forEach(b => b.onclick = () => { if (!D1.handles(S.day)) return toast('先跳到序章或第一日'); D1.dev.fill(b.dataset.d1); save(); render(); });
    p.querySelectorAll('[data-kd]').forEach(b => b.onclick = () => { if (!KD.handles(S.day)) return toast('先跳到第二或第三日'); KD.dev.fill(b.dataset.kd); save(); render(); });
    p.querySelector('#d-mode').onclick = () => { localStorage.setItem('dalin2-dev-schedmode', SCHED_MODE === 'A' ? 'C+' : 'A'); location.reload(); };
    act('#d-closed', () => { S.milestones.caseClosed = { at: new Date().toISOString(), test: true }; toast('測試存檔：已模擬正式結案，自由補查開放（終章頁）'); });
    act('#d-reset', () => { S = GS.blank(); enterDay(0); showTitle = false; });
  }

  window.G2Vn.useStore({ get S() { return S; }, save });   // R3.1：已讀快轉記在存檔 flags.vnRead
  SC.init({ get S() { return S; }, save, toast, render, coreDone, coreLabel: d => GS.DAYS[d].title, dayLabel: d => GS.DAYS[d].label, endDay: askEnd, devMode: DEV, mode: SCHED_MODE, place: setPlace });
  if (KD) KD.init({ get S() { return S; }, save, toast, modal, closeModal, openNotebook, LETTER, place: setPlace, toolbarCue, finish: askEnd, openSched: () => SC.open(), askEnd });
  if (D1) D1.init({ get S() { return S; }, save, toast, modal, closeModal, openNotebook, LETTER, place: setPlace, toolbarCue, finish: askEnd, openSched: () => SC.open(), askEnd, opening });
  if (D5) D5.init({ get S() { return S; }, save, toast, modal, closeModal, openNotebook, place: setPlace, toolbarCue, askEnd });
  if (FIN) FIN.init({ get S() { return S; }, save, toast, openNotebook, place: setPlace, openSched: () => SC.open(), free: () => SC.free(S), toTitle: () => { document.body.classList.remove('fin-on', 'fn-endc'); showTitle = true; render(); } });
  if (D4) D4.init({ get S() { return S; }, save, toast, modal, closeModal, openNotebook, LETTER, place: setPlace, toolbarCue, finish: askEnd, openSched: () => SC.open(), askEnd });
  window.__g2 = { get S() { return S; }, store, EV, GS, SC, render, save, openNotebook, openCard, D4, KD, D1, D5, FIN, end: askEnd };   // 給自動測試讀狀態
  render();
  if (DEV) devPanel();
})();
