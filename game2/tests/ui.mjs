// 黃昏事務所 2.0｜R1 框架瀏覽器流程測試（Playwright 既有套件、headless Chromium、file://、網路全部封鎖、每組獨立瀏覽器環境）。
// 層級：瀏覽器操作測試。不碰使用者實際瀏覽器的存檔。不是真機、不是真人試玩。
// 用法（專案根目錄）：node game2/tests/ui.mjs [--shots <資料夾>]
import { chromium } from 'playwright';
import { solveBoard5 } from './lib-board5.mjs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
// G2_SITE_URL＝部署網址（例 https://帳號.github.io/repo/）：改測線上版本；同站請求放行，其餘外部請求照舊攔截
const SITE = process.env.G2_SITE_URL || '';
const URL = (SITE ? SITE + 'game2/index.html' : pathToFileURL(resolve('game2/index.html')).href);
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null; if (shotDir) mkdirSync(shotDir, { recursive: true });
const LEG = 'dalin-sealed-proto-v5_1', P4 = 'dalin2-exp4-save', GP = 'dalin2-gisproto-save', KEY = 'dalin2-save', DEVKEY = 'dalin2-dev-save';
const results = []; const rec = (id, dev, name, ok, d) => results.push({ id, dev, name, ok: !!ok, d: d || '' });
const browser = await chromium.launch();

async function open(dev, url = URL, seed = {}) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  const net = []; await ctx.route(/^https?:\/\//, r => { if (SITE && r.request().url().startsWith(SITE)) return r.continue(); net.push(r.request().url()); r.abort(); });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('Console：' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(url);
  await page.evaluate(s => { localStorage.clear(); Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); }, Object.assign({ [LEG]: 'V51-原始', [P4]: 'P4-原型', [GP]: 'GIS-原型' }, seed));
  await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs, net };
}
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S)));
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(60);  if (await page.locator('#chap').count()) { await page.locator('#chap').click(); await page.waitForTimeout(60); } };
const skipComic = async page => { await page.waitForTimeout(150); if (await page.locator('#comic').count()) { await page.locator('.comic-skip').click(); await page.waitForTimeout(100); } };
const shot = async (page, n) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
const layout = page => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth,
  small: [...document.querySelectorAll('button')].filter(b => b.offsetParent && !b.disabled && !b.closest('.dev')).map(b => { const r = b.getBoundingClientRect(); return { t: (b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 6), h: Math.round(r.height), w: Math.round(r.width) }; }).filter(x => x.h < 44 || x.w < 44) }));
/** 劇情對話：點對話框直到結束 */
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); for (let i = 0; i < 60; i++) { await page.waitForTimeout(200); if (!(await page.locator('#vn:not([hidden])').count())) { await page.waitForTimeout(200); if (!(await page.locator('#vn:not([hidden])').count())) return i; } await page.locator('#vn').click(); } return -1; };
/** 結束當日：第二、三日已是正式關卡（R3），以開發者捷徑完成核心後走正式「結束今天」；其他暫代日按「結束」 */
const endDay = async (page, dev) => { const d = (await S(page)).day;
  if (d === 5) { await talk(page); await page.evaluate(() => { const g = window.__g2; g.D5.dev.fill('done'); g.D5._review(); g.S.d5.step = 'office'; g.save(); g.render(); }); await talk(page); await solveBoard5(page); await talk(page); await page.evaluate(() => window.__g2.end()); await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page); return; }   // UR-029：第五日已是正式模組（製圖完成後結束）
  if (d > 3) return tap(page, '#b-end', dev);
  await talk(page); await page.evaluate(d => { (d <= 1 ? window.__g2.D1 : window.__g2.KD).dev.fill('closed'); window.__g2.save(); window.__g2.render(); window.__g2.end(); }, d);
  await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page); };
