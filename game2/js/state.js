/* 黃昏事務所 2.0｜遊戲狀態、日程與工具解鎖（不碰畫面）
   存檔內容（2026-12-05 核准，最小必要）：day、scene、flags、tools、evidence、closure、collections、milestones；R2.3 加選填 sched（排行程）；V0.3.3 加選填 research（R- 研究紀錄，js/research.js）。
   - tools：取得與首次成功使用，永久保存，不受證據過期影響。
   - closure：只保留最新一次；source = closed（玩家結案）／rebuilt（依現況重建，沒有結案時間）。
   - 收藏卡成果不另存，直接讀 evidence／closure。 */
(function (root) {
  'use strict';
  const EV = root.G2Evidence;
  const TOOL_IDS = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08', 'T09'];
  // GDD V0.3 各日標題；工具解鎖時機依 GDD 第 10 節（start＝當日開始、end＝當日結算）。V0.3.4（R3.1 D03）：描圖筆 T05 延到第三日。
  // R3.1 D02：T04～T08 改為玩家主動取得（js/scene.js：第二日調查桌拾取 T04；第三日調查桌拾取 T05、交通路網抽屜 T06、小蘭交付 T07；第四日航照影像抽屜 T08）。
  // need＝當日必要工具：結算時仍沒取得就保底補發（避免卡關；正常流程中核心證據本身就需要這些工具）。序章～第一日尚未實作，T01～T03 仍自動發放；T09 維持第四日結算交付。
  const DAYS = [
    { id: 0, label: '序章', title: '一封沒有寄出的信', start: [], end: [], need: ['T01'] },   // R3.1 階段 3：T01 事務所桌上拾取
    { id: 1, label: '第一日', title: '神祕檔案室', start: [], end: [], need: ['T02'] },   // T02 資料室閱讀桌抽屜
    { id: 2, label: '第二日', title: '失真的世界', start: [], end: [], need: ['T03', 'T04'] },   // T03 地圖室「歷史地圖」抽屜（V0.3.4 第 5 節）
    { id: 3, label: '第三日', title: '記錯的鐵道', start: [], end: [], need: ['T05', 'T06', 'T07'] },
    { id: 4, label: '第四日', title: '被時間掩埋的地方', start: [], end: ['T09'], need: ['T08'] },
    { id: 5, label: '第五日', title: '記憶真正的意義', start: [], end: [] },
    { id: 6, label: '終章', title: '三張透明底片', start: [], end: [] },
  ];
  const tool0 = () => ({ got: null, firstUse: null });
  function blank() {
    return { day: 0, scene: 'title', flags: {}, tools: Object.fromEntries(TOOL_IDS.map(k => [k, tool0()])), evidence: EV.blank(), closure: null, collections: {}, milestones: {}, daysDone: [], sched: { plan: {}, field: {} }, research: { v: 1, tasks: {} } };
  }
  // R3.1 選填 notes：{ text, marks{E..:true}, at } 玩家個人筆記與重點標記（只供閱讀，不參與證據判定）
  /** 讀檔補齊：舊存檔缺的選填欄位補預設（向後相容、不升版）；正式存檔排除測試資料 */
  function normalize(raw, opts = {}) {
    const b = blank(), s = Object.assign(b, raw || {});
    s.flags = Object.assign({}, raw && raw.flags); s.collections = Object.assign({}, raw && raw.collections); s.milestones = Object.assign({}, raw && raw.milestones);
    s.tools = Object.fromEntries(TOOL_IDS.map(k => [k, Object.assign(tool0(), raw && raw.tools && raw.tools[k])]));
    const ev = EV.blank(), re = (raw && raw.evidence) || {};
    s.evidence = { inputs: Object.assign(ev.inputs, re.inputs), results: Object.assign({}, re.results) };
    if (!opts.allowTest) {
      for (const k of Object.keys(s.evidence.results)) if (s.evidence.results[k] && s.evidence.results[k].test) delete s.evidence.results[k];
      if (s.closure && s.closure.test) s.closure = null;
      if (s.milestones.caseClosed && s.milestones.caseClosed.test) delete s.milestones.caseClosed;
    }
    if (!Array.isArray(s.daysDone)) s.daysDone = [];
    if (s.closure === undefined) s.closure = null;
    // R2.3 排行程（選填、向後相容、不升版）：plan＝每日行程順序（含 'core'），field＝已進入的外勤 { day, at, done, free }
    const rs = (raw && raw.sched) || {};
    s.sched = { plan: Object.assign({}, rs.plan), field: Object.assign({}, rs.field) };
    // V0.3.3 研究紀錄（選填、向後相容、不升版；格式 2026-12-08 確認）：與 K- 證據分開
    s.research = root.G2Research ? root.G2Research.normalize(raw && raw.research) : ((raw && raw.research && raw.research.v === 1) ? raw.research : { v: 1, tasks: {} });
    return s;
  }
  function unlockTool(s, id, day) { if (!s.tools[id].got) s.tools[id].got = { day, at: new Date().toISOString() }; }
  function markFirstUse(s, id, day) { if (!s.tools[id].firstUse) s.tools[id].firstUse = { day, at: new Date().toISOString() }; }
  function startDay(s, day) { s.day = day; s.scene = 'office'; DAYS[day].start.forEach(t => unlockTool(s, t, day)); }
  function endDay(s, day) { DAYS[day].end.concat(DAYS[day].need || []).forEach(t => unlockTool(s, t, day)); if (!s.daysDone.includes(day)) s.daysDone.push(day); }
  /** 結算用：當日新取得、當日首次使用 */
  function settlement(s, day) {
    return { newTools: TOOL_IDS.filter(k => s.tools[k].got && s.tools[k].got.day === day), firstUsed: TOOL_IDS.filter(k => s.tools[k].firstUse && s.tools[k].firstUse.day === day) };
  }
  /** 結案快照：只留最新一次，綁定當時的 E13 版本 */
  function setClosure(s, snap, source, opts = {}) {
    const r = s.evidence.results.E13;
    s.closure = Object.assign({}, snap, { source: source === 'rebuilt' ? 'rebuilt' : 'closed', ev: { E13: r ? r.ver : 0 }, test: !!opts.test });
    if (s.closure.source === 'closed') s.closure.at = new Date().toISOString(); else delete s.closure.at;
    return s.closure;
  }
  root.G2State = { TOOL_IDS, DAYS, blank, normalize, unlockTool, markFirstUse, startDay, endDay, settlement, setClosure };
})(typeof window !== 'undefined' ? window : globalThis);
