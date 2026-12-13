// 黃昏事務所 2.0｜第二批物件動作截圖組（45 號 AN-06、07、15、33、34、38、41、42、43；不是驗收測試）。
// 用法（專案根目錄）：node game2/tests/shots-an2.mjs <輸出資料夾>
// 用法（專案根目錄）：node game2/tests/shots-objfx.mjs <輸出資料夾>
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/shots-objfx.mjs <輸出資料夾>'); process.exit(2); }
mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch();
// 桌機用 2 倍像素，局部圖才看得清楚動作
const W = ms => new Promise(r => setTimeout(r, ms));
const log = [];
async function open(o = {}) {
  const ctx = await browser.newContext(o.mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message));
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, o.motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await W(400); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); await talk(page); };
const go = async (page, id) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); await page.locator(`#sched [data-go="${id}"]`).first().click(); if (await page.locator('#sb-yes').count()) await page.locator('#sb-yes').click(); await page.waitForSelector('#fd'); await talk(page); };
const box = async (page, sel) => page.locator(sel).first().boundingBox();
const clip = (b, pad = 40) => ({ x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 });
// 逐格：移入後在多個時間點拍
async function frames(page, sel, name, ts, pad = 40, act) {
  const b = await box(page, sel); if (!b) { log.push(`找不到 ${sel}`); return; }
  const c = clip(b, pad); await page.mouse.move(5, 5); await W(500); await page.screenshot({ path: `${out}/${name}-0前.png`, clip: c });
  if (act) await act(b); else await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  let t0 = 0; for (const t of ts) { await W(t - t0); t0 = t; await page.screenshot({ path: `${out}/${name}-${t}ms.png`, clip: c }); }
  log.push(`${name}：${await page.evaluate(() => [...document.querySelectorAll('.ofx.on')].map(l => l.className).join(' ') || '-')}`);
}
const shut = async (ctx, errs, n) => { if (errs.length) log.push(`${n} 例外：${errs.join('；')}`); await ctx.close(); };
// 1) 事務所：舊信封口、日誌封面、工具列反光
{ const { ctx, page, errs } = await open(); await jump(page, 1); await W(400);
  await frames(page, '#hot-letter', '01a-舊信封口', [120, 260, 450], 50);
  await frames(page, '#hot-plan', '01b-日誌封面', [120, 260, 500], 50);
  const t = page.locator('.tool:not(.locked)').first(); if (await t.count()) await frames(page, '.tool:not(.locked)', '01c-工具列反光', [150, 350, 700], 30); else log.push('第一日無已取得工具');
  await page.mouse.move(5, 5); await W(500); await page.screenshot({ path: `${out}/01d-事務所全景.png` });
  // 鍵盤
  await page.locator('#hot-letter').focus(); await W(450); await page.screenshot({ path: `${out}/01e-鍵盤焦點舊信.png`, clip: clip(await box(page, '#hot-letter'), 50) });
  await page.locator('#hot-door').click(); await talk(page); await W(400);
  await frames(page, '#ar-cab', '01f-資料室檔案櫃', [150, 400], 50);
  await frames(page, '#ar-window', '01g-資料室窗光', [200, 400, 600, 800], 10);
  await frames(page, '#ar-map', '01h-桌上點位圖反光', [200, 400, 600, 800], 10);
  await shut(ctx, errs, '第一日'); }
