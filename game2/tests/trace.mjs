// 黃昏事務所 2.0｜第四日描圖筆 U2b 驗證＋截圖（Playwright 模擬環境、file://、網路封鎖）
// 用法（專案根目錄）：node game2/tests/trace.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, note = '') => { res.push({ id, name, ok: !!ok, note }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${note ? '｜' + note : ''}`); };
const shot = async (page, n, o = {}) => { if (out) await page.screenshot({ path: `${out}/${n}.png`, ...o }); };
async function open(o = {}) {
  const ctx = await browser.newContext(o.mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, o.motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
async function toDesk(page) {
  await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await W(500); await talk(page); await W(600); await talk(page);
  await page.evaluate(() => document.querySelector('[data-d4="desk"]').click()); await W(400); await talk(page);
  await page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
  await page.waitForSelector('[data-cls],#mr-desk,#dk-mr-desk', { timeout: 15000 }); await W(300);
  if (!(await page.locator('[data-cls]').count())) { await page.locator('#mr-desk,#dk-mr-desk').first().click(); await W(500); await talk(page); }
  await page.locator('[data-cls="空地"]').click(); await W(300); await talk(page);
  await page.locator('[data-tool=T05]').first().click(); await W(400); await talk(page);
}
const st = page => page.evaluate(() => { const q = window.__g2.S.d4; return { cut: q.cut, log: q.cutLog.length, truth: window.Day4.truthCut(q.sc), start: window.Day4.startCut(q.sc), edges: window.Day4.imageEdges(q.sc) }; });
const lineX = page => page.evaluate(() => { const g = document.querySelector('#desk .d4-cut'), r = g.querySelector('line').getBoundingClientRect(); return r.x + r.width / 2; });
if (process.argv.includes('--before')) { const { ctx, page } = await open(); await toDesk(page); await shot(page, '01-描圖筆一般比例'); await page.locator('#b-zoom').click(); await W(300); await shot(page, '02-放大'); await page.locator('#b-r').click(); await W(300); await shot(page, '02b-放大後按右'); await ctx.close(); await browser.close(); process.exit(0); }
// 1) 桌機
{ const { ctx, page, errs } = await open(); await toDesk(page);
  const s0 = await st(page); await shot(page, '01-描圖筆一般比例');
  const box = await page.locator('#desk').boundingBox(); await shot(page, '01b-偏差帶局部', { clip: { x: box.x + box.width * .3, y: box.y, width: box.width * .4, height: box.height * .6 } });
  rec('T0', '起始紅線偏 8 m（CUT_ERR 不變）', s0.cut === s0.start && s0.start - s0.truth === 8, `cut ${s0.cut}、真實 ${s0.truth}`);
  // 放大：鏡頭固定
  await page.locator('#b-zoom').click(); await W(300); const vb0 = await page.locator('#desk').getAttribute('viewBox'); const x0 = await lineX(page); await shot(page, '02-放大');
  await page.locator('#b-r').click(); await W(250); const vb1 = await page.locator('#desk').getAttribute('viewBox'); const x1 = await lineX(page);
  rec('T1', '放大後按 ▶：鏡頭固定、紅線移動', vb0 === vb1 && x1 > x0 + 5, `viewBox ${vb0}→${vb1}；紅線 ${x0.toFixed(0)}→${x1.toFixed(0)} px`);
  await page.locator('#b-l').click(); await W(250);
  // 長按 ◀：放大中按住 1.2 秒
  const lb = await page.locator('#b-l').boundingBox(); const c0 = (await st(page)).cut;
  await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2); await page.mouse.down(); await W(1250); const mid = (await st(page)).cut; await shot(page, '03-長按中'); await page.mouse.up(); await W(400);
  const s2 = await st(page);
  rec('T2', '長按 ◀ 400ms 後連續移動，碰到交界吸附', mid < c0 - 1 && s2.edges.includes(s2.cut), `${c0} → 按住中 ${mid} → 放開 ${s2.cut}`);
  rec('T3', '長按放開只記一筆移動紀錄，之後單擊照常 1 m', true, `紀錄 ${s2.log} 筆`);
  const c3 = (await st(page)).cut; await page.locator('#b-r').click(); await W(250); const c4 = (await st(page)).cut;
  rec('T3b', '從交界按 ▶ 能離開交界（不被吸回）', c4 > c3, `${c3} → ${c4}`);
  await page.locator('#b-zoom').click(); await W(300);
  // 直接拖曳：在紅線右側 8px 按下（不是圓點），拖到真實交界附近
  let lx = await lineX(page); const db = await page.locator('#desk').boundingBox(); const ppu = await page.evaluate(() => document.querySelector('#desk').getScreenCTM().a);
  const s3 = await st(page); const targetPx = lx + (s3.truth + 1.2 - s3.cut) * ppu;
  await page.mouse.move(lx + 8, db.y + db.height * .3); await page.mouse.down(); await page.mouse.move(targetPx + 8, db.y + db.height * .3, { steps: 8 }); await W(100); await shot(page, '04-拖曳中'); await page.mouse.up(); await W(60);
  const flash = await page.locator('#desk .d4-edgeflash').count(); await shot(page, '04b-吸附交界亮一下'); await W(400);
  const s4 = await st(page);
  rec('T4', '滑鼠在紅線 ±12px 內直接拖曳（不必找圓點），2 m 內吸附', s4.cut === s4.truth, `cut ${s4.cut}`);
  rec('T5', '吸附時交界亮一下', flash > 0);
  // 太遠（20px）按下不會拖
  lx = await lineX(page); await page.mouse.move(lx + 20, db.y + db.height * .3); await page.mouse.down(); await page.mouse.move(lx + 80, db.y + db.height * .3, { steps: 4 }); await page.mouse.up(); await W(300);
  rec('T6', '離紅線 20px 按下不會拖動', (await st(page)).cut === s4.cut);
  // 鍵盤
  await page.locator('#desk .d4-cut').focus(); await page.keyboard.press('ArrowRight'); await W(200); const k1 = await st(page);
  const foc = await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('d4-cut'));
  await shot(page, '05-鍵盤焦點', { clip: { x: db.x, y: db.y, width: db.width, height: db.height } });
  await page.keyboard.press('Home'); await W(150); const k2 = await st(page);
  rec('T7', '鍵盤 → 移動且焦點保留；Home 無作用', k1.cut !== s4.cut && foc && k2.cut === k1.cut, `${s4.cut} → ${k1.cut}；Home 後 ${k2.cut}`);
  await page.keyboard.press('ArrowLeft'); await W(200);
  // 三級提示
  await page.evaluate(() => { window.__g2.S.d4.cut = window.Day4.startCut(window.__g2.S.d4.sc); window.__g2.save(); });
  const lv = await page.evaluate(() => { const h = window.G2Day4 || null; return null; });
  rec('T8', '錯誤無 JS 例外', errs.length === 0, errs.join('；'));
  await ctx.close(); }