const tools = page => page.evaluate(() => ({ open: document.querySelectorAll('.toolbar .tool:not(.locked)').length, locked: document.querySelectorAll('.toolbar .tool.locked').length }));

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  const { ctx, page, errs, net } = await open(dev);
  try {
    await shot(page, dev + '-0title');
    const menu = await page.evaluate(() => ({ t: document.querySelector('.front-title').innerText.replace(/\s+/g, ''), b: [...document.querySelectorAll('.front-menu button')].map(b => b.textContent.trim()), cont: document.querySelector('#go-cont').disabled, all: document.body.innerText }));
    rec(`${P}-01`, dev, '主選單（沿用原版）：大林糖廠事件／塵封的財富／CASE No. 1、五個選單依序；無存檔時「繼續遊戲」停用；不顯示版本或測試字樣', menu.t === '大林糖廠事件塵封的財富CASENo.1' && menu.b.join('|') === '開始遊戲|繼續遊戲|設定|製作團隊|遊戲背景資訊' && menu.cont && !/2\.0|R1|暫代|測試/.test(menu.all), JSON.stringify(menu).slice(0, 160));
    await tap(page, '#go-new', dev);
    // R3.1 G2Comic：新遊戲自動播開場漫畫；點擊／Enter 逐格、Esc 略過；看過記在 flags，不再自動播放
    await page.waitForSelector('#comic'); const b0 = await page.evaluate(() => window.G2Comic.beat());
    await tap(page, '.comic-advance', dev); await page.keyboard.press('Enter'); const b1 = await page.evaluate(() => window.G2Comic.beat());
    await shot(page, dev + '-0comic'); await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    const cm = { gone: !(await page.locator('#comic').count()), seen: (await S(page)).flags.seenOpening };
    rec(`${P}-C1`, dev, 'R3.1 開場漫畫：新遊戲自動播放、點擊與 Enter 逐格、Esc 略過、記為已看過', b0 === 1 && b1 === 3 && cm.gone && cm.seen === true, `${b0}→${b1}`);
    await page.reload(); await page.waitForSelector('#app > *'); await tap(page, '#go-cont', dev); await page.waitForTimeout(300);
    const noReplay = !(await page.locator('#comic').count());
    const noBtn = !(await page.locator('#b-comic, #dk-comic').count());   // UR-001：場景上不再常駐「重看開場漫畫」
    await tap(page, '#b-menu', dev); await tap(page, '#set-comic', dev); await page.waitForSelector('#comic'); const rp = await page.evaluate(() => window.G2Comic.beat()); await tap(page, '.comic-skip', dev); await page.waitForTimeout(150);
    const setClosed = !(await page.locator('.op-modal').count());
    rec(`${P}-C2`, dev, 'R3.1 開場漫畫：繼續遊戲不重播；場景沒有常駐重看鈕（UR-001），改從設定「重看開場漫畫」，略過後回到序章', noReplay && noBtn && setClosed && rp === 1 && !(await page.locator('#comic').count()) && (await S(page)).day === 0, '');
    const s0 = await S(page), t0 = await tools(page);
    await talk(page); const pk = await page.locator('#pick-T01').count();
    await tap(page, dev === 'mobile' ? '#dk-pick-T01' : '#pick-T01', dev); await page.waitForSelector('#ov-act-take'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300); await talk(page); const t0b = await tools(page);
    rec(`${P}-02`, dev, 'R3.1 階段 3 序章：不自動發工具；黃昏手帖放在事務所桌上，玩家收下後工具列才有（其餘 8 件未開封）', s0.day === 0 && t0.open === 0 && pk === 1 && t0b.open === 1 && t0b.locked === 8 && !(await page.locator('#pick-T01').count()), JSON.stringify([t0, t0b]));
    await tap(page, '#b-note', dev); await tap(page, '[data-tab="dex"]', dev); await shot(page, dev + '-1dex');
    const dex = await page.evaluate(() => ({ owned: document.querySelectorAll('.thumb.owned').length, locked: document.querySelectorAll('.thumb.locked').length }));
    await tap(page, '[data-card="T01"]', dev); await shot(page, dev + '-2card');
    const card = await page.evaluate(() => ({ st: document.querySelector('.card').dataset.state, flip: document.querySelectorAll('[data-flip]').length, hidden: !!document.querySelector('.plaque.hidden'), name: document.querySelector('.card .name').textContent }));
    rec(`${P}-03`, dev, '筆記本工具圖鑑：縮覽 1 件已取得、8 件未開封；點開黃昏手帖＝已取得（術語未揭曉、不可翻面）', dex.owned === 1 && dex.locked === 8 && card.st === 'owned' && card.flip === 0 && card.hidden && card.name === '黃昏手帖', JSON.stringify({ dex, card }));
    await tap(page, '#b-back', dev); await tap(page, '[data-tab="ev"]', dev);
    const evs = await page.evaluate(() => [...document.querySelectorAll('.ev em')].map(e => e.textContent));
    rec(`${P}-04`, dev, '筆記本證據頁：E01～E17 共 17 項，新進度全部「未取得」（沒有示意成果冒充玩家成果）', evs.length === 17 && evs.every(x => x === '未取得'), evs.slice(0, 3).join(','));
    await tap(page, '#m-x', dev);
    await endDay(page, dev); await shot(page, dev + '-3settle');
    const st1 = await page.locator('.st-sum').innerText();
    await tap(page, '#b-letter', dev); await page.waitForTimeout(1600); await page.waitForTimeout(2500); await talk(page);
    rec(`${P}-05`, dev, '序章結算：糖鄉夜話報「一封沒有寄出的信」＋信件顯影第一句', /糖 鄉 夜 話 報/.test(st1) && /一封沒有寄出的信/.test(st1) && /舊工場/.test(await page.locator('#letter').innerText()), '');
    await tap(page, '#b-next', dev);
    const t1 = await tools(page), s1 = await S(page);
    rec(`${P}-06`, dev, '第一日開始：不自動發黃銅經緯尺（在資料室抽屜），工具列仍只有黃昏手帖', s1.day === 1 && t1.open === 1 && !s1.tools.T02.got, JSON.stringify(t1));
    await page.reload(); await page.waitForSelector('#app > *');
    const hasCont = !(await page.locator('#go-cont').isDisabled()); await tap(page, '#go-cont', dev);
    rec(`${P}-07`, dev, '重新整理：主選單「繼續遊戲」可按 → 回到第一日、工具保留', hasCont && (await S(page)).day === 1 && (await tools(page)).open === 1, '');
    await endDay(page, dev);
    const set1 = await page.locator('.st-sum').innerText();
    rec(`${P}-08`, dev, '第一日結算：晚報「陌生的名字，熟悉的地方」、歷史之印、新工具黃銅經緯尺', /陌生的名字/.test(set1) && /歷史之印/.test(set1) && /黃銅經緯尺/.test(set1), set1.replace(/\n/g, ' ').slice(0, 80));
    await tap(page, '#b-next', dev);
    for (let d = 2; d <= 5; d++) {
      if (d !== 4) { await endDay(page, dev); await tap(page, '#b-next', dev); continue; }
      // 第四日：完整點擊流程另見 P4 組；這裡直接帶到推理，確認結算與暫代日串接
      await talk(page); await page.evaluate(() => { window.__g2.D4.dev.fill('reason'); window.__g2.save(); window.__g2.render(); });
      for (const k of ['rec', 'light']) await tap(page, `[data-pin=${k}]`, dev); await tap(page, '[data-pl="A"]', dev); await tap(page, '#b-judge', dev); await talk(page);
      await page.waitForSelector('.st-wrap'); await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page);
      const n4 = await page.locator('.st-sum').innerText();
      rec(`${P}-12`, dev, '第四日接在暫代的前三日之後：候選 A、B 由暫代證據算出；推理後進結算（晚報、變遷之印、新工具黃昏圖譜）', /找回會合處/.test(n4) && /變遷之印/.test(n4) && /黃昏圖譜/.test(n4), n4.replace(/\s+/g, ' ').slice(0, 80));
      await tap(page, '#b-next', dev);
    }
    const s6 = await S(page), t6 = await tools(page); await shot(page, dev + '-4finale');
    const fin = await page.locator('.bubble').innerText();
    rec(`${P}-09`, dev, '一路到終章：9 件工具全部取得；E14～E16 由第五日製圖、E17 由第五日推理板 C＋正式寫入（不是測試值）→ 開箱鈕可按', s6.day === 6 && t6.open === 9 && !(await page.locator('#b-open').isDisabled()) && await page.evaluate(() => { const r = window.__g2.S.evidence.results.E17; return !!r && !r.test && !r.stub && window.__g2.EV.finaleReady(window.__g2.S).ok; }), fin.replace(/\n/g, ' ').slice(0, 90));
    const keys = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
    const env = JSON.parse(keys[KEY] || 'null');
    rec(`${P}-10`, dev, '存檔：dalin2-save（app dalin2、schemaVersion 1）；v5.1 與原型存檔原樣不動；沒有其他鍵', env && env.app === 'dalin2' && env.schemaVersion === 1 && keys[LEG] === 'V51-原始' && keys[P4] === 'P4-原型' && keys[GP] === 'GIS-原型' && Object.keys(keys).filter(k => k !== 'dalin2-socklit').length === 4, Object.keys(keys).join(', '));   // dalin2-socklit：凹槽亮光「已看過」的介面旗標（scene.js，刻意不進存檔），第五日林以安對話讓停留超過 2.8 秒後會寫入
    const L = await layout(page);
    await tap(page, '#b-note', dev); await tap(page, '[data-tab="dex"]', dev); const L2 = await layout(page);
    rec(`${P}-11`, dev, `全程無例外、離線 0 個網路請求、無橫向捲動${dev === 'mobile' ? '、可見按鈕 ≥ 44px' : ''}`, !errs.length && !net.length && L.sw <= L.iw + 1 && L2.sw <= L2.iw + 1 && (dev !== 'mobile' || (!L.small.length && !L2.small.length)), JSON.stringify({ errs, net, small: L.small.concat(L2.small).slice(0, 4) }));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); }
  await ctx.close();
}

