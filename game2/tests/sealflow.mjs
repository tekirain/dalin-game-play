// 黃昏事務所 2.0｜三枚印記完整取得＋存讀檔（UR-028 §七；接續 chestflow 的第一枚）
// 第一～四日依序結算 → 晚報印記欄逐日蓋上 → 第五日事務所三個凹槽都亮 → 重新整理「繼續遊戲」仍是三枚、不重播亮光。
// 驗證方式：瀏覽器操作（Playwright，真的點結算／下一步／推理板按鈕）；各日謎題用開發者函式代填（模擬環境），存檔為 ?dev 的 dalin2-dev-save。
//   不是正常玩家流程：正常流程逐日遊玩要等 P15／P16 AI 試玩。
// 用法（專案根目錄）：node game2/tests/sealflow.mjs <截圖資料夾>
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/sealflow.mjs <截圖資料夾>'); process.exit(2); }
mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, info = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${info ? '｜' + info : ''}`); };
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const sock = page => page.evaluate(() => [1, 2, 3].map(i => { const k = document.querySelector('.room .fx-chest .s' + i); return k ? (k.classList.contains('lit') ? (k.classList.contains('new') ? 'new' : 'lit') : 'off') : 'none'; }).join(','));
const np = page => page.evaluate(() => [...document.querySelectorAll('.np-seal')].map(x => (x.classList.contains('on') ? 'on' : 'off') + (x.classList.contains('today') ? '*' : '')).join(','));
const settle = async (page, T, d) => { await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click(); await page.waitForSelector('.st-sum'); await W(1900); await talk(page);
  await page.screenshot({ path: `${out}/${T}-第${d}日結算.png` }); return np(page); };
const next = async page => { await page.locator('#b-next').click(); await W(500); await talk(page); };
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D';
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  try {
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    await page.locator('#go-new').click(); await W(300); if (await page.locator('#comic').count()) await page.locator('.comic-skip').click(); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
    await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); }); await W(300); await talk(page); await settle(page, T, 0); await next(page);
    const want = { 1: 'on*,off,off', 2: 'on,off,off', 3: 'on,on*,off', 4: 'on,on,on*' };
    for (const d of [1, 2, 3, 4]) {
      if (d === 1) await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); });
      else if (d < 4) await page.evaluate(() => { const g = window.__g2; g.KD.dev.fill('closed'); g.save(); g.render(); g.end(); });
      else { await page.evaluate(() => { const g = window.__g2; g.D4.dev.fill('reason'); g.save(); g.render(); }); await talk(page);
        for (const k of ['rec', 'light']) await page.locator(`[data-pin=${k}]`).click(); await page.locator('[data-pl="A"]').click(); await page.locator('#b-judge').click(); await talk(page); }
      await W(300); await talk(page); const s = await settle(page, T, d);
      rec(`${T}-${d}`, `第${d}日結算晚報印記欄`, s === want[d], s);
      await next(page);
    }
    const st = await page.evaluate(() => ({ day: window.__g2.S.day, seals: ['history', 'landscape', 'change'].map(k => window.__g2.EV.sealOk(window.__g2.S, k)) }));
    rec(`${T}-5`, '第四日結算後進入第五日；三枚印記都成立', st.day === 5 && st.seals.every(Boolean), JSON.stringify(st));
    // 第五日目前是暫代畫面（靜態事務所背景，沒有互動木箱 .fx-chest）：第三個凹槽亮起無從顯示。屬 5A 正式接入範圍，只記錄、不算通過。
    await W(400); const hasChest = await page.locator('.room .fx-chest').count(); await page.screenshot({ path: `${out}/${T}-第五日暫代事務所.png` });
    console.log(`  （記錄）第五日互動木箱：${hasChest ? '有，凹槽 ' + await sock(page) : '沒有——第五日仍是暫代畫面，三凹槽亮起待 5A 接入後驗證'}`);
    await W(3000); await page.reload(); await page.waitForSelector('#app > *'); await page.locator('#go-cont').click(); await W(700); await talk(page);
    const s6 = await sock(page), st6 = await page.evaluate(() => ({ day: window.__g2.S.day, seals: ['history', 'landscape', 'change'].map(k => window.__g2.EV.sealOk(window.__g2.S, k)), keys: Object.keys(localStorage).sort() }));
    rec(`${T}-7`, '重新整理 →「繼續遊戲」：仍在第五日、三枚印記都在；只有 dalin2-* 鍵', st6.day === 5 && st6.seals.every(Boolean) && st6.keys.every(k => /^dalin2-/.test(k)), `凹槽 ${s6}；${st6.keys.join(',')}`);
    await page.screenshot({ path: `${out}/${T}-讀檔後事務所.png` });
  } catch (e) { rec(`${T}-ERR`, '測試程式中斷', false, e.message.split('\n')[0]); await page.screenshot({ path: `${out}/${T}-中斷.png` }).catch(() => {}); }
  rec(`${T}-E`, '全程無頁面例外／Console 錯誤', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close(); }
await browser.close(); const ok = res.filter(Boolean).length; console.log(`\n${ok}/${res.length} 通過`); process.exit(ok === res.length ? 0 : 1);
