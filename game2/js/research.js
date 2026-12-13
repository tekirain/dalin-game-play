/* 黃昏事務所 2.0｜R- 真實地方調查的研究紀錄（GDD V0.3.3；格式 2026-12-08 製作人確認）
   S.research = { v:1, tasks: { [任務 ID]: { day, mode, status, src, obs, geom, verify, judge, at } } }
   - 與 K- 證據（E01–E17）分開保存；這裡的任何內容都不寫入、不影響案件證據與結案。
   - mode：real 真實圖資｜practice 練習圖｜pending 待補；status：open｜done｜pending
   - verify：confirmed 位置已確認｜observe 觀察・待考證｜practice 練習；judge：ok｜observe｜null
   - geom：WGS84、小數 6 位；線最多 20 個頂點。練習成果不進研究圖。 */
(function (root) {
  'use strict';
  const TASKS = {
    'R-D1-01': { day: 1, name: '屬性查詢：糖廠點位的設立年與文獻' },
    'R-D1-02': { day: 1, name: '座標轉換：兩張座標卡（WGS84↔TWD97）' },
    'R-D2-01': { day: 2, name: '今昔比對：1921 堡圖與現代影像' },
    'R-D2-02': { day: 2, name: '照片定位：照片裡的大林車站' },
    'R-D3-01': { day: 3, name: '1921 堡圖上的鐵道（練習數化）' },
    'R-D3-02': { day: 3, name: '量測：車站到糖廠' },
    'R-D4-01': { day: 4, name: '1966 年影像上的糖廠廠區' },
    'R-D4-02': { day: 4, name: '1966 年的車站位置（觀察）' },
    'R-D4-03': { day: 4, name: '糖廠一帶的今昔變化' },
  };
  const MODES = ['real', 'practice', 'pending'], STATUS = ['open', 'done', 'pending'], VERIFY = ['confirmed', 'observe', 'practice'], JUDGE = ['ok', 'observe', null];
  const blank = () => ({ v: 1, tasks: {} });
  const r6 = v => Math.round(v * 1e6) / 1e6;
  function cleanGeom(g) {
    if (!g || typeof g !== 'object') return null;
    if (g.type === 'Point' && Array.isArray(g.coordinates)) return { type: 'Point', coordinates: g.coordinates.slice(0, 2).map(r6) };
    if (g.type === 'LineString' && Array.isArray(g.coordinates)) return { type: 'LineString', coordinates: g.coordinates.slice(0, 20).map(p => p.slice(0, 2).map(r6)) };
    return null;
  }
  function cleanRec(id, r) {
    if (!TASKS[id] || !r || typeof r !== 'object') return null;
    return { day: TASKS[id].day, mode: MODES.includes(r.mode) ? r.mode : 'pending', status: STATUS.includes(r.status) ? r.status : 'open',
      src: Array.isArray(r.src) ? r.src.slice(0, 8).map(String) : [], obs: String(r.obs == null ? '' : r.obs).slice(0, 200),
      geom: cleanGeom(r.geom), verify: VERIFY.includes(r.verify) ? r.verify : 'observe', judge: JUDGE.includes(r.judge) ? r.judge : null, at: typeof r.at === 'string' ? r.at : null };
  }
  /** 讀檔補齊（選填欄位、向後相容、不升版）：舊存檔沒有 research → 空白；不認得的任務 ID 不保留 */
  function normalize(raw) {
    const out = blank(); if (!raw || typeof raw !== 'object' || raw.v !== 1 || !raw.tasks) return out;
    Object.keys(raw.tasks).forEach(id => { const r = cleanRec(id, raw.tasks[id]); if (r) out.tasks[id] = r; });
    return out;
  }
  const ensure = s => { if (!s.research || s.research.v !== 1 || !s.research.tasks) s.research = blank(); return s.research; };
  const get = (s, id) => ensure(s).tasks[id] || null;
  function put(s, id, rec) {
    if (!TASKS[id]) throw new Error('沒有這個研究任務：' + id);
    const r = cleanRec(id, Object.assign({}, get(s, id), rec, { at: new Date().toISOString() }));
    ensure(s).tasks[id] = r; return r;
  }
  const done = (s, id) => { const r = get(s, id); return !!(r && r.status === 'done'); };
  /** 當日結束：沒完成的 R- 任務記為「待補」（不阻擋主線；之後仍可回來補做） */
  function closeDay(s, day) {
    Object.keys(TASKS).filter(id => TASKS[id].day === day && !done(s, id)).forEach(id => {
      const r = get(s, id); put(s, id, { mode: r && r.mode === 'practice' ? 'practice' : 'pending', status: 'pending', verify: r ? r.verify : 'observe', judge: null });
    });
  }
  /** 標籤：真實圖資・相符／觀察・待考證／練習／尚未調查（N9：不假裝已完成；選做，可之後補做） */
  function label(r) {
    if (!r || r.status !== 'done') return { k: 'pending', t: '尚未調查' };
    if (r.mode === 'practice' || r.verify === 'practice') return { k: 'practice', t: '練習' };
    if (r.judge === 'ok' && r.verify === 'confirmed') return { k: 'real', t: '真實圖資・相符' };
    return { k: 'obs', t: '觀察・待考證' };
  }
  /** 晚報「今日真實發現」：該日所有 R- 任務 */
  function summary(s, day) {
    return Object.keys(TASKS).filter(id => TASKS[id].day === day).map(id => { const r = get(s, id); return { id, name: TASKS[id].name, label: label(r), obs: r && r.status === 'done' ? r.obs : '' }; });
  }
  root.G2Research = { TASKS, blank, normalize, ensure, get, put, done, closeDay, label, summary };
})(typeof window !== 'undefined' ? window : globalThis);
