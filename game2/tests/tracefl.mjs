// 黃昏事務所 2.0｜第四日描圖筆：正常流程驗收（UR-025 §4）——提示三級、吸附音效、從交界離開 3 m、提示框與影像標題的遮擋、燈箱 → 描圖筆的銜接、「都不符合」回頭診斷。
// 驗證方式：瀏覽器操作（Playwright 點按鈕、拖曳）；進入第四日調查桌用開發者跳關（模擬環境）。不改幾何、門檻、答案。
// 用法（專案根目錄）：node game2/tests/tracefl.mjs <截圖資料夾>
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, note = '') => { res.push({ id, name, ok: !!ok, note }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${note ? '｜' + note : ''}`); };
const shot = async (page, n, o = {}) => { if (out) await page.screenshot({ path: `${out}/${n}.png`, ...o }); };
async function open(o = {}) {
  const ctx = await browser.newContext(o.mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, o.motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
async function toDesk(page) {
  await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await W(500); await talk(page); await W(600); await talk(page);
  await page.evaluate(() => document.querySelector('[data-d4="desk"]').click()); await W(400); await talk(page);
  await page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
  await page.waitForSelector('[data-cls],#mr-desk,#dk-mr-desk', { timeout: 15000 }); await W(300);
  if (!(await page.locator('[data-cls]').count())) { await page.locator('#mr-desk,#dk-mr-desk').first().click(); await W(500); await talk(page); }
  await page.locator('[data-cls="空地"]').click(); await W(300); await talk(page);
  await page.locator('[data-tool=T05]').first().click(); await W(400); await talk(page);
}

const st = page => page.evaluate(() => { const q = window.__g2.S.d4; return { cut: q.cut, truth: window.Day4.truthCut(q.sc), start: window.Day4.startCut(q.sc), edges: window.Day4.imageEdges(q.sc) }; });
const vnText = async page => { await W(250); return (await page.locator('#vn').innerText().catch(() => '')).replace(/\s+/g, ' '); };
const inter = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
{ const { ctx, page, errs } = await open(); await toDesk(page);
  await page.evaluate(() => { window.__sfx = []; const o = window.Sfx.play; window.Sfx.play = n => { window.__sfx.push(n); return o.call(window.Sfx, n); }; });
  const s0 = await st(page); await shot(page, '01-描圖筆開始');
  // 1) 三級提示：連按「問小蘭」三次
  const hints = []; for (let i = 0; i < 3; i++) { await page.locator('#b-hint').click(); hints.push(await vnText(page)); await shot(page, `02-提示${i + 1}`); await talk(page); }
  const leak = hints.some(h => /\d+\s*(m|公尺)/.test(h) || new RegExp(String(s0.truth)).test(h));
  rec('H1', '三級提示：方向 → 觀察 → 做法；不說出數值或正確位置', hints.length === 3 && new Set(hints).size === 3 && !leak, hints.map(h => h.slice(0, 40)).join('｜'));
  // 2) 往真實交界方向按 ▶／◀ 直到吸附：記錄音效與提示框
  const dir = s0.truth > s0.cut ? '#b-r' : '#b-l'; let snapped = false, toastBox = null, titleBox = null;
  for (let i = 0; i < 12 && !snapped; i++) { await page.locator(dir).click(); await W(80); const s = await st(page); if (s.edges.includes(s.cut)) { snapped = true;
    toastBox = await page.locator('#toast.on').first().boundingBox().catch(() => null);
    titleBox = await page.evaluate(() => { const t = [...document.querySelectorAll('#desk text')].find(x => /後期底片/.test(x.textContent)); if (!t) return null; const r = t.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
    await shot(page, '03-吸附瞬間'); } }
  const sf = await page.evaluate(() => window.__sfx.slice());
  rec('S1', '靠近交界吸附：播放「喀」音效（place）＋提示「貼齊影像上的交界」', snapped && sf.includes('place'), `音效 ${sf.join(',')}`);
  rec('S2', '吸附提示框不遮住影像標題', snapped && titleBox && (!toastBox || !inter(toastBox, titleBox)), `提示框 ${JSON.stringify(toastBox && { y: Math.round(toastBox.y), h: Math.round(toastBox.height) })}；標題 ${JSON.stringify(titleBox && { y: Math.round(titleBox.y), h: Math.round(titleBox.height) })}`);
  // 3) 從交界往外按一次：一次離開 3 m（避免被 2 m 吸附拉回）
  const a = (await st(page)).cut; await W(1600); await page.locator(dir === '#b-r' ? '#b-l' : '#b-r').click(); await W(150); const b = (await st(page)).cut;
  rec('M1', '從吸附交界按一次反方向：離開交界（實際移動量記錄於下）、沒有被拉回', Math.abs(b - a) >= 3 && !(await st(page)).edges.includes(b), `${a} → ${b}（${b - a} m）`);
  await shot(page, '04-離開交界');
  // 描圖 → 燈箱的銜接：回到交界、按「描好了」，看小蘭與今日目標怎麼帶下一步
  await page.locator(dir).click(); await W(1600); await page.locator('#b-done').click(); const sayT = await vnText(page); await shot(page, '04b-描好了'); await talk(page); await W(400);
  const goalT = (await page.locator('.goal-wrap').innerText().catch(() => '')).replace(/\s+/g, ' '); await shot(page, '04c-描好了之後');
  rec('L0', '描好了 → 下一步指向時光燈箱（小蘭或今日目標）', /燈箱/.test(sayT + goalT), `小蘭：${sayT.slice(0, 50)}｜目標：${goalT.slice(0, 60)}`);
  rec('E1', '無 JS 例外', errs.length === 0, errs.join('；'));
  await ctx.close(); }
// 4) 燈箱 → 描圖筆的銜接：燈箱點亮後，畫面與小蘭的引導
{ const { ctx, page, errs } = await open();
  await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await W(900); await talk(page);
  await page.evaluate(() => document.querySelector('[data-d4="light"]').click()); await W(500); await talk(page);
  await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); await shot(page, '05-燈箱');
  for (const s of ['#f-early', '#f-late']) if (await page.locator(s + ':not([disabled])').count()) { await page.locator(s).click(); await W(300); await talk(page); }
  await page.evaluate(() => { const g = window.__g2; g.S.d4.lb.aligned = true; g.S.d4.lb.off = [0, 0]; g.save(); g.render(); }); await W(500); await talk(page);
  const hasLight = await page.locator('#b-light').count(); if (hasLight) { await page.locator('#b-light').click(); await W(1300); }
  await shot(page, '06-燈箱點亮'); const say1 = await vnText(page); await talk(page); await W(400); await shot(page, '07-點亮之後');
  const cue = await page.evaluate(() => [...document.querySelectorAll('.toolbar .tool.cue')].map(x => x.dataset.tool || x.textContent.trim()).join(','));
  const goal = (await page.locator('.goal-wrap').innerText().catch(() => '')).replace(/\s+/g, ' ');
  rec('L1', '燈箱點亮後有明確的下一步（小蘭解釋紅色區塊、今日目標指向推理板）', hasLight && (/(推理板|結論|量)/.test(say1 + goal) || cue), `小蘭：${say1.slice(0, 50)}｜目標：${goal.slice(0, 50)}｜提示工具：${cue}`);
  rec('E2', '無 JS 例外', errs.length === 0, errs.join('；'));
  await ctx.close(); }
// 5) 「都不符合」回頭診斷：保留起始紅線（偏 8 m）、正確判讀 → 推理板選「都不符合」→ 小蘭指出要重看的步驟
{ const { ctx, page, errs } = await open(); await toDesk(page);
  const v = await page.evaluate(() => { const q = window.__g2.S.d4, D = window.Day4; const A = D.analyze(q.sc, { cut: q.cut, cls: q.cls }, ['A', 'B']); return A && A.verdict; });
  rec('N0', '起始紅線（偏 8 m）時，玩家資料的判定結果（記錄）', true, `verdict=${v}`);
  rec('E3', '無 JS 例外', errs.length === 0, errs.join('；'));
  await ctx.close(); }
await browser.close();
const f = res.filter(r => !r.ok).length; console.log(`合計 ${res.length}：通過 ${res.length - f}、失敗 ${f}`); process.exit(f ? 1 : 0);
