// 黃昏事務所 2.0｜R2.5 外勤探索與共用物件檢視：瀏覽器流程測試（Playwright、headless Chromium、file://、網路封鎖）。
// 2026-12-13 UR-011：場景分類標籤移到側欄「關於這裡」摺疊說明（預設收合），讀 .fx-src 改用 textContent（內容仍須存在；完成條件不變）
// 層級：瀏覽器操作測試，開發者模式的獨立測試存檔（dalin2-dev-save）；不是真人試玩。
// 用法（專案根目錄）：node game2/tests/field.mjs [--shots <資料夾>]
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
  await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S)));
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(60); };
const shot = async (page, n) => { if (shotDir) { await page.waitForTimeout(400); await page.screenshot({ path: `${shotDir}/${n}.png` }); } };
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); for (let i = 0; i < 80; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { await page.waitForTimeout(200); if (!(await page.locator('#vn:not([hidden])').count())) return i; } await page.locator('#vn').click(); } return -1; };
// 暗格文具：移開時先播 0.52 秒「拿起、淡出」（AN-33）才出對白；等對白出現再對話，避免 talk() 在動畫期間就返回
const pile = page => page.waitForSelector('#vn:not([hidden])', { timeout: 4000 }).catch(() => {});
const vnText = async page => { await page.waitForSelector('#vn:not([hidden])'); return page.locator('#vn .tx').innerText(); };
const used = page => page.evaluate(() => window.__g2.SC.used(window.__g2.S, window.__g2.S.day));
async function toDay4(page) {
  await page.locator('#go-new').click(); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
  await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await talk(page);
  await page.addStyleTag({ content: '.dev{visibility:hidden}' });
  await page.evaluate(() => { const q = window.__g2.S.d4; q.seen.knock = true; q.seen.huang = true; q.record = true; window.__g2.save(); window.__g2.render(); });
}
const go = async (page, dev, id, confirm) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); await tap(page, `#sched [data-go="${id}"]`, dev); if (confirm) await tap(page, '#sb-yes', dev); await page.waitForSelector('#fd'); };

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  const { ctx, page, errs } = await open(dev);
  try {
    await toDay4(page);
    await page.evaluate(() => { const S = window.__g2.S; window.__g2.SC.add(S, 4, 'D04-S01'); window.__g2.SC.add(S, 4, 'D04-S02'); window.__g2.save(); });
    // F01 黃阿姨：進入占 1 格 → 看花圃、問一題 → 中途離開
    await go(page, dev, 'D04-S01', true); await talk(page); const u1 = await used(page);
    await tap(page, '#fd .fx-spot[data-spot="garden"]', dev); await talk(page);
    // R3.1 4D：門口外景（IMG_3116）→ 進屋（SC-10 虛構室內）→ 訪談
    const outQ = await page.locator('[data-q]').count(), outBg = await page.locator('#fd .fx-bg').getAttribute('src'); await shot(page, dev + '-f0-huang-door');
    await tap(page, '#fx-enter', dev); const enterTx = await vnText(page); await talk(page);
    const inBg = await page.locator('#fd .fx-bg').getAttribute('src'), inSrc = await page.locator('#fd .fx-src').textContent(), inSpots = await page.locator('#fd .fx-spot').count(); await shot(page, dev + '-f0-huang-inside');
    rec(`${P}-F00`, '4D 黃阿姨：門口是 IMG_3116 現況照片、只有觀察點沒有問題；按「進屋裡坐」→ 進門對白 → SC-10 室內（標「虛構情境插畫」、不宣稱真實住宅）', outQ === 0 && /IMG_3116/.test(outBg) && /茶/.test(enterTx) && /SC-10/.test(inBg) && /虛構情境插畫/.test(inSrc) && /不代表任何真實住宅/.test(inSrc) && inSpots === 0, JSON.stringify([outQ, outBg, inBg, inSpots]));
    const playQ = await page.locator('[data-q="play"]').count();
    await tap(page, '[data-q="life"]', dev); await talk(page); await shot(page, dev + '-f1-huang');
    const doneOff = await page.locator('#fx-done[disabled]').count();
    await tap(page, '#fx-leave', dev); let s = await S(page); const r1 = s.sched.field['D04-S01'];
    rec(`${P}-F01`, '外勤可隨時離開：進入占 1 格；看物件解鎖新問題；未找到關鍵發現時「收工」不能按、不發收藏；進度保留', u1 === 1 && playQ === 1 && doneOff === 1 && !(await page.locator('#fd').count())
      && r1 && !r1.done && !s.collections.C08 && r1.prog.seen.garden && r1.prog.asked.life, JSON.stringify(r1 && r1.prog));
    // F02 重新整理 → 繼續 → 再進入不扣格、進度與物件標記都在、開場對話不重播
    await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await page.locator('#go-cont').click(); await talk(page);
    await go(page, dev, 'D04-S01', false); await page.waitForTimeout(300); const replayIntro = await page.locator('#vn:not([hidden])').count();
    const asked = await page.locator('[data-q="life"].done').count(); await tap(page, '#fx-out', dev); const seenMark = await page.locator('#fd .fx-spot.seen[data-spot="garden"]').count();
    await tap(page, '#fx-enter', dev); await page.waitForTimeout(200); const noReEnter = await page.locator('#vn:not([hidden])').count() === 0;
    rec(`${P}-F02`, '重新整理後再進入：不重複扣格（仍 1 格）、直接回到屋裡、已問問題保留；回門口已看物件仍標記；開場與進門對白不重播', (await used(page)) === 1 && replayIntro === 0 && seenMark === 1 && asked === 1 && noReEnter, `used=${await used(page)}`);
    // F03 問小蘭：依目前卡關原因（年代）逐級；問完年代後換成「範圍」
    const h = []; for (let i = 0; i < 3; i++) { await tap(page, '#b-hint', dev); h.push(await vnText(page)); await talk(page); }
    await tap(page, '[data-q="when"]', dev); await talk(page); await tap(page, '#b-hint', dev); const h2 = await vnText(page); await talk(page);
    rec(`${P}-F03`, '問小蘭三級提示符合當下進度：方向 → 工具 → 操作（年代）；問完年代後改提示範圍', /什麼時候/.test(h[0]) && /不做糖/.test(h[1]) && /點問題/.test(h[2]) && /那一片/.test(h2), h.concat(h2).join('｜').slice(0, 160));
    // F04 出示證據＋問範圍 → 關鍵發現 → 收工才發收藏
    await tap(page, '[data-show="record"]', dev); const showTxt = await vnText(page); await talk(page);
    await tap(page, '[data-q="where"]', dev); await talk(page); const note = await page.locator('.fx-note').innerText(); s = await S(page); const before = !!s.collections.C08;
    await shot(page, dev + '-f4-huang-key');
    await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done'); const aw = await page.locator('.fd-award').innerText(); await tap(page, '#fd-done', dev); s = await S(page);
    rec(`${P}-F04`, '出示《拆除整地紀錄》追問；年代與範圍記入筆記後才可收工；收工才取得 C08；不公布 A／B', /三分之二/.test(showTxt) && /搬回來/.test(note) && /走的那幾條路/.test(note) && !before && s.collections.C08 && /獲得收藏/.test(aw) && !/[AB] 地/.test(note + aw), note.slice(0, 80));
    // F05 已完成再進入：不扣格、不重複發收藏
    const nColl = Object.keys(s.collections).length; await go(page, dev, 'D04-S01', false); await page.waitForTimeout(200); await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done');
    const aw2 = await page.locator('.fd-award').innerText(); await tap(page, '#fd-done', dev); s = await S(page);
    rec(`${P}-F05`, '已完成的外勤可重看：不扣格、不重複發收藏', /不重複/.test(aw2) && Object.keys(s.collections).length === nColl && (await used(page)) === 1, aw2.slice(0, 30));
    // F06 停閉紀錄：翻文件、放錯不扣分、無關文件放一邊、三欄放對 → C09（練習版）
    await go(page, dev, 'D04-S02', true); await talk(page);
    await tap(page, '#fd .fx-spot[data-spot="book"]', dev); await talk(page); await page.waitForSelector('#ov'); await shot(page, dev + '-f6-doc');
    const paper = await page.locator('#ov').innerText();
    await tap(page, '#ov-act-c1', dev); const wrong = await vnText(page); await talk(page); s = await S(page); const putWrong = Object.keys(s.sched.field['D04-S02'].prog.put).length;
    await tap(page, '#ov-act-c0', dev); await page.waitForTimeout(200);
    await tap(page, '#fd .fx-spot[data-spot="book"]', dev); await page.waitForSelector('#ov'); await tap(page, '#ov-act-aside', dev); await page.waitForTimeout(200);
    for (const [k, c] of [['shelf', 'c1'], ['map', 'c2']]) { await tap(page, `#fd .fx-spot[data-spot="${k}"]`, dev); await talk(page); await page.waitForSelector('#ov'); await tap(page, '#ov-act-' + c, dev); await page.waitForTimeout(200); }
    await shot(page, dev + '-f6-records');
    const cols = await page.locator('.fx-cols').innerText(); await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done'); await tap(page, '#fd-done', dev); s = await S(page);
    const pr = s.sched.field['D04-S02'].prog;
    rec(`${P}-F06`, '停閉紀錄：自己翻文件（標練習資料）；分錯只提示、不扣分；無關文件可放一邊；三欄放對才收工 → C09 練習版', /練習資料/.test(paper) && /這份寫的好像是/.test(wrong) && putWrong === 0
      && pr.aside.d4 && pr.put.d1 === '停產' && pr.put.d2 === '建物' && pr.put.d3 === '土地用途' && /倉庫拆除/.test(cols) && s.collections.C09 && s.collections.C09.practice, cols.replace(/\n/g, ' ').slice(0, 80));
    // F07 車站周邊（正式結案後自由補查，不占格）：照片放大、左右判讀、放錯不扣分、附近照片標未查證
    await page.evaluate(() => { window.__g2.S.milestones.caseClosed = { at: 'test', test: true }; window.__g2.save(); });
    await go(page, dev, 'D03-S02', false); await talk(page);
    const src = await page.locator('.fx-src').textContent();
    await tap(page, '#fd .fx-spot[data-spot="sign"]', dev); await page.waitForSelector('#ov'); const zoom = await page.locator('#ov .ov-art.zoom').count(); await shot(page, dev + '-f7-zoom'); await tap(page, '#ov-x', dev);
    await tap(page, '[data-chip="sign"]', dev); await tap(page, '[data-side="左"]', dev); const wr = await vnText(page); await talk(page); s = await S(page); const p0 = Object.keys(s.sched.field['D03-S02'].prog.put).length;
    for (const k of ['tree', 'hall']) { await tap(page, `#fd .fx-spot[data-spot="${k}"]`, dev); await page.waitForSelector('#ov'); await tap(page, '#ov-x', dev); }
    for (const [k, sd] of [['tree', '左'], ['hall', '中'], ['sign', '右']]) { await tap(page, `[data-chip="${k}"]`, dev); await tap(page, `[data-side="${sd}"]`, dev); }
    await tap(page, '[data-photo="stele"]', dev); await page.waitForSelector('#ov'); const stele = await page.locator('#ov').innerText(); await shot(page, dev + '-f7-stele'); await tap(page, '#ov-x', dev);
    await shot(page, dev + '-f7-station');
    const u7 = await page.evaluate(() => window.__g2.SC.used(window.__g2.S, 4));
    await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done'); await tap(page, '#fd-done', dev); s = await S(page);
    rec(`${P}-F07`, '車站周邊：現況照片標拍攝時間（相機時間）與模糊處理；地標放大查看；左右放錯只提示；石碑標「未查證」；完成取得 C06、不占格', /2026-11-28 16:03/.test(src) && /模糊/.test(src) && zoom === 1 && /左邊、中間還是右邊/.test(wr) && p0 === 0
      && /未查證/.test(stele) && s.collections.C06 && s.sched.field['D03-S02'].free && u7 === 2, src.slice(0, 60));
    // F08 底片封套：抽屜中點封套 → 放大閱讀（程式文字）→ 放回不取出 → 再點 → 開封取出
    await page.evaluate(() => { window.__g2.S.d4.room = 'maproom'; window.__g2.S.d4.step = window.__g2.S.d4.step === 'closed' ? 'closed' : 'maproom'; window.__g2.S.d4.films = []; window.__g2.save(); window.__g2.render(); }); await talk(page);
    if (dev === 'mobile') { await tap(page, '#dk-m-cab', dev); await tap(page, '[data-drl="2"]', dev); } else await tap(page, '#dr-2', dev);
    await page.waitForTimeout(500); await tap(page, '[data-film="early"]', dev); await page.waitForSelector('#ov'); const sl = await page.locator('#ov').innerText(); await shot(page, dev + '-f8-sleeve');
    await tap(page, '#ov-act-back', dev); s = await S(page); const kept = s.d4.films.length;
    await tap(page, '[data-film="early"]', dev); await page.waitForSelector('#ov'); await tap(page, '#ov-act-open', dev); await talk(page); s = await S(page);
    rec(`${P}-F08`, '底片封套放大閱讀：封套圖＋程式寫的年代／資料類別／來源；「放回」不取出，「開封取出底片」才放到調查桌', /早期/.test(sl) && /年代/.test(sl) && /資料類別/.test(sl) && /虛構/.test(sl) && kept === 0 && s.d4.films.includes('early'), sl.replace(/\n/g, ' ').slice(0, 80));
    if (dev === 'desktop') {   // F09 鍵盤：Esc 關閉、焦點回到原物件
      await page.locator('[data-film="late"]').focus(); await page.keyboard.press('Enter'); await page.waitForSelector('#ov'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      const back = await page.evaluate(() => document.activeElement && document.activeElement.dataset.film);
      rec('D-F09', '物件檢視：Esc 關閉，焦點回到原本的物件', !(await page.locator('#ov').count()) && back === 'late', String(back));
    }
    rec(`${P}-F10`, '外勤與物件檢視流程無例外', errs.length === 0, errs.slice(0, 3).join('｜'));
  } catch (e) { await shot(page, dev + '-ERR'); rec(`${P}-ERR`, '測試程式中斷', false, e.message.slice(0, 300)); }
  await ctx.close();
}
// F11 減少動畫：設定為 reduce → --motion 0；外勤場景與物件檢視照常運作、轉場時間為 0
// R3.1 4E：第二日深度調查・調查桌暗格（D02-S02）——七步、中途離開恢復、只扣一次格、不動主線證據、結案後可補查
const bgOf = async page => (await page.locator('#fd .fx-bg').getAttribute('src')).split('/').pop();
const spotsOf = page => page.locator('#fd .fx-pic .fx-spot').evaluateAll(a => a.map(b => b.dataset.spot));
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D'; const { ctx, page, errs } = await open(dev); const sh = n => shot(page, dev + '-e' + n);
  try {
    await page.locator('#go-new').click(); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
    await page.evaluate(() => document.querySelector('[data-jump="2"]').click()); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden}' });
    const ev0 = JSON.stringify((await S(page)).evidence);
    await page.evaluate(() => { const S = window.__g2.S; window.__g2.SC.add(S, 2, 'D02-S02'); window.__g2.save(); });
    await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); const tk = await page.locator('#sched [data-id="D02-S02"] b').innerText();
    await tap(page, '#sched [data-go="D02-S02"]', dev); await tap(page, '#sb-yes', dev); await page.waitForSelector('#fd'); await talk(page);
    const head = await page.locator('.fx-head small').innerText(); const a0 = await bgOf(page), sp0 = await spotsOf(page); await sh('1-desk');
    await tap(page, '#fd .fx-spot[data-spot="top"]', dev); await talk(page); const sp1 = await spotsOf(page);
    await tap(page, '#fd .fx-spot[data-spot="drawer"]', dev); await talk(page); const b0 = await bgOf(page); await sh('2-drawer');
    rec(`${P}-E01`, '4E 行程標「深度調查」、進入占 1 格；A 桌面先看 → 才出現抽屜 → B 抽屜打開', /深度調查/.test(tk) && /深度調查/.test(head) && (await used(page)) === 1 && a0 === 'SC-06A.webp' && sp0.join() === 'top' && sp1.join() === 'top,drawer' && b0 === 'SC-06B.webp', JSON.stringify([tk, head, a0, sp0, sp1, b0]));
    await tap(page, '#fd .fx-spot[data-spot="books"]', dev); await pile(page); await talk(page); const sp2 = await spotsOf(page); await sh('3-moved1');
    await tap(page, '#fx-leave', dev);
    await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await page.locator('#go-cont').click(); await talk(page);
    await go(page, dev, 'D02-S02', false); await page.waitForTimeout(300); const replay = await page.locator('#vn:not([hidden])').count(); const b1 = await bgOf(page), sp3 = await spotsOf(page);
    rec(`${P}-E02`, '中途離開＋重新整理：從同一步繼續（抽屜開著、已移開的文具不再出現）、不再扣格、開場不重播', b1 === 'SC-06B.webp' && sp2.join() === 'papers,tools' && sp3.join() === 'papers,tools' && (await used(page)) === 1 && replay === 0, JSON.stringify([b1, sp2, sp3]));
    const h = []; for (let i = 0; i < 3; i++) { await tap(page, '#b-hint', dev); h.push(await vnText(page)); await talk(page); }
    const cue = await page.locator('#fd .fx-spot.cue').count();
    rec(`${P}-E03`, '問小蘭三級提示（方向 → 做法 → 位置），第三級標出熱點；沒有計時與扣分', /看不到/.test(h[0]) && /移到桌上/.test(h[1]) && /三堆/.test(h[2]) && cue === 1 && /不會扣分/.test(await page.locator('#fx-panel').innerText()), h.join('｜'));
    await tap(page, '#fd .fx-spot[data-spot="papers"]', dev); await pile(page); await talk(page); await tap(page, '#fd .fx-spot[data-spot="tools"]', dev); await pile(page); await talk(page);
    const c0 = await bgOf(page), sp4 = await spotsOf(page); await sh('4-board');
    await tap(page, '#fd .fx-spot[data-spot="ring"]', dev); await talk(page); const d0 = await bgOf(page); await sh('5-open');
    await tap(page, '#fd .fx-spot[data-spot="frag"]', dev); await page.waitForSelector('#ov'); await page.waitForTimeout(300); await sh('6-front');
    const front = await page.locator('#ov .ov-pic img').getAttribute('src'); await tap(page, '#ov-act-ok', dev); await talk(page);
    const e0 = await bgOf(page), doneOff = await page.locator('#fx-done[disabled]').count(); await sh('7-taken');
    rec(`${P}-E04`, '移開三堆文具 → C 活動底板 → 拉環 → D 暗格 → 拿起殘圖（PR-05A 正面）→ 底圖換成 E；沒翻背面前不能收工', c0 === 'SC-06C.webp' && sp4.includes('ring') && d0 === 'SC-06D.webp' && /PR-05A/.test(front) && e0 === 'SC-06E.webp' && doneOff === 1, JSON.stringify([c0, sp4, d0, front, e0]));
    await tap(page, '#fx-frag', dev); await page.waitForSelector('#ov'); await tap(page, '#ov-flip', dev); await page.waitForTimeout(300); await sh('8-back');
    const back = await page.locator('#ov .ov-pic img').getAttribute('src'), backTx = await page.locator('#ov .ov-back').innerText(); await tap(page, '#ov-act-ok', dev); await talk(page);
    const doneOn = await page.locator('#fx-done:not([disabled])').count(); await sh('9-ready');
    await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done'); const aw = await page.locator('.fd-award').innerText(); await sh('10-award'); await tap(page, '#fd-done', dev); const s = await S(page);
    rec(`${P}-E05`, '翻面看 PR-05B → 才能收工；收工發收藏 C04「殘圖碎片」（符號不判定，畫面不顯示收藏代號：UR-011）；主線證據不變', /PR-05B/.test(back) && /看不出來/.test(backTx) && doneOn === 1 && !/C0\d/.test(aw) && /殘圖碎片/.test(aw) && /不作為推理條件/.test(aw)
      && s.collections.C04 && s.sched.field['D02-S02'].done && JSON.stringify(s.evidence) === ev0 && (await used(page)) === 1, aw.slice(0, 80));
    rec(`${P}-E06`, '深度調查流程無例外', errs.length === 0, errs.slice(0, 3).join('｜'));
  } catch (e) { await shot(page, dev + '-E-ERR'); rec(`${P}-E-ERR`, '測試程式中斷', false, e.message.slice(0, 300)); }
  await ctx.close();
}
for (const dev of ['desktop', 'mobile']) {
  const { ctx, page, errs } = await open(dev, { 'dalin2-motion': 'reduce' });
  try {
    await toDay4(page); await page.evaluate(() => { window.__g2.SC.add(window.__g2.S, 4, 'D04-S02'); window.__g2.save(); });
    await go(page, dev, 'D04-S02', true); await talk(page); await tap(page, '#fd .fx-spot[data-spot="book"]', dev); await talk(page); await page.waitForSelector('#ov');
    const m = await page.evaluate(() => ({ motion: getComputedStyle(document.documentElement).getPropertyValue('--motion').trim(), dur: getComputedStyle(document.querySelector('#ov .ov-box')).transitionDuration, op: getComputedStyle(document.querySelector('#ov .ov-box')).opacity }));
    await shot(page, dev + '-f11-reduce'); await tap(page, '#ov-act-c0', dev); await page.waitForTimeout(150); await tap(page, '#fx-leave', dev);
    rec(`${dev === 'mobile' ? 'M' : 'D'}-F11`, '減少動畫模式：--motion 0、物件檢視轉場 0 秒且立即可見；外勤可操作與離開', m.motion === '0' && /^0s/.test(m.dur) && m.op === '1' && !(await page.locator('#fd').count()) && errs.length === 0, JSON.stringify(m));
  } catch (e) { rec(`${dev === 'mobile' ? 'M' : 'D'}-F11`, '減少動畫模式', false, e.message.slice(0, 200)); }
  await ctx.close();
}
await browser.close();
let pass = 0; for (const r of results) { if (r.ok) pass++; console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.ok ? '' : '\n    ' + r.d}`); }
console.log(`\n合計 ${results.length}：通過 ${pass}、失敗 ${results.length - pass}`);
process.exit(pass === results.length ? 0 : 1);