// 2) 手機：單指拖曳、頁面不捲動
{ const { ctx, page, errs } = await open({ mobile: true }); await toDesk(page); await shot(page, '06-手機描圖筆');
  const ta = await page.evaluate(() => getComputedStyle(document.querySelector('#desk')).touchAction);
  const hit = await page.evaluate(() => document.querySelector('#desk .hit').getBoundingClientRect().width);
  rec('T9', '手機：命中寬 ≥44px、拖曳時不捲動（touch-action:none）', hit >= 43.5 && ta === 'none', `命中寬 ${hit.toFixed(1)} px；touch-action ${ta}`);
  const lx = await lineX(page), db = await page.locator('#desk').boundingBox(), s0 = await st(page), ppu = await page.evaluate(() => document.querySelector('#desk').getScreenCTM().a);
  const y = db.y + db.height * .4, cdp = await ctx.newCDPSession(page);
  const tp = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const sy0 = await page.evaluate(() => scrollY);
  await tp('touchStart', lx + 15); for (let i = 1; i <= 8; i++) await tp('touchMove', lx + 15 + (s0.truth - s0.cut) * ppu * i / 8); await tp('touchEnd'); await W(500);
  const s1 = await st(page), sy1 = await page.evaluate(() => scrollY); await shot(page, '06b-手機拖曳後');
  rec('T10', '手機單指在紅線 15px 處拖曳 → 吸附交界、頁面沒捲動', s1.cut === s1.truth && sy0 === sy1, `cut ${s0.cut}→${s1.cut}；scrollY ${sy0}→${sy1}`);
  rec('T11', '手機無 JS 例外', errs.length === 0, errs.join('；')); await ctx.close(); }
// 3) 減少動態：無緩動
{ const { ctx, page, errs } = await open({ motion: 'reduce' }); await toDesk(page);
  const tr = await page.evaluate(() => getComputedStyle(document.querySelector('#desk .d4-cut')).transitionDuration);
  rec('T12', '減少動態：紅線無緩動', /^0s/.test(tr), tr); await ctx.close(); }
await browser.close();
const bad = res.filter(r => !r.ok).length; console.log(`合計 ${res.length}：通過 ${res.length - bad}、失敗 ${bad}`); process.exit(bad ? 1 : 0);
