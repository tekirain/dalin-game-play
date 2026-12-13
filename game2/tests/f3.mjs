// 黃昏事務所 2.0｜R3.1 3F-3：對話自動播放／已讀快轉／對話紀錄、Esc 關彈窗、開場漫畫字幕與進度、手繪圖放大提示（Playwright，file://，離線）
// 層級：瀏覽器自動實測（點真實按鈕；「快轉」用 G2Vn.say 送兩次相同台詞來製造已讀）。用法（專案根目錄）：node game2/tests/f3.mjs
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const URL = pathToFileURL(resolve('game2/index.html')).href;
const browser = await chromium.launch();
const out = []; const rec = (id, dev, name, pass, note = '') => out.push({ id, dev, name, pass: !!pass, note });
const W = ms => new Promise(r => setTimeout(r, ms));
const SHD = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;   // R3.1 F5／05：驗收截圖
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  try {
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    // 開場漫畫：第一格起就有看得見的字幕與進度
    await page.locator('#go-new').click(); await page.waitForSelector('#comic');
    const c1 = await page.evaluate(() => ({ cap: document.querySelector('.comic-sr').textContent, prog: document.querySelector('.comic-prog').textContent, vis: getComputedStyle(document.querySelector('.comic-cap')).display === 'none' }));
    await page.locator('.comic-advance').click(); await W(200);
    const c2 = await page.evaluate(() => document.querySelector('.comic-prog').textContent);
    rec(`${P}-C1`, dev, '開場漫畫：UR-015 畫面下方不再有重複字幕；讀屏文字第一格「偵探走進事務所。」、進度 1／9；下一格 2／9', c1.vis && c1.cap === '偵探走進事務所。' && c1.prog === '1／9' && c2 === '2／9', JSON.stringify(c1) + c2);
    { const st = []; for (let i = 0; i < 2; i++) { await page.locator('.comic-advance').click(); await W(500); st.push(await page.evaluate(() => { const c = document.querySelector('#comic'), v = c.querySelector('.comic-view').getBoundingClientRect(), cp = c.querySelector('.comic-cap').getBoundingClientRect(); return { solo: c.classList.contains('solo'), p: c.dataset.panel, w: Math.round(v.width), capBelow: cp.top >= v.bottom - 1, capHidden: getComputedStyle(c.querySelector('.comic-cap')).display === 'none' }; })); }
      rec(`${P}-C2`, dev, dev === 'mobile' ? '手機直式漫畫：單格放大（第 3～4 拍＝第 2 格），沒有重複字幕（UR-015）' : '桌機漫畫：維持整頁逐格出現（不切單格）', dev === 'mobile' ? st.every(x => x.solo && x.p === '2' && x.capHidden && x.w <= 375) : st.every(x => !x.solo), JSON.stringify(st)); }
    await page.locator('.comic-skip').click(); await W(300);
    const drain = async () => { for (let k = 0; k < 3; k++) { for (let i = 0; i < 60 && await page.locator('#vn:not([hidden])').count(); i++) { await page.locator('#vn').click().catch(() => {}); await W(220); } await W(800); } };
    await drain();
    // 對話：紀錄、Esc 只關紀錄、自動播放、快轉已讀
    const lines = [['alan', '測試台詞一：今天先看舊信。'], ['me', '測試台詞二：信封裡還有東西。'], ['alan', '測試台詞三：好，我們開始。']];
    // UR-004：對話框沒有常駐按鈕。桌機用鍵盤（L 紀錄、A 自動、Ctrl 快轉），手機用手勢（往上滑＝紀錄、按住＝快轉、自動播放在設定）
    const ctr = async () => { const b = await page.locator('#vn').boundingBox(); return [b.x + b.width / 2, b.y + b.height * 0.75]; };
    const openLog = async () => { if (dev !== 'mobile') return page.keyboard.press('l'); const [x, y] = await ctr(); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 30, { steps: 3 }); await page.mouse.move(x, y - 80, { steps: 3 }); await page.mouse.up(); };
    const ff = async () => { if (dev !== 'mobile') return page.keyboard.press('Control'); const [x, y] = await ctr(); await page.mouse.move(x, y); await page.mouse.down(); await W(750); await page.mouse.up(); };
    const noOps = await page.evaluate(() => { const o = document.querySelector('#vn .vn-ops'); return !o || getComputedStyle(o).display === 'none'; });
    let p1 = page.evaluate(L => window.G2Vn.say(L).then(() => 'done'), lines); await W(300);
    await openLog(); await W(300);
    const log = await page.locator('#vn-log').innerText(), tx0 = await page.locator('#vn .tx').innerText();
    await page.keyboard.press('Escape'); await W(200);
    const logClosed = await page.locator('#vn-log').isHidden(), vnStill = await page.locator('#vn').isVisible(), tx1 = await page.locator('#vn .tx').innerText();
    rec(`${P}-V1`, dev, `對話紀錄：沒有常駐按鈕；${dev === 'mobile' ? '在對話框往上滑' : '按 L'}打開、列出已說的話、不會跳下一句；Esc 只關紀錄、對話還在`, noOps && /測試台詞一/.test(log) && logClosed && vnStill && tx0 === tx1 && /測試台詞一/.test(tx1), log.slice(0, 40));
    if (dev === 'mobile') await page.evaluate(() => window.G2Vn.auto(true)); else await page.keyboard.press('a');
    const pressed = await page.evaluate(() => window.G2Vn.auto());
    await W(4200); const txA = await page.locator('#vn .tx').innerText().catch(() => '');
    if (dev === 'mobile') await page.evaluate(() => window.G2Vn.auto(false)); else await page.keyboard.press('a');
    const offA = !(await page.evaluate(() => window.G2Vn.auto()));
    rec(`${P}-V2`, dev, `自動播放：${dev === 'mobile' ? '設定裡打開' : '按 A'}後會自己往下一句；再切一次關閉`, pressed === true && offA && !/測試台詞一/.test(txA), txA.slice(0, 20));
    for (let i = 0; i < 6 && await page.locator('#vn:not([hidden])').count(); i++) { await page.locator('#vn').click(); await W(250); }
    await p1;
    p1 = page.evaluate(L => window.G2Vn.say(L).then(() => 'done'), lines); await W(300);
    const skipOn = true; await ff(); await W(400);
    const ended = await page.locator('#vn').isHidden(), logAll = await page.evaluate(() => window.G2Vn.log().map(l => l.tx).join('|'));
    rec(`${P}-V3`, dev, `快轉已讀（${dev === 'mobile' ? '按住對話框' : '按 Ctrl'}）：看過的台詞可以快轉，全部看過就直接結束；跳過的句子仍寫進對話紀錄`, skipOn && ended && (logAll.match(/測試台詞三/g) || []).length >= 2, '');
    await p1;
    const fresh = page.evaluate(() => window.G2Vn.say([['alan', '第一次出現的新台詞。']]).then(() => 'done')); await W(300);
    await ff(); await W(400); const skipOff = await page.locator('#vn').isVisible() && /第一次出現/.test(await page.locator('#vn .tx').innerText()); await page.locator('#vn').click(); await fresh;
    rec(`${P}-V4`, dev, '沒看過的台詞不能快轉（快轉操作沒有反應，對話停在原句）', skipOff, '');
    // R3.1 待決 3：已讀跨工作階段保留（存檔選填 flags.vnRead）；新遊戲不帶舊已讀；不新增 localStorage 鍵
    const nRead = await page.evaluate(() => (JSON.parse(localStorage.getItem('dalin2-save') || '{}').state || JSON.parse(localStorage.getItem('dalin2-save') || '{}')).flags?.vnRead?.length || 0);
    await page.evaluate(() => sessionStorage.clear()); await page.reload(); await page.waitForSelector('#go-cont'); await page.locator('#go-cont').click(); await W(400); await drain();
    let p2 = page.evaluate(L => window.G2Vn.say(L).then(() => 'done'), lines); await W(300);
    const keep = true; await ff(); const keepEnd = await Promise.race([p2, W(1500).then(() => 'timeout')]);
    const keys = await page.evaluate(() => Object.keys(localStorage).sort().join(','));
    rec(`${P}-V5`, dev, '已讀跨工作階段：重新開啟（清掉分頁暫存）後「繼續遊戲」，看過的台詞仍可快轉；已讀記在存檔裡、沒有新增 localStorage 鍵', nRead > 0 && keep && keepEnd === 'done' && !/vn/.test(keys), JSON.stringify([nRead, keep, keepEnd, keys]));
