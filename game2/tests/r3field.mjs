// 黃昏事務所 2.0｜R3 第三日外勤（D03-S01 林伯＋蒸汽機車、D03-S03 地方文史工作室）、PR-15 文件卡、PR-04 手繪圖紙張：瀏覽器流程測試
// 層級：瀏覽器操作測試（Playwright、headless Chromium、file://、網路封鎖），開發者模式獨立測試存檔；不是真機、不是真人試玩。
// 用法（專案根目錄）：node game2/tests/r3field.mjs [--shots <資料夾>]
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
async function open(dev, motion) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\//, r => SITE && r.request().url().startsWith(SITE) ? r.continue() : r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errs.push('Console：' + m.text()); });
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S)));
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(80); };
const shot = async (page, n) => { if (shotDir) { await page.waitForTimeout(400); await page.screenshot({ path: `${shotDir}/${n}.png` }); } };
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); for (let i = 0; i < 90; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { await page.waitForTimeout(250); if (!(await page.locator('#vn:not([hidden])').count())) return i; } await page.locator('#vn').click(); } return -1; };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await talk(page); };
const go = async (page, dev, id) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); await tap(page, `#sched [data-go="${id}"]`, dev); if (await page.locator('#sb-yes').count()) await tap(page, '#sb-yes', dev); await page.waitForSelector('#fd'); };
const spot = (page, id, dev) => tap(page, `#fd .fx-spot[data-spot="${id}"]`, dev);
const finish = async (page, dev) => { await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done', { timeout: 8000 }); await tap(page, '#fd-done', dev); await page.waitForTimeout(200); };

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  // ---------- 第三日兩項外勤 ----------
  { const { ctx, page, errs } = await open(dev);
    try {
      await jump(page, 3);
      await page.evaluate(() => { const g = window.__g2, s = g.S; s.d3.lin = true; g.SC.add(s, 3, 'D03-S01'); g.SC.add(s, 3, 'D03-S03'); g.save(); g.render(); });
      // D03-S01 林伯
      await go(page, dev, 'D03-S01'); await talk(page);
      const bg = await page.locator('#fd .fx-bg').getAttribute('src'); const src = await page.locator('#fd .fx-src').textContent();
      await shot(page, `${dev}-lin`);
      await spot(page, 'num', dev); await talk(page); await page.waitForSelector('#ov'); const numTxt = await page.locator('#ov').innerText(); await tap(page, '#ov-x', dev);
      const trainQ = await page.locator('#fd [data-q="train"]').count();
      const doneBefore = await page.locator('#fx-done').isDisabled();
      await tap(page, '#fd [data-q="when"]', dev); await talk(page);
      const note = await page.locator('#fd .fx-panel').innerText();
      await finish(page, dev); let s = await S(page);
      rec(`${P}-L01`, '林伯：場景用 IMG_3097 蒸汽機車照片；來源標「型號、年代、用途尚未查證」、林伯虛構', /IMG_3097/.test(bg) && /尚未查證/.test(src) && /虛構/.test(src), bg);
      rec(`${P}-L02`, '車輛觀察：號碼牌放大只寫照片可見的「357」，不寫型號年代；看過車輛後才出現「這種火車」追問', /357/.test(numTxt) && /還不知道/.test(numTxt) && trainQ === 1, '');
      rec(`${P}-L03`, '口述紀錄與車輛觀察分開記；問到「什麼時候」前不能收工，之後收工得到 C05', doneBefore && /車輛觀察/.test(note) && /口述紀錄/.test(note) && s.collections.C05 && s.sched.field['D03-S01'].done, '');
      // D03-S03 文史工作室：開抽屜 → 離開 → 回來抽屜仍開 → 近景翻索引卡 → 展示板 → 選圖 → 收工
      await go(page, dev, 'D03-S03'); await talk(page);
      const bg3 = await page.locator('#fd .fx-bg').getAttribute('src');
      const lockedBoard = await (async () => { await spot(page, 'board', dev); await talk(page); await page.waitForSelector('#ov'); const t = await page.locator('#ov').innerText(); await tap(page, '#ov-x', dev); return t; })();
      const m1Early = await page.locator('#fd [data-mp="m1"]').count();
      const box0 = await page.locator('#fd .fx-bg').boundingBox();
      await spot(page, 'cabinet', dev); await talk(page);
      const patch = await page.locator('#fd .fx-patch').count(); const box1 = await page.locator('#fd .fx-bg').boundingBox();
      await shot(page, `${dev}-studio-open`);
      await tap(page, '#fx-leave', dev); await page.waitForTimeout(300);
      await go(page, dev, 'D03-S03'); await talk(page);
      const patchAgain = await page.locator('#fd .fx-patch').count();
      await spot(page, 'cabinet', dev); await page.waitForSelector('#ov'); const closeImg = await page.locator('#ov img').first().getAttribute('src');
      await tap(page, '#ov-act-idxNone', dev); const blankCard = await page.locator('#fx-idx-slot').innerText();
      await tap(page, '#ov-act-idxMap', dev); await talk(page); const mapCard = await page.locator('#fx-idx-slot').innerText(); await shot(page, `${dev}-studio-drawer`);
      await tap(page, '#ov-act-back', dev); await page.waitForTimeout(200);
      await spot(page, 'board', dev); await talk(page); await page.waitForSelector('#ov'); const boardTxt = await page.locator('#ov').innerText(); await tap(page, '#ov-x', dev);
      await spot(page, 'desk', dev); await talk(page); await page.waitForSelector('#ov .doc-news'); await shot(page, `${dev}-studio-desk`); await tap(page, '#ov-x', dev);
      await tap(page, '#fd [data-mp="m2"]', dev); await page.waitForSelector('#ov'); await tap(page, '#ov-act-use', dev); const wrong = await page.locator('#vn .tx').innerText(); await talk(page);
      await tap(page, '#fd [data-mp="m1"]', dev); await page.waitForSelector('#ov'); await tap(page, '#ov-act-use', dev); await page.waitForTimeout(200);
      await tap(page, '#fd [data-drawer="close"]', dev); await page.waitForTimeout(400); const patchClosed = await page.locator('#fd .fx-patch').count();
      await finish(page, dev); s = await S(page);
      rec(`${P}-W01`, '文史工作室改用新場景 SC-11（不再用資料室 library.jpg）', /SC-11\.webp/.test(bg3), bg3);
      rec(`${P}-W02`, '查索引卡前：展示板地圖看不出年代來源，交通圖甲不列入', /沒有說明牌/.test(lockedBoard) && m1Early === 0, '');
      rec(`${P}-W03`, '索引櫃：點擊後抽屜只用局部覆蓋（SC-11A）開啟，背景圖位置大小不變', patch === 1 && JSON.stringify(box0) === JSON.stringify(box1), JSON.stringify([box0, box1]).slice(0, 120));
      rec(`${P}-W04`, '離開後再進入：抽屜仍是開啟狀態（進度保存在外勤 prog）', patchAgain === 1, '');
      rec(`${P}-W05`, '抽屜近景（SC-11B）翻索引卡：空白卡說未登錄；交通圖登錄卡＝1966 年製、存放展示板', /SC-11B/.test(closeImg) && /還沒登錄/.test(blankCard) && /1966/.test(mapCard) && /展示板/.test(mapCard), '');
      rec(`${P}-W06`, '查到登錄卡後展示板才說明是交通圖甲；工作桌剪報用 PR-15A 文件卡；選 1985 年圖會被提醒', /交通圖甲/.test(boardTxt) && /1985/.test(wrong), wrong.slice(0, 40));
      rec(`${P}-W07`, '可關上抽屜；選交通圖甲後收工 → C07（練習版）；不寫入 K- 證據', patchClosed === 0 && s.collections.C07 && s.sched.field['D03-S03'].done && s.sched.field['D03-S03'].prog.put.pick === 'm1', '');
      rec(`${P}-WERR`, '第三日外勤無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-WERR`, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, dev + '-err3'); }
    await ctx.close(); }
  // ---------- PR-15 文件卡（D04-S02）與放大閱讀 ----------
  { const { ctx, page, errs } = await open(dev);
    try {
      await jump(page, 4);
      await page.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 4, 'D04-S02'); g.save(); g.render(); });
      await go(page, dev, 'D04-S02'); await talk(page);
      const kinds = [];
      for (const k of ['book', 'shelf', 'map']) { await spot(page, k, dev); await talk(page); await page.waitForSelector('#ov .doc'); kinds.push(await page.locator('#ov .doc').getAttribute('class'));
        if (k === 'book') { const box = await page.locator('#ov .doc').boundingBox(); rec(`${P}-P01b`, 'R3.1：短剪報剪裁成上半張（不留大片空白欄位）', /clip/.test(kinds[0]) && box.height < box.width * 1.0, `${Math.round(box.width)}×${Math.round(box.height)}`); await shot(page, `${dev}-doc-news`); }
        if (k === 'shelf') { await shot(page, `${dev}-doc-gov`);
          const fit = await page.evaluate(() => { const c = document.querySelector('#ov .doc').getBoundingClientRect(); return [...document.querySelectorAll('#ov .doc .df')].every(f => { const r = f.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1 && r.top >= c.top - 1 && r.bottom <= c.bottom + 1 && f.scrollWidth <= f.clientWidth + 2; }); });
          rec(`${P}-P02`, '公文卡：所有文字欄位都在卡片內、不溢出', fit, '');
          const lost = await page.locator('#ov .doc-lost').count(), dup = await page.locator('#ov .ov-read').count();
          rec(`${P}-P02b`, 'R3.1：沒記載的編號／日期畫成缺損（不補字）；側欄不再重複原文', lost >= 3 && dup === 0 && !/○/.test(await page.locator('#ov .doc').innerText()), `缺損 ${lost}、重複 ${dup}`);
          await tap(page, '#ov .doc-zoom', dev); await page.waitForSelector('#doc-read'); const zw = (await page.locator('#doc-read .doc').boundingBox()).width, cw = (await page.locator('#ov .doc').boundingBox()).width;
          await shot(page, `${dev}-doc-zoom`); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
          rec(`${P}-P03`, '放大閱讀：卡片放大（Esc 關閉後物件檢視仍在）', zw > cw * 1.15 && !(await page.locator('#doc-read').count()) && (await page.locator('#ov').count()) === 1, `${Math.round(cw)}→${Math.round(zw)}`); }
        await tap(page, '#ov-x', dev); }
      rec(`${P}-P01`, '停閉紀錄三種文件用三種版型：剪報 PR-15A、公文 PR-15B、地籍通知 PR-15C', /doc-news/.test(kinds[0]) && /doc-gov/.test(kinds[1]) && /doc-land/.test(kinds[2]), kinds.join(','));
      rec(`${P}-PERR`, '文件卡無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-PERR`, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, dev + '-errP'); }
    await ctx.close(); }
}
// ---------- PR-04：原稿與配準副本的紙張，和程式幾何用同一組變換 ----------
{ const { ctx, page, errs } = await open('desktop');
  try {
    await jump(page, 2);
    await tap(page, '#today-obj', 'desktop'); await page.waitForSelector('#sk-svg', { state: 'attached' });
    const orig = await page.evaluate(() => { const im = document.querySelector('#sk-svg .sk-paper'); return im ? [im.getAttribute('href'), !im.hasAttribute('transform'), !document.querySelector('.tmpnote')] : null; });
    await tap(page, '#m-x', 'desktop'); await talk(page);
    await page.evaluate(() => { window.__g2.KD.dev.fill('reg'); window.__g2.S.d2.room = 'maproom'; window.__g2.save(); window.__g2.render(); });
    await tap(page, '#mr-desk', 'desktop'); await page.waitForSelector('#ref-svg'); await talk(page);
    const r = await page.evaluate(() => {
      const im = document.querySelector('#ref-svg .sk-paper'); if (!im) return { err: '沒有配準副本紙張' };
      const P = window.__g2.S.evidence.results.E04.result.params, G = window.GIS, svg = document.querySelector('#ref-svg');
      const x = +im.getAttribute('x'), y = +im.getAttribute('y'), w = +im.getAttribute('width'), h = +im.getAttribute('height');
      const m = im.transform.baseVal.consolidate().matrix; let worst = 0;
      [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(([u, v]) => { const sx = m.a * u + m.c * v + m.e, sy = m.b * u + m.d * v + m.f, q = G.applyAffine(P, [u, v]); worst = Math.max(worst, Math.hypot(sx - q[0], sy + q[1])); });
      const op = document.querySelector('#k-op'); return { worst, op: im.getAttribute('opacity'), slider: !!op, read: (document.querySelector('.k-reg') || {}).textContent || '' /* UR-018：技術說明收進摺疊區，改讀 textContent（內容仍須存在） */ };
    });
    await shot(page, 'desktop-d2-reg');
    let opAfter = null;
    if (!r.err) { await page.locator('#k-op').fill('80'); await page.locator('#k-op').dispatchEvent('change'); opAfter = await page.evaluate(() => [document.querySelector('#ref-svg .sk-paper').getAttribute('opacity'), window.__g2.S.d2.paperOp]); }
    rec('D-K00', 'PR-04 原稿：手繪圖用 PR-04 紙張當背景（無變換），線稿仍由程式畫；不再顯示「暫用」標示', orig && /PR-04/.test(orig[0]) && orig[1] && orig[2], JSON.stringify(orig));
    rec('D-K01', 'PR-04 配準副本：紙張四角經 SVG 變換的位置＝applyAffine 逐點運算（誤差 < 0.001 m）', !r.err && r.worst < 1e-3, r.err || `最大誤差 ${r.worst}`);
    rec('D-K02', '透明度滑桿只改顯示並存檔；面板列出由控制點計算的旋轉、縮放、平移', !r.err && r.slider && opAfter && +opAfter[0] === 0.8 && opAfter[1] === 0.8 && /旋轉/.test(r.read) && /縮放/.test(r.read), JSON.stringify(opAfter));
    rec('D-KERR', 'PR-04 無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { rec('D-KERR', '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, 'errK'); }
  await ctx.close(); }
// ---------- 減少動畫：抽屜開啟沒有動畫 ----------
{ const { ctx, page, errs } = await open('desktop', 'reduce');
  try {
    await jump(page, 3);
    await page.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 3, 'D03-S03'); g.save(); g.render(); });
    await go(page, 'desktop', 'D03-S03'); await talk(page); await spot(page, 'cabinet', 'desktop'); await talk(page);
    const a = await page.evaluate(() => { const p = document.querySelector('#fd .fx-patch'); const cs = p && getComputedStyle(p); return p ? [cs.animationDuration, cs.opacity, document.documentElement.dataset.motion] : null; });
    rec('D-R01', '減少動畫：抽屜覆蓋立即出現（動畫 0 秒、不透明）', a && parseFloat(a[0]) === 0 && a[1] === '1', JSON.stringify(a));
  } catch (e) { rec('D-R01', '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 300)); }
  await ctx.close(); }
await browser.close();
results.forEach(r => console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.d ? '\n    ' + r.d : ''}`));
const f = results.filter(r => !r.ok).length; console.log(`\n合計 ${results.length}：通過 ${results.length - f}、失敗 ${f}`);
console.log('未覆蓋：真機觸控、真人試玩、跨瀏覽器。'); process.exit(f ? 1 : 0);
