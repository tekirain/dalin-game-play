// 黃昏事務所 2.0｜每日章節轉場測試（Playwright、headless Chromium、file://、網路封鎖）。瀏覽器操作測試，不是真人試玩。
// 用法（專案根目錄）：node game2/tests/chapter.mjs [--shots <資料夾>]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
// G2_SITE_URL＝部署網址（例 https://帳號.github.io/repo/）：改測線上版本；同站請求放行，其餘外部請求照舊攔截
const SITE = process.env.G2_SITE_URL || '';
const URL = (SITE ? SITE + 'game2/index.html' : pathToFileURL(resolve('game2/index.html')).href) + '?dev';
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null; if (shotDir) mkdirSync(shotDir, { recursive: true });
const results = []; const rec = (id, name, ok, d) => results.push({ id, name, ok: !!ok, d: d || '' });
const browser = await chromium.launch();
async function open(dev, seed = {}) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\//, r => SITE && r.request().url().startsWith(SITE) ? r.continue() : r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('Console：' + m.text()); });
  await page.goto(URL); await page.evaluate(s => { localStorage.clear(); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); }, seed);
  await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' });
  return { ctx, page, errs };
}
const shot = async (page, n) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); };
const vnOn = page => page.locator('#vn:not([hidden])').count();
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  const { ctx, page, errs } = await open(dev);
  try {
    // C01 完整播放：淡出 → 大字＋章節名 → 上移淡出 → 事務所；轉場期間不出開場對話
    const t0 = Date.now(); await jump(page, 4); await page.waitForSelector('#chap.show'); await page.waitForTimeout(900);
    const txt = await page.locator('#chap').innerText(); const vnDuring = await vnOn(page);
    const big = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.chap-day')).fontSize));
    await shot(page, dev + '-c1-chapter');
    await page.waitForSelector('#chap', { state: 'detached', timeout: 8000 }); const dur = Date.now() - t0;
    await page.waitForSelector('#vn:not([hidden])'); const first = await page.locator('#vn .tx').innerText();
    const S = await page.evaluate(() => ({ day: window.__g2.S.day, scene: window.__g2.S.scene }));
    rec(`${P}-C01`, '章節轉場：大字「第四日」＋章節名；轉場中不出對話；約 4 秒後自動進入事務所，開場對話接著開始（不再有「第四日・…」旁白）', /第四日/.test(txt) && /被時間掩埋的地方/.test(txt) && big >= 50 && !vnDuring && dur > 2500 && dur < 7000 && S.day === 4 && S.scene === 'office' && !/第四日・/.test(first), `字級 ${big}px、${dur}ms、${first.slice(0, 20)}`);
    // C02 重新整理 → 繼續：不重播
    await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await page.locator('#go-cont').click(); await page.waitForTimeout(800);
    rec(`${P}-C02`, '重新整理後「繼續」：不重播章節轉場', !(await page.locator('#chap').count()), '');
    // C03 點擊略過：立即進入當日
    await page.evaluate(() => document.querySelector('[data-jump="5"]').click()); await page.waitForSelector('#chap'); await page.waitForTimeout(150);
    if (dev === 'mobile') await page.locator('#chap').tap(); else await page.locator('#chap').click(); await page.waitForTimeout(200);
    const s5 = await page.evaluate(() => window.__g2.S.day); const t5 = await page.locator('.hud-title').innerText();
    rec(`${P}-C03`, '點擊（手機為觸控）可略過，立即進入第五日', !(await page.locator('#chap').count()) && s5 === 5 && /第五日/.test(t5), t5);
    if (dev === 'desktop') {   // C04 鍵盤略過
      await page.evaluate(() => document.querySelector('[data-jump="1"]').click()); await page.waitForSelector('#chap'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
      rec('D-C04', '鍵盤 Enter 可略過（第一日共用同一元件）', !(await page.locator('#chap').count()) && (await page.evaluate(() => window.__g2.S.day)) === 1, '');
    }
    rec(`${P}-C05`, '章節轉場無例外', errs.length === 0, errs.slice(0, 3).join('｜'));
  } catch (e) { await shot(page, dev + '-cERR'); rec(`${P}-ERR`, '測試程式中斷', false, e.message.slice(0, 300)); }
  await ctx.close();
}
{ // C06 減少動畫：無位移與淡入淡出、靜態停留約 1.4 秒後進入
  const { ctx, page, errs } = await open('desktop', { 'dalin2-motion': 'reduce' });
  try {
    const t0 = Date.now(); await jump(page, 4); await page.waitForSelector('#chap');
    const m = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.chap-card')); return { op: c.opacity, tr: c.transform, dur: c.transitionDuration }; });
    await shot(page, 'desktop-c6-reduce');
    await page.waitForSelector('#chap', { state: 'detached', timeout: 5000 }); const dur = Date.now() - t0;
    rec('R-C06', '減少動畫模式：標題立即可見、無位移、無轉場；約 1.4 秒後進入', m.op === '1' && m.tr === 'none' && /^0s/.test(m.dur) && dur < 2600 && errs.length === 0, `${JSON.stringify(m)} ${dur}ms`);
  } catch (e) { rec('R-C06', '減少動畫模式', false, e.message.slice(0, 200)); }
  await ctx.close();
}
await browser.close();
let pass = 0; for (const r of results) { if (r.ok) pass++; console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.ok ? '' : '\n    ' + r.d}`); }
console.log(`\n合計 ${results.length}：通過 ${pass}、失敗 ${results.length - pass}`);
process.exit(pass === results.length ? 0 : 1);