await page.evaluate(() => sessionStorage.clear()); await page.reload(); await page.waitForSelector('#go-new'); await page.locator('#go-new').click(); await W(300); await page.getByRole('button', { name: '確認開始' }).click(); await W(400);
    if (await page.locator('.comic-skip').count()) await page.locator('.comic-skip').click(); await W(300); await drain();
    let p3 = page.evaluate(L => window.G2Vn.say(L).then(() => 'done'), lines); await W(300);
    const dbg = await page.evaluate(() => [document.querySelector('#vn .tx').textContent, window.__g2 && window.__g2.S.flags.vnRead, window.__g2 && window.__g2.S.scene]); await ff(); await W(400); const newOff = await page.locator('#vn').isVisible() && /測試台詞一/.test(await page.locator('#vn .tx').innerText()); for (let i = 0; i < 3; i++) { await page.locator('#vn').click(); await W(250); } await p3;
    rec(`${P}-V6`, dev, '新遊戲從空白已讀開始：上一份存檔看過的台詞，在新遊戲裡不算已讀（快轉停用）', newOff, JSON.stringify(dbg));
    // Esc 關一般彈窗（第二日手繪圖）
    await page.goto(URL + '?dev'); await page.waitForSelector('#app > *'); await page.locator('#go-new').click(); await W(300); if (await page.locator('.comic-skip').count()) await page.locator('.comic-skip').click(); await page.evaluate(() => document.querySelector('[data-jump="2"]').click()); await W(400);
    for (let i = 0; i < 40 && await page.locator('#vn:not([hidden]), #chap').count(); i++) { if (await page.locator('#chap').count()) await page.locator('#chap').click().catch(() => {}); else await page.locator('#vn').click().catch(() => {}); await W(200); }
    await page.addStyleTag({ content: '.dev{visibility:hidden}' });
    await page.locator('#today-obj, #dk-today').first().click(); await W(400);
    for (let i = 0; i < 20 && await page.locator('#vn:not([hidden])').count(); i++) { await page.locator('#vn').click().catch(() => {}); await W(200); }
    await page.waitForSelector('#sk-solo');
    await W(300); const sc = await page.evaluate(() => { const r = document.querySelector('#sk-solo svg').getBoundingClientRect(), v = document.getElementById('sk-solo'); return { l: r.left, r: r.right, t: r.top, b: r.bottom, vw: innerWidth, vh: innerHeight, over: v.scrollWidth > v.clientWidth + 2, tip: !!document.querySelector('.sk-tip') }; });

    rec(`${P}-F7`, dev, 'UR-005／006：手繪圖整張顯示在畫面內、不需捲動、沒有「點圖放大」', sc.l >= 0 && sc.r <= sc.vw + 1 && !sc.over && !sc.tip && (sc.r - sc.l) >= sc.vw * 0.7, JSON.stringify(sc));
    await page.keyboard.press('Escape'); await W(300);
    rec(`${P}-N10`, dev, 'Esc 關閉一般彈窗（手繪圖）', !(await page.locator('#sk-solo').count()) && await page.locator('#modal').isHidden(), '');
    // R3.1 F5：GIS 白話名詞（手帖「名詞」分頁）——依日解鎖、「新」小標只是可選入口、不強制開啟、無測驗
    const shot = async n => { if (SHD) { await W(300); await page.screenshot({ path: `${SHD}/${dev}-${n}.png` }); } };
    await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await page.locator('#go-cont').click(); await W(400);
    for (let i = 0; i < 30 && await page.locator('#vn:not([hidden]), #chap').count(); i++) { if (await page.locator('#chap').count()) await page.locator('#chap').click().catch(() => {}); else await page.locator('#vn').click().catch(() => {}); await W(200); }
    await page.waitForSelector('#b-note');
    { const badge = await page.locator('#b-note .nb-new').count(), forced = await page.locator('#modal').isVisible(); await shot('G1-新小標');
      await page.locator('#b-note').click(); await W(300); await page.locator('[data-tab="gloss"]').click(); await W(300); await shot('G2-名詞頁');
      const g = await page.evaluate(() => ({ n: document.querySelectorAll('.gl-it').length, nw: document.querySelectorAll('.gl-it .gl-new').length, ok: [...document.querySelectorAll('.gl-it')].every(e => /正式名稱：/.test(e.textContent) && /相關工具：/.test(e.textContent) && e.querySelector('p').textContent.length > 10),
        left: (document.querySelector('#modal').textContent.match(/還有 (\d+) 個名詞/) || [])[1], ids: [...document.querySelectorAll('.gl-it')].map(e => e.dataset.term).join(), quiz: !!document.querySelector('#modal input[type=radio], #modal [data-answer]') }));
      const seen = await page.evaluate(() => window.__g2.S.flags.glossSeen), badge2 = await page.locator('#b-note .nb-new').count();
      rec(`${P}-G1`, dev, 'F5 名詞：第二日有「新」小標但不自動開啟；名詞頁列第一～二日 9 個（白話＋正式名稱＋相關工具），其餘 5 個之後出現；沒有測驗', badge === 1 && !forced && g.n === 9 && g.nw === 9 && g.ok && g.left === '5' && !g.quiz && /crs/.test(g.ids) && /resid/.test(g.ids) && !/buffer/.test(g.ids), JSON.stringify([badge, forced, g]));
      await page.locator('[data-tab="gloss"]').click(); await W(200); const nw2 = await page.locator('.gl-it .gl-new').count();
      rec(`${P}-G2`, dev, '看過後：「新」小標消失、存檔記 glossSeen＝2（選填欄位）、再開不再標新', badge2 === 0 && seen === 2 && nw2 === 0, JSON.stringify([badge2, seen, nw2]));
      await page.keyboard.press('Escape'); await W(200);
      await page.evaluate(() => document.querySelector('[data-jump="3"]').click()); for (let i = 0; i < 40 && await page.locator('#vn:not([hidden]), #chap').count(); i++) { if (await page.locator('#chap').count()) await page.locator('#chap').click().catch(() => {}); else await page.locator('#vn').click().catch(() => {}); await W(200); }
      const b3 = await page.locator('#b-note .nb-new').count(); await page.locator('#b-note').click(); await W(300);   // 手帖記得上次的分頁（名詞），打開就是名詞頁
      if (!(await page.locator('.gloss').count())) { await page.locator('[data-tab="gloss"]').click(); await W(300); }
      const g3 = await page.evaluate(() => [...document.querySelectorAll('.gl-it .gl-new')].map(e => e.closest('.gl-it').dataset.term).join()); await shot('G3-第三日新名詞'); await page.keyboard.press('Escape'); await W(200);
      rec(`${P}-G3`, dev, '第三日：再出現「新」小標；新加入數化、環域分析、路網分析 3 個', b3 === 1 && g3 === 'digit,buffer,network', JSON.stringify([b3, g3])); }
    // R3.1-05：共用圖片檢視器——自由平移縮放（G2Pan）
    { const tf = () => page.evaluate(() => { const m = getComputedStyle(document.querySelector('#ov .pz-in')).transform; if (m === 'none') return { s: 1, tx: 0, ty: 0 }; const v = m.match(/-?[\d.]+/g).map(Number); return { s: +v[0].toFixed(3), tx: Math.round(v[4]), ty: Math.round(v[5]) }; });
      const boxes = () => page.evaluate(() => { const r = q => { const b = document.querySelector(q).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }; return { x: r('#ov-x'), c: r('#ov .pz-ctl'), p: r('#ov .ov-pic'), vw: innerWidth, vh: innerHeight }; });
      const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
      const drag = async (dx, dy) => { const p0 = await page.locator('#ov .ov-pic').boundingBox(); const x = p0.x + p0.width / 2, y = p0.y + p0.height / 2;
        if (dev === 'mobile') { const cdp = await ctx.newCDPSession(page); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx * i / 5, y: y + dy * i / 5 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
        else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 5 }); await page.mouse.up(); } await W(150); };
      const full = () => page.evaluate(() => { const i = document.querySelector('#ov .ov-pic img'), r = i.getBoundingClientRect(), x = document.querySelector('#ov-x').getBoundingClientRect();
        return { ar: +(i.naturalWidth / i.naturalHeight).toFixed(2), rar: +(i.clientWidth / i.clientHeight).toFixed(2), in: r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, w: Math.round(r.width), xv: x.top >= 0 && x.right <= innerWidth + 1, ctl: !!document.querySelector('#ov .pz-ctl'), pz: !!document.querySelector('#ov .pz') }; });
      await page.evaluate(() => { window.G2View.open({ kind: 'prop', img: 'art/props/PR-05A.webp', alt: '測試', title: '檢視器測試', html: '<p>一般證物</p>' }); }); await page.waitForSelector('#ov .ov-pic img'); await W(500);
      const f0 = await full(); await shot('V7-一般證物');
      rec(`${P}-V7`, dev, 'UR-002／006：一般證物沒有縮放按鈕與縮放手勢；以原比例完整顯示在畫面內；關閉鈕可見', !f0.ctl && !f0.pz && Math.abs(f0.ar - f0.rar) <= 0.03 && f0.in && f0.xv, JSON.stringify(f0));
      if (dev === 'mobile') { await page.setViewportSize({ width: 812, height: 375 }); await W(500); const fl = await full(); await shot('V8-手機橫式');
        rec(`${P}-V8`, dev, '手機橫式：證物完整、比例正確、關閉鈕可見', Math.abs(fl.ar - fl.rar) <= 0.03 && fl.in && fl.xv, JSON.stringify(fl)); await page.setViewportSize({ width: 375, height: 812 }); await W(400); }
      await page.keyboard.press('Escape'); await W(200);
      await page.evaluate(() => { window.G2View.open({ kind: 'photo', img: 'art/photos/IMG_3116.webp', alt: '測試', title: '局部放大', zoom: { x: 30, y: 60, s: 2 }, html: '<p>x</p>' }); }); await page.waitForSelector('#ov .ov-pic.ov-detail'); await W(500);
      const tz = await tf(); await shot('V9-細看處');
      await drag(-60, -40); const tzd = await tf();
      const pc = async () => { const b = await page.locator('#ov .ov-pic').boundingBox(); if (dev === 'mobile') await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await W(400); };
      await pc(); const tz2 = await tf(), fz = await full(); await shot('V9-整張'); await pc(); const tz3 = await tf(); await page.keyboard.press('Escape'); await W(200);
      rec(`${P}-V9`, dev, '指定細看處的照片：起始 200%、可拖曳；點一下看整張（原比例、不裁切）、再點回細看處；沒有縮放按鈕', tz.s === 2 && (tzd.tx !== tz.tx || tzd.ty !== tz.ty) && tz2.s === 1 && tz3.s === 2 && !fz.ctl && Math.abs(fz.ar - fz.rar) <= 0.03, JSON.stringify([tz, tzd, tz2, tz3, fz]));
      await page.evaluate(() => window.__g2.render && document.querySelector('.tool[data-tool="T01"], .tool') && document.querySelector('.tool').classList.add('cue')); await W(200); await shot('V10-工具列用這個');
      const cueTop = await page.evaluate(() => getComputedStyle(document.querySelector('.tool.cue'), '::after').top);
      rec(`${P}-V10`, dev, dev === 'mobile' ? '手機工具列「用這個」改在按鈕內上緣，不被橫向捲動的工具列裁掉' : '桌機工具列「用這個」維持在按鈕上方', dev === 'mobile' ? cueTop === '2px' : cueTop === '-20px', cueTop); }
    rec(`${P}-E`, dev, '全程無 JS 例外', !errs.length, errs.join('；').slice(0, 200));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); }
  await ctx.close();
}
await browser.close();
for (const r of out) console.log(`${r.pass ? '✓' : '✗'} ${r.id} ${r.name}${r.note && !r.pass ? '\n    ' + r.note : ''}`);
const fail = out.filter(r => !r.pass).length;
console.log(`合計 ${out.length}：通過 ${out.length - fail}、失敗 ${fail}`);
console.log('未覆蓋：真機觸控滑動（以 scrollLeft 檢查）、螢幕閱讀器實測、真人試玩。');
process.exit(fail ? 1 : 0);