// 2) 暗格：文具拿起、移開淡出、底板透光、布拉環
{ const { ctx, page, errs } = await open();
  await jump(page, 2); await page.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 2, 'D02-S02'); g.save(); g.render(); }); await go(page, 'D02-S02');
  await page.locator('#fd .fx-spot[data-spot="top"]').click(); await talk(page); await W(300);
  await page.locator('#fd .fx-spot[data-spot="drawer"]').click(); await W(200); await talk(page); await W(500);
  await page.screenshot({ path: `${out}/02a-暗格抽屜全景.png` });
  await frames(page, '#fd .fx-spot[data-spot="books"]', '02b-文具懸停', [150, 400], 30);
  const pic = await box(page, '#fd .fx-pic'); const pc = { x: pic.x, y: pic.y, width: pic.width, height: pic.height };
  await page.locator('#fd .fx-spot[data-spot="books"]').click(); for (const t of [80, 250, 450, 800]) { await W(t === 80 ? 80 : t - [80, 250, 450, 800][[80, 250, 450, 800].indexOf(t) - 1]); await page.screenshot({ path: `${out}/02c-移開書-${t}ms.png`, clip: pc }); }
  await talk(page); await W(300); await page.screenshot({ path: `${out}/02d-書移開後.png`, clip: pc });
  await page.locator('#fd .fx-spot[data-spot="papers"]').click(); await W(300); await talk(page); await W(300); await page.screenshot({ path: `${out}/02e-紙張也移開.png`, clip: pc });
  await page.locator('#fd .fx-spot[data-spot="tools"]').click(); await W(300); await talk(page); await W(800);
  await page.screenshot({ path: `${out}/02f-抽屜清空SC-06C.png` });
  await frames(page, '#fd .fx-spot[data-spot="board"]', '02g-底板透光', [300, 520, 900], 30, async b => page.mouse.move(b.x + b.width * .25, b.y + b.height / 2, { steps: 3 }));
  await frames(page, '#fd .fx-spot[data-spot="ring"]', '02h-布拉環', [150, 300, 600], 40);
  await shut(ctx, errs, '暗格'); }
// 3) 文史工作室：展示板照片、桌上紙張
{ const { ctx, page, errs } = await open();
  await jump(page, 3); await page.evaluate(() => { const g = window.__g2, s = g.S; s.d3.lin = true; g.SC.add(s, 3, 'D03-S03'); g.save(); g.render(); }); await go(page, 'D03-S03');
  await frames(page, '#fd .fx-spot[data-spot="board"]', '03a-展示板', [150, 300, 500, 1100], 10);
  await frames(page, '#fd .fx-spot[data-spot="desk"]', '03b-工作桌', [400], 10);
  await shut(ctx, errs, '工作室'); }
// 4) 第四日燈箱：點亮那一刻漸亮（模擬：底片直接設為已對準）
{ const { ctx, page, errs } = await open(); await jump(page, 4); await W(400);
  await page.evaluate(() => document.querySelector('[data-d4="light"]').click()); await W(500); await talk(page);
  for (const s of ['#f-early', '#f-late']) if (await page.locator(s + ':not([disabled])').count()) { await page.locator(s).click(); await W(300); await talk(page); }
  await page.evaluate(() => { const g = window.__g2; g.S.d4.lb.aligned = true; g.S.d4.lb.off = [0, 0]; g.save(); g.render(); }); await W(500); await talk(page);
  const bl = page.locator('#b-light'); log.push('燈箱按鈕：' + (await bl.count()));
  if (await bl.count()) { const b = await box(page, '.lb-frame'); const c = clip(b, 10); await page.screenshot({ path: `${out}/04a-燈箱點亮前.png`, clip: c });
    await bl.click(); for (const t of [150, 500, 1200]) { await W(t === 150 ? 150 : t === 500 ? 350 : 700); await page.screenshot({ path: `${out}/04b-燈箱漸亮-${t}ms.png`, clip: c }); }
    log.push('lb-on：' + await page.evaluate(() => !!document.querySelector('.lb-frame.lb-on'))); }
  await shut(ctx, errs, '燈箱'); }
// 5) 手機：舊信按下
{ const { ctx, page, errs } = await open({ mobile: true }); await jump(page, 1); await W(400); await page.screenshot({ path: `${out}/05-手機事務所.png` }); await shut(ctx, errs, '手機'); }
// 6) 減少動態：舊信、日誌不轉
{ const { ctx, page, errs } = await open({ motion: 'reduce' }); await jump(page, 1); await W(400);
  await frames(page, '#hot-letter', '06-減少動態舊信', [400], 50); log.push('減少動態封口 transform：' + await page.evaluate(() => getComputedStyle(document.querySelector('.dk-flap')).transform));
  await shut(ctx, errs, '減少動態'); }
await browser.close(); console.log(log.join('\n'));