// 開發者模式：獨立測試存檔、證據過期傳遞與自動恢復、工具卡已使用與翻面
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'VM' : 'VD';
  const { ctx, page, errs } = await open(dev, URL + '?dev', { [KEY]: 'REAL-不可動' });
  try {
    await tap(page, '#go-new', dev); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
    await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await talk(page);
    await page.evaluate(() => { document.querySelector('#d-ev').click(); }); await page.evaluate(() => { document.querySelector('#d-use').click(); });
    const a = await page.evaluate(() => { const g = window.__g2; return g.EV.ORDER.map(k => g.EV.status(g.S, k)); });
    rec(`${P}-01`, dev, '測試成果注入（第四日以前 13 項有效、第五日 4 項未取得）', a.slice(0, 13).every(x => x === '有效') && a.slice(13).every(x => x === '未取得'), a.join(','));
    await page.evaluate(() => document.querySelector('#d-pairs').click());
    const b = await page.evaluate(() => { const g = window.__g2; return Object.fromEntries(['E03', 'E04', 'E06', 'E08', 'E13', 'E12'].map(k => [k, g.EV.status(g.S, k)])); });
    rec(`${P}-02`, dev, '改變配對輸入 → E04 及其下游（E06、E08、E13）過期；E03、E12 不受影響', b.E04 === '過期' && b.E06 === '過期' && b.E08 === '過期' && b.E13 === '過期' && b.E03 === '有效' && b.E12 === '有效', JSON.stringify(b));
    const v0 = await page.evaluate(() => window.__g2.S.evidence.results.E04.ver);
    await page.evaluate(() => document.querySelector('#d-re').click());
    const c = await page.evaluate(() => { const g = window.__g2; return { st: g.EV.ORDER.slice(0, 13).map(k => g.EV.status(g.S, k)), row: g.S.evidence.results.E04.result.card.rows[0][1], ver: g.S.evidence.results.E04.ver }; });
    rec(`${P}-03`, dev, '自動重算 → 結論不變恢復有效，結果更新（測試數值 1→2、版本 +1）', c.st.every(x => x === '有效') && c.row === '2' && c.ver === v0 + 1, JSON.stringify(c));
    await page.evaluate(() => window.__g2.openNotebook('dex')); await page.waitForTimeout(100);
    const used = await page.locator('.thumb.used').count();
    await page.evaluate(() => window.__g2.openCard('T03')); await page.waitForTimeout(100);
    await tap(page, '[data-flip="T03"]', dev); await page.waitForTimeout(700); await shot(page, dev + '-5card-back');
    const back = await page.locator('#card-T03 .back').innerText();
    rec(`${P}-04`, dev, '工具卡：8 件已使用；時空透視鏡可翻面，背面讀 E04 成果並標「測試資料」、印章「已使用」', used === 8 && /記憶地圖配準/.test(back) && /測試資料/.test(back) && (await page.locator('#card-T03 .stamp').innerText()) === '已使用', `已使用 ${used}`);
    const keys = await page.evaluate(([k, d]) => [localStorage.getItem(k), !!localStorage.getItem(d)], [KEY, DEVKEY]);
    rec(`${P}-05`, dev, '開發者模式只寫 dalin2-dev-save；正式存檔 dalin2-save 不被改動', keys[0] === 'REAL-不可動' && keys[1], '');
    rec(`${P}-06`, dev, '開發者流程無例外', !errs.length, errs.join('；'));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); }
  await ctx.close();
}

