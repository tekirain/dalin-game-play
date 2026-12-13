// 黃昏事務所 2.0｜R3.1 改版截圖組（修改前／後對照用；Playwright、headless Chromium、file://、網路封鎖）。
// 不是驗收測試：只依固定步驟拍同一組畫面，供人工逐張檢視。懸停用 page.mouse.move（真實指標事件）。
// 用法（專案根目錄）：node game2/tests/shots.mjs <輸出資料夾> [desktop|mobile]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/shots.mjs <輸出資料夾> [desktop|mobile]'); process.exit(2); }
mkdirSync(out, { recursive: true });
const only = process.argv[3];
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch();
const W = ms => new Promise(r => setTimeout(r, ms));
const log = [];

async function open(dev) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message));
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await W(400); };
const hide = page => page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
async function shot(page, dev, name) { const f = `${out}/${dev}-${name}.png`; await page.screenshot({ path: f }); log.push(f); }
async function hover(page, sel) { const b = await page.locator(sel).first().boundingBox(); if (!b) return false; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await W(450); return true; }
const closeAll = async page => { for (let i = 0; i < 4; i++) { await page.keyboard.press('Escape'); await W(150); } };

for (const dev of ['desktop', 'mobile']) {
  if (only && only !== dev) continue;
  const { ctx, page, errs } = await open(dev);
  // 序章事務所：對話中（對話層控制鈕）→ 對話結束後的場景
  await jump(page, 0); await hide(page);
  if (await page.locator('#vn:not([hidden])').count()) await shot(page, dev, '01-對話層');
  await talk(page); await W(300); await shot(page, dev, '02-序章事務所');
  if (dev === 'desktop') {
    for (const [sel, n] of [['#hot-letter', '03-懸停舊信'], ['#hot-chest', '04-懸停木箱'], ['#hot-door', '05-懸停門']]) { if (await hover(page, sel)) await shot(page, dev, n); }
    await page.mouse.move(5, 5); await W(300);
    for (const [sel, n] of [['#hot-board', '05b-懸停黑板'], ['#hot-window', '05c-懸停窗']]) { if (await page.locator(sel).count() && await hover(page, sel)) await shot(page, dev, n); }
    await page.mouse.move(5, 5); await W(300);
    await page.locator('#hot-chest').focus(); await W(500); await shot(page, dev, '05d-鍵盤焦點木箱'); await page.locator('#hot-chest').blur();
  } else {
    // 手機：按下木箱的瞬間（data-press 動畫中）
    const ch = page.locator('#dk-chest,#hot-chest').first(); await ch.tap().catch(() => {}); await W(150); await shot(page, dev, '05e-手機按下木箱'); await W(800); await closeAll(page); await talk(page);
  }
  // 設定（重看開場漫畫、對話自動播放移到這裡）
  await page.locator('#b-menu').click(); await W(400); await shot(page, dev, '06b-設定'); await closeAll(page);
  const help = page.locator('#hot-help'); if (await help.count() && await help.first().isVisible()) { await help.first().click(); await W(300); await shot(page, dev, '06-顯示可調查'); await help.first().click(); await W(200); }
  // 舊信 → 手繪圖；木箱
  const tapSel = async sel => { const el = page.locator(sel).first(); if (!(await el.count())) return false; if (dev === 'mobile') await el.tap().catch(() => el.click()); else await el.click(); await W(500); return true; };
  if (await tapSel(dev === 'mobile' ? '#dk-letter,#hot-letter' : '#hot-letter')) { await talk(page); await shot(page, dev, '07-舊信');
    if (await tapSel('#b-sketch')) { await talk(page); await W(400); await shot(page, dev, '08-手繪圖'); } await closeAll(page); await talk(page); }
  if (await tapSel(dev === 'mobile' ? '#dk-chest,#hot-chest' : '#hot-chest')) { await W(300); await shot(page, dev, '09-木箱特寫'); await closeAll(page); await talk(page); }
  // 開場漫畫第一格
  await page.evaluate(() => { window.G2Comic.play(window.G2Comic.OPENING); }); await W(1200); await shot(page, dev, '10-漫畫'); await closeAll(page); await W(300);
  await page.evaluate(() => { const c = document.querySelector('#comic'); if (c) c.remove(); });
  // 第一日：事務所（目標）→ 資料室
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *'); await jump(page, 1); await hide(page); await talk(page); await W(300); await shot(page, dev, '11-第一日事務所');
  if (await tapSel(dev === 'mobile' ? '#dk-door,#hot-door' : '#hot-door')) { await talk(page); await W(400); await shot(page, dev, '12-資料室');
    if (dev === 'desktop' && await hover(page, '#ar-shelfL')) await shot(page, dev, '13-懸停書架'); }
  if (errs.length) log.push(`${dev} 例外：${errs.join('；')}`);
  await ctx.close();
}
await browser.close();
console.log(log.join('\n'));
