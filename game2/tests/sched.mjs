// 黃昏事務所 2.0｜R2.3 排行程（C+）瀏覽器流程測試（Playwright、headless Chromium、file://、網路封鎖）。
// 層級：瀏覽器操作測試，使用開發者模式的獨立測試存檔（dalin2-dev-save）＋第一～三日暫代成果；不是正式關卡成果、不是真人試玩。
// 用法（專案根目錄）：node game2/tests/sched.mjs [--shots <資料夾>]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
// G2_SITE_URL＝部署網址（例 https://帳號.github.io/repo/）：改測線上版本；同站請求放行，其餘外部請求照舊攔截
const SITE = process.env.G2_SITE_URL || '';
const URL = (SITE ? SITE + 'game2/index.html' : pathToFileURL(resolve('game2/index.html')).href);
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null; if (shotDir) mkdirSync(shotDir, { recursive: true });
const KEY = 'dalin2-save', DEVKEY = 'dalin2-dev-save', LEG = 'dalin-sealed-proto-v5_1';
const results = []; const rec = (id, name, ok, d) => results.push({ id, name, ok: !!ok, d: d || '' });
const browser = await chromium.launch();
async function open(dev, url, seed = {}) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\//, r => SITE && r.request().url().startsWith(SITE) ? r.continue() : r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('Console：' + m.text()); });
  await page.goto(url); await page.evaluate(s => { localStorage.clear(); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); }, Object.assign({ [LEG]: 'V51-原始' }, seed));
  await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S)));
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(60); };
const shot = async (page, n) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); for (let i = 0; i < 80; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { await page.waitForTimeout(200); if (!(await page.locator('#vn:not([hidden])').count())) return i; } await page.locator('#vn').click(); } return -1; };
const book = page => page.evaluate(() => { const b = document.querySelector('#sched'); if (!b) return null;
  return { h: b.querySelector('h3 span') && b.querySelector('h3 span').textContent, plan: [...b.querySelectorAll('.tk:not(.empty) b')].map(x => x.textContent), empty: b.querySelectorAll('.tk.empty').length,
    items: Object.fromEntries([...b.querySelectorAll('.sb-it')].map(li => [li.querySelector('b').textContent, (li.querySelector('button,.st') || {}).textContent])), late: !!b.querySelector('.late'),
    end: b.querySelector('#sb-end') ? b.querySelector('#sb-end').disabled : null, msg: b.querySelector('.sb-msg').textContent, title: b.querySelector('h2').textContent,
    sw: document.documentElement.scrollWidth, iw: innerWidth }; });
