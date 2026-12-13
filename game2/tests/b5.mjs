// 黃昏事務所 2.0｜第五日最終推理板 C＋與 E17 正式寫入（UR-031 ①）
// 序章～第四日用開發者函式代填（模擬環境）；第四日推理板、第五日推理板全部是瀏覽器點擊。E17 不代填、不用測試值。
// 涵蓋：地圖前不能進推理板、E17 前不能結束第五日、錯卡說明、自由放參考角、錯紅線具體說明並標出、撤回、粉筆、三級提示、中途重新整理、
//       正確推理、三層分類、E17 有效且不是測試值、改地圖後 E17 仍有效、終章開箱檢查通過。
// 用法（專案根目錄）：node game2/tests/b5.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || ''; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, info = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${info ? '｜' + info : ''}`); };
const heard = [];
const say5 = p => p.locator('#b5-talk p').innerText();
const F5 = p => p.evaluate(() => { const f = G2Board5.facts(window.__g2.S); return { ids: f.ids, fail: Object.fromEntries(Object.keys(f.COND).map(q => [q, f.ids.filter(id => f.COND[q].measured(id) && f.COND[q].fail(id))])), sur: f.survivors, place: f.place }; });
const bd = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S.d5.bd)));
const talk = async page => { for (let i = 0; i < 160; i++) { await W(110); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (await page.locator('.ov-layer').count() && !(await page.locator('#vn:not([hidden])').count())) { await page.keyboard.press('Escape'); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; }
  heard.push(await page.evaluate(() => document.querySelector('#vn').textContent.replace(/\s+/g, ''))); await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const shot = async (page, n) => { if (out) await page.screenshot({ path: `${out}/${n}.png` }); };
const settle = async page => { await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click(); await page.waitForSelector('.st-sum'); await W(1500); await talk(page); };
const next = async page => { await page.locator('#b-next').click(); await W(500); await talk(page); };
const hit = async (page, k) => { const d = page.locator('#dk-' + k); if (await d.isVisible().catch(() => false)) return d.click(); return page.locator('#hot-' + k).click(); };
const st = page => page.evaluate(() => window.__g2.S.fin && window.__g2.S.fin.stage);
const resume = async page => { await page.reload(); await page.waitForSelector('#go-cont'); await page.locator('#go-cont').click(); await W(600); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); };
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D'; heard.length = 0;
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
    // ---- 第五日 ----
    await W(300); await talk(page);
    const h0 = heard.length; await hit(page, 'board'); await W(300); await talk(page);
    rec(`${T}-1`, '地圖完成前點推理板：小蘭說明要先畫地圖，不進推理板', await page.evaluate(() => window.__g2.S.d5.step) === 'office' && /推理草稿/.test(heard.slice(h0).join('')));
    await page.evaluate(() => { const g = window.__g2; g.D5.dev.fill('done'); g.save(); g.render(); }); await W(300); await talk(page);
    await page.evaluate(() => window.__g2.D5._review()); await W(400); await talk(page);
    const h1 = heard.length; await page.locator('#d5-back').click(); await W(400); await talk(page);
    const goal = await page.locator('#scene').innerText();
    rec(`${T}-2`, '林以安看完地圖後：小蘭提議在推理板寫推理草稿；目標改為「推理板」；E17 仍未取得', /推理草稿/.test(heard.slice(h1).join('')) && /推理板寫下最終推理草稿/.test(goal) && await page.evaluate(() => !window.__g2.S.evidence.results.E17));
    const h2 = heard.length; await hit(page, 'door'); await W(300); await talk(page);
    rec(`${T}-3`, 'E17 未完成時從門口不能結束第五日（小蘭提醒推理草稿）', await page.evaluate(() => window.__g2.S.day) === 5 && !(await page.locator('.st-wrap').count()) && /推理草稿還沒寫/.test(heard.slice(h2).join('')));
    await hit(page, 'board'); await W(500);
    rec(`${T}-4`, '進入推理板：三張便條、參考角、三個地點、手帖證據 8 張；遊戲工具列隱藏', await page.locator('.b5 .qnote[data-q]').count() === 3 && await page.locator('[data-ref]').count() === 1 && await page.locator('.b5 [data-cand]').count() === 3 && await page.locator('.b5-tray [data-ev]').count() === 8 && !(await page.locator('.toolbar').isVisible().catch(() => false)));
    await shot(page, `${T}-01-推理板初始`);
    const F = await F5(page);
    // 錯誤與自由整理
    await page.locator('.b5-tray [data-ev=E05]').click(); await page.locator('[data-q=dist]').click(); const t1 = await say5(page);
    rec(`${T}-5`, '把「手繪圖的偏差」釘到條件便條：說明它證明不了位置，退回手帖', /證明不了/.test(t1) && !(await bd(page)).pins.dist, t1.slice(0, 40));
    await page.locator('.b5-tray [data-ev=E09]').click(); await page.locator('[data-q=dist]').click(); const t2 = await say5(page);
    rec(`${T}-6`, '把路網卡釘到距離便條：說出兩者量的東西不同', /量的是「沿著舊路走多遠」/.test(t2) && /直線離車站、鐵道多遠/.test(t2), t2.slice(0, 50));
    for (const id of ['E05', 'R1', 'R2']) { await page.locator(`.b5-tray [data-ev=${id}]`).click(); await page.locator('[data-ref]').click(); }
    { const lo = JSON.stringify((await bd(page)).loose); rec(`${T}-7`, '傳聞與偏差卡可以自由放進參考角（不能定位，但值得記下）', lo === '["E05","R1","R2"]', lo + ' ' + (await say5(page)).slice(0, 40)); }
    await page.locator('.b5-tray [data-ev=E08]').click(); await page.locator('[data-q=dist]').click();
    const right = F.sur[0], wrong = F.ids.find(id => !F.fail.dist.includes(id));
    await page.locator(`[data-cand=${wrong}]`).click(); await page.locator('[data-q=dist]').click();
    await page.locator('#b5-go').click(); await W(200); const t3 = await say5(page);
    rec(`${T}-8`, `錯的紅線（距離→${wrong}）：提出推理時指出卡上的數字與條件，標出那條線`, /站不住/.test(t3) && /離車站/.test(t3) && await page.locator('.str.bad').count() === 1, t3.slice(0, 60));
    await shot(page, `${T}-02-錯誤紅線被標出`);
    await page.locator('#b5-undo').click(); await W(150);
    rec(`${T}-9`, '撤回：拿掉上一條紅線', (await bd(page)).lines.length === 0);
    const other = F.ids.find(id => id !== right && !F.fail.dist.includes(id)) || F.ids.find(id => id !== right);
    await page.locator(`[data-cand=${other}]`).click(); await page.locator('[data-pa=chalk]').click();
    await page.locator('#b5-go').click(); await W(150); const t4 = await say5(page);
    rec(`${T}-10`, '只有粉筆 ✕、沒有證據紅線：說明粉筆只是記號', /粉筆只是記號/.test(t4), t4.slice(0, 40));
    // 提示三級（不同、且不說出答案）
    const hs = []; for (let i = 0; i < 3; i++) { await page.locator('#b5-hint').click(); hs.push(await say5(page)); }
    rec(`${T}-11`, '提示三級：一次比一次具體，不說出答案', new Set(hs).size === 3 && !hs.some(h => /會合棚在|答案是/.test(h)), hs.map(h => h.slice(0, 14)).join('／'));
    // 中途重新整理
    await resume(page); await W(500);
    const b1 = await bd(page);
    rec(`${T}-12`, '中途重新整理：回到推理板，釘好的卡、參考角、粉筆都還在', await page.locator('.b5').count() === 1 && b1.pins.dist === 'E08' && b1.loose.length === 3 && b1.chalk.includes(other));
    await page.locator(`[data-cand=${other}]`).click(); await page.locator('[data-pa=chalk]').click();
    // 正確整理（依卡上的數字拉線）
    for (const [ev, q] of [['E08', 'dist'], ['E09', 'walk'], ['E13', 'change']]) { if ((await bd(page)).pins[q] !== ev) { await page.locator(`.b5-tray [data-ev=${ev}]`).click(); await page.locator(`[data-q=${q}]`).click(); } else await page.locator(`[data-q=${q}]`).click();
      for (const id of F.fail[q]) await page.locator(`[data-cand=${id}]`).click(); await page.locator(`[data-q=${q}]`).click(); }
    await page.locator(`[data-cand=${right}]`).click(); await page.locator('[data-pa=hunch]').click();
    await page.locator(`[data-cand=${right}]`).click(); await page.locator('[data-pa=circle]').click(); await W(400);
    await shot(page, `${T}-03-推理整理完成`);
    await page.locator('#b5-go').click(); await W(300);
    rec(`${T}-13`, '提出推理成功 → 直接寫推理草稿（UR-034：不再有三層分類題）', (await bd(page)).stage === 'done' && await page.locator('[data-slip], .sort-col').count() === 0);
        await W(300); await shot(page, `${T}-05-推理草稿完成`);
    await W(1200); const hd = heard.length; await talk(page); await W(300);
    const narr = heard.slice(hd).join('');
    const e17 = await page.evaluate(() => { const g = window.__g2, r = g.S.evidence.results.E17; return { st: g.EV.status(g.S, 'E17'), test: r && r.test, stub: r && r.stub, place: r && r.conclusion.place, cp: g.S.closure.place, step: g.S.d5.step }; });
    rec(`${T}-14`, '三層意義改由對話自然帶出（量出來的／推測／留給她自己的話）', /量出來的/.test(narr) && /推測/.test(narr) && /她自己的話/.test(narr));
    rec(`${T}-15`, 'E17 正式寫入：有效、不是測試值、不是暫代；結論＝第四日結案地點；回到事務所', e17.st === '有效' && !e17.test && !e17.stub && e17.place === e17.cp && e17.step === 'office', JSON.stringify(e17));
    // 改地圖後重新完成：E17 跟著更新（推理不變）
    await hit(page, 'desk'); await W(300); await talk(page);
    await page.evaluate(() => { const g = window.__g2; g.S.d5.map.style = g.S.d5.map.style === 'ink' ? 'pencil' : 'ink'; g.S.d5.mapDone = 0; g.save(); g.D5._review(); }); await W(300); await talk(page);
    rec(`${T}-16`, '改了地圖樣式、重新完成：E16 換版，E17 仍有效（同一份推理）', await page.evaluate(() => window.__g2.EV.status(window.__g2.S, 'E17') === '有效'));
    await page.locator('#d5-back').click(); await W(300); await talk(page);
    await shot(page, `${T}-06-第五日事務所_推理草稿完成`);
    await hit(page, 'door'); await W(300); await talk(page); await settle(page); await next(page); await W(400); await talk(page);
    const g0 = await page.evaluate(() => ({ day: window.__g2.S.day, en: document.querySelector('#b-open') && !document.querySelector('#b-open').disabled, fr: window.__g2.EV.finaleReady(window.__g2.S) }));
    rec(`${T}-17`, '終章開箱檢查：E17 沒有代填、不是測試值，打開木箱可以按', g0.day === 6 && g0.en && g0.fr.ok, JSON.stringify(g0.fr.bad));
    await shot(page, `${T}-07-終章開箱檢查_E17成立`);
    rec(`${T}-18`, '全程沒有 Console 錯誤', !errs.length, errs.slice(0, 3).join(' | '));
  } catch (e) { rec(`${T}-ERR`, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); await shot(page, `${T}-中斷`); }
  await ctx.close();
}
await browser.close();
const ok = res.filter(Boolean).length; console.log(`${ok}/${res.length} 通過`); process.exit(ok === res.length ? 0 : 1);
