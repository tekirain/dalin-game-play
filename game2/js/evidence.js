/* 黃昏事務所 2.0｜E01～E17 證據與跨日相依（不碰畫面）
   依 GDD V0.3 第 14 節證據鏈＋2026-12-05 核准的相依規則：
   1. 每份證據記錄計算當時各上游的版本；上游版本改變 → 受影響的下游「過期」（只依實際相依，不是全部清空）。
   2. 自動重算成功 → 寫入新結果、新版本與新的上游版本（不是只拿掉過期標記）。
   3. 結論不變 → 恢復有效（新的數據仍保存）；結論改變 → 該證據「待確認」，玩家確認後才有效；不重置日程。
   4. 工具取得與首次使用不在這裡管理，不受過期影響。
   相依表是 R1 框架依 GDD 整理；各日實作時依實際資料校正輸入名稱，不改變相依原則。運算邏輯不得寫死候選或答案。 */
(function (root) {
  'use strict';
  const NODES = {
    E01: { name: '文獻來源', day: 1, deps: ['in_docs'] },
    E02: { name: '圖資來源', day: 1, deps: ['in_maps'] },
    E03: { name: '座標系統與轉換', day: 1, deps: ['E02', 'in_crs'] },
    E04: { name: '記憶地圖配準', day: 2, deps: ['E02', 'E03', 'in_pairs'] },
    E05: { name: '新舊圖疊合比對', day: 2, deps: ['E04'] },
    E06: { name: '候選地點圖釘', day: 2, deps: ['E04', 'in_pins'] },
    E07: { name: '鐵道路線', day: 3, deps: ['E02', 'in_rail'] },
    E08: { name: '雙環域篩選', day: 3, deps: ['E06', 'E07', 'in_buf'] },
    E09: { name: '年代路網', day: 3, deps: ['E06', 'in_network'] },
    E10: { name: '兩期影像', day: 4, deps: ['in_image'] },
    E11: { name: '土地利用分類', day: 4, deps: ['E10', 'in_landuse'] },
    E12: { name: '疊圖相交', day: 4, deps: ['E11'] },
    E13: { name: '變遷統計與判定', day: 4, deps: ['E12', 'E08', 'E09'] },
    E14: { name: '選定圖層', day: 5, deps: ['E04', 'E13'] },
    E15: { name: '符號與樣式', day: 5, deps: ['E14', 'in_style'] },
    E16: { name: '調查地圖', day: 5, deps: ['E15'] },
    E17: { name: '推理草稿', day: 5, deps: ['E16', 'E04', 'in_draft'] },
  };
  const ORDER = Object.keys(NODES);
  const INPUTS = [...new Set(ORDER.flatMap(k => NODES[k].deps.filter(d => d.startsWith('in_'))))];
  const SEALS = { history: { name: '歷史之印', need: ['E01', 'E02', 'E03'] }, landscape: { name: '地景之印', need: ['E07', 'E08', 'E09'] }, change: { name: '變遷之印', need: ['E10', 'E11', 'E12', 'E13'], closure: true } };
  // 變遷之印另須「有效的結案快照，且推理指出唯一地點」（R2.1 製作人方向：都符合／都不符合時保留分析成果與工具紀錄，但不形成有效印記、不顯影信件）

  const blank = () => ({ inputs: Object.fromEntries(INPUTS.map(k => [k, 1])), results: {} });
  const E = s => s.evidence;
  const ver = (s, d) => d.startsWith('in_') ? E(s).inputs[d] : (E(s).results[d] ? E(s).results[d].ver : 0);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /** 狀態：未取得／過期／待確認／有效 */
  function status(s, k) {
    const r = E(s).results[k]; if (!r) return '未取得';
    for (const d of NODES[k].deps) {
      if (ver(s, d) !== r.deps[d]) return '過期';
      if (!d.startsWith('in_') && status(s, d) === '過期') return '過期';
      if (!d.startsWith('in_') && status(s, d) === '未取得') return '過期';
    }
    return same(r.conclusion, r.confirmed) ? '有效' : '待確認';
  }
  /** 玩家在關卡中完成計算：結果即為玩家確認的結論 */
  function put(s, k, { result, conclusion, test, stub }) {
    if (!NODES[k]) throw new Error('沒有這項證據：' + k);
    const prev = E(s).results[k];
    E(s).results[k] = { ver: (prev ? prev.ver : 0) + 1, deps: Object.fromEntries(NODES[k].deps.map(d => [d, ver(s, d)])),
      result: result === undefined ? null : result, conclusion: conclusion === undefined ? null : conclusion, confirmed: conclusion === undefined ? null : conclusion, at: new Date().toISOString(), test: !!test, stub: !!stub };
    return E(s).results[k];
  }
  /** 有效輸入改變（例如配對、頂點、半徑） */
  function bump(s, input) { if (!(input in E(s).inputs)) throw new Error('沒有這項輸入：' + input); E(s).inputs[input]++; }
  /** 自動重算：依相依順序處理過期證據；computers[k](s) 回傳 { result, conclusion }，失敗可擲出錯誤 */
  function autoRecompute(s, computers) {
    const rep = { recomputed: [], needConfirm: [], pending: [], failed: [] };
    for (const k of ORDER) {
      if (status(s, k) !== '過期') continue;
      const fn = computers && computers[k];
      if (!fn || NODES[k].deps.some(d => !d.startsWith('in_') && ['過期', '未取得'].includes(status(s, d)))) { rep.pending.push(k); continue; }
      let out; try { out = fn(s); } catch (e) { rep.failed.push({ k, why: e.message }); rep.pending.push(k); continue; }
      const prev = E(s).results[k];
      E(s).results[k] = { ver: prev.ver + 1, deps: Object.fromEntries(NODES[k].deps.map(d => [d, ver(s, d)])), result: out.result === undefined ? null : out.result,
        conclusion: out.conclusion === undefined ? null : out.conclusion, confirmed: prev.confirmed, at: new Date().toISOString(), test: prev.test, stub: !!prev.stub };
      rep.recomputed.push(k); if (!same(E(s).results[k].conclusion, prev.confirmed)) rep.needConfirm.push(k);
    }
    return rep;
  }
  /** 玩家重新確認改變後的結論 */
  function confirm(s, k) { const r = E(s).results[k]; if (r) r.confirmed = r.conclusion; }
  const stale = s => ORDER.filter(k => ['過期', '待確認'].includes(status(s, k)));
  const sealOk = (s, id) => SEALS[id].need.every(k => status(s, k) === '有效') && (!SEALS[id].closure || (closureStatus(s) === '有效' && s.closure.ending === 'solved'));
  /** 結案快照綁定 E13 版本 */
  function closureStatus(s) {
    const c = s.closure; if (!c) return '未取得';
    const r = E(s).results.E13; if (!r || !c.ev || c.ev.E13 !== r.ver) return '過期';
    return status(s, 'E13') === '有效' ? '有效' : '過期';
  }
  /** 終章開箱前檢查：所有必要證據與結案都有效 */
  /** 暫代成果：尚未實作的日子由案件資料自動產生，畫面標「暫代」；不能當成正式通關條件 */
  const isStub = (s, k) => !!(E(s).results[k] && E(s).results[k].stub);
  function finaleReady(s) {
    const bad = ORDER.filter(k => status(s, k) !== '有效' || isStub(s, k)); if (closureStatus(s) !== '有效' || s.closure.ending !== 'solved') bad.push('closure');
    Object.keys(SEALS).forEach(id => { if (!sealOk(s, id)) bad.push('seal:' + id); });
    return { ok: !bad.length, bad };
  }
  root.G2Evidence = { NODES, ORDER, INPUTS, SEALS, blank, status, put, bump, autoRecompute, confirm, stale, sealOk, closureStatus, finaleReady, isStub };
})(typeof window !== 'undefined' ? window : globalThis);
