// 黃昏事務所 2.0｜遮擋探針（UR-028 §七；46 號 §7 尚未處理的兩項）
// 用法（專案根目錄）：set PROBE_OUT=報告.jsonl 後，以 node --require ./game2/tests/probe-overlap.cjs game2/tests/<套件>.mjs 執行既有套件。
// 不改既有測試：攔截 playwright 的 newContext，注入頁面探針；探針每 250 ms 檢查一次：
//   VN    小蘭對話框（#vn）開著、同時有全螢幕面板（GIS 調查台 .gd、物件檢視 .ov-layer、#modal 視窗）時，面板裡的文字／圖／canvas 被對話框蓋住 ≥30% 面積
//   CROP  面板裡的圖片或 canvas 超出視窗、面板本身又不能捲動 → 內容被裁切
// 結果逐筆寫到 PROBE_OUT（去重）。只觀察，不點擊、不改狀態。
const fs = require('fs'), pw = require('playwright');
const OUT = process.env.PROBE_OUT || 'probe-overlap.jsonl', SUITE = process.env.PROBE_SUITE || '';
const seen = new Set();
const probe = () => {
  const PANELS = ['.gd', '.ov-layer', '#modal:not([hidden])'];
  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 4 && r.height > 4 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05; };
  const area = r => Math.max(0, r.width) * Math.max(0, r.height);
  const inter = (a, b) => area({ width: Math.min(a.right, b.right) - Math.max(a.left, b.left), height: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) });
  const label = e => (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + (e.textContent ? '「' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 24) + '」' : '');
  setInterval(() => {
    if (!window.__probeReport) return;
    const panel = PANELS.map(s => document.querySelector(s)).find(vis); if (!panel) return;
    const vn = document.querySelector('#vn'), vnOn = vn && !vn.hidden && vis(vn);
    const items = [...panel.querySelectorAll('canvas,svg,img,p,li,td,th,h2,h3,h4,b,strong,figcaption,.card,.res,[class*=result],[class*=res-]')].filter(e => vis(e) && !e.closest('#vn') && !(e.tagName === 'svg' && e.closest('button')) && area(e.getBoundingClientRect()) > 400);
    const base = { panel: label(panel).slice(0, 40), w: innerWidth, h: innerHeight };
    if (vnOn) { const vr = vn.getBoundingClientRect();
      const cov = items.filter(e => { const r = e.getBoundingClientRect(); return inter(r, vr) / area(r) >= 0.3 && !items.some(p => p !== e && p.contains(e) && inter(p.getBoundingClientRect(), vr) / area(p.getBoundingClientRect()) >= 0.3); });
      // 面板可以捲動、且被蓋的內容能捲到對話框上方：視為可接受（只記錄為 VN-SCROLL）
      if (cov.length) window.__probeReport({ kind: 'VN', ...base, vn: (vn.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30), items: cov.slice(0, 5).map(label) }); }
    const sc = panel.scrollHeight > panel.clientHeight + 4 || [...panel.querySelectorAll('*')].some(e => { const cs = getComputedStyle(e); return /(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (e.scrollHeight > e.clientHeight + 4 || e.scrollWidth > e.clientWidth + 4); });
    const crop = items.filter(e => /^(IMG|CANVAS|svg)$/i.test(e.tagName)).filter(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 3 || r.bottom > innerHeight + 3 || r.left < -3 || r.top < -3; });
    if (crop.length && !sc) window.__probeReport({ kind: 'CROP', ...base, items: crop.slice(0, 4).map(label) });
  }, 250);
};
const L = pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch = async (...a) => { const b = await L(...a); const nc = b.newContext.bind(b);
  b.newContext = async (...o) => { const c = await nc(...o);
    await c.exposeBinding('__probeReport', (src, d) => { const k = d.kind + d.panel + d.w + (d.vn || '') + d.items.join(); if (seen.has(k)) return; seen.add(k); fs.appendFileSync(OUT, JSON.stringify({ suite: SUITE, url: src.page.url().replace(/^.*\/game2\//, ''), ...d }) + '\n'); });
    await c.addInitScript(probe); return c; };
  return b; };
