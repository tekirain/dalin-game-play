// 黃昏事務所 2.0｜木箱 ART-I02a／b 整合截圖組（不是驗收測試；Playwright、headless Chromium、file://、網路封鎖）。
// 用法（專案根目錄）：node game2/tests/shots-chest.mjs <輸出資料夾>
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/shots-chest.mjs <輸出資料夾>'); process.exit(2); }
mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms)); const log = []; let bad = 0;
async function open(o = {}) {
  const ctx = await browser.newContext(o.mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push('例外：' + e.message));
  page.on('requestfailed', r => { if (r.url().startsWith('file:')) errs.push('載入失敗：' + r.url()); });
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, o.motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await W(400); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); await talk(page); };
const done = async (page, errs, name) => { if (errs.length) { bad++; log.push(`${name}：${errs.join('；')}`); } };
// 1) 標題畫面（背景 OFFICE-1）
{ const { ctx, page, errs } = await open(); await W(600); await page.screenshot({ path: `${out}/01-標題.png` }); await done(page, errs, '標題'); await ctx.close(); }
// 2) 第一日事務所：全景、木箱懸停影格、凹槽（尚無印記）
{ const { ctx, page, errs } = await open(); await jump(page, 1); await W(500);
  await page.screenshot({ path: `${out}/02-第一日事務所全景.png` });
  const b = await page.locator('#hot-chest').boundingBox(); const c = { x: Math.max(0, b.x - 30), y: b.y - 50, width: b.width + 60, height: b.height + 60 };
  await page.mouse.move(5, 5); await W(400); await page.screenshot({ path: `${out}/02a-木箱-移入前.png`, clip: c });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  for (const t of [80, 200, 330, 520, 900]) { await W(t - (t === 80 ? 0 : [80, 200, 330, 520, 900][[80, 200, 330, 520, 900].indexOf(t) - 1])); await page.screenshot({ path: `${out}/02b-木箱-懸停${t}ms.png`, clip: c }); }
  await page.mouse.move(5, 5); await W(900); await page.screenshot({ path: `${out}/02c-木箱-移出後.png`, clip: c });
  const lit = await page.evaluate(() => [...document.querySelectorAll('.fx-chest .sock')].map(s => s.className).join('|'));
  log.push('第一日凹槽：' + lit);
  // 點擊木箱：特寫 BOX-01（同畫面比對造型）
  await page.locator('#hot-chest').click(); await W(900); await page.screenshot({ path: `${out}/02d-木箱特寫BOX-01.png` }); await done(page, errs, '第一日'); await ctx.close(); }
// 3) 印記：模擬取得歷史之印、地景之印（直接設定證據狀態為有效，只為拍凹槽；不經正常流程）
{ const { ctx, page, errs } = await open(); await jump(page, 4); await W(900); await talk(page); await W(300);
  const st = await page.evaluate(() => { const g = window.__g2, EV = window.G2Evidence; return ['history', 'landscape', 'change'].map(id => id + ':' + EV.sealOk(g.S, id)).join(' '); });
  log.push('第四日跳關後印記狀態：' + st);
  const b = await page.locator('#hot-chest').boundingBox(); const c = { x: Math.max(0, b.x - 30), y: b.y - 50, width: b.width + 60, height: b.height + 60 };
  await page.mouse.move(5, 5); await W(200); await page.screenshot({ path: `${out}/03a-第四日木箱-凹槽首次亮起.png`, clip: c });
  await W(3000); await page.screenshot({ path: `${out}/03b-第四日木箱-凹槽常亮.png`, clip: c });
  await page.screenshot({ path: `${out}/03c-第四日事務所全景.png` });
  const lit = await page.evaluate(() => [...document.querySelectorAll('.fx-chest .sock')].map(s => s.className).join('|')); log.push('第四日凹槽：' + lit);
  // 關燈狀態
  const lamp = page.locator('#hot-lamp'); if (await lamp.count()) { await lamp.click(); await W(700); await page.screenshot({ path: `${out}/03d-第四日關燈.png` }); await page.keyboard.press('Escape').catch(() => {}); }
  await done(page, errs, '第四日'); await ctx.close(); }
// 4) 序章事務所（OFFICE-1 合成版）
{ const { ctx, page, errs } = await open(); await page.locator('#go-new').click(); await W(1500); await page.screenshot({ path: `${out}/04-序章開場.png` }); await done(page, errs, '序章'); await ctx.close(); }
// 5) 手機：第一日事務所、按下木箱
{ const { ctx, page, errs } = await open({ mobile: true }); await jump(page, 1); await W(500); await page.screenshot({ path: `${out}/05-手機事務所.png` });
  const h = page.locator('#hot-chest'); if (await h.isVisible()) { const b = await h.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await W(150); await page.screenshot({ path: `${out}/05b-手機按下木箱.png` }); }
  else log.push('手機：#hot-chest 不可見（手機版用物件列）'); await done(page, errs, '手機'); await ctx.close(); }
// 6) 減少動態
{ const { ctx, page, errs } = await open({ motion: 'reduce' }); await jump(page, 1); await W(400); const b = await page.locator('#hot-chest').boundingBox(); const c = { x: Math.max(0, b.x - 30), y: b.y - 50, width: b.width + 60, height: b.height + 60 };
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await W(300); await page.screenshot({ path: `${out}/06-減少動態懸停.png`, clip: c });
  const tf = await page.evaluate(() => getComputedStyle(document.querySelector('.fx-chest .wrap')).animationName + '/' + getComputedStyle(document.querySelector('.fx-chest .lock')).animationName); log.push('減少動態動畫：' + tf);
  await done(page, errs, '減少動態'); await ctx.close(); }
await browser.close(); console.log(log.join('\n')); console.log(bad ? `有錯誤 ${bad}` : '無例外'); process.exit(bad ? 1 : 0);