// 第四日完整點擊流程（R2.1 探索版）：只用玩家看得到的按鈕；先做描圖、後用透視鏡（非線性）；含中途重新整理、問小蘭、推理板、結算演出
const lensMark = async (page, dev, M) => {
  const zs = await page.evaluate(() => window.__g2.D4.cands());
  for (const z of zs) {
    await tap(page, `[data-z=${z}]`, dev);
    const pts = await page.evaluate(z => { const D = window.Day4, C = window.CASE, sc = window.__g2.S.d4.sc, o = C.zones[z].origin, svg = document.querySelector('#lens-svg'), m = svg.getScreenCTM();
      const at = (x, y) => { const p = svg.createSVGPoint(); p.x = x; p.y = 100 - y; const q = p.matrixTransform(m); return [q.x, q.y]; };
      const one = k => { for (let y = 2; y < 100; y += 3) for (let x = 2; x < 100; x += 3) if (D.spotAt(sc, z, [o[0] + x, o[1] + y]).key === k) return at(x, y); };
      const same = (() => { for (let y = 2; y < 100; y += 3) for (let x = 2; x < 100; x += 3) { const r = D.spotAt(sc, z, [o[0] + x, o[1] + y]); if (r.from && !r.changed) return at(x, y); } })();
      return { need: D.changeKinds(sc, z).map(one), same }; }, z);
    for (const [x, y] of [pts.same].concat(pts.need)) { if (M) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); await page.waitForTimeout(250); }
    await talk(page);
  }
  return zs;
};
const evSt = (page, k) => page.evaluate(k => window.__g2.EV.status(window.__g2.S, k), k);
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'P4M' : 'P4D', M = dev === 'mobile';
  const { ctx, page, errs, net } = await open(dev);
  const go = async (desk, mob) => tap(page, M ? mob : desk, dev);
  const drawer = async n => { if (M) { await tap(page, '#dk-m-cab', dev); if (n === 2) await shot(page, dev + '-p4-04cabinet'); await tap(page, `[data-drl="${n}"]`, dev); } else await tap(page, `#dr-${n}`, dev); await page.waitForTimeout(350); };
  const lays = [];
  const lay = async () => { const L = await layout(page); lays.push(L); };
  const cueCount = () => page.locator('.toolbar .tool.cue, .glow, .cue').count();
  try {
    await tap(page, '#go-new', dev); await skipComic(page); for (let d = 0; d < 4; d++) { await endDay(page, dev); await tap(page, '#b-next', dev); }
    const n0 = await talk(page); await lay(); await shot(page, dev + '-p4-01office');
    const goal = await page.locator('#d4-goal').innerText();
    await go('#hot-door', '#dk-door'); await page.waitForTimeout(200); await shot(page, dev + '-p4-02huang'); const n1 = await talk(page);
    const s1 = await S(page);
    rec(`${P}-01`, dev, '事務所：小蘭交代今日目標（左上可點）；敲門後黃阿姨先寒暄、問起案件，才拿出《拆除整地紀錄》放在桌上（不指派任務）', n0 > 3 && n1 >= 8 && /哪一處是會合棚/.test(goal) && s1.d4.record && !s1.d4.noted && await page.locator(M ? '#dk-record' : '#today-obj').count(), `對話 ${n0}/${n1} 句`);
    await go('#hot-lamp', '.dock-more [data-go=lamp]'); await talk(page); const lampOff = (await S(page)).d4.env.lampOff;
    await go('#hot-window', '.dock-more [data-go=window]'); await talk(page);
    await go('#hot-flower', '.dock-more [data-go=flower]'); await talk(page);
    rec(`${P}-02`, dev, '事務所的生活小互動（窗、桌燈開關、山茶花）可點、不影響進度；畫面上沒有持續發亮的下一步指示', lampOff === true && (await S(page)).d4.noted === false && await cueCount() === 0, '');
    // 不讀紀錄也能先去地圖室（非線性）
    await go('#hot-door', '#dk-door'); await page.waitForTimeout(900); await talk(page); await lay(); await shot(page, dev + '-p4-03maproom');
    await go('#mr-desk', '#dk-mr-desk'); await talk(page); const blocked = (await S(page)).d4.step === 'maproom';
    await drawer(3); await shot(page, dev + '-p4-04drawer3'); const opened = M || await page.locator('#dr-3.open').count(); await tap(page, '#b-legend', dev); await tap(page, '#b-drclose', dev); const closed = M || !(await page.locator('#dr-3.open').count());
    await drawer(2); await page.waitForTimeout(500); await shot(page, dev + '-p4-04drawer2'); for (const f of ['early', 'late']) { await tap(page, `[data-film=${f}]`, dev); await page.waitForSelector('#ov'); await tap(page, '#ov-act-open', dev); await talk(page); } await page.waitForTimeout(300);
    // R3.1：時光燈箱收在「航照影像」層深處（探索發現）；V2 抽屜開著時擋住下一層
    if (!(await page.locator('#b-take-T08').count())) await drawer(2);
    const occl4 = M || await page.evaluate(() => !!document.querySelector('#mr2-open') && document.querySelector('#dr-3').disabled);
    await tap(page, '#b-take-T08', dev); await page.waitForSelector('#ov-act-take'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300);
    const t8 = (await S(page)).tools.T08.got;
    rec(`${P}-0T`, dev, 'R3.1 第四日：航照影像層取得時光燈箱（收下才進工具列）；開著的抽屜擋住下一層', !!t8 && t8.day === 4 && occl4 && await page.locator('.toolbar [data-tool=T08]').count() === 1, '');
    await drawer(5); const photo = await page.locator('.photo-row img').count(), real = await page.locator('.sheet').innerText(); await tap(page, '#b-drclose', dev);
    const s2 = await S(page);
    rec(`${P}-03`, dev, '地圖室：還沒讀紀錄也能來；沒有底片時調查桌不放行；抽屜可拉開／關上（第 3 層圖例卡、第 2 層兩期底片、第 5 層真實照片標「不是案件證據」）', blocked && opened && closed && s2.d4.legend && s2.d4.films.length === 2 && !s2.d4.noted && photo === 2 && /不是案件證據/.test(real) && s2.d4.drawers['2'] && s2.d4.drawers['5'], JSON.stringify(s2.d4.drawers));
    await page.reload(); await page.waitForSelector('#app > *'); await tap(page, '#go-cont', dev); await page.waitForTimeout(300);
    const rs = await S(page);
    rec(`${P}-04`, dev, '中途重新整理 →「繼續遊戲」回到地圖室，底片、圖例卡、抽屜紀錄都在', rs.d4.room === 'maproom' && rs.d4.films.length === 2 && rs.d4.legend && await page.locator('[data-view=maproom]').count(), rs.d4.step);
    // 非線性：先到調查桌判讀與描圖（還沒用透視鏡）
    await go('#mr-desk', '#dk-mr-desk'); await page.waitForTimeout(300); await lay();
    const legendTxt = await page.locator('#side').innerText();
    await tap(page, '[data-cls="空地"]', dev); await talk(page);
    const noPen = await page.locator('#b-l').count();
    await tap(page, '[data-tool=T05]', dev); const c0 = (await S(page)).d4.cut;
    await tap(page, '#b-done', dev); await page.waitForTimeout(300); const warn4C = await page.locator('#ov-act-adj').count(); await shot(page, dev + '-p4-04warn'); if (warn4C) await tap(page, '#ov-act-adj', dev); await page.waitForTimeout(200);
    const stay4C = await evSt(page, 'E11') !== '有效' && await page.locator('#b-done').count(), leg4C = await page.locator('.d4-legend').innerText().catch(() => '');
    rec(`${P}-4C1`, dev, '4C 描圖筆：紅線沒貼在交界就按「描好了」→ 提醒（可再調整）、E11 未成立；描圖步驟有地類圖例（含窄長灰條＝建物）', warn4C && stay4C && /窄長的灰色條也是建物/.test(leg4C), leg4C.slice(0, 30));
    for (let i = 0; i < 8 && !(await page.locator('text=已貼齊影像上的交界').count()); i++) await tap(page, '#b-l', dev);
    const c1 = (await S(page)).d4; await shot(page, dev + '-p4-05desk');
    await tap(page, '#b-done', dev); await talk(page);
    const e11a = await evSt(page, 'E11');
    await tap(page, '[data-tool=T08]', dev); const said = await page.locator('#vn .tx').innerText().catch(() => ''); await talk(page);
    rec(`${P}-05`, dev, '先做調查桌（非線性）：圖例卡的紋理說明出現在判讀處；判讀「？」→ 描圖筆修正偏 8 m 的邊界；透視鏡還沒用，所以燈箱先不放行（說明原因）', /黃土色/.test(legendTxt) && noPen === 0 && c1.cut === c0 - 8 && c1.cutLog.length > 0 && e11a === '過期' && /先用眼睛比過/.test(said) && (await S(page)).d4.step !== 'light', `E11 ${e11a}`);
    // 問小蘭：依卡關原因（透視鏡）逐級，第三級短暫標出工具
    const h = [];
    for (let i = 0; i < 3; i++) { await tap(page, '#b-hint', dev); h.push(await page.locator('#vn .tx').innerText()); await talk(page); }
    await page.waitForTimeout(150); const flashTool = await page.locator('.toolbar .tool.cue[data-tool=T03]').count();
    await page.waitForTimeout(5600); const after = await page.locator('.toolbar .tool.cue').count();
    rec(`${P}-06`, dev, '問小蘭：依實際卡關（還沒比對兩期影像）給三級提示——方向 → 工具 → 操作；第三級才短暫標出透視鏡，幾秒後消失', /以前和後來/.test(h[0]) && /時空透視鏡/.test(h[1]) && /移動鏡片/.test(h[2]) && flashTool === 1 && after === 0, h.map(x => x.slice(0, 14)).join('｜'));
    await tap(page, '[data-tool=T03]', dev); await lay(); await shot(page, dev + '-p4-05lens');
    const zs = await lensMark(page, dev, M); const marks = (await S(page)).d4.spots;
    await tap(page, '#b-lens-ok', dev); await page.waitForTimeout(300); await talk(page);
    rec(`${P}-07`, dev, '時空透視鏡「找不同」：沒變的地方不算；找齊 → E10 有效，先做好的描圖自動重算為有效', zs.every(z => marks[z].length === (z === 'A' ? 3 : 2)) && await evSt(page, 'E10') === '有效' && await evSt(page, 'E11') === '有效', '');
    await go('#mr-log', '#dk-mr-log'); await lay(); await tap(page, '[data-a="A"]', dev); const q1 = (await S(page)).d4.trap.done;
    await tap(page, '[data-a="no"]', dev); await tap(page, '[data-b="0"]', dev); await tap(page, '[data-b="1"]', dev); await page.waitForTimeout(300); await talk(page);
    rec(`${P}-08`, dev, '土地統計總量陷阱（不是必經關卡，但仍可發現）：兩地每格數字相同，選地點不過關；要選「同一塊地以前／後來」', !q1 && (await S(page)).d4.trap.done, '');
    await tap(page, '[data-tool=T08]', dev); await tap(page, '#f-early', dev); await tap(page, '#f-late', dev); await talk(page);
    const noLight = await page.locator('#b-light').count();
    for (let i = 0; i < 12 && await page.locator('[data-mv]').count(); i++) await tap(page, (await S(page)).d4.lb.off[0] > 2 ? '[data-mv="-2,0"]' : '[data-mv="0,2"]', dev);
    await tap(page, '#b-light', dev); await page.waitForTimeout(1500); const lightSay = await page.locator('#vn .tx').innerText().catch(() => ''); await talk(page); await page.waitForTimeout(600); await lay();
    const g = await page.locator('.gauge .num b').allInnerTexts(); await shot(page, dev + '-p4-06light');
    rec(`${P}-09`, dev, '時光燈箱：放兩張底片、對準十字才能點燈；量尺 A 80.0%／B 50.0% → E12 有效（還沒讀紀錄，小蘭不會先說出門檻）', noLight === 0 && g.join('|') === '80.0%|50.0%' && await evSt(page, 'E12') === '有效' && !/三分之二/.test(lightSay), g.join('|'));
    // 推理板：紀錄還沒細讀 → 那張卡鎖著
    await tap(page, '#b-reason', dev); await talk(page); await lay(); await shot(page, dev + '-p4-07board');
    const locked = await page.locator('.rcard.locked[data-pin=rec]').count();
    await tap(page, '[data-pin=rec]', dev); const pinned0 = (await S(page)).d4.pins.length;
    await tap(page, '#b-hint', dev); const hs = await page.locator('#vn .tx').innerText(); await talk(page);
    rec(`${P}-10`, dev, '推理板：拆除紀錄還沒細讀時卡片鎖著、釘不上；問小蘭改提示「判斷的標準」', locked === 1 && pinned0 === 0 && /算數/.test(hs), hs.slice(0, 20));
    await tap(page, '#w-x', dev); await go('#mr-back', '#dk-mr-back'); await page.waitForTimeout(900);
    await shot(page, dev + '-p4-07office-record'); await go('#today-obj', '#dk-record'); await page.waitForTimeout(600); await shot(page, dev + '-p4-07record'); await tap(page, '.doc .ln[data-l="0"]', dev); const noted0 = (await S(page)).d4.noted;
    await tap(page, '.doc .ln[data-l="2"]', dev); await page.waitForTimeout(700); await talk(page);
    await go('#hot-board', '#dk-board'); await talk(page); await page.waitForTimeout(200);
    await tap(page, '[data-pin=total]', dev); await tap(page, '[data-pin=rec]', dev); await tap(page, '[data-pin=light]', dev); await tap(page, '[data-pl=A]', dev); await tap(page, '#b-judge', dev); const w1 = await page.locator('#vn .tx').innerText(); await talk(page);
    await tap(page, '[data-pin=total]', dev); await tap(page, '[data-pl=both]', dev); await tap(page, '#b-judge', dev); await talk(page);
    const wrong = (await S(page)).d4.wrong;
    await tap(page, '[data-pl=A]', dev); await tap(page, '#b-judge', dev); await talk(page);
    await page.waitForSelector('.st-wrap');
    const fs = await page.evaluate(() => { const g = window.__g2; return { cl: g.EV.closureStatus(g.S), place: g.S.closure.place, ending: g.S.closure.ending, seal: g.EV.sealOk(g.S, 'change'), t09: !!g.S.tools.T09.got, done: g.S.daysDone.includes(4) }; });
    rec(`${P}-11`, dev, '回事務所讀紀錄（選錯句子不算）→ 黑板推理板：釘「總量」被擋、選「都符合」被擋；A＋紀錄＋燈箱量尺 → 結案有效、變遷之印、取得黃昏圖譜', !noted0 && /分不出兩地/.test(w1) && wrong === 2 && fs.cl === '有效' && fs.place === 'A' && fs.ending === 'solved' && fs.seal && fs.t09 && fs.done, JSON.stringify(fs));
    // 每日結算演出
    const nt = await page.evaluate(() => window.__g2.D4.settleData([], []).talk.length);
    for (let i = 0; i < 100 && !(await page.locator('#clue.up').count()); i++) { if (await page.locator('#vn:not([hidden])').count()) await page.locator('#vn').click(); await page.waitForTimeout(150); }
    await page.waitForTimeout(1800); await shot(page, dev + '-p4-08clue');
    const cl = await page.evaluate(() => { const a = document.querySelector('.clue-art').getBoundingClientRect(), t = document.querySelector('.clue-txt'), r = t.getBoundingClientRect(), s = document.querySelector('.clue-sign').getBoundingClientRect();
      const f = (x, y) => [(x - a.left) / a.width, (y - a.top) / a.height];
      return { tl: f(r.left, r.top), br: f(r.right, r.bottom), sbr: f(s.right, s.bottom), over: t.scrollHeight > t.clientHeight + 1, txt: t.innerText, vis: r.top >= 0 && r.bottom <= innerHeight }; });
    const inPaper = cl.tl[0] >= .33 && cl.tl[1] >= .13 && cl.br[0] <= .79 && cl.br[1] <= .60 && cl.sbr[0] <= .68 && !cl.over && cl.vis;
    rec(`${P}-12`, dev, '結算①②：回到事務所、兩人回顧；背景變暗、偵探手拿線索紙由下方浮出，紙上是實際解出的線索（A 地 80.0%），文字在紙面安全區內、不壓到拇指、不超出', nt > 2 && /A 地/.test(cl.txt) && /80\.0%/.test(cl.txt) && !/E1\d/.test(cl.txt) && inPaper, JSON.stringify(cl).slice(0, 160));
    await tap(page, '#st-go', dev); await page.waitForSelector('#st-sealbox.on'); await page.waitForTimeout(1000); await shot(page, dev + '-p4-09seal'); const sealTxt = await page.locator('#st-sealbox').innerText();
    await tap(page, '#st-go', dev);
    const toolsSeen = [];
    for (let i = 0; i < 5 && await page.locator('#st-toolbox').count(); i++) { await page.waitForTimeout(200); toolsSeen.push(await page.locator('.st-tinfo h2').innerText()); if (i === 0) await shot(page, dev + '-p4-10tool'); const info = await page.locator('.st-tinfo').innerText(); toolsSeen.push(info.includes('影像判讀') ? '✓判讀' : info.includes('修正多邊形') ? '✓邊界' : ''); await tap(page, '#st-go', dev); }
    rec(`${P}-13`, dev, '結算③④：變遷之印揭曉；只揭曉今天首次成功使用的工具（透視鏡已在第二日配準時用過，只剩描圖筆／燈箱），文案依實際操作（修正邊界）、提示已收進黃昏手帖', /變遷之印/.test(sealTxt) && toolsSeen.join(',') === '描圖筆,✓邊界,時光燈箱,', toolsSeen.join(','));
    await page.waitForSelector('.st-sum'); await talk(page); await lay(); const sum = await page.locator('.st-sum').innerText();
    await tap(page, '#b-letter', dev); await page.waitForTimeout(4200); const readFirst = !(await page.locator('#vn:not([hidden])').count()) && await page.locator('#b-letter-read:visible').count(); await tap(page, '#b-letter-read', dev); await page.waitForTimeout(300); const hook = await page.locator('#vn .tx').innerText().catch(() => ''); await talk(page);
    const letter = await page.locator('#letter').innerText(); await shot(page, dev + '-p4-11summary');
    rec(`${P}-14`, dev, '結算⑤⑥⑦：晚報（與結案一致）、收到黃昏圖譜、信件第五句顯影，接著留下下一日的動機', /找回會合處/.test(sum) && /黃昏圖譜/.test(sum) && /等我/.test(letter) && /地址，還是約定/.test(hook) && readFirst, '');
    await page.reload(); await page.waitForSelector('#app > *'); await tap(page, '#go-cont', dev); await page.waitForTimeout(400);
    const again = await page.locator('.st-sum').count(), noClue = !(await page.locator('#clue').count());
    const kept = /等我/.test(await page.locator('#letter').innerText().catch(() => '')) && await page.locator('#b-letter[disabled]').count();
    rec(`${P}-3F3a`, dev, '3F-3 F15：信件顯影後重新整理，信文直接顯示、按鈕顯示「已顯影」不能重播', !!kept, '');
    await tap(page, '#b-replay', dev); await page.waitForTimeout(300); const replay = await page.locator('#vn:not([hidden])').count();
    await tap(page, '#st-skip', dev); await page.waitForTimeout(300); const skipped = await page.locator('.st-sum').count();
    const s9 = await S(page);
    rec(`${P}-15`, dev, '結算看過後重新整理：直接到晚報頁（略過已讀演出），可「重看今天的演出」，也可隨時「略過演出」；重看不重複發放（T09 只取得一次）', again && noClue && replay && skipped && s9.tools.T09.got.day === 4 && s9.flags.settleSeen['4'], '');
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    const bad = lays.filter(L => L.sw > L.iw + 1 || (M && L.small.length));
    rec(`${P}-16`, dev, `全程無例外、0 個網路請求、各畫面無橫向捲動${M ? '、可見按鈕 ≥ 44px' : ''}；存檔只寫 dalin2-save，舊版鍵不動`, !errs.length && !net.length && !bad.length && !keys.includes('dalin-sfx') && await page.evaluate(k => localStorage.getItem(k), LEG) === 'V51-原始', errs.concat(bad.map(b => JSON.stringify(b.small).slice(0, 120))).join('；').slice(0, 300));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); await shot(page, dev + '-ERR'); }
  await ctx.close();
}

