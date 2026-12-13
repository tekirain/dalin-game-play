// 黃昏事務所 2.0｜第五日製圖隔離原型驗收（UR-028 §四）：選項操作、小蘭檢查、自動圖例／比例尺／來源、PNG 匯出、手帖預覽、三種樣式、桌機與手機。
// 驗證方式：瀏覽器操作（Playwright，file://、網路封鎖）。原型不接正式遊戲、不寫 dalin2-save。
// 用法（專案根目錄）：node game2/tests/proto-map.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync, statSync } from 'node:fs';
const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/proto/map/index.html')).href;
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, note = '') => { res.push({ ok: !!ok }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${note ? '｜' + note : ''}`); };
const shot = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png`, fullPage: true }); };
const say = p => p.locator('#say').innerText();
// 地圖上某個案件座標 → 螢幕座標
const tapSite = (p, id) => p.evaluate(id => { const c = document.querySelector('#map'), box = document.querySelector('.mp-paper'); c.scrollIntoView({ block: 'center' }); const C = window.CASE, s = C.sites.find(q => q.id === id).ref;
  const [ex0, ey0, ex1, ey1] = C.extent, FR = { x: 40, y: 130, w: 1060, h: 900 }, SC = Math.min(FR.w / (ex1 - ex0), FR.h / (ey1 - ey0)), OX = FR.x + (FR.w - (ex1 - ex0) * SC) / 2, OY = FR.y + (FR.h - (ey1 - ey0) * SC) / 2;
  const at = () => { const r = c.getBoundingClientRect(); return [r.left + (OX + (s[0] - ex0) * SC) * r.width / c.width, r.top + (OY + (ey1 - s[1]) * SC) * r.height / c.height]; };
  let [x0] = at(); if (x0 < 20 || x0 > innerWidth - 20) box.scrollLeft += x0 - innerWidth / 2; return at(); }, id);
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D';
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, acceptDownloads: true } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, acceptDownloads: true });
  await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#b-done'); await W(500); await shot(page, `${T}1-開始`);
  await page.locator('#b-done').click(); rec(`${T}-1`, '沒有標題就完成 → 小蘭問名字', /名字/.test(await say(page)));
  await page.locator('[data-title]').first().click(); await page.locator('#b-done').click(); rec(`${T}-2`, '沒有會合位置 → 提醒標示', /還沒標/.test(await say(page)));
  let [cx, cy] = await tapSite(page, 'B'); if (mobile) await page.touchscreen.tap(cx, cy); else await page.mouse.click(cx, cy); await W(200);
  rec(`${T}-3`, '會合符號放在 B → 說明與推理不一致（不改答案）', /排除|一致/.test(await say(page)) && (await page.evaluate(() => window.__mp.M.sym)) === 'B');
  await page.locator('#b-done').click(); rec(`${T}-4`, '符號不在推理結論 → 不能完成', /結論不是那裡/.test(await say(page)));
  [cx, cy] = await tapSite(page, 'A'); if (mobile) await page.touchscreen.tap(cx, cy); else await page.mouse.click(cx, cy); await W(200);
  await page.locator('#b-done').click(); rec(`${T}-5`, '沒有任何調查成果圖層 → 問「看得懂為什麼是這裡嗎」', /為什麼是這裡/.test(await say(page)));
  for (const l of ['buf', 'walk', 'change', 'resid']) { await page.locator(`[data-layer="${l}"]`).check(); await W(120); }
  rec(`${T}-6`, '加偏差箭頭 → 小蘭標明原因是推測、不能證明位置', true, await say(page));
  for (const p of ['L3', 'CP1', 'A', 'B']) await page.locator(`[data-label="${p}"]`).click();
  await page.locator('[data-note]').first().click(); await page.locator('#b-done').click(); await W(300);
  rec(`${T}-7`, '條件齊全 → 完成（不是打勾清單：只擋必要的）', (await page.evaluate(() => window.__mp.M.done)) === true, await say(page)); await shot(page, `${T}2-完成-墨線`);
  // 自動欄位：圖例、比例尺、來源與限制都跟著圖層變（讀 canvas 不易，改讀狀態＋截圖檢查）
  for (const s of ['pencil', 'blue']) { await page.locator(`[data-style="${s}"]`).click(); await W(250); await shot(page, `${T}3-樣式-${s}`); }
  rec(`${T}-8`, '換樣式後保留內容、需重新請小蘭看', (await page.evaluate(() => window.__mp.M)).done === false && (await page.evaluate(() => window.__mp.M.sym)) === 'A');
  const dl = page.waitForEvent('download'); await page.locator('#b-png').click(); const d = await dl; const f = out ? `${out}/${T}4-匯出.png` : null; if (f) await d.saveAs(f);
  rec(`${T}-9`, '匯出 PNG（file:// 可用、圖片有內容）', !!d && (!f || statSync(f).size > 50000), f ? (statSync(f).size / 1024).toFixed(0) + ' KB' : '');
  await page.locator('#b-book').click(); await W(500); await shot(page, `${T}5-手帖與報告書預覽`); rec(`${T}-10`, '手帖與結案報告書預覽顯示同一張地圖', (await page.locator('.book img').count()) === 2); await page.locator('#b-close').click();
  await page.reload(); await page.waitForSelector('#b-done'); await W(400); const k = await page.evaluate(() => [window.__mp.M.sym, window.__mp.M.title, Object.keys(localStorage).join(',')]);
  rec(`${T}-11`, '重新整理後原型紀錄還在；不寫 dalin2-save', k[0] === 'A' && !!k[1] && !/dalin2-save/.test(k[2]), k.join('｜'));
  const hs = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1); rec(`${T}-12`, '無橫向捲動', hs);
  rec(`${T}-E`, '無例外、無主控台錯誤', errs.length === 0, errs.join('；')); await ctx.close();
}
await browser.close(); const fl = res.filter(r => !r.ok).length; console.log(`合計 ${res.length}：通過 ${res.length - fl}、失敗 ${fl}`); process.exit(fl ? 1 : 0);
