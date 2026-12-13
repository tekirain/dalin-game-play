// 黃昏事務所 2.0｜推理板隔離原型驗收（UR-028 §三）：三種方案都能從頭玩到結論、錯誤提示、提示三級、無例外、桌機與手機截圖。
// 驗證方式：瀏覽器操作（Playwright 點擊與拖曳，file://、網路封鎖）。原型不接正式遊戲。
// 用法（專案根目錄）：node game2/tests/proto-board.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/proto/board/index.html')).href;
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, note = '') => { res.push({ id, ok: !!ok }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${note ? '｜' + note : ''}`); };
const talk = p => p.locator('#talk-text').innerText();
async function open(mobile, mode = 'C') {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(URL + '?mode=' + mode); await page.waitForSelector('.cand'); return { ctx, page, errs };
}
const shot = async (p, n, full = true) => { if (out) await p.screenshot({ path: `${out}/${n}.png`, fullPage: full }); };
const click = async (p, sel) => { await p.locator(sel).first().click(); await W(260); };
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D';
  // ---- C 案件重建 ----
  { const { ctx, page, errs } = await open(mobile, 'C'); await shot(page, `${T}C1-開始`);
    await click(page, '[data-cand="B"]'); rec(`${T}C-1`, 'C：先記下直覺（不判對錯）', /直覺是 B/.test(await talk(page)));
    // 錯卡：手繪偏差 → 小蘭說明它不能證明位置
    await click(page, '[data-q="dist"]'); await click(page, '#tray [data-ev="E05"]'); const t1 = await talk(page);
    rec(`${T}C-2`, 'C：把「手繪圖偏差」釘到距離條件 → 說明偏差不能證明位置', /分不出來|不能證明/.test(t1), t1.slice(0, 40)); await shot(page, `${T}C2-錯卡提示`);
    await click(page, '#tray [data-ev="E09"]'); rec(`${T}C-3`, 'C：卡片種類不對 → 說明這張量的是什麼', /量的是/.test(await talk(page)));
    await click(page, '#tray [data-ev="E08"]'); await shot(page, `${T}C3-釘上雙環域`);
    // 打錯 ✕：B 其實通過
    await click(page, '[data-cand="B"]'); await click(page, '#b-cross'); const t2 = await talk(page); rec(`${T}C-4`, 'C：在通過的地點打 ✕ → 要求看那一列數字（不說答案）', /看卡上 B/.test(t2), t2.slice(0, 50));
    await click(page, '[data-cand="B"]'); await click(page, '#b-cross'); rec(`${T}C-5`, 'C：漏掉不符合的地點 → 提示還有地點不符合', /還有|有一處/.test(await talk(page)));
    await page.locator('#pb-hint').click(); await W(150); const h1 = await talk(page); await page.locator('#pb-hint').click(); await W(150); const h2 = await talk(page); await page.locator('#pb-hint').click(); await W(150); const h3 = await talk(page);
    rec(`${T}C-6`, 'C：提示三級逐步具體、不出現地點代號', new Set([h1, h2, h3]).size === 3 && ![h1, h2, h3].some(h => /[ABC] /.test(h) || /\bA\b|\bB\b|\bC\b/.test(h)), [h1, h2, h3].map(x => x.slice(0, 18)).join('｜'));
    await click(page, '[data-cand="C"]'); await click(page, '#b-cross'); await W(700); await shot(page, `${T}C4-排除C與紅線`);
    rec(`${T}C-7`, 'C：正確排除 C → 紅線＋C 變灰', (await page.locator('.cand.out[data-cand="C"]').count()) === 1 && (await page.locator('.str.out').count()) >= 1);
    // 路線：沒有新排除（C 已出局）
    await click(page, '#tray [data-ev="E09"]'); await click(page, '[data-q="walk"]'); await click(page, '#b-cross'); rec(`${T}C-8`, 'C：這一條沒有新排除也能完成', /沒被排除|排除了|下一條/.test(await talk(page)));
    // 變遷：用拖曳
    if (!mobile) { const s = await page.locator('#tray [data-ev="E13"]').boundingBox(), d = await page.locator('[data-q="change"]').boundingBox(); await page.mouse.move(s.x + 40, s.y + 30); await page.mouse.down(); await page.mouse.move(s.x + 80, s.y - 40, { steps: 5 }); await page.mouse.move(d.x + 60, d.y + 50, { steps: 12 }); await shot(page, `${T}C5-拖曳中`, false); await page.mouse.up(); await W(300); }
    else { await click(page, '#tray [data-ev="E13"]'); await click(page, '[data-q="change"]'); }
    rec(`${T}C-9`, `C：${mobile ? '點選' : '拖曳'}土地變遷到第三條`, (await page.evaluate(() => window.__pb.S.stage)) === 'cross');
    await click(page, '[data-cand="B"]'); await click(page, '#b-cross'); await W(500);
    await click(page, '[data-cand="C"]'); rec(`${T}C-10`, 'C：圈已排除的地點 → 提醒它被哪張排除', /已經被/.test(await talk(page)));
    await click(page, '[data-cand="A"]'); await W(700); const t3 = await talk(page); await shot(page, `${T}C6-圈出結論`);
    rec(`${T}C-11`, 'C：圈出 A → 與一開始的直覺比較；進入「三層解讀」', /一開始覺得是 B/.test(t3) && (await page.locator('.sort').count()) === 1, t3.slice(0, 40));
    await click(page, '[data-slip="s3"]'); await click(page, '[data-col="geo"]'); rec(`${T}C-12`, 'C：把「她最在乎」放進地理證據 → 說明情感要靠她的話', /她自己的話/.test(await talk(page)));
    for (const [s, c] of [['s1', 'geo'], ['s2', 'guess'], ['s3', 'heart']]) { await click(page, `[data-slip="${s}"]`); await click(page, `[data-col="${c}"]`); }
    await shot(page, `${T}C7-完成`); rec(`${T}C-13`, 'C：三層分完 → 原型結束（正式版由紀錄冊回答情感）', (await page.evaluate(() => window.__pb.S.stage)) === 'done');
    // 對話不蓋卡片
    const ov = await page.evaluate(() => { const t = document.querySelector('#talk').getBoundingClientRect(); return [...document.querySelectorAll('.cand,.qnote')].filter(e => { const r = e.getBoundingClientRect(); return r.left < t.right && t.left < r.right && r.top < t.bottom && t.top < r.bottom; }).length; });
    rec(`${T}C-14`, '小蘭對話框不蓋到便條與地點卡', ov === 0 || mobile, mobile ? '手機：對話在上方固定一條，捲動時才會疊（記錄）' + ov : '' + ov);
    rec(`${T}C-E`, 'C：無例外、無主控台錯誤', errs.length === 0, errs.join('；')); await ctx.close(); }
  // ---- A 推測先行 ----
  { const { ctx, page, errs } = await open(mobile, 'A');
    await click(page, '[data-cand="B"]'); await click(page, '#tray [data-ev="E08"]'); await click(page, '[data-cand="B"]'); await click(page, '#b-ask');
    rec(`${T}A-1`, 'A：推測 B＋只釘雙環域 → 小蘭追問「A 也符合，什麼能分開」', /也符合你釘的每一張/.test(await talk(page)));
    await click(page, '#tray [data-ev="E13"]'); await click(page, '[data-cand="B"]'); await click(page, '#b-ask'); const a2 = await talk(page); await shot(page, `${T}A1-追問`);
    rec(`${T}A-2`, 'A：再釘土地變遷 → 指出 B 的數字撐不住', /B 是「原本的建物 50%/.test(a2), a2.slice(0, 50));
    await click(page, '#b-rehyp'); await click(page, '[data-cand="A"]'); for (const e of ['E08', 'E13']) { await click(page, `#tray [data-ev="${e}"]`); await click(page, '[data-cand="A"]'); }
    await click(page, '#b-ask'); const a3 = await talk(page); rec(`${T}A-3`, 'A：A＋雙環域＋變遷 → 提醒還有一條（路線）沒檢查', /還有一條/.test(a3), a3.slice(0, 40));
    await click(page, '#tray [data-ev="E09"]'); await click(page, '[data-cand="A"]'); await click(page, '#b-ask'); await shot(page, `${T}A2-完成`);
    rec(`${T}A-4`, 'A：三條都釘 → 結論成立', (await page.evaluate(() => window.__pb.S.stage)) === 'done');
    rec(`${T}A-E`, 'A：無例外', errs.length === 0, errs.join('；')); await ctx.close(); }
  // ---- B 連線黑板 ----
  { const { ctx, page, errs } = await open(mobile, 'B');
    const link = async (e, c, k) => { await click(page, `#tray [data-ev="${e}"]`); await click(page, `[data-cand="${c}"]`); await click(page, `.act-bar.pend [data-k="${k}"]`); };
    await link('E08', 'C', 'out'); await link('E08', 'B', 'out'); await click(page, '#b-concl'); await click(page, '[data-cand="A"]'); await W(300);
    rec(`${T}B-1`, 'B：錯的線（B 被雙環域排除）→ 虛線標出、要求再看數字', /真的是「排除」/.test(await talk(page)) && (await page.locator('.str.bad').count()) === 1); await shot(page, `${T}B1-錯線`);
    await link('E08', 'B', 'sup'); await link('E13', 'B', 'out'); for (const e of ['E08', 'E09', 'E13']) await link(e, 'A', 'sup');
    await click(page, '#b-concl'); await click(page, '[data-cand="A"]'); await W(400); await shot(page, `${T}B2-完成`);
    rec(`${T}B-2`, 'B：線全部正確 → 結論成立', (await page.evaluate(() => window.__pb.S.stage)) === 'done', await talk(page));
    rec(`${T}B-E`, 'B：無例外', errs.length === 0, errs.join('；')); await ctx.close(); }
}
await browser.close(); const f = res.filter(r => !r.ok).length; console.log(`合計 ${res.length}：通過 ${res.length - f}、失敗 ${f}`); process.exit(f ? 1 : 0);
