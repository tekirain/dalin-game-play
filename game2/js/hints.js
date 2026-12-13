/* 黃昏事務所 2.0｜小蘭的情境式提示（五日共用；預寫提示＋規則，不串接 AI）。
   各日提供規則表 rules：[{ key, when(), lv: [方向, 地點或方法, 具體操作], spot?, tool? }]，依序找出第一個符合「目前卡關原因」的規則。
   - 只有玩家主動按「問小蘭」才提示；同一個卡關原因每問一次升一級（最多三級），原因改變就從第一級開始。
   - 第二級起可短暫標出場景物件（spot：CSS 選擇器）；第三級可短暫標出工具（tool）。不會持續發亮。
   - 第三級提供具體操作，但規則文字不得直接寫出案件答案（由各日撰寫時負責，測試檢查）。 */
(function () {
  'use strict';
  const FLASH_MS = 5200;
  let timer = null;
  function flash(sel, toolbarCue, tool) {
    clearTimeout(timer);
    document.querySelectorAll('.hint-flash').forEach(e => e.classList.remove('hint-flash'));
    const list = sel ? [...document.querySelectorAll(sel)] : [];
    list.forEach(e => { void e.offsetWidth; e.classList.add('hint-flash'); });
    if (tool && toolbarCue) toolbarCue(tool);
    timer = setTimeout(() => { list.forEach(e => e.classList.remove('hint-flash')); if (tool && toolbarCue) toolbarCue(null); }, FLASH_MS);
  }
  /** 依規則選提示並升級。store：該日存檔內的 { key: 已給級數 } 物件 */
  function pick(rules, store) {
    const r = rules.find(x => x.when()); if (!r) return null;
    const n = store[r.key] = Math.min((store[r.key] || 0) + 1, 3);
    return { key: r.key, level: n, text: r.lv[n - 1] || r.lv[r.lv.length - 1], spot: n >= 2 ? r.spot : null, tool: n >= 3 ? r.tool : null };
  }
  /** 給目前狀態的提示；回傳 say() 的 Promise。opt：{ rules, store, say, save, toolbarCue, done } */
  function ask(opt) {
    // R3.1 必要工具保底：規則有 give（工具 ID）且三級都給過了，第四次問 → 小蘭直接把工具交給玩家（opt.give），不會卡關
    const r0 = opt.rules.find(x => x.when());
    if (r0 && r0.give && opt.give && (opt.store[r0.key] || 0) >= 3) return opt.give(r0.give);
    const h = pick(opt.rules, opt.store);
    if (!h) return opt.say([['alan', opt.done || '目前沒有卡住的地方！可以翻翻筆記本回顧一下。', 'Normal']]);
    opt.save && opt.save();
    const more = h.level < 3 ? '<br><small>（還想不到，可以再問我一次）</small>' : '';
    return opt.say([['alan', h.text + more, h.level === 3 ? 'Thinking' : 'Curious']], { kind: 'guide' }).then(() => flash(typeof h.spot === 'function' ? h.spot() : h.spot, opt.toolbarCue, h.tool));
  }
  /** 目前的卡關原因與級數（給畫面與測試讀） */
  function current(rules, store) { const r = rules.find(x => x.when()); return r ? { key: r.key, level: store[r.key] || 0 } : null; }
  /** R3.1 UX02：目標面板的「下一步」＝目前卡關原因的第二級（地點或方法），隨進度自動更新；不含第三級的具體操作，也不寫答案 */
  function next(rules) { const r = rules.find(x => x.when()); return r ? (r.lv[1] || r.lv[0]) : null; }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /** 目標面板的「下一步」HTML（已結案或沒有規則時為空） */
  function nextHtml(rules) { const t = next(rules); return t ? `<span class="goal-next"><b>下一步</b>${esc(t)}</span>` : ''; }
  window.G2Hints = { ask, pick, current, flash, next, nextHtml };
})();
