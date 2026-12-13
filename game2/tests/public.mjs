// 公開試玩版驗收：node game2/tests/public.mjs <部署網址，例 https://帳號.github.io/repo/>
// 檢查：根網址進入遊戲、試玩版標示、同站資源無 404、無例外／Console 錯誤、不對外部（圖磚）發出任何請求、
// 調查台直接用練習圖且成果記為練習、存檔與重新整理、桌機／手機版面。
import { chromium } from 'playwright';
const SITE = (process.argv[2] || process.env.G2_SITE_URL || '').replace(/\/?$/, '/');
if (!/^https?:\/\//.test(SITE)) { console.error('用法：node game2/tests/public.mjs <部署網址>'); process.exit(2); }
const results = []; const rec = (id, dev, name, ok, d) => results.push({ id, dev, name, ok: !!ok, d: d || '' });
const browser = await chromium.launch();
async function open(dev) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(), log = { errs: [], bad: [], ext: [] };
  page.on('pageerror', e => log.errs.push('例外：' + e.message));
  page.on('console', m => { if (m.type() === 'error') log.errs.push('Console：' + m.text()); });
  page.on('request', r => { const u = r.url(); if (/^https?:/.test(u) && !u.startsWith(SITE)) log.ext.push(u); });
  page.on('requestfailed', r => { if (r.url().startsWith(SITE)) log.bad.push('失敗 ' + r.url()); });
  page.on('response', r => { if (r.url().startsWith(SITE) && r.status() >= 400) log.bad.push(r.status() + ' ' + r.url()); });
  page.on('dialog', d => d.accept());
  return { ctx, page, log };
}
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(80); };
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); for (let i = 0; i < 90; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 3) break; continue; } await page.locator('#vn').click(); } };
const wide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  // 1) 根網址 → 遊戲首頁（一般玩家路徑，非開發者模式）
  { const { ctx, page, log } = await open(dev);
    try {
      await page.goto(SITE); await page.waitForSelector('#menu-title', { timeout: 20000 });
      rec(`${P}-P01`, dev, '根網址自動進入遊戲首頁', /\/game2\/?/.test(page.url()), page.url());
      const pt = await page.locator('.front-playtest').innerText().catch(() => '');
      rec(`${P}-P02`, dev, '首頁標示「《黃昏事務所 2.0》開發中試玩版」與未完成說明', /開發中試玩版/.test(pt) && /製作中/.test(pt) && /非完整/.test(pt), pt.replace(/\s+/g, ' '));
      await page.evaluate(() => document.fonts.ready);
      const imgs = await page.evaluate(() => [...document.images].filter(i => i.complete && i.naturalWidth === 0).map(i => i.src));
      rec(`${P}-P03`, dev, '首頁圖片全部載入、無橫向捲動', imgs.length === 0 && await wide(page), imgs.join(' '));
      await tap(page, '#go-new', dev); await talk(page); await page.waitForTimeout(800);
      const day = await page.evaluate(() => (localStorage.getItem('dalin2-save') || '').length);
      await page.reload(); await page.waitForSelector('#menu-title');
      const can = await page.locator('#go-cont:not([disabled])').count();
      if (can) { await tap(page, '#go-cont', dev); await talk(page); }
      rec(`${P}-P04`, dev, '開始遊戲會存檔（dalin2-save）；重新整理後可「繼續遊戲」', day > 0 && can === 1, `存檔 ${day} 字元`);
      rec(`${P}-P05`, dev, '一般流程：同站資源無 404、無例外／Console 錯誤、無外部請求', !log.bad.length && !log.errs.length && !log.ext.length, [...log.bad, ...log.errs, ...log.ext].slice(0, 4).join(' | '));
    } catch (e) { rec(`${P}-P0x`, dev, '測試程式中斷', false, e.message.slice(0, 300)); }
    await ctx.close(); }
  // 2) GIS 調查台：公開版直接練習圖，不連線圖磚
  { const { ctx, page, log } = await open(dev);
    try {
      await page.goto(SITE + 'game2/index.html?dev'); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
      await page.locator('#go-new').click(); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
      await page.evaluate(() => document.querySelector('[data-jump="3"]').click()); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await talk(page);
      await page.evaluate(() => { window.__g2.KD.dev.fill('transit'); window.__g2.S.d3.room = 'maproom'; window.__g2.save(); window.__g2.render(); });
      await page.evaluate(() => document.querySelector('#dr-1').click()); await page.waitForTimeout(200); await tap(page, '#b-desk', dev); await page.waitForSelector('.gd'); await page.waitForSelector('#gd-intro', { state: 'detached' });
      await page.waitForSelector('#gd-alert:not([hidden])', { timeout: 5000 });
      const al = await page.locator('#gd-alert').innerText();
      rec(`${P}-P06`, dev, '調查台立即說明「公開試玩版：使用練習圖」，沒有「重試」真實圖資', /公開試玩版/.test(al) && !(await page.locator('[data-al=retry],[data-al=real]').count()), al.replace(/\s+/g, ' ').slice(0, 80));
      await tap(page, '[data-al=practice]', dev); await talk(page);
      await page.evaluate(() => { const d = window.__desk; d.setTool('draw'); d.click({ lat: 23.6005, lng: 120.4540 }); d.click({ lat: 23.6015, lng: 120.4560 }); d.click({ lat: 23.6025, lng: 120.4575 }); d.finishLine(); }); await talk(page);
      const noReal = !(await page.locator('[data-al2=real]').count());
      await tap(page, '[data-tool=back]', dev); await page.waitForTimeout(300);
      const r = await page.evaluate(() => window.__g2.S.research.tasks['R-D3-01']);
      rec(`${P}-P07`, dev, '練習數化記為「練習」（不是研究成果）；練習面板沒有「回到真實圖資」', r && r.mode === 'practice' && r.verify === 'practice' && noReal, JSON.stringify(r && { mode: r.mode, verify: r.verify }));
      await page.evaluate(() => { window.__g2.KD.dev.fill('closed'); window.__g2.save(); window.__g2.render(); window.__g2.end(); });
      await page.waitForSelector('.st-wrap', { timeout: 8000 }); if (await page.locator('#st-skip:visible').count()) await tap(page, '#st-skip', dev);
      await page.waitForSelector('.st-sum'); const t = await page.locator('.st-sum').innerText();
      rec(`${P}-P08`, dev, '第三日仍可結案（晚報：練習／待補、地景之印）', /練習/.test(t) && /地景之印/.test(t), '');
      rec(`${P}-P09`, dev, '調查台全程：0 個外部請求（未授權圖磚不會發出）、同站無 404、無例外', !log.ext.length && !log.bad.length && !log.errs.length, [...log.ext, ...log.bad, ...log.errs].slice(0, 4).join(' | '));
    } catch (e) { rec(`${P}-P1x`, dev, '測試程式中斷', false, e.message.slice(0, 300)); }
    await ctx.close(); }
}
await browser.close();
results.forEach(r => console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.ok ? '' : '\n    ' + r.d}`));
const pass = results.filter(r => r.ok).length; console.log(`\n合計 ${results.length}：通過 ${pass}、失敗 ${results.length - pass}`);
process.exit(pass === results.length ? 0 : 1);