// 結案後資料改變 → 晚報過期 → 重新調查 → 重新推理 → 再次結案（端對端；資料改變用開發者面板的情境切換模擬，其餘全用玩家按鈕）
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'RDM' : 'RDD', M = dev === 'mobile';
  const { ctx, page, errs } = await open(dev, URL + '?dev');
  const go = async (desk, mob) => tap(page, M ? mob : desk, dev);
  try {
    await tap(page, '#go-new', dev); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
    await page.evaluate(() => document.querySelector('[data-jump="4"]').click()); await talk(page);
    await page.addStyleTag({ content: '.dev{visibility:hidden}' });   // 開發者面板只用來切換情境（以 evaluate 操作），不擋玩家按鈕
    await page.evaluate(() => { window.__g2.D4.dev.fill('reason'); window.__g2.save(); window.__g2.render(); }); await talk(page);
    for (const k of ['rec', 'light']) await tap(page, `[data-pin=${k}]`, dev); await tap(page, '[data-pl=A]', dev); await tap(page, '#b-judge', dev); await talk(page);
    await page.waitForSelector('.st-wrap'); await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page);
    const v1 = await page.evaluate(() => { const g = window.__g2; return { cl: g.EV.closureStatus(g.S), seal: g.EV.sealOk(g.S, 'change') }; });
    // 資料改變：影像資料更新為 bmatch（真正的答案變成 B）
    await page.evaluate(() => { const s = document.querySelector('#d4-sc'); s.value = 'bmatch'; s.dispatchEvent(new Event('change')); }); await page.waitForTimeout(300);
    const st = await page.locator('.st-sum').innerText(), redo = await page.locator('#b-redo').count(), letterGone = !(await page.locator('#b-letter').count());
    const v2 = await page.evaluate(() => { const g = window.__g2; return { cl: g.EV.closureStatus(g.S), seal: g.EV.sealOk(g.S, 'change'), e10: g.EV.status(g.S, 'E10') }; });
    rec(`${P}-01`, dev, '結案後影像資料改變：結案快照過期、變遷之印失效；晚報標「已過期」、信件不顯影、出現「重新推理」', v1.cl === '有效' && v1.seal && v2.cl === '過期' && !v2.seal && /已過期/.test(st) && redo && letterGone, JSON.stringify(v2));
    await tap(page, '#b-redo', dev); await page.waitForTimeout(900); await talk(page);
    const s1 = await S(page), relens = s1.d4.step === 'maproom';
    if (relens) { await tap(page, '[data-tool=T03]', dev); await lensMark(page, dev, M); await tap(page, '#b-lens-ok', dev); await page.waitForTimeout(300); await talk(page); }
    const e = await page.evaluate(() => { const g = window.__g2; return ['E10', 'E11', 'E12'].map(k => g.EV.status(g.S, k)); });
    // 影像變了：舊的描圖邊界不再貼齊新影像 → 回調查桌用描圖筆重新貼齊（重新調查）
    await tap(page, M ? '#dk-mr-desk' : '#mr-desk', dev); await page.waitForTimeout(300);
    for (let i = 0; i < 30; i++) { const c = await page.evaluate(() => [window.__g2.S.d4.cut, window.Day4.truthCut(window.__g2.S.d4.sc)]); if (c[0] === c[1]) break; await tap(page, c[0] > c[1] ? '#b-l' : '#b-r', dev); }
    const retrace = await page.evaluate(() => window.__g2.S.d4.cut === window.Day4.truthCut(window.__g2.S.d4.sc)); await tap(page, '#b-done', dev); await talk(page);
    await tap(page, '[data-tool=T08]', dev); await page.waitForTimeout(200);
    if (await page.locator('#b-light').count()) { await tap(page, '#b-light', dev); await page.waitForTimeout(1500); await talk(page); }
    const g = await page.locator('.gauge .num b').allInnerTexts();
    await tap(page, '#b-reason', dev); await talk(page);
    for (const k of ['rec', 'light']) await tap(page, `[data-pin=${k}]`, dev);
    await tap(page, '[data-pl=A]', dev); await tap(page, '#b-judge', dev); const no = await page.locator('#vn .tx').innerText(); await talk(page);
    await tap(page, '[data-pl=B]', dev); await tap(page, '#b-judge', dev); await talk(page);
    await page.waitForSelector('.st-wrap'); await page.waitForTimeout(300); await talk(page);
    const v3 = await page.evaluate(() => { const g = window.__g2; return { cl: g.EV.closureStatus(g.S), place: g.S.closure.place, seal: g.EV.sealOk(g.S, 'change'), src: g.S.closure.source }; });
    const sum = await page.locator('.st-sum').innerText();
    rec(`${P}-02`, dev, '重新調查與推理：回到地圖室重做透視鏡（E10）、描圖筆重新貼齊新影像 → 燈箱重新點亮（A 50.0%／B 80.0%）→ 推理板舊結論 A 被擋、改選 B → 再次結案有效、印記恢復、晚報與信件跟著更新', s1.d4.room === 'maproom' && (!relens || Object.keys(s1.d4.spots).length === 0) && e[0] === '有效' && retrace && g.join('|') === '50.0%|80.0%' && /量尺/.test(no) && v3.cl === '有效' && v3.place === 'B' && v3.seal && v3.src === 'closed' && /B 地/.test(sum) && !/已過期/.test(sum) && await page.locator('#b-letter').count(), JSON.stringify({ relens, retrace, step: s1.d4.step, e, g, v3 }));
    rec(`${P}-03`, dev, '重新推理流程無例外', !errs.length, errs.join('；'));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); await shot(page, dev + '-RD-ERR'); }
  await ctx.close();
}

