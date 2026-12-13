// 黃昏事務所 2.0｜全遊戲版面：裁切與遮擋檢查（R3.1 UI 安全區規範，見 遊戲2.0_正式企劃/46_UI遮擋與安全區規範.md）
// Playwright、headless Chromium、file://、網路封鎖、?dev 跳關。不是美術驗收：只檢查「看得到、點得到」。
// 檢查（每個場景 × 每個視窗）：
//   CROP  可調查物件（熱點、拾取物、重要圖層）有 ≥15% 落在視窗外（手機直式可捲動時只看左右）
//   BLOCK 熱點中心點被 UI 蓋住（elementFromPoint 不是熱點本身）→ 點不到
//   COVER 熱點被常駐 UI（目標便箋、工具列、HUD 按鈕、返回鈕）蓋住 ≥20% 面積 → 看不清
//   TIP   名牌／提示框超出視窗，或蓋住它所屬的物件中心
// 用法（專案根目錄）：node game2/tests/layout.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
const shots = process.argv[2]; if (shots) mkdirSync(shots, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const VIEWS = [
  { n: '16x9', w: 1920, h: 1080 }, { n: '16x10', w: 1280, h: 800 }, { n: '4x3', w: 1024, h: 768 }, { n: '21x9', w: 2560, h: 1080 },
  { n: '手機直', w: 390, h: 844, m: true }, { n: '手機橫', w: 844, h: 390, m: true },
];
const W = ms => new Promise(r => setTimeout(r, ms));
const browser = await chromium.launch();
const talk = async page => { for (let i = 0; i < 120; i++) { await W(120); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await W(400);
  await page.addStyleTag({ content: '.dev{display:none!important}' }); await talk(page); };
const go = async (page, id) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); await page.locator(`#sched [data-go="${id}"]`).first().click();
  if (await page.locator('#sb-yes').count()) await page.locator('#sb-yes').click(); await page.waitForSelector('#fd'); await talk(page); };
