/* 黃昏事務所 2.0｜尚未實作的日子（第一～三日）結束時，產生「暫代」證據，讓第四日可以從正常流程玩到。
   - 標 stub：筆記本與收藏卡顯示「暫代」；終章開箱檢查不承認暫代成果（G2Evidence.finaleReady）。
   - 候選地點不是寫死的：E08（距離圈）、E09（1966 年路網步行距離）直接用 js/gis 已驗證的運算，從虛構案件圖算出來。
   - 各日正式關卡完成後（R3 以後），玩家的實際成果會以 put() 取代暫代成果，相依版本照常傳遞。 */
(function (root) {
  'use strict';
  const EV = root.G2Evidence, G = root.GIS, C = root.CASE;
  const tmp = day => [['暫代', `第${'一二三'[day - 1]}日關卡尚未實作`]];
  const SIMPLE = { E01: 1, E02: 1, E03: 1, E04: 2, E05: 2, E07: 3 };
  function candidatesBuffer() {
    const L = C.letter, pts = C.sites.map(s => ({ id: s.id, xy: s.ref }));
    return G.bufferSelect(pts, C.station, C.railRef, L.rStation, L.rRail);
  }
  function candidatesWalk(ids) {
    const L = C.letter;
    return ids.map(id => { let r = { reachable: false, length: null }; try { r = G.shortestPath(C.network, L.year, 'S', id); } catch (e) { /* 不在路網上＝走不到 */ }
      return { id, reachable: r.reachable, length: r.length, pass: r.reachable && r.length <= L.walkMax + G.EPS }; });
  }
  const COMPUTE = {
    E06: () => { const ids = C.sites.map(s => s.id); return { result: { card: { rows: tmp(2).concat([['候選圖釘', ids.join('、')]]) }, pins: ids }, conclusion: { pins: ids } }; },
    E08: () => { const r = candidatesBuffer(), pass = r.filter(x => x.pass).map(x => x.id);
      return { result: { card: { rows: tmp(3).concat([['距離圈內', pass.join('、') || '無']]) }, detail: r }, conclusion: { pass } }; },
    E09: () => { const r = candidatesWalk(C.sites.map(s => s.id)), pass = r.filter(x => x.pass).map(x => x.id);
      return { result: { card: { rows: tmp(3).concat([['1966 年步行可達', pass.join('、') || '無']]) }, detail: r }, conclusion: { pass } }; },
  };
  /** 某日結束：為當日（尚未實作）的證據補上暫代成果；已有玩家成果的不覆蓋 */
  function fillDay(s, day) {
    const keys = EV.ORDER.filter(k => EV.NODES[k].day === day);
    for (const k of keys) {
      if (s.evidence.results[k] && !s.evidence.results[k].stub) continue;
      const out = COMPUTE[k] ? COMPUTE[k]() : { result: { card: { rows: tmp(SIMPLE[k] || day) } }, conclusion: 'stub' };
      EV.put(s, k, Object.assign(out, { stub: true }));
    }
  }
  /** 第四日的候選：E08 與 E09 都通過的地點（依證據順序，不排序、不寫死） */
  function candidates(s) {
    const r8 = s.evidence.results.E08, r9 = s.evidence.results.E09;
    if (!r8 || !r9 || !r8.conclusion || !r9.conclusion || !Array.isArray(r8.conclusion.pass) || !Array.isArray(r9.conclusion.pass)) return null;   // 測試注入的資料沒有 pass 清單
    return r8.conclusion.pass.filter(z => r9.conclusion.pass.includes(z));
  }
  root.G2Stubs = { fillDay, candidates, COMPUTE };
})(typeof window !== 'undefined' ? window : globalThis);