// 主選單：設定、製作團隊、背景資訊、覆寫確認（每裝置獨立環境）
for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'MM' : 'MD';
  const { ctx, page, errs, net } = await open(dev);
  try {
    const L = await layout(page);
    rec(`${P}-01`, dev, `主選單版面：無橫向捲動${dev === 'mobile' ? '、可見按鈕 ≥ 44px' : ''}、背景圖已載入`, L.sw <= L.iw + 1 && (dev !== 'mobile' || !L.small.length) && await page.evaluate(() => document.querySelector('.front-bg img').naturalWidth > 0), JSON.stringify(L.small));
    const seen = {};
    for (const m of ['settings', 'credits', 'info']) {
      await tap(page, `[data-m="${m}"]`, dev); seen[m] = await page.locator('.op-modal').innerText();
      if (m === 'settings') { await tap(page, '#op-motion', dev); seen.motion = await page.evaluate(() => [localStorage.getItem('dalin2-motion'), localStorage.getItem('dalin-motion'), document.documentElement.dataset.motion]); }
      await tap(page, '.op-x', dev); seen[m + 'Closed'] = !(await page.locator('.op-modal').count());
    }
    rec(`${P}-02`, dev, '設定／製作團隊／遊戲背景資訊都能開關且有內容；減少動畫存在 2.0 自己的 dalin2-motion，不寫舊版 dalin-motion', /減少場景動畫/.test(seen.settings) && /字型/.test(seen.credits) && /虛構/.test(seen.info) && seen.settingsClosed && seen.creditsClosed && seen.infoClosed && seen.motion[0] === 'reduce' && seen.motion[1] === null && seen.motion[2] === 'reduce', JSON.stringify(seen.motion));
    await tap(page, '#go-new', dev); await skipComic(page); await endDay(page, dev); await tap(page, '#b-next', dev);   // 進到第一日
    await page.reload(); await page.waitForSelector('#app > *');
    await tap(page, '#go-new', dev); const ask = await page.locator('.op-modal').innerText();
    await tap(page, '.op-modal [data-i="1"]', dev); const kept = (await S(page)).day;
    await tap(page, '#go-new', dev); await tap(page, '.op-modal [data-i="0"]', dev); await skipComic(page); const fresh = await S(page);
    rec(`${P}-03`, dev, '已有進度時「開始遊戲」先跳確認：取消保留第一日進度，確認才重新開始（序章）', /清除目前的調查進度/.test(ask) && kept === 1 && fresh.day === 0 && fresh.daysDone.length === 0, '');
    const keys = await page.evaluate(() => Object.keys(localStorage).sort());
    rec(`${P}-04`, dev, '主選單全程無例外、0 個網路請求；舊版 v5.1 存檔原樣不動', !errs.length && !net.length && await page.evaluate(k => localStorage.getItem(k), LEG) === 'V51-原始', keys.join(', '));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); }
  await ctx.close();
}