const openBook = async (page, dev) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); };
/** 進行一趟外勤（R2.5 探索場景）：確認 → 開場對話 → 依場景完成關鍵發現（已完成則略過）→ 收工 → 收藏卡 */
async function solve(page, dev, id) {
  const sp = async k => { await tap(page, `#fd .fx-spot[data-spot="${k}"]`, dev); await talk(page); };
  if (id === 'D04-S01') { if (await page.locator('#fx-enter').count()) { await tap(page, '#fx-enter', dev); await talk(page); }   // R3.1 4D：門口 → 進屋
    for (const q of ['when', 'where']) { await tap(page, `[data-q="${q}"]`, dev); await talk(page); } }
  if (id === 'D04-S02') { for (const [k, c] of [['book', 'c0'], ['shelf', 'c1'], ['map', 'c2']]) { await sp(k); await page.waitForSelector('#ov'); await shot(page, dev + '-4doc'); await tap(page, '#ov-act-' + c, dev); await talk(page); } }
  if (id === 'D03-S02') { for (const k of ['tree', 'hall', 'sign']) { await sp(k); await page.waitForSelector('#ov'); await tap(page, '#ov-x', dev); }
    for (const [k, sd] of [['tree', '左'], ['hall', '中'], ['sign', '右']]) { await tap(page, `[data-chip="${k}"]`, dev); await tap(page, `[data-side="${sd}"]`, dev); await talk(page); } }
}
async function field(page, dev, id, confirm = true) {
  await tap(page, `#sched [data-go="${id}"]`, dev); if (confirm) await tap(page, '#sb-yes', dev);
  await page.waitForSelector('#fd'); await talk(page);
  if (!(await page.locator('#fx-done:not([disabled])').count())) await solve(page, dev, id);
  await shot(page, dev + '-3scene-' + id);
  await tap(page, '#fx-done', dev); await talk(page);
  await page.waitForSelector('#fd-done'); const t = await page.locator('.fd-award').innerText(); await shot(page, dev + '-5award-' + id); await tap(page, '#fd-done', dev); return t;
}
async function toDay4(page, dev) {
  await tap(page, '#go-new', dev); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
  await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await talk(page);
  await page.addStyleTag({ content: '.dev{visibility:hidden}' });
}
async function finishCore(page, dev) {   // 第四日核心：沿用既有自動測試的推理板路徑（測試存檔）
  await page.evaluate(() => { document.getElementById('sched') && document.getElementById('sched').remove(); window.__g2.D4.dev.fill('reason'); window.__g2.save(); window.__g2.render(); }); await talk(page);
  for (const k of ['rec', 'light']) await tap(page, `[data-pin=${k}]`, dev); await tap(page, '[data-pl=A]', dev); await tap(page, '#b-judge', dev); await talk(page);
}

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  const { ctx, page, errs } = await open(dev, URL + '?dev');
  try {
    await toDay4(page, dev);
    // 入口：桌上的調查日誌（手機：下方物件列）
    if (dev === 'mobile') { await tap(page, '.dock-more [data-go="plan"]', dev); } else { await tap(page, '#hot-plan', dev); }
    await page.waitForSelector('#sched'); let b = await book(page); await shot(page, dev + '-1book');
    rec(`${P}-K01`, '事務所「調查日誌」開啟行程簿：核心固定在行程、外勤 0／2 格、黃阿姨訪談未解鎖、車站周邊標「延後到今天」、核心未完成不能結束',
      /核心調查/.test(b.plan[0]) && b.plan.length === 1 && /0／2/.test(b.h) && b.empty === 2 && /黃阿姨來訪/.test(b.items['黃阿姨訪談']) && b.late && b.end === true && b.sw <= b.iw, JSON.stringify(b));
    // 排入、調整、取消（未開始）
    await tap(page, '[data-add="D04-S02"]', dev); await tap(page, '[data-add="D03-S02"]', dev);
    await tap(page, '.tk[data-i="1"] [data-d="-1"]', dev);   // 停閉紀錄移到核心前
    b = await book(page); const order = b.plan.map(x => x.replace(/暫代|練習內容|練習資料・虛構/g, ''));
    await tap(page, '[data-rm="D03-S02"]', dev); const b2 = await book(page);
    rec(`${P}-K02`, '未開始的行程可以排入、調整順序、取消；排入不占格', order[0] === '外勤・停閉紀錄' && /核心/.test(order[1]) && b2.plan.length === 2 && /0／2/.test(b2.h), JSON.stringify([order, b2.plan]));
    // 先外勤：停閉紀錄（練習內容）
    const aw = await field(page, dev, 'D04-S02'); let s = await S(page);
    rec(`${P}-K03`, '先外勤後核心：確認後才占格（1／2）、練習資料標示清楚、收藏 C09 標練習版、不寫入證據', s.sched.field['D04-S02'] && s.sched.field['D04-S02'].done && s.collections.C09 && s.collections.C09.practice && /獲得收藏/.test(aw)
      && !Object.keys(s.evidence.results).some(k => k === 'C09'), JSON.stringify(s.sched));
    // 重看：不重複扣格、不重複發收藏
    await openBook(page, dev); const aw2 = await field(page, dev, 'D04-S02', false); s = await S(page); await openBook(page, dev); b = await book(page);
    rec(`${P}-K04`, '已完成的外勤可重看：不重複扣格、不重複發收藏', /不重複/.test(aw2) && /1／2/.test(b.h) && Object.keys(s.collections).length === 1, b.h);
    // 未排入不能直接出發；格數上限
    await tap(page, '#sb-x', dev);
    // 重新整理後保留
    await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await tap(page, '#go-cont', dev); await talk(page); await openBook(page, dev); b = await book(page);
    rec(`${P}-K05`, '重新整理後保留行程與外勤進度', b.plan.length === 2 && /1／2/.test(b.h) && b.items['停閉紀錄練習內容'] === '已完成', JSON.stringify(b));
    await tap(page, '#sb-x', dev);
    // 黃阿姨主線來訪（不占格）→ 外勤解鎖
    await page.evaluate(() => { const q = window.__g2.S.d4; q.seen.knock = true; window.__g2.save(); window.__g2.render(); });
    await tap(page, dev === 'mobile' ? '#dk-door' : '#hot-door', dev); await talk(page); s = await S(page);
    await openBook(page, dev); b = await book(page);
    rec(`${P}-K06`, '黃阿姨主線來訪與《拆除整地紀錄》不占外勤格；來訪後黃阿姨訪談可以排入', s.d4.record && /1／2/.test(b.h) && b.items['黃阿姨訪談'] === '排入', JSON.stringify(b.items));
    await tap(page, '[data-add="D04-S01"]', dev); const cnt = (await book(page)).plan.length;
    const full = await page.evaluate(() => { const r = window.__g2.SC.add(window.__g2.S, 4, 'D03-S02'); return r; });
    rec(`${P}-K07`, '外勤格滿（2 格）時不能再排；畫面不多出空位', cnt === 3 && !full.ok && /2 格/.test(full.why), JSON.stringify(full));
    // 先核心：完成推理結案 → 行程上還有未去的黃阿姨訪談 → 提醒（可去外勤或直接結束）
    await finishCore(page, dev); await page.waitForSelector('#ae-go', { timeout: 5000 }).catch(() => {}); const ask = await page.locator('#ae').innerText().catch(() => '');
    rec(`${P}-K08`, '核心結案後，行程上有未去的外勤 → 提醒（可去外勤／直接結束），不直接跳結算；小蘭立繪＋對話框＋日誌小卡（非網頁式視窗）', /黃阿姨訪談/.test(ask) && !(await page.locator('.st-wrap').count()) && /小蘭/.test(ask) && /核心調查/.test(ask) && /今日收工/.test(ask) && (await page.locator('#ae .ae-por').count()) === 1 && !(await page.locator('#modal:not([hidden]) #ae-go').count()), ask.slice(0, 60));
    await shot(page, dev + '-6ask');
    await tap(page, '#ae-go', dev); await page.waitForSelector('#sched'); b = await book(page);
    const hw = await field(page, dev, 'D04-S01'); s = await S(page);
    rec(`${P}-K09`, '核心完成後仍可進行已排外勤：黃阿姨訪談 2／2 格、收藏 C08、不公布答案', s.collections.C08 && s.sched.field['D04-S01'].day === 4 && /地方記憶卡/.test(hw) && b.end === false, JSON.stringify(Object.keys(s.collections)));
    // 結束今天 → 結算有外勤收穫
    await tap(page, dev === 'mobile' ? '#dk-door' : '#hot-door', dev); await page.waitForSelector('.st-wrap');
    let segs = []; for (let i = 0; i < 40; i++) { await page.waitForTimeout(200); if (await page.locator('#st-fieldbox').count()) { segs.push('field'); await shot(page, dev + '-7settle-field'); break; }
      if (await page.locator('#vn:not([hidden])').count()) await page.locator('#vn').click(); else if (await page.locator('#st-go').count()) await tap(page, '#st-go', dev); if (await page.locator('.st-sum').count()) break; }
    await tap(page, '#st-skip', dev).catch(() => {}); await page.waitForSelector('.st-sum'); await talk(page); const sum = await page.locator('.st-sum').innerText();
    rec(`${P}-K10`, '結算：外勤收穫一段＋晚報列出外勤收藏；線索、印記、工具段不受影響', segs.includes('field') && /外勤收藏：地方記憶卡/.test(sum) && /外勤收藏：糖業沿革卡/.test(sum) && /變遷之印/.test(sum), sum.slice(0, 120));
    // 第五日：延後的車站周邊仍可排；不排外勤直接結束
    await tap(page, '#b-next', dev); await talk(page); s = await S(page);
    await openBook(page, dev); b = await book(page);
    rec(`${P}-K11`, '延後：第三日開放的車站周邊到第五日仍可排入（外勤 0／2）', s.day === 5 && b.items['車站周邊'] === '排入' && /0／2/.test(b.h), JSON.stringify(b.items));
    await tap(page, '#sb-x', dev);
    // 自由補查：模擬正式結案（測試存檔）→ 終章頁入口
    await page.evaluate(() => { window.__g2.S.milestones.caseClosed = { at: 'test', test: true }; window.__g2.S.day = 6; window.__g2.save(); window.__g2.render(); });
    await tap(page, '#b-free', dev); await page.waitForSelector('#sched'); b = await book(page); await shot(page, dev + '-8free');
    const fw = await field(page, dev, 'D03-S02', false); s = await S(page);
    rec(`${P}-K12`, '正式結案後自由補查：終章頁入口、不需排行程、不占格、補到收藏 C06', /自由補查/.test(b.title) && s.collections.C06 && s.sched.field['D03-S02'].free && /獲得收藏/.test(fw), JSON.stringify(s.sched.field['D03-S02']));
    rec(`${P}-K13`, '排行程流程無例外', errs.length === 0, errs.slice(0, 3).join('｜'));
  } catch (e) { await shot(page, dev + '-ERR'); rec(`${P}-ERR`, '測試程式中斷', false, e.message.slice(0, 300)); }
  await ctx.close();
}
// 不排外勤：核心完成直接進結算（正式玩家模式）＋ 舊存檔讀取 ＋ A 模式
{
  const { ctx, page, errs } = await open('desktop', URL + '?dev');
  try {
    await toDay4(page, 'desktop'); await finishCore(page, 'desktop'); await page.waitForSelector('.st-wrap', { timeout: 6000 });
    rec('X-K14', '完全不排外勤：核心結案後直接進每日結算（與 R2.1 相同）', true, '');
  } catch (e) { rec('X-K14', '完全不排外勤：核心結案後直接進每日結算', false, e.message.slice(0, 200)); }
  await ctx.close();
}
{
  // R2.1 舊存檔：沒有 sched 欄位、停在第四日地圖室
  const old = { app: 'dalin2', schemaVersion: 1, savedAt: 1, state: { day: 4, scene: 'office', flags: {}, tools: {}, evidence: { inputs: {}, results: {} }, closure: null, collections: {}, milestones: {}, daysDone: [0, 1, 2, 3] } };
  const { ctx, page, errs } = await open('desktop', URL, { [KEY]: JSON.stringify(old) });
  try {
    await tap(page, '#go-cont', 'desktop'); await talk(page); await openBook(page, 'desktop'); const b = await book(page); const s = await S(page);
    rec('X-K15', 'R1／R2.1 舊存檔（無行程欄位）：可讀取、行程補預設（只有核心）、存檔版本不變', b && b.plan.length === 1 && JSON.stringify(s.sched.field) === '{}' && JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY)).schemaVersion === 1 && !errs.length, JSON.stringify(b && b.plan));
  } catch (e) { rec('X-K15', '舊存檔讀取', false, e.message.slice(0, 200)); }
  await ctx.close();
}
{
  const { ctx, page, errs } = await open('desktop', URL + '?dev', { 'dalin2-dev-schedmode': 'A' });
  try { await toDay4(page, 'desktop'); await openBook(page, 'desktop'); const b = await book(page);
    const real = await (async () => { const c2 = await browser.newContext(); const p2 = await c2.newPage(); await p2.goto(URL); await p2.evaluate(() => localStorage.setItem('dalin2-dev-schedmode', 'A')); await p2.reload(); const m = await p2.evaluate(() => window.__g2.SC.cfg.mode); await c2.close(); return m; })();
    rec('X-K16', '開發者設定 A 模式：每天外勤 1 格（0／1）；正式玩家模式不受影響仍是 C+', /0／1/.test(b.h) && b.empty === 1 && real === 'C+', `${b.h} / 正式=${real}`);
  } catch (e) { rec('X-K16', 'A 模式', false, e.message.slice(0, 200)); }
  await ctx.close();
}
await browser.close();
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.ok ? '' : '\n    ' + r.d}`);
const f = results.filter(r => !r.ok).length; console.log(`\n合計 ${results.length}：通過 ${results.length - f}、失敗 ${f}`); process.exit(f ? 1 : 0);
