// 黃昏事務所 2.0｜場景物件動作 objFx 截圖組（不是驗收測試；Playwright、headless Chromium、file://、網路封鎖）。
// 以真實滑鼠移入（page.mouse.move）觸發，每個物件拍「移入前」「動作中」兩張局部圖；另拍鍵盤焦點、手機按下、減少動態。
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
async function pair(page, sel, name, wait = 420, pad = 40) {
  const b = await box(page, sel); if (!b) { log.push(`找不到 ${sel}`); return; }
  await page.mouse.move(5, 5); await W(500);
  await page.screenshot({ path: `${out}/${name}-a前.png`, clip: clip(b, pad) });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 }); await W(wait);
  const on = await page.evaluate(s => [...document.querySelectorAll('.ofx.on')].map(l => l.className).join(' '), sel);
  await page.screenshot({ path: `${out}/${name}-b動作中.png`, clip: clip(b, pad) });
  log.push(`${name}：${sel} → ${on || '（room 圖層）'}`);
}
// 1) 第一日資料室
{ const { ctx, page, errs } = await open();
  await jump(page, 1); await page.locator('#hot-door').click(); await talk(page); await W(300);
  await page.screenshot({ path: `${out}/01-資料室全景.png` });
  for (const [s, n, w] of [['#ar-shelfL', '01a-左書架', 420], ['#ar-shelfR', '01b-右書架', 420], ['#ar-drawer', '01c-抽屜', 420], ['#ar-cab', '01d-檔案櫃', 420], ['#ar-book', '01e-圖資目錄', 420], ['#ar-map', '01f-點位圖', 420], ['#ar-window', '01g-窗', 520], ['#ar-flower', '01h-山茶花', 900]]) await pair(page, s, n, w);
  await page.mouse.move(5, 5); await W(400); await page.locator('#ar-drawer').focus(); await W(450);
  await page.screenshot({ path: `${out}/01i-鍵盤焦點抽屜.png`, clip: clip(await box(page, '#ar-drawer'), 60) });
  if (errs.length) log.push('資料室 例外：' + errs.join('；')); await ctx.close(); }
// 2) 第二日地圖室
{ const { ctx, page, errs } = await open();
  await jump(page, 2); await page.locator('#hot-door').click(); await talk(page); await W(300);
  await page.screenshot({ path: `${out}/02-地圖室全景.png` });
  for (const [s, n, w] of [['#mr-compass', '02a-羅盤', 380], ['#dr-1', '02b-抽屜1', 420], ['#dr-4', '02c-抽屜4', 420], ['#mr-scrolls', '02d-掛圖', 420], ['#mr-window', '02e-窗', 420], ['#mr-desk', '02f-調查桌', 450]]) await pair(page, s, n, w);
  if (errs.length) log.push('地圖室 例外：' + errs.join('；')); await ctx.close(); }
// 3) 第四日地圖室與事務所
{ const { ctx, page, errs } = await open();
  await jump(page, 4); await W(900); await talk(page); await W(300);   // 第四日章節卡較晚出現，再收一次
  for (const [s, n, w] of [['#hot-flower', '03a-事務所山茶花', 900], ['#hot-lens', '03b-事務所放大鏡座', 380]]) await pair(page, s, n, w, 60);
  await page.evaluate(() => { const g = window.__g2; g.S.d4.room = 'maproom'; g.save(); g.render(); }); await talk(page); await W(300);
  if (await page.locator('#mr-vase').count()) { for (const [s, n, w] of [['#mr-vase', '03c-花瓶', 900], ['#mr-lamp', '03d-桌燈', 420], ['#mr-log', '03e-土地統計', 420]]) await pair(page, s, n, w); } else log.push('第四日：門外沒有進地圖室（可能先有敲門劇情）');
  if (errs.length) log.push('第四日 例外：' + errs.join('；')); await ctx.close(); }
// 4) 外勤：暗格（SC-06A 抽屜）、文史工作室（SC-11）
{ const { ctx, page, errs } = await open();
  await jump(page, 2); await page.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 2, 'D02-S02'); g.save(); g.render(); }); await go(page, 'D02-S02');
  await page.locator('#fd .fx-spot[data-spot="top"]').click(); await talk(page); await W(300);
  await pair(page, '#fd .fx-spot[data-spot="drawer"]', '04a-暗格抽屜', 420);
  if (errs.length) log.push('暗格 例外：' + errs.join('；')); await ctx.close(); }
{ const { ctx, page, errs } = await open();
  await jump(page, 3); await page.evaluate(() => { const g = window.__g2, s = g.S; s.d3.lin = true; g.SC.add(s, 3, 'D03-S03'); g.save(); g.render(); }); await go(page, 'D03-S03');
  for (const [s, n] of [['#fd .fx-spot[data-spot="shelf"]', '04b-文史書櫃'], ['#fd .fx-spot[data-spot="cabinet"]', '04c-索引櫃']]) await pair(page, s, n, 420);
  if (errs.length) log.push('文史工作室 例外：' + errs.join('；')); await ctx.close(); }
// 5) 手機按下（觸控）與減少動態
{ const { ctx, page, errs } = await open({ mobile: true });
  await jump(page, 1); const d = page.locator('#dk-door,#hot-door').first(); await d.tap(); await talk(page); await W(300);
  const b = await box(page, '#ar-drawer');
  if (b) { await page.evaluate(() => { const h = document.querySelector('#ar-drawer'); h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); }); await W(300);
    await page.screenshot({ path: `${out}/05a-手機按下抽屜.png`, clip: clip(b, 30) }); log.push('手機按下抽屜：' + await page.evaluate(() => [...document.querySelectorAll('.ofx.on')].length)); }
  if (errs.length) log.push('手機 例外：' + errs.join('；')); await ctx.close(); }
{ const { ctx, page, errs } = await open({ motion: 'reduce' });
  await jump(page, 1); await page.locator('#hot-door').click(); await talk(page); await W(300);
  await pair(page, '#ar-drawer', '05b-減少動態抽屜', 420); await pair(page, '#ar-shelfL', '05c-減少動態書架', 420);
  log.push('減少動態 html[data-motion]=' + await page.evaluate(() => document.documentElement.dataset.motion));
  if (errs.length) log.push('減少動態 例外：' + errs.join('；')); await ctx.close(); }
await browser.close();
console.log(log.join('\n'));