// 存檔保護：較新版本、損壞存檔
{ const newer = JSON.stringify({ app: 'dalin2', schemaVersion: 99, savedAt: 1, state: { day: 5 } });
  const { ctx, page, errs } = await open('desktop', URL, { [KEY]: newer });
  try {
    const txt = await page.locator('.front').innerText(); await tap(page, '#go-new'); await page.waitForTimeout(200);
    const dlg = await page.locator('.op-modal').innerText(); await tap(page, '.op-x');
    const raw = await page.evaluate(k => localStorage.getItem(k), KEY);
    rec('SV-01', 'desktop', '較新版本存檔：主選單顯示說明；「開始遊戲」只跳說明、不能覆蓋；原始資料不變', /較新的版本/.test(txt) && /無法開始新遊戲/.test(dlg) && raw === newer && !!(await page.locator('.front').count()) && !errs.length, '');
  } catch (e) { rec('SV-ERR', 'desktop', '測試程式中斷', false, e.message); }
  await ctx.close(); }
{ const { ctx, page, errs } = await open('desktop', URL, { [KEY]: '{壞掉' });
  try {
    const txt = await page.locator('.front').innerText(); const raw0 = await page.evaluate(k => localStorage.getItem(k), KEY);
    await tap(page, '#go-new'); await page.waitForTimeout(200);
    const k = await page.evaluate(() => Object.keys(localStorage)); const now = JSON.parse(await page.evaluate(k => localStorage.getItem(k), KEY));
    rec('SV-02', 'desktop', '損壞存檔：「筆記本受潮」提示、先備份原始資料，玩家確認後才開新進度', /受潮/.test(txt) && raw0 === '{壞掉' && k.some(x => x.startsWith('dalin2-backup-')) && now.app === 'dalin2' && !errs.length, k.join(', '));
  } catch (e) { rec('SV-ERR2', 'desktop', '測試程式中斷', false, e.message); }
  await ctx.close(); }

await browser.close();
const f = results.filter(r => !r.ok).length;
results.forEach(r => console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.d ? '\n    ' + r.d : ''}`));
console.log(`\n合計 ${results.length}：通過 ${results.length - f}、失敗 ${f}\n未覆蓋：真機觸控、真人試玩、正常流程（不代填）的完整通關。`);
process.exit(f ? 1 : 0);
