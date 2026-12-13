/* 黃昏事務所 2.0｜第四日關卡邏輯（不碰畫面，可在 Node 測試）。
   改寫自 prototypes/experience/logic.js（原型已驗收）；運算全部交給 js/gis/gislib.js 與 js/gis/casedata.js（虛構案件圖，雙胞胎地塊，GDD V0.3.1 §2）。
   和原型的差異：
   1. 候選地點不寫死：由第三日的證據（E08 雙環域 ∩ E09 年代路網）傳入 cands；判定、理由、矩陣都依 cands 逐一計算。
   2. 「找不同」（時空透視鏡）：點到的位置由兩期幾何實際判斷有沒有改變。
   3. 判定門檻沿用原型：建物→空地 ÷ 早期建物「超過三分之二」（恰好 2/3 不算）；製作人試玩後再確認（待定）。 */
(function (root) {
  'use strict';
  const G = root.GIS, C = root.CASE;
  const CUT_ERR = 8;              // 後期底片上「之前有人描的」邊界，比影像真實邊界偏 8 m（原型同值）
  const SNAP = 2;                 // 描圖筆只吸附到影像上真的有的邊界
  const TRACE_ZONE = 'A';         // 案件資料：哪一區的後期描圖描歪了（只是練習素材，與答案無關；任何情境都可能符合或不符合）
  const NUM = C.letter.num, DEN = C.letter.den, FROM = C.letter.convFrom, TO = C.letter.convTo;
  const aOf = (sc, z) => 60 - C.scenarios[sc][z] / 100;
  const truthCut = sc => aOf(sc, TRACE_ZONE);
  const startCut = sc => truthCut(sc) + CUT_ERR;
  const cutRange = sc => [1, truthCut(sc) + 59];
  const imageEdges = sc => { const a = truthCut(sc); return [a, a + 60, 90].filter(x => x > 0 && x < 100); };
  function snapCut(sc, x) { const e = imageEdges(sc).find(v => Math.abs(v - x) <= SNAP); return e != null ? e : Math.round(x * 2) / 2; }
  const hasZone = z => !!C.zones[z];

  /** 兩期圖層。ed = { cut, cls }：TRACE_ZONE 的後期圖層由玩家的判讀與描圖組成，其餘候選區直接用案件圖層 */
  function layers(sc, ed, cands) {
    const d = C.scenarioData(sc), out = {};
    for (const z of cands) {
      if (!hasZone(z)) throw new Error(`案件資料沒有候選 ${z} 的兩期圖層`);
      if (z !== TRACE_ZONE) { out[z] = { zone: d[z].zone, early: d[z].early, late: d[z].late, truth: d[z].truthLate }; continue; }
      const o = C.zones[z].origin, a = truthCut(sc);
      const R = (x0, x1) => [[o[0] + x0, o[1]], [o[0] + x1, o[1]], [o[0] + x1, o[1] + 100], [o[0] + x0, o[1] + 100]];
      const late = [{ id: z + '-L1', cls: '建物', poly: R(0, ed.cut) }, { id: z + '-L2', cls: ed.cls || '未判讀', poly: R(ed.cut, a + 60), ask: true },
        { id: z + '-L3', cls: '建物', poly: R(a + 60, 90) }, { id: z + '-L4', cls: '其他', poly: R(90, 100) }].filter(f => f.poly[1][0] - f.poly[0][0] > 1e-9);
      out[z] = { zone: d[z].zone, early: d[z].early, late, truth: d[z].truthLate };
    }
    return out;
  }
  function checkCut(sc, cut) {
    const [lo, hi] = cutRange(sc);
    if (!(cut >= lo && cut <= hi)) return { ok: false, why: '這樣描，旁邊的地塊會被壓扁或交錯。這種形狀目前不支援，請把線放回兩塊地之間。' };
    const L = layers(sc, { cut, cls: '空地' }, [TRACE_ZONE])[TRACE_ZONE].late; for (const f of L) { const v = G.validatePolygon(f.poly); if (!v.ok) return { ok: false, why: `${f.id}：${v.why}` }; }
    return { ok: true };
  }
  /** 統計帳：用案件的正確兩期圖層算各類總量（玩家描圖前就看得到） */
  function ledger(sc, cands) {
    const L = layers(sc, { cut: truthCut(sc), cls: '空地' }, cands), out = {};
    cands.forEach(z => { const ov = G.overlay(L[z].zone, L[z].early, L[z].truth, C.CLASSES); out[z] = { area: G.area(L[z].zone), early: ov.earlyArea, late: ov.lateArea }; });
    return out;
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  /** 總量是否完全相同（總量陷阱是否成立；由資料算，不寫死） */
  const near = (a, b) => C.CLASSES.every(c => Math.abs((a[c] || 0) - (b[c] || 0)) < 1e-6);
  function totalsEqual(led, cands) { const z0 = led[cands[0]]; return cands.every(z => near(led[z].early, z0.early) && near(led[z].late, z0.late)); }

  // ---------- 時空透視鏡：找不同 ----------
  function inPoly(p, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  const clsAt = (layer, p) => { const f = layer.find(t => inPoly(p, t.poly)); return f ? f.cls : null; };
  /** 某點（世界座標）在兩期影像上是否不同；回傳 { changed, from, to, key } */
  function spotAt(sc, z, p) {
    const d = C.scenarioData(sc)[z], from = clsAt(d.early, p), to = clsAt(d.truthLate, p);
    return { changed: !!from && !!to && from !== to, from, to, key: from && to ? `${from}→${to}` : null };
  }
  /** 這一區影像上共有幾種「變化」（找不同的目標數，由幾何算） */
  function changeKinds(sc, z) { const d = C.scenarioData(sc)[z], ov = G.overlay(d.zone, d.early, d.truthLate, C.CLASSES); return [...new Set(ov.cells.filter(c => c.from !== c.to && c.area > 1e-6).map(c => `${c.from}→${c.to}`))]; }

  /** 燈箱：兩期相交（實際多邊形運算）；每個候選區的比例與判定 */
  function analyze(sc, ed, cands) {
    if (!ed.cls) return { ok: false, why: '還有一塊地沒判讀（「？」）。燈箱不知道它後來是什麼，沒辦法比較。' };
    const L = layers(sc, ed, cands), zones = {};
    for (const z of cands) {
      const ov = G.overlay(L[z].zone, L[z].early, L[z].late, C.CLASSES);
      if (!ov.ok) return { ok: false, why: `${z} 地的描圖有問題：${ov.errors.join('；')}` };
      const t = G.conversionTest(ov, FROM, TO, NUM, DEN);
      if (!t.decided) return { ok: false, why: `${z} 地沒辦法比較：${t.why}` };
      zones[z] = { ratio: t.ratio, conv: t.converted, base: t.base, pass: t.pass, equal: t.equal,
        reveal: ov.cells.filter(c => c.from === FROM && c.to === TO).flatMap(c => c.pcs), other: ov.cells.filter(c => c.from !== c.to && !(c.from === FROM && c.to === TO)).flatMap(c => c.pcs),
        matrix: ov.matrix, total: ov.total, lateArea: ov.lateArea, earlyArea: ov.earlyArea };
    }
    const match = cands.filter(z => zones[z].pass);
    const verdict = match.length === 1 ? 'unique' : match.length === 0 ? 'neither' : 'both';
    return { ok: true, cands: cands.slice(), zones, match, verdict, answer: verdict === 'unique' ? match[0] : verdict };
  }
  const REASONS = {
    total: () => '兩地各類土地的總面積一模一樣',
    ratio: z => `${z} 地原本的建物用地，超過三分之二變成了空地`,
    center: z => `${z} 地中心點後來是空地`,
    talk: () => '黃阿姨說棚子那一片幾乎全拆了',
    bothOver: () => '兩地都超過三分之二，紀錄分不出是哪一處',
    noneOver: () => '兩地都沒有超過三分之二（剛好三分之二也不算）',
  };
  /** 推理：玩家選的地點＋理由，是否被證據支持 */
  function judge(an, place, reason) {
    if (!an || !an.ok) return { ok: false, tier: 'data', say: '燈箱還沒有結果，先把兩張底片疊起來點燈。' };
    const want = an.answer;
    if (place !== want) {
      if (want === 'neither') return { ok: false, tier: 'place', say: '再看看量尺：有哪一邊超過那條三分之二的線嗎？' };
      if (want === 'both') return { ok: false, tier: 'place', say: '量尺都過線了耶……紀錄真的只指得出一處嗎？' };
      if (place === 'both' || place === 'neither') return { ok: false, tier: 'place', say: '量尺上，有一邊過線、一邊沒過線喔。' };
      return { ok: false, tier: 'place', say: `${place} 地的量尺，有超過三分之二那條線嗎？` };
    }
    const good = want === 'both' ? 'bothOver' : want === 'neither' ? 'noneOver' : 'ratio';
    if (reason === good) return { ok: true };
    const say = { total: '總面積兩邊一樣，正是它沒辦法分出兩地呀。', center: '兩地的中心點後來都是空地喔，這分不出來。', talk: '黃阿姨的話是線索，但「超過三分之二」要靠量出來的比例。' }[reason] || '這個理由和地點對不上。';
    return { ok: false, tier: 'reason', say };
  }
  /** R2.1 推理板：玩家選結論，再從手上的證據釘選「支持結論」的卡片。
     必要：判斷標準（拆除紀錄 rec）＋量出來的結果（燈箱量尺 light）。
     不能分出地點的卡（總量 total、現況 now）若被當成支持證據，會被小蘭指出；黃阿姨的回憶、透視鏡觀察可作補充。
     地點仍依 analyze 的實際運算判定（不寫死 A／B）；通過時回傳對應的理由代碼，供結案快照沿用。 */
  const BOARD_WEAK = { total: '總量兩邊一模一樣——它正好分不出兩地，不能拿來支持結論。', now: '兩處現在都是空地，這張卡分不出是哪一處。' };
  function judgeBoard(an, place, pins) {
    const P = new Set(pins || []);
    if (!an || !an.ok) return { ok: false, tier: 'data', say: '燈箱還沒有結果，先把兩張底片疊起來點燈。' };
    if (!place) return { ok: false, tier: 'place', say: '先選結論：哪一處符合紀錄？' };
    const weak = Object.keys(BOARD_WEAK).find(k => P.has(k)); if (weak) return { ok: false, tier: 'pin', say: BOARD_WEAK[weak] };
    if (!P.has('rec')) return { ok: false, tier: 'pin', say: '要先說清楚「判斷的標準」是什麼：紀錄寫的那個條件，釘上來了嗎？' };
    if (!P.has('light')) return { ok: false, tier: 'pin', say: '標準有了，還要有「量出來的結果」，才知道哪一邊符合。' };
    const good = an.answer === 'both' ? 'bothOver' : an.answer === 'neither' ? 'noneOver' : 'ratio';
    const r = judge(an, place, good); return r.ok ? { ok: true, reason: good } : r;
  }
  /** 結案快照內容（setClosure 另外綁定 E13 版本） */
  function snapshot(an, ending, st) {
    const z = {}; an.cands.forEach(k => { z[k] = { ratio: an.zones[k].ratio, base: an.zones[k].base, conv: an.zones[k].conv, matrix: JSON.parse(JSON.stringify(an.zones[k].matrix)) }; });
    return { v: 1, day: 4, ending, place: an.answer, verdict: an.verdict, cands: an.cands.slice(), sc: st.sc, cut: st.cut, cls: st.cls, zones: z };
  }
  root.Day4 = { CUT_ERR, SNAP, TRACE_ZONE, NUM, DEN, truthCut, startCut, cutRange, imageEdges, snapCut, layers, checkCut, ledger, totalsEqual, spotAt, changeKinds, inPoly, analyze, judge, judgeBoard, REASONS, snapshot };
})(typeof window !== 'undefined' ? window : globalThis);