const setRoom = (page, r) => page.evaluate(r => { const g = window.__g2; g.S.d4.room = r; g.save(); g.render(); }, r);
// 場景：名稱、怎麼到達
const SCENES = [
  { n: '標題', go: async () => {} },
  { n: '第一日事務所', go: async p => jump(p, 1) },
  { n: '第一日資料室', go: async p => { await jump(p, 1); await p.locator('#hot-door').click(); await talk(p); } },
  { n: '第二日事務所', go: async p => jump(p, 2) },
  { n: '第四日事務所', go: async p => jump(p, 4) },
  { n: '第四日地圖室', go: async p => { await jump(p, 4); await setRoom(p, 'maproom'); await talk(p); } },
  { n: '第二日暗格', go: async p => { await jump(p, 2); await p.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 2, 'D02-S02'); g.save(); g.render(); }); await go(p, 'D02-S02'); } },
  { n: '第三日文史工作室', go: async p => { await jump(p, 3); await p.evaluate(() => { const g = window.__g2, s = g.S; s.d3.lin = true; g.SC.add(s, 3, 'D03-S03'); g.save(); g.render(); }); await go(p, 'D03-S03'); } },
];
const HOT = '.room .hot, .arc-hot, .fx-spot, .sc-pick';
const ART = '.fx-chest .body, .fx-door .leaf';
const UI = '#goal-wrap .d4-goal, #goal-wrap .goal-ops, .toolbar, .hud-btns, .hud-title, .hud-hint, .d4-back, .room-dock';
const rows = []; let errs = 0;
for (const v of VIEWS) {
  const ctx = await browser.newContext(v.m ? { viewport: { width: v.w, height: v.h }, hasTouch: true, isMobile: true } : { viewport: { width: v.w, height: v.h } });
  await ctx.route(/^https?:\/\//, r => r.abort());
  for (const sc of SCENES) {
    const page = await ctx.newPage(); const ex = []; page.on('pageerror', e => ex.push(e.message));
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    try { await sc.go(page); } catch (e) { rows.push({ v: v.n, s: sc.n, k: 'SKIP', m: '到不了：' + e.message.split('\n')[0] }); await page.close(); continue; }
    await W(500); await page.mouse.move(1, 1);
    const r = await page.evaluate(({ HOT, ART, UI }) => {
      const out = [], yieldQ = [], vw = innerWidth, vh = innerHeight, scroll = document.scrollingElement.scrollHeight > vh + 4;
      const vis = e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .05 && b.width > 2 && b.height > 2; };
      const name = e => e.getAttribute('aria-label') || e.dataset.tip || e.dataset.spot || e.id || e.className;
            const inView = b => { const x = Math.max(0, Math.min(b.right, vw) - Math.max(b.left, 0)), y = scroll ? b.height : Math.max(0, Math.min(b.bottom, vh) - Math.max(b.top, 0)); return x * y / (b.width * b.height); };
      const ui = [...document.querySelectorAll(UI)].filter(vis).map(e => ({ e, b: e.getBoundingClientRect(), n: e.className.split(' ')[0] || e.id }));
      const scope = document.querySelector('#fd') || document;   // 外勤層開著時只看外勤層
      const hots = [...scope.querySelectorAll(HOT)].filter(e => vis(e) && !e.disabled);
      for (const e of [...hots, ...[...document.querySelectorAll(ART)].filter(vis)]) {
        const b = e.getBoundingClientRect(), f = inView(b);
        if (f < .85) out.push({ k: 'CROP', m: `${name(e)}：只有 ${(f * 100).toFixed(0)}% 在畫面內` });
      }
      for (const e of hots) {
        const b = e.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        if (cx >= 0 && cx < vw && cy >= 0 && cy < vh) { const t = document.elementFromPoint(cx, cy); if (t && t !== e && !e.contains(t) && !(t.closest && t.closest(HOT) === e)) {
          const u = ui.find(x => x.e.contains(t)); if (u) out.push({ k: 'BLOCK', m: `${name(e)}：中心被「${u.n}」蓋住，點不到` }); } }
        // 5×5 取樣：實際最上層是哪個 UI（考慮 z-index 與捲動）
        const cnt = {}; let tot = 0;
        for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const x = b.left + b.width * (i + .5) / 5, y = b.top + b.height * (j + .5) / 5; if (x < 0 || x >= vw || y < 0 || y >= vh) continue; tot++;
          const t = document.elementFromPoint(x, y), u = t && ui.find(q => q.e.contains(t)); if (u) cnt[u.n] = (cnt[u.n] || 0) + 1; }
        for (const [n, c] of Object.entries(cnt)) if (tot && c / tot >= .2) { out.push({ k: 'COVER', m: `${name(e)}：被「${n}」蓋住 ${(c / tot * 100).toFixed(0)}%` });
          // 找一個露出來的點，之後模擬滑鼠移過去，看 UI 有沒有讓位
          let pt = null; for (let i = 0; i < 5 && !pt; i++) for (let j = 0; j < 5 && !pt; j++) { const x = b.left + b.width * (i + .5) / 5, y = b.top + b.height * (j + .5) / 5; if (x < 0 || x >= vw || y < 0 || y >= vh) continue; const t = document.elementFromPoint(x, y); if (t && (t === e || e.contains(t))) pt = [x, y]; }
          e.dataset.lt = String(yieldQ.length); yieldQ.push({ i: yieldQ.length, pt, n: name(e), u: n }); }
      }
      // 名牌：逐一模擬懸停（room 的 .tag[data-for]；外勤 .fx-spot span；arc-hot::after 用 data-tip 估不到位置，略過）
      return { out, yieldQ, n: hots.length, ui: ui.map(u => u.n) };
    }, { HOT, ART, UI });
    // 讓位：桌機滑鼠移到露出的部分 → 蓋住它的 UI 應淡出、可點穿（YIELD 失敗算錯誤）；觸控沒有懸停，只記警告
    if (!v.m) for (const q of r.yieldQ) {
      if (!q.pt) { r.out.push({ k: 'BLOCK', m: `${q.n}：整個被「${q.u}」蓋住，滑鼠也碰不到` }); continue; }
      await page.mouse.move(q.pt[0], q.pt[1]); await W(320);
      const left = await page.evaluate(({ i, UI }) => { const e = document.querySelector(`[data-lt="${i}"]`), b = e.getBoundingClientRect(); let c = 0, t = 0;
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) { const px = b.left + b.width * (x + .5) / 5, py = b.top + b.height * (y + .5) / 5; if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) continue; t++; const el = document.elementFromPoint(px, py); if (!(el && el.closest && el.closest(UI))) c++; }
        return t ? c / t : 1; }, { i: q.i, UI });
      r.out.push(left >= .9 ? { k: 'YIELD', m: `${q.n}：滑鼠移入後「${q.u}」讓位（UI 遮蓋 ${(100 - left * 100).toFixed(0)}%）` } : { k: 'NOYIELD', m: `${q.n}：滑鼠移入後仍有 ${(100 - left * 100).toFixed(0)}% 被 UI 蓋住` });
      await page.mouse.move(1, 1); await W(420);
    }
    // 懸停名牌：真的移過去，量名牌位置
    if (!v.m) {
      const hs = await page.locator('.room .hot[data-tag]').all();
      for (const h of hs) { const b = await h.boundingBox(); if (!b) continue; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await W(260);
        const t = await page.evaluate(() => { const t = document.querySelector('.room .tag[data-for].show'); if (!t) return null; const b = t.getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, n: t.textContent.trim() }; });
        if (t && (t.l < 0 || t.r > v.w || t.t < 0 || t.b > v.h)) r.out.push({ k: 'TIP', m: `名牌「${t.n}」超出畫面` });
        if (t && t.l < b.x + b.width / 2 && t.r > b.x + b.width / 2 && t.t < b.y + b.height / 2 && t.b > b.y + b.height / 2) r.out.push({ k: 'TIP', m: `名牌「${t.n}」蓋住物件中心` }); }
      await page.mouse.move(1, 1);
    }
    if (ex.length) r.out.push({ k: 'ERR', m: '例外：' + ex.join('；') });
    if (shots) await page.screenshot({ path: `${shots}/${sc.n}_${v.n}.png` });
    if (!r.out.length) rows.push({ v: v.n, s: sc.n, k: 'OK', m: `熱點 ${r.n}；UI：${r.ui.join('、') || '—'}` });
    for (const o of r.out) { rows.push({ v: v.n, s: sc.n, ...o }); if (!['COVER', 'TIP', 'YIELD'].includes(o.k)) errs++; }
    await page.close();
  }
  await ctx.close();
}
await browser.close();
const md = ['| 視窗 | 場景 | 結果 | 說明 |', '|---|---|---|---|', ...rows.map(r => `| ${r.v} | ${r.s} | ${r.k} | ${r.m} |`)].join('\n');
if (shots) writeFileSync(`${shots}/layout-report.md`, md);
console.log(md);
const c = k => rows.filter(r => r.k === k).length;
console.log(`\nCROP ${c('CROP')}、BLOCK ${c('BLOCK')}、COVER ${c('COVER')}（警告）、TIP ${c('TIP')}（警告）、ERR ${c('ERR')}、SKIP ${c('SKIP')}`);
process.exit(errs || c('SKIP') ? 1 : 0);
