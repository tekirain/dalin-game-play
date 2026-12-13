// 黃昏事務所 2.0｜第五日正式模組（UR-029 5A 第一批）
// 第一～四日用開發者函式代填（模擬環境）→ 第四日推理板真的點 → 結算 → 第五日：
//   事務所互動木箱三凹槽（第三枚首次亮起）、木箱特寫、製圖桌、四項必要條件＋證據鏈圖層、完成寫入 E14～E16、手帖收藏、重新整理後恢復、舊存檔（無 d5）相容、結束第五日。
// 驗證方式：瀏覽器操作（Playwright 點擊）＋模擬環境（代填前四日）。正常玩家流程（不代填）要等 P15 盲測。
// 用法（專案根目錄）：node game2/tests/d5.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { solveBoard5 } from './lib-board5.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || ''; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, info = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${info ? '｜' + info : ''}`); };
const talk = async page => { for (let i = 0; i < 120; i++) { await W(120); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (await page.locator('.ov-layer').count() && !(await page.locator('#vn:not([hidden])').count())) { await page.keyboard.press('Escape'); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const shot = async (page, n) => { if (out) await page.screenshot({ path: `${out}/${n}.png` }); };
const sock = page => page.evaluate(() => [1, 2, 3].map(i => { const k = document.querySelector('.room .fx-chest .s' + i); return k ? (k.classList.contains('lit') ? (k.classList.contains('new') ? 'new' : 'lit') : 'off') : 'none'; }).join(','));
const settle = async page => { await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click(); await page.waitForSelector('.st-sum'); await W(1500); await talk(page); };
const next = async page => { await page.locator('#b-next').click(); await W(500); await talk(page); };
const hit = async (page, k) => { const d = page.locator('#dk-' + k); if (await d.isVisible().catch(() => false)) return d.click(); return page.locator('#hot-' + k).click(); };
const alan = page => page.evaluate(() => (document.querySelector('#vn') && !document.querySelector('#vn').hidden ? document.querySelector('#vn').textContent : '').replace(/\s+/g, ''));
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D';
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce' } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  try {
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    await page.locator('#go-new').click(); await W(300); if (await page.locator('#comic').count()) await page.locator('.comic-skip').click(); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
    await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); }); await W(300); await talk(page); await settle(page); await next(page);
    for (const d of [1, 2, 3, 4]) {
      if (d === 1) await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); });
      else if (d < 4) await page.evaluate(() => { const g = window.__g2; g.KD.dev.fill('closed'); g.save(); g.render(); g.end(); });
      else { await page.evaluate(() => { const g = window.__g2; g.D4.dev.fill('reason'); g.save(); g.render(); }); await talk(page);
        for (const k of ['rec', 'light']) await page.locator(`[data-pin=${k}]`).click(); await page.locator('[data-pl="A"]').click(); await page.locator('#b-judge').click(); await talk(page); }
      await W(300); await talk(page); await settle(page); await next(page);
    }
    // ---- 第五日事務所 ----
    await W(300); const st = await page.evaluate(() => ({ day: window.__g2.S.day, d5: !!window.__g2.S.d5, ph: !!document.querySelector('.tmpnote') }));
    rec(`${T}-1`, '進入第五日：正式模組（不是暫代畫面）', st.day === 5 && st.d5 && !st.ph, JSON.stringify(st));
    const s1 = await sock(page); await shot(page, `${T}-01-第五日事務所`);
    rec(`${T}-2`, '事務所互動木箱三凹槽：歷史、地景已亮，變遷首次亮起（new）', s1 === 'lit,lit,new' || s1 === 'new,new,new' || /^(lit|new),(lit|new),new$/.test(s1), s1);
    await talk(page);
    await hit(page, 'chest'); await W(400); await shot(page, `${T}-02-木箱特寫`);
    const vtxt = await page.evaluate(() => (document.querySelector('.ov-layer') || {}).textContent || '');
    rec(`${T}-3`, '木箱特寫：三格都亮（文字寫「變遷 亮了」）', /變遷」亮了/.test(vtxt.replace(/\s/g, '')), vtxt.replace(/\s+/g, '').slice(0, 60));
    await talk(page); await W(200);
    const s2 = await page.evaluate(() => window.__g2.S.d5.seen.chest); rec(`${T}-4`, '看過木箱的紀錄寫入 d5.seen', s2 === 1);
    // 門：地圖未完成不能結束
    await hit(page, 'door'); await W(300); const dt = await alan(page); rec(`${T}-5`, '地圖未完成時，門不會結束第五日', /今天不用出門|先把地圖畫完/.test(dt) && (await page.evaluate(() => window.__g2.S.scene)) !== 'settle', dt.slice(0, 30)); await talk(page);
    // ---- 製圖桌 ----
    await hit(page, 'desk'); await W(500); await talk(page);
    rec(`${T}-6`, '製圖桌：畫布與七項側欄出現', await page.locator('#d5-cv').count() === 1 && await page.locator('#d5-side section').count() === 7);
    await shot(page, `${T}-03-製圖桌初始`);
    const block = async () => { await page.locator('#d5-done').click(); await W(250); const t = await alan(page); await talk(page); return t; };
    let t = await block(); rec(`${T}-7`, '擋：沒有標題', /還沒有名字/.test(t), t.slice(0, 24));
    await page.locator('#d5-title').fill('外婆的地圖'); await page.locator('#d5-title').dispatchEvent('change'); await W(150);
    t = await block(); rec(`${T}-8`, '擋：沒有會合符號', /還沒標/.test(t), t.slice(0, 24));
    await page.locator('[data-sym="B"]').click(); await W(200); await talk(page);
    t = await block(); rec(`${T}-9`, '擋：符號不在玩家的推理結論', /和推理的結論不一樣/.test(t), t.slice(0, 24));
    // 點畫布放符號（真的點 A 的位置）
    const [ax, ay] = await page.evaluate(() => window.G2MapMaker.siteAt('A')); const bb = await page.locator('#d5-cv').boundingBox();
    await page.evaluate(([ax]) => { const p = document.querySelector('.d5-paper'), c = document.querySelector('#d5-cv'); p.scrollLeft = Math.max(0, ax * c.clientWidth - p.clientWidth / 2); }, [ax]);
    await page.locator('#d5-cv').evaluate((c, ay) => { const r = c.getBoundingClientRect(); document.querySelector('.d5-map').scrollBy(0, r.top + ay * r.height - innerHeight / 2); }, ay); await W(150);
    const bb2 = await page.locator('#d5-cv').boundingBox(); await page.mouse.click(bb2.x + ax * bb2.width, bb2.y + ay * bb2.height); await W(250); await talk(page);
    rec(`${T}-10`, '點畫布上的 A：會合符號貼到 A', (await page.evaluate(() => window.__g2.S.d5.map.sym)) === 'A');
    // 證據鏈：只放一層不能完成
    for (const id of ['cands', 'rail']) if (await page.locator(`[data-layer=${id}]`).isChecked()) { await page.locator(`[data-layer=${id}]`).click(); await W(120); await talk(page); }
    await page.locator('[data-layer=change]').click(); await W(150); await talk(page);
    t = await block(); rec(`${T}-11`, '擋：只放「土地變遷」一層（缺候選記號）', /三個記號/.test(t), t.slice(0, 24));
    await page.locator('[data-layer=cands]').click(); await W(150); await talk(page);
    t = await block(); rec(`${T}-12`, '擋：缺環域／步行路線（無法排除第三處）', /環域|步行路線/.test(t), t.slice(0, 24));
    await page.locator('[data-layer=change]').click(); await W(120); await page.locator('[data-layer=walk]').click(); await W(150); await talk(page);
    t = await block(); rec(`${T}-13`, '擋：缺土地變遷（無法分出兩塊地）', /土地變遷/.test(t), t.slice(0, 24));
    await page.locator('[data-layer=change]').click(); await W(120); await page.locator('[data-style=pencil]').click(); await W(120);
    await page.locator('[data-note]').first().click(); await W(120);
    t = await block(); const ev = await page.evaluate(() => ['E14', 'E15', 'E16'].map(k => window.__g2.EV.status(window.__g2.S, k)).join(','));
    rec(`${T}-14`, '四項條件＋證據鏈都滿足 → 完成；E14～E16 有效', /完成了/.test(t) && ev === '有效,有效,有效', ev + '｜' + t.slice(0, 16));
    await talk(page); await shot(page, `${T}-04-製圖完成`);
    const png = await page.evaluate(() => document.querySelector('#d5-cv').toDataURL('image/png').length); rec(`${T}-15`, 'PNG 可匯出（file://、canvas 未被污染）', png > 50000, png + ' bytes');
    // 自訂標題可用、地圖成品不存圖片進存檔
    const sz = await page.evaluate(() => localStorage.getItem('dalin2-dev-save').length); rec(`${T}-16`, '存檔只存選項（不存圖片）：大小 < 200 KB', sz < 200000, sz + ' chars');
    // 手帖
    await page.locator('#d5-back').click(); await W(400); await talk(page);
    await page.evaluate(() => window.__g2.openNotebook('goal')); await W(500); await shot(page, `${T}-05-手帖調查地圖`);
    rec(`${T}-17`, '黃昏手帖收藏玩家地圖（含 PNG 按鈕）', await page.locator('.d5-nb img').count() === 1 && await page.locator('#nb-d5png').count() === 1);
    await page.keyboard.press('Escape'); await W(300); if (await page.locator('#modal:not([hidden]) .x, #modal:not([hidden]) [data-close]').count()) await page.locator('#modal:not([hidden]) .x, #modal:not([hidden]) [data-close]').first().click().catch(() => {});
    await page.evaluate(() => window.__g2.render()); await W(300);
    // 重新整理 → 繼續
    await page.reload(); await page.waitForSelector('#app > *'); await page.locator('#go-cont').click(); await W(600); await talk(page);
    const r = await page.evaluate(() => ({ day: window.__g2.S.day, done: window.__g2.S.d5.mapDone, sym: window.__g2.S.d5.map.sym, title: window.__g2.S.d5.map.title, ev: window.__g2.EV.status(window.__g2.S, 'E16') }));
    rec(`${T}-18`, '重新整理 →「繼續遊戲」：第五日、地圖與證據都在', r.day === 5 && r.done === 1 && r.sym === 'A' && r.title === '外婆的地圖' && r.ev === '有效', JSON.stringify(r));
    rec(`${T}-19`, '重新整理後不重播第三凹槽亮光', /^lit,lit,lit$/.test(await sock(page)), await sock(page));
    // 舊存檔相容：拿掉 d5 → 讀檔補預設值，不壞
    await page.evaluate(() => { const k = 'dalin2-dev-save', o = JSON.parse(localStorage.getItem(k)); const st = o.state || o; delete st.d5; localStorage.setItem(k, JSON.stringify(o)); });
    await page.reload(); await page.waitForSelector('#app > *'); await page.locator('#go-cont').click(); await W(600); await talk(page);
    const o2 = await page.evaluate(() => ({ day: window.__g2.S.day, d5: window.__g2.S.d5 && window.__g2.S.d5.step, chest: !!document.querySelector('.room .fx-chest') }));
    rec(`${T}-20`, '舊存檔（沒有 d5 欄位）讀入：補預設值、事務所正常', o2.day === 5 && o2.d5 === 'office' && o2.chest, JSON.stringify(o2));
    await talk(page);
    // 回到完成狀態後結束第五日
    await page.evaluate(() => { const g = window.__g2; g.D5.dev.fill('done'); g.save(); g.render(); }); await talk(page);
    await page.evaluate(() => window.__g2.D5._review()); await W(300); await talk(page); await page.locator('#d5-back').click(); await W(300); await talk(page);
    await solveBoard5(page); await talk(page);   // UR-031：E17 推理草稿完成後才能結束第五日
    await hit(page, 'door'); await W(400); await talk(page);
    if (await page.locator('.cf-ok, #cf-ok, [data-ok]').count()) await page.locator('.cf-ok, #cf-ok, [data-ok]').first().click();
    await W(400); await talk(page);
    const sc = await page.evaluate(() => window.__g2.S.scene); if (sc === 'settle') { await settle(page); await shot(page, `${T}-06-第五日結算`); }
    rec(`${T}-21`, '地圖完成、推理草稿（E17）寫好後從門口結束第五日 → 結算', sc === 'settle', sc);
  } catch (e) { rec(`${T}-ERR`, '測試程式中斷', false, e.message.split('\n')[0]); await shot(page, `${T}-中斷`).catch(() => {}); }
  rec(`${T}-E`, '全程無頁面例外／Console 錯誤', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close(); }
await browser.close(); const ok = res.filter(Boolean).length; console.log(`\n${ok}/${res.length} 通過`); process.exit(ok === res.length ? 0 : 1);
