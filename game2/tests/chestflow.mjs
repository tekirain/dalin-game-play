// 黃昏事務所 2.0｜木箱凹槽正常流程驗收（UR-025 §5）：取得印記 → 回事務所 → 首次亮起 → 之後常亮 → 重新整理讀檔。
// 驗證方式：瀏覽器操作（Playwright，真的點按鈕）；第一日謎題以開發者函式 D1.dev.fill('closed') 代填（模擬環境），其餘照玩家流程。
// 用法（專案根目錄）：node game2/tests/chestflow.mjs <截圖資料夾>
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/chestflow.mjs <截圖資料夾>'); process.exit(2); }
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

const res = []; const rec = (id, name, ok, info = '') => { res.push({ id, name, ok, info }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${info ? '\n    ' + info : ''}`); };
const sock = page => page.evaluate(() => [1, 2, 3].map(i => { const k = document.querySelector('.room .fx-chest .s' + i); return k ? (k.classList.contains('lit') ? (k.classList.contains('new') ? 'new' : 'lit') : 'off') : 'none'; }).join(','));
const chest = async (page, name) => { const b = await box(page, '#hot-chest'); if (b) await page.screenshot({ path: `${out}/${name}.png`, clip: clip(b, 30) }); };
const { ctx, page, errs } = await open({});
try {
  await page.locator('#go-new').click(); await W(300); if (await page.locator('#comic').count()) await page.locator('.comic-skip').click(); await talk(page);
  await page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
  const s0 = await sock(page); await chest(page, '01-序章事務所');
  rec('C1', '序章事務所：三凹槽都不亮', s0 === 'off,off,off', s0);
  // 序章結束 → 第一日（序章：只標記「接下委託」，不產生任何證據）
  await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); }); await W(300); await talk(page); await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click();
  await page.waitForSelector('.st-sum'); await talk(page); await page.locator('#b-next').click(); await W(400); await talk(page);
  const s1 = await sock(page); await chest(page, '02-第一日事務所');
  rec('C2', '第一日開始（尚未取得印記）：三凹槽都不亮', s1 === 'off,off,off', s1);
  // 第一日謎題代填（模擬）→ 回到事務所畫面但尚未結算
  await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); }); await W(400); await talk(page);
  const s2 = await sock(page); await chest(page, '03-第一日結案後結算前');
  rec('C3', '第一日推理完成、尚未結算：凹槽不提前亮（印記在結算時才取得）', s2 === 'off,off,off', s2);
  await page.evaluate(() => window.__g2.end()); await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click();
  await page.waitForSelector('.st-sum'); await W(1800); await talk(page);
  const np = await page.evaluate(() => [...document.querySelectorAll('.np-seal')].map(x => (x.classList.contains('on') ? 'on' : 'off') + (x.classList.contains('today') ? '*' : '')).join(','));
  await page.screenshot({ path: `${out}/04-第一日結算晚報.png` });
  rec('C4', '第一日結算晚報：第一個印記欄蓋上「歷史」，其餘空白', np === 'on*,off,off', np);
  await page.locator('#b-next').click(); await W(500); await talk(page);
  const s3 = await sock(page); await W(200); await chest(page, '05-第二日事務所首次亮起');
  const ls0 = await page.evaluate(() => localStorage.getItem('dalin2-socklit'));
  rec('C5', '第二日回到事務所：歷史凹槽「首次亮起」（播放兩次亮光），其餘不亮', s3 === 'new,off,off' && !ls0, `${s3}；socklit=${ls0}`);
  await W(3000); const ls1 = await page.evaluate(() => localStorage.getItem('dalin2-socklit'));
  rec('C6', '亮光播完後記住已看過（dalin2-socklit，不進存檔）', ls1 === 'history', ls1);
  await page.evaluate(() => window.__g2.render()); await W(400);
  const s4 = await sock(page); await chest(page, '06-重繪後常亮');
  rec('C7', '畫面重繪：常亮、不重播亮光', s4 === 'lit,off,off', s4);
  
  await page.reload(); await page.waitForSelector('#app > *'); await page.locator('#go-cont').click(); await W(600); await talk(page);
  const s5 = await sock(page); await chest(page, '07-重新整理讀檔後');
  rec('C8', '重新整理 → 繼續遊戲：仍常亮、不重播；存檔未被改寫', s5 === 'lit,off,off' && (await page.evaluate(() => !!(localStorage.getItem('dalin2-save') || localStorage.getItem('dalin2-dev-save')))), s5);
  const k = await page.evaluate(() => Object.keys(localStorage).sort().join(','));
  rec('C9', '存檔鍵：只有 dalin2-*（?dev 模式寫 dalin2-dev-save；正式為 dalin2-save）', k.split(',').every(x => /^dalin2-/.test(x)), k);
} catch (e) { rec('ERR', '測試程式中斷', false, e.message.split('\n')[0]); }
rec('ERR2', '全程無頁面例外', errs.length === 0, errs.join('；'));
await ctx.close(); await browser.close();
const f = res.filter(r => !r.ok).length; console.log(`合計 ${res.length}：通過 ${res.length - f}、失敗 ${f}`); process.exit(f ? 1 : 0);
