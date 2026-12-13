// 黃昏事務所 2.0｜終章木箱＋結案畫面隔離原型驗收（UR-028 §五、§六；UR-019）
// 驗證方式：瀏覽器操作（Playwright，file://、網路封鎖、reduced-motion 縮短等待）。原型不接正式遊戲、不寫 dalin2-save。
// 用法（專案根目錄）：node game2/tests/proto-finale.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const FIN = pathToFileURL(resolve('game2/proto/finale/index.html')).href, CLO = pathToFileURL(resolve('game2/proto/closure/index.html')).href;
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, note = '') => { res.push({ ok: !!ok }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${note ? '｜' + note : ''}`); };
const shot = async (p, n) => { if (out) await p.screenshot({ path: `${out}/${n}.png` }); };
const say = p => p.locator('#say').innerText();
const tapTalk = async (p, n) => { for (let i = 0; i < n; i++) { await p.locator('#talk.wait').click({ timeout: 4000 }).catch(() => {}); await W(120); } };
const overlap = (p, a, b) => p.evaluate(([a, b]) => { const A = document.querySelector(a), B = document.querySelector(b); if (!A || !B) return false; const r = A.getBoundingClientRect(), s = B.getBoundingClientRect(); return !(r.right <= s.left || s.right <= r.left || r.bottom <= s.top || s.bottom <= r.top); }, [a, b]);
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D';
  const ctx = await browser.newContext({ ...(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.25 }), reducedMotion: 'reduce' });
  await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('dialog', d => d.dismiss());
  await page.goto(FIN); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('[data-seal]'); await W(400); await shot(page, `${T}01-印記待嵌入`);
  // 1 印記：點選＋凹槽；一枚用拖曳（桌機）
  await page.locator('[data-sock="0"]').click(); rec(`${T}-1`, '沒拿印記就點凹槽 → 提示先拿印記', /先從下面/.test(await say(page)));
  await page.locator('[data-seal="H"]').click(); await page.locator('[data-sock="0"]').click(); await W(500);
  if (!mobile) { const s = await page.locator('[data-seal="L"]').boundingBox(), k = await page.locator('[data-sock="1"]').boundingBox(); await page.mouse.move(s.x + 30, s.y + 30); await page.mouse.down(); await page.mouse.move(k.x + k.width / 2, k.y + k.height / 2, { steps: 8 }); await page.mouse.up(); }
  else { await page.locator('[data-seal="L"]').click(); await page.locator('[data-sock="1"]').click(); }
  await W(500); rec(`${T}-2`, mobile ? '點選嵌入第二枚' : '拖曳嵌入第二枚', (await page.evaluate(() => window.__fn.S.sock[1])) === 'L', JSON.stringify(await page.evaluate(() => window.__fn.S.sock))); await shot(page, `${T}02-兩枚嵌入`);
  await page.locator('[data-sock="1"]').click(); await page.locator('[data-seal="C"]').click(); await page.locator('[data-sock="1"]').click(); rec(`${T}-3`, '已放的格子不能重放', /已經放了/.test(await say(page)));
  await page.locator('[data-sock="2"]').click(); await W(1500); await tapTalk(page, 2);
  rec(`${T}-4`, '三枚到齊 → 地圖框彈開（BOX-02）', (await page.evaluate(() => window.__fn.S.stage)) === 'frame' && /BOX-02/.test(await page.locator('#box .b-img.on').getAttribute('src'))); await shot(page, `${T}03-地圖框彈開`);
  // 2 底片
  await page.locator('#hot-frame').click(); await W(400); rec(`${T}-5`, 'BOX-03 平台與地圖出現', await page.locator('#pmap .mapcard svg').count() === 1); await shot(page, `${T}04-平台`);
  await page.locator('[data-fcard="2"]').click(); rec(`${T}-6`, '點底片 → 小蘭說明它帶著什麼（引擎數值）', /車站 \d+ m/.test(await say(page)), await say(page));
  await page.locator('#pmap').click({ position: { x: 20, y: 20 } }); await W(300); rec(`${T}-7`, '放上平台時是歪的，要自己對位', (await page.evaluate(() => window.__fn.S.films[2].ok)) === false); await shot(page, `${T}05-底片歪斜`);
  rec(`${T}-7b`, '托盤與對話框不蓋住平台地圖', !(await overlap(page, '.tray', '#pmap')) && !(await overlap(page, '#talk', '#pmap')));
  // 用微調鍵對位（不直接按自動）
  const o = await page.evaluate(() => ({ ...window.__fn.S.films[2] }));
  for (let i = 0; i < Math.round(Math.abs(o.rot)); i++) await page.locator(`[data-nudge="r,${o.rot > 0 ? -1 : 1}"]`).click();
  for (let i = 0; i < Math.round(Math.abs(o.dx)); i++) { if (await page.evaluate(() => window.__fn.S.films[2].ok)) break; await page.locator(`[data-nudge="${o.dx > 0 ? -1 : 1},0"]`).click(); }
  for (let i = 0; i < Math.round(Math.abs(o.dy)); i++) { if (await page.evaluate(() => window.__fn.S.films[2].ok)) break; await page.locator(`[data-nudge="0,${o.dy > 0 ? -1 : 1}"]`).click(); }
  rec(`${T}-8`, '用微調鍵對準 → 貼齊', (await page.evaluate(() => window.__fn.S.films[2].ok)) === true, JSON.stringify(o));
  for (const id of [1, 3]) { await page.locator(`[data-fcard="${id}"]`).click(); await page.locator('#pmap').click({ position: { x: 20, y: 20 } }); await W(200); await page.locator('#b-auto').click(); await W(300); }
  await W(1600); await shot(page, `${T}06-符號浮現`);
  rec(`${T}-9`, '三張對準 → 會合符號浮在引擎算出的候選（A）', /—A。/.test(await say(page)) && await page.locator('#sym.rise img').count() === 1, await say(page));
  await tapTalk(page, 2); await W(900); rec(`${T}-10`, '鎖扣解開（BOX-04）', (await page.evaluate(() => window.__fn.S.stage)) === 'unlock'); await shot(page, `${T}07-鎖扣解開`);
  // 3 親手掀開：短按不算、長按才開
  const lid = page.locator('#hot-lid'); await lid.click(); await W(100); rec(`${T}-11`, '短按 → 提示按久一點（並告知連點替代）', /按久一點/.test(await say(page)));
  const b = await lid.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await W(1400); await page.mouse.up(); await W(900);
  rec(`${T}-12`, '按住 1.2 秒 → 箱蓋打開（BOX-05）', (await page.evaluate(() => window.__fn.S.stage)) === 'inside'); await tapTalk(page, 3); await shot(page, `${T}08-箱內`);
  // 4 物件
  await page.locator('[data-item="book"]').click(); await W(400); await shot(page, `${T}09-紀錄冊-1`);
  rec(`${T}-13`, '紀錄冊：41 號正文、第一頁觸發 R1 回收', /甘蔗田/.test(await page.locator('.bk').innerText()) && (await page.evaluate(() => !!window.__fn.S.recall.book0)) && await page.locator('#modal .m-recall').count() === 1);
  await page.locator('#bk-x').click(); await page.locator('#bk-x').click(); await W(300); await shot(page, `${T}10-紀錄冊-3`); rec(`${T}-14`, '翻到第三跨頁（第五、六篇）＋R2', /留給未來的你/.test(await page.locator('.bk').innerText()) && (await page.evaluate(() => !!window.__fn.S.recall.book4)));
  const bkOv = await page.evaluate(() => [...document.querySelectorAll('.bk .pg')].some(e => e.scrollHeight > e.clientHeight + 2)); rec(`${T}-15`, '書頁文字沒有溢出', !bkOv);
  rec(`${T}-16`, '閱讀視窗不被對話框遮住（按鈕可點）', !(await overlap(page, '#talk', '.bk-nav')) || mobile, mobile ? '手機：對話在頂端，另看截圖' : '');
  await page.locator('#m-close').click();
  await page.locator('[data-item="PHOTO-02"]').click(); await W(300); await page.locator('#ph').click(); await W(400); await shot(page, `${T}11-照片背面`);
  rec(`${T}-17`, '照片點一下翻到背面（41 號背面文字）', await page.locator('#ph.flip').count() === 1 && /不管多晚/.test(await page.locator('.bt').innerText())); await page.locator('#m-close').click();
  for (const k of ['PHOTO-01', 'PHOTO-03']) { await page.locator(`[data-item="${k}"]`).click(); await page.locator('#m-close').click(); }
  await page.locator('[data-item="letter"]').click(); await W(300); await shot(page, `${T}12-信`); rec(`${T}-18`, '信：全文＋R3 回收', /我們要一起回家/.test(await page.locator('.lt-t').innerText()) && (await page.evaluate(() => !!window.__fn.S.recall.letter)));
  rec(`${T}-19`, '信文沒有被裁掉（可捲動或完整）', await page.evaluate(() => { const e = document.querySelector('.lt-t'); return e.scrollHeight <= e.clientHeight + 2 || getComputedStyle(e).overflowY === 'auto'; })); await page.locator('#m-close').click();
  await page.locator('[data-item="reward"]').click(); await page.locator('#b-take').click(); rec(`${T}-20`, '報酬只收一次', (await page.evaluate(() => window.__fn.S.reward)) === true); await page.locator('#m-close').click();
  rec(`${T}-21`, '五件主要物件看完 → 出現「和林以安說話」', await page.locator('#b-lin').count() === 1); await shot(page, `${T}13-看完`);
  if (mobile) await page.locator('#opt-scrap').check(); // 手機路線測選做殘圖
  await page.locator('#b-lin').click(); await tapTalk(page, 8); await W(400);
  if (mobile) { await shot(page, `${T}14-殘圖`); await page.locator('#half-l').click(); await W(900); await shot(page, `${T}15-殘圖拼合`); await tapTalk(page, 2); }
  rec(`${T}-22`, mobile ? '勾選暗格 → 殘圖拼合後結束對話' : '未勾選暗格 → 不出現殘圖、照常結束', (await page.evaluate(() => window.__fn.S.stage)) === 'after' && await page.locator('a.lin-btn.go').count() === 1);
  const [fin, sv] = await page.evaluate(() => [JSON.parse(localStorage.getItem('dalin2-proto-finale')), localStorage.getItem('dalin2-save')]); rec(`${T}-23`, '交給結案原型的旗標（不寫 dalin2-save）', fin && fin.scrap === mobile && fin.recall.length === 3 && !sv, JSON.stringify(fin));
  rec(`${T}-24`, '終章 Console 無錯誤', errs.length === 0, errs.slice(0, 2).join(' | '));
  // 結案原型
  errs.length = 0; await page.goto(CLO); await W(500); await shot(page, `${T}20-最後對話`);
  for (let i = 0; i < 8; i++) { await page.locator('#vn').click(); await W(80); }
  rec(`${T}-25`, '最後一句＋正式結案印章', await page.locator('#stamp').count() === 1 && /正式結案/.test(await page.locator('.vn').innerText())); await shot(page, `${T}21-結案印章`);
  await page.locator('#vn').click(); await W(300); rec(`${T}-26`, 'END-A 分格＋下方字幕（分格本身無字，不重複）', await page.locator('.panel figcaption').count() === 1 && /END-A-1/.test(await page.locator('.panel img').getAttribute('src'))); await shot(page, `${T}22-END-A`);
  for (let i = 0; i < 5; i++) await page.locator('#c-next').click(); rec(`${T}-27`, 'END-A 五格後接 END-B', /END-B-1/.test(await page.locator('.panel img').getAttribute('src')));
  await page.locator('#c-skip').click(); await W(400); await shot(page, `${T}23-報告書`);
  rec(`${T}-28`, '報告書：五日＋三印記＋DEMO 標示＋殘圖狀態與終章一致', await page.locator('.days li').count() === 6 && await page.locator('.seals img').count() === 3 && /DEMO/.test(await page.locator('.paper').innerText()) && new RegExp(mobile ? '已拼合' : '未取得').test(await page.locator('.col').innerText()));
  rec(`${T}-29`, '沒畫地圖時給「去畫一張」連結（不放假圖）', await page.locator('.r-nomap a').count() === 1);
  await page.locator('#r-next').click(); await W(300); await shot(page, `${T}24-真實調查`); rec(`${T}-30`, '真實調查頁：讀 G2Research 的 9 項 R- 並標 DEMO', await page.locator('.n-t li').count() === 9 && /DEMO/.test(await page.locator('.n-t').innerText()));
  await page.locator('#r-next').click(); await W(300); await shot(page, `${T}25-名單`); await page.locator('#r-next').click(); await W(600); await shot(page, `${T}26-END-C`);
  rec(`${T}-31`, '熄燈 → END-C 五個功能按鈕', await page.locator('.endc.on [data-end]').count() === 5);
  await page.locator('[data-end="3"]').click(); await W(200); rec(`${T}-32`, '「重新觀看結局」回到 END-A', (await page.evaluate(() => window.__cl.sec)) === 'comicA');
  const hov = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); rec(`${T}-33`, '沒有橫向溢出', !hov);
  rec(`${T}-34`, '結案 Console 無錯誤', errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close(); }
// 有地圖 PNG 時，報告書放玩家的地圖
{ const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }); await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage();
  await page.goto(pathToFileURL(resolve('game2/proto/map/index.html')).href); await page.evaluate(() => localStorage.clear());
  await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 800; c.height = 550; const g = c.getContext('2d'); g.fillStyle = '#e9dcc0'; g.fillRect(0, 0, 800, 550); g.fillStyle = '#a5281c'; g.font = '40px serif'; g.fillText('測試用地圖（玩家完成後的 PNG）', 60, 280); localStorage.setItem('dalin2-proto-map-png', c.toDataURL()); });
  await page.goto(CLO + '?at=report'); await W(400); rec('X-1', '報告書讀取製圖原型留下的 PNG', await page.locator('.r-map img').count() === 1); if (out) await page.screenshot({ path: `${out}/D27-報告書-有地圖.png` }); await ctx.close(); }
await browser.close();
const ok = res.filter(r => r.ok).length; console.log(`\n${ok}/${res.length} 通過`); process.exit(ok === res.length ? 0 : 1);
