// 黃昏事務所 2.0｜R3 第二、三日瀏覽器流程測試（Playwright、headless Chromium、file://、每組獨立瀏覽器環境）。
// 層級：瀏覽器操作測試（實際點擊），R- 圖資分支以攔截網路模擬（離線＝全部中止；有資料＝回傳本機 1×1 PNG，不連外）。不是真機、不是真人試玩。
// 用法（專案根目錄）：node game2/tests/r3.mjs [--shots <資料夾>]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
// G2_SITE_URL＝部署網址（例 https://帳號.github.io/repo/）：改測線上版本；同站請求放行，其餘外部請求照舊攔截
const SITE = process.env.G2_SITE_URL || '';
const URL = (SITE ? SITE + 'game2/index.html' : pathToFileURL(resolve('game2/index.html')).href) + '?dev';
const shotDir = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null; if (shotDir) mkdirSync(shotDir, { recursive: true });
const DEVKEY = 'dalin2-dev-save';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const results = []; const rec = (id, dev, name, ok, d) => results.push({ id, dev, name, ok: !!ok, d: d || '' });
const browser = await chromium.launch();

async function open(dev, tiles = false) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  await ctx.route(/^https?:\/\//, r => SITE && r.request().url().startsWith(SITE) ? r.continue() : tiles && /\.(png|jpe?g)|tile|wmts|WMTS|\/\d+\/\d+\/\d+/.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'image/png', body: PNG }) : r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errs.push('Console：' + m.text()); });
  page.on('dialog', d => d.accept());
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S)));
const ev = (page, k) => page.evaluate(k => window.__g2.EV.status(window.__g2.S, k), k);
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(80); };
const pick = (dev, desk, mob) => dev === 'mobile' ? mob : desk;
const shot = async (page, n) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
const talkLog = async page => { let s = ''; for (let i = 0; i < 90; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 3) break; continue; } await page.waitForTimeout(250); { const tx = await page.locator('#vn').innerText().catch(() => ''); if (/記憶中的路/.test(tx)) await shot(page, (page.viewportSize().width < 500 ? 'mobile' : 'desktop') + '-d3-Y10'); s += tx + '｜'; } await page.locator('#vn').click(); } return s; };
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); let n = 0; for (let i = 0; i < 90; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 3) break; continue; } await page.locator('#vn').click(); n++; } return n; };
const wide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => document.querySelector('.dev').classList.add('min'));
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); await talk(page); };
const settle = async (page, dev) => { await page.waitForSelector('.st-wrap', { timeout: 8000 }); if (await page.locator('#st-skip:visible').count()) await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page); return page.locator('.st-sum').innerText(); };
const svgTap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.scrollIntoViewIfNeeded(); await el.dispatchEvent('click'); await page.waitForTimeout(80); };

/** R3.1 階段 3：時空透視鏡在地圖室收納櫃第一層「歷史地圖」抽屜（探索發現） */
const takeLens = async (page, dev) => { if ((await S(page)).tools.T03.got) return; await tap(page, pick(dev, '#dr-1', '#dk-dr-1'), dev); await tap(page, '#b-take-T03', dev); await page.waitForSelector('#ov-act-take'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300); await talk(page); };
// ---------- 第二日：完整點擊 ----------
async function day2(page, dev, P) {
  const s0 = await S(page);
  rec(`${P}-201`, dev, '第二日開始：不自動發工具（記憶圖釘在地圖室桌上待拾取；描圖筆延到第三日）；事務所顯示今日目標與下一步', s0.day === 2 && !s0.tools.T04.got && !s0.tools.T05.got && /三個記號/.test(await page.locator('#d4-goal').innerText()) && /下一步/.test(await page.locator('#d4-goal').innerText()), '');
  await shot(page, dev + '-d2-01office');
  await tap(page, pick(dev, '#today-obj', '#dk-today'), dev); await page.waitForSelector('#sk-svg', { state: 'attached' }); await shot(page, dev + '-d2-02sketch');
  await tap(page, '#m-x', dev); await talk(page);
  await tap(page, pick(dev, '#hot-door', '#dk-door'), dev); await page.waitForTimeout(700);
  rec(`${P}-202`, dev, '手繪圖（原稿唯讀，PR-04 紙張＋程式線稿）→ 地圖室', (await S(page)).d2.sketch && (await S(page)).d2.room === 'maproom', '');
  // R3.1 D02 場景拾取：桌上的記憶圖釘（獨立圖層）→ 檢視 →「收下」→ 工具列出現、桌上圖層消失、不重複取得
  const lockedT04 = await page.locator('.toolbar [data-tool=T04]').count();
  await tap(page, pick(dev, '#pick-T04', '#dk-pick-T04'), dev); await page.waitForSelector('#ov-act-take'); await shot(page, dev + '-d2-02pick'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300);
  const at4 = (await S(page)).tools.T04.got;
  rec(`${P}-20P`, dev, 'R3.1 拾取記憶圖釘：收下前工具列沒有、收下後出現；桌上圖釘消失，不能再拾取', lockedT04 === 0 && !!at4 && at4.day === 2 && await page.locator('.toolbar [data-tool=T04]').count() === 1 && !(await page.locator('#pick-T04').count()), '');
  // R3.1 UX02／UX09／UX04／UX06：目標面板收合、快速移動（只去過的房間）、手帖分頁與個人筆記、文件標記
  await tap(page, '#goal-tg', dev); const gMin = await page.locator('#d4-goal.min').count(); await tap(page, '#goal-tg', dev);
  await tap(page, '[data-move=office]', dev); await page.waitForTimeout(700); const rOff = (await S(page)).d2.room;
  await tap(page, '[data-move=maproom]', dev); await page.waitForTimeout(700); const rMr = (await S(page)).d2.room;
  await tap(page, '#b-note', dev); const tabs = await page.locator('.tabs [data-tab]').allInnerTexts();
  await page.locator('#nb-note').fill('A 點偏得最多？'); await page.waitForTimeout(500); await tap(page, '[data-tab=people]', dev); const ppl = await page.locator('.nb-people').innerText(); await tap(page, '#m-x', dev);
  const dm = await page.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.G2Doc.html({ type: 'news', id: 'T-DOC', label: '測試剪報', mast: '', head: '', body: '' }); document.body.appendChild(d); window.G2Doc.bind(d); d.querySelector('.doc-mark').click(); const r = window.__g2.S.notes.docs['T-DOC']; d.remove(); return r; });
  const nt = (await S(page)).notes;
  rec(`${P}-20U`, dev, 'R3.1 目標面板可收合；快速移動到去過的房間（事務所↔地圖室）；手帖七個分頁（R3.1-04 加「名詞」）、人物只列見過的；個人筆記與文件標記存入選填 notes', gMin === 1 && rOff === 'office' && rMr === 'maproom' && tabs.join() === '案件,證據,人物,研究,收藏,工具,名詞' && /小蘭/.test(ppl) && !/黃阿姨/.test(ppl) && nt.text === 'A 點偏得最多？' && dm === '測試剪報', JSON.stringify([gMin, rOff, rMr, tabs]));
  const l0 = (await S(page)).tools.T03.got; await takeLens(page, dev); const l1 = (await S(page)).tools.T03.got;
  rec(`${P}-20L`, dev, 'R3.1 階段 3：時空透視鏡不自動發；在收納櫃「歷史地圖」抽屜收下（第二日）', !l0 && !!l1 && l1.day === 2 && await page.locator('.toolbar [data-tool=T03]').count() === 1, '');
  // R3.1 N5：拿到透視鏡後，先點調查桌只會提醒用透視鏡（工具列提示），主動點透視鏡才展開配準台
  await tap(page, pick(dev, '#mr-desk', '#dk-mr-desk'), dev); await page.waitForTimeout(400); const nTxt = await page.locator('#vn').innerText().catch(() => ''); await shot(page, dev + '-d2-03lensCue'); await talk(page);
  const nNo = await page.locator('#sk-svg').count(), nCue = await page.locator('.toolbar .tool.cue[data-tool=T03]').count(), fu0 = (await S(page)).tools.T03.firstUse;
  await tap(page, '.toolbar [data-tool=T03]', dev); await page.waitForSelector('#sk-svg', { state: 'attached' }); await talk(page); const fu1 = (await S(page)).tools.T03.firstUse, cueOff = await page.locator('.toolbar .tool.cue').count() === 0;
  rec(`${P}-N5`, dev, 'R3.1 N5：首次配準前要主動用時空透視鏡；點調查桌只提醒並標示工具列，點透視鏡才展開配準台、記首次使用、取消工具列標示', nNo === 0 && nCue === 1 && /透視鏡/.test(nTxt) && !fu0 && fu1 && fu1.day === 2 && cueOff, JSON.stringify([nNo, nCue, !!fu0, !!fu1, cueOff]));
  await tap(page, '#w-x', dev); await page.waitForTimeout(800); await tap(page, pick(dev, '#mr-desk', '#dk-mr-desk'), dev); await page.waitForSelector('#sk-svg', { state: 'attached' });
  rec(`${P}-N5b`, dev, 'R3.1 N5：用過一次後，再進調查桌不必重選透視鏡', true, '');
  await shot(page, dev + '-d2-03reg');
  const pair = async (a, b) => { await svgTap(page, `[data-sk="${a}"]`, dev); await svgTap(page, `[data-ref="${b}"]`, dev); };
  await pair('L1', 'L2'); await pair('L2', 'L1'); await pair('L3', 'L3'); await pair('L4', 'L4');
  await tap(page, '#b-reg', dev); const nBad = await talk(page);
  const bad = await ev(page, 'E04');
  await pair('L1', 'L1'); await pair('L2', 'L2'); await tap(page, '#b-reg', dev); await talk(page);
  const st = await S(page);
  rec(`${P}-203`, dev, '配準：配錯（兩組對調）→ 檢核誤差過大、E04 不成立；改正後 ≥4 組、檢核 ≤15 m → E04 有效（仿射實算）', bad === '未取得' && nBad >= 1 && await ev(page, 'E04') === '有效' && st.evidence.results.E04.result.check <= 15, `check=${st.evidence.results.E04.result.check}`);
  { const sd = await page.locator('#side').evaluate(e => e.textContent); /* UR-018：技術說明收進摺疊區，改讀 textContent（內容仍須存在；完成條件不變） */ rec(`${P}-4A1`, dev, '4A 配準結果：寫明仿射轉換、原稿紙面 mm→公尺的橫縱兩方向比例與斜切（不只一個比例）、逐點殘差表（控制點＋檢核點郵局、碾米廠）、偏移清單與距離', /仿射轉換/.test(sd) && /紙面 mm/.test(sd) && /橫向 1 mm ≈ 2\.\d m、縱向 1 mm ≈ 2\.\d m/.test(sd) && /斜切約 0\.\d\d/.test(sd) && /上下翻轉/.test(sd) && !/圖上 1 mm/.test(sd) && /郵局/.test(sd) && /碾米廠/.test(sd) && /檢核誤差/.test(sd) && /✕A：偏/.test(sd), sd.slice(0, 60)); }
  await page.evaluate(() => { const r = document.querySelector('#side .k-res'); if (r) r.scrollIntoView({ block: 'center' }); }); await shot(page, dev + '-d2-03mism');
  const worst = await page.evaluate(() => { const g = window.__g2, M = g.KD.marks(g.S.evidence.results.E04.result.params); return { worst: M.slice().sort((a, b) => b.offset - a.offset)[0].id, ids: M.map(m => m.id) }; });
  await svgTap(page, `[data-mk="${worst.ids.find(x => x !== worst.worst)}"]`, dev); await talk(page);
  const e5bad = await ev(page, 'E05');
  await svgTap(page, `[data-mk="${worst.worst}"]`, dev); await talk(page);
  rec(`${P}-204`, dev, '疊合比對：點偏移不是最大的記號 → 不成立；點偏移最大的 → E05 有效（依實算偏移）', e5bad === '未取得' && await ev(page, 'E05') === '有效', worst.worst);
  for (const id of worst.ids) { await svgTap(page, `[data-mk="${id}"]`, dev); await page.waitForSelector('#ov-act-ok'); await tap(page, '#ov-act-ok', dev); await page.waitForTimeout(250); }
  await talk(page); await shot(page, dev + '-d2-04pins');
  const s2 = await S(page);
  rec(`${P}-205`, dev, '記憶圖釘：三個記號各釘一枚（屬性：年代、類型、來源、可信度）→ E06 有效，候選來自配準後吸附', (await ev(page, 'E06')) === '有效' && s2.evidence.results.E06.conclusion.pins.length === 3, s2.evidence.results.E06.conclusion.pins.join(','));
  return s2.evidence.results.E06.conclusion.pins;
}
async function reason2(page, dev, P, pins) {
  await tap(page, '#b-toreason', dev); await page.waitForTimeout(700); await talk(page); await shot(page, dev + '-d2-05board');
  await tap(page, '[data-pin=E06]', dev); await tap(page, `[data-pl="${pins[0]}"]`, dev); await tap(page, '#b-judge', dev); await talk(page);
  const wrong = (await S(page)).d2.step !== 'closed';
  await tap(page, '[data-pl=keep]', dev); await tap(page, '#b-judge', dev); await talk(page);
  const t = await settle(page, dev); await shot(page, dev + '-d2-06settle');
  rec(`${P}-206`, dev, '推理板：只選一處 → 不成立；「三處都保留」＋釘上三枚圖釘 → 結案；晚報「三個地方，哪一個才是？」＋信件第三句', wrong && /三個地方，哪一個才是/.test(t) && await page.locator('#b-letter').count() === 1, '');
  return t;
}
// ---------- 第三日：完整點擊 ----------
async function day3(page, dev, P) {
  const s0 = await S(page);
  rec(`${P}-301`, dev, 'R3.1 第三日開始：不自動發工具（描圖筆在桌上、銅規在抽屜、紡線由小蘭交付）', s0.day === 3 && !s0.tools.T05.got && !s0.tools.T06.got && !s0.tools.T07.got, '');
  await tap(page, pick(dev, '#hot-door', '#dk-door'), dev); const nLin = await talk(page);
  rec(`${P}-302`, dev, '林伯來訪（主線證詞，不占行程格）→ 證詞卡放在桌上', nLin >= 6 && (await S(page)).d3.lin && await page.locator(pick(dev, '#today-obj', '#dk-today')).count() === 1, `對話 ${nLin} 句`);
  await tap(page, pick(dev, '#today-obj', '#dk-today'), dev); await tap(page, '#m-x', dev);
  await tap(page, pick(dev, '#hot-door', '#dk-door'), dev); await page.waitForTimeout(700);
  await tap(page, pick(dev, '#mr-desk', '#dk-mr-desk'), dev); await talk(page);
  const noDesk = (await S(page)).d3.step !== 'work';
  await tap(page, pick(dev, '#dr-4', '#dk-dr-4'), dev); await tap(page, '#b-transit', dev); await talk(page);
  await tap(page, pick(dev, '#mr-desk', '#dk-mr-desk'), dev); await page.waitForSelector('[data-seg]', { state: 'attached' }); await shot(page, dev + '-d3-01rail');
  rec(`${P}-303`, dev, '沒有交通圖不能上調查桌；打開第四層「交通路網」攤開後才能比對鐵道', noDesk, '');
  // R3.1：抽屜探索取得等距銅規（交通路網層）、桌上拾取描圖筆；V2 抽屜開著時擋住下一層
  await tap(page, '#w-x', dev); await talk(page);
  {
    await tap(page, pick(dev, '#dr-4', '#dk-dr-4'), dev); await page.waitForSelector('#b-take-T06');
    const occl = await page.evaluate(() => ({ open: !!document.querySelector('#mr2-open'), below: document.querySelector('#dr-5').disabled }));
    await tap(page, '#b-take-T06', dev); await page.waitForSelector('#ov-act-take'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300);
    await tap(page, pick(dev, '#pick-T05', '#dk-pick-T05'), dev); await page.waitForSelector('#ov-act-take'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300);
    const t3 = (await S(page)).tools;
    rec(`${P}-30T`, dev, 'R3.1 抽屜開啟差分＋擋住下一層；交通路網層取得等距銅規、桌上拾取描圖筆（第三日）', occl.open && occl.below && t3.T06.got && t3.T05.got && t3.T05.got.day === 3 && !t3.T07.got, JSON.stringify(occl));
    await tap(page, pick(dev, '#mr-desk', '#dk-mr-desk'), dev); await page.waitForSelector('[data-seg]', { state: 'attached' }); }
  const segs = await page.evaluate(() => window.__g2.KD.wrongSegs());
  const okSeg = await page.evaluate(n => [...Array(n).keys()].find(i => !window.__g2.KD.wrongSegs().includes(i)), (await page.locator('[data-seg]').count()));
  if (okSeg != null) await svgTap(page, `[data-seg="${okSeg}"]`, dev);
  await svgTap(page, `[data-seg="${segs[0]}"]`, dev); await tap(page, '#b-fix', dev); await talk(page);
  const partial = await ev(page, 'E07');
  const railSide = await page.locator('#side').innerText(), mk0 = (await S(page)).d3.marked;
  rec(`${P}-H4`, dev, '鐵道逐段判定（單向 Hausdorff）：錯段＝第 2、3 段；完全重合的第 1 段點了只提示「對得上」、不記標記；側欄不先說出幾段錯（N16），只寫「已指出 1 段」', segs.join() === '1,2' && okSeg === 0 && !mk0.includes(0) && !/其中 \d+ 段|／2/.test(railSide) && /已指出 1 段/.test(railSide), JSON.stringify([segs, okSeg, mk0]));
  for (const i of segs.slice(1)) await svgTap(page, `[data-seg="${i}"]`, dev);
  await tap(page, '#b-fix', dev); await talk(page);
  rec(`${P}-304`, dev, `鐵道：對得上的段不能標；錯的 ${segs.length} 段沒全部指出不能修正；全部指出 → 依交通圖修正 → E07 有效`, partial === '未取得' && await ev(page, 'E07') === '有效', segs.join(','));
  { const t5 = (await S(page)).tools.T05; rec(`${P}-4B1`, dev, '4B 鐵道：側欄說明怎麼看出對不上的段（不說共幾段、錯幾段：N16）、按鈕是「用描圖筆沿交通圖重描」；修正後描圖筆記為第三日首次使用', /對不上的段/.test(railSide) && !/其中 \d+ 段/.test(railSide) && /用描圖筆沿交通圖重描/.test(railSide) && t5 && t5.firstUse && t5.firstUse.day === 3, JSON.stringify(t5 && t5.firstUse)); }
  { const g = await page.locator('#d4-goal').innerText().catch(() => ''); rec(`${P}-N1`, dev, '3F-1 N1：鐵道修正（E07）完成後，今日目標的「下一步」立即換成雙環域（不必重新進場）', /等距銅規/.test(g) && !/鐵道」分頁/.test(g), g.replace(/s+/g, ' ').slice(0, 80)); }
  await tap(page, '[data-tab3=buf]', dev);
  await page.locator('[data-rng=rS]').fill('300'); await page.locator('[data-rng=rS]').dispatchEvent('change'); await tap(page, '#b-buf', dev); await talk(page);
  const exp = await ev(page, 'E08'); const seenBefore = !!((await S(page)).d3.seen || {}).oldRoad;
  await page.locator('[data-rng=rS]').fill('400'); await page.locator('[data-rng=rS]').dispatchEvent('change');
  await page.locator('[data-rng=rR]').fill('100'); await page.locator('[data-rng=rR]').dispatchEvent('change'); await tap(page, '#b-buf', dev); const y10 = await talkLog(page); await shot(page, dev + '-d3-02buf');
  await page.waitForSelector('#ov-act-take'); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(300);   // R3.1：E08 完成後小蘭交付路網紡線，玩家收下
  rec(`${P}-30N`, dev, 'R3.1 雙環域完成後小蘭交付路網紡線（玩家按收下）', !!(await S(page)).tools.T07.got, '');
  const s8 = await S(page);
  rec(`${P}-305`, dev, '雙環域（等距銅規）：探索參數不記證據；信上的 400 m／100 m → E08 有效（bufferSelect 實算）', exp === '未取得' && await ev(page, 'E08') === '有效', s8.evidence.results.E08.conclusion.pass.join(','));
  await tap(page, '[data-tab3=net]', dev); await tap(page, '[data-yr="1985"]', dev); await tap(page, '#b-net', dev); const t85 = await talkLog(page); await shot(page, dev + '-d3-03net85');
  const e9no = await ev(page, 'E09'); const tip85 = await page.locator('body').innerText().catch(() => '');
  rec(`${P}-Y10`, dev, '年代修正 Y-10／Y-07：林伯證詞後、E08 完成才播「信裡的路，是她記憶中的路」（只播一次）；1985 年提示改為「1966 年的生活路徑，不是 1990 年的赴約路線」',
    !seenBefore && (await S(page)).d3.lin && /早就封閉/.test(y10) && /記憶中的路/.test(y10) && /重建當時的交通路網/.test(y10) && y10.indexOf('記憶中的路') < y10.indexOf('路網紡線') && !/記憶中的路/.test(t85) && /信裡記得的是 1966 年的路/.test(t85) && /不是 1990 年的赴約路線/.test(tip85),
    JSON.stringify([seenBefore, /早就封閉/.test(y10), /記憶中的路/.test(y10), /重建當時/.test(y10), y10.indexOf('記憶中的路'), y10.indexOf('路網紡線'), /記憶中的路/.test(t85), /信裡記得/.test(t85), /1990 年的赴約/.test(tip85)]) + y10.replace(/\s+/g, ' ').slice(80, 400));
  await tap(page, '[data-yr="1966"]', dev); await tap(page, '#b-net', dev); await talk(page); await shot(page, dev + '-d3-03net');
  const s9 = await S(page);
  // 舊存檔已取得 E09（沒有 seen.oldRoad）→ 再算一次路網也不補播
  await page.evaluate(() => { delete window.__g2.S.d3.seen.oldRoad; window.__g2.save(); }); await tap(page, '#b-net', dev); const tRe = await talkLog(page);
  rec(`${P}-Y10b`, dev, 'Y-10 舊存檔已取得 E09 → 不補播', !/記憶中的路/.test(tRe) && !(await S(page)).d3.seen.oldRoad, '');
  rec(`${P}-306`, dev, '路網紡線：1985 年路網只作比較；1966 年 → E09 有效（最短路徑實算）', e9no === '未取得' && await ev(page, 'E09') === '有效', s9.evidence.results.E09.conclusion.pass.join(','));
  await tap(page, '#b-toreason', dev); await page.waitForTimeout(700); await talk(page);
  const p8 = s9.evidence.results.E08.conclusion.pass, p9 = s9.evidence.results.E09.conclusion.pass, ans = p8.filter(z => p9.includes(z));
  const all = s9.evidence.results.E06.conclusion.pins;
  for (const z of all) await tap(page, `[data-pl="${z}"]`, dev);
  await tap(page, '[data-pin=E08]', dev); await tap(page, '[data-pin=E09]', dev); await tap(page, '#b-judge', dev); await page.waitForTimeout(300); const fb1 = await page.locator('#vn').innerText().catch(() => ''); await talk(page);
  await tap(page, '#b-judge', dev); await page.waitForTimeout(300); const fb2 = await page.locator('#vn').innerText().catch(() => ''); await talk(page);
  const cardOrder = await page.locator('.rcard b').allInnerTexts();
  rec(`${P}-3F2`, dev, '3F-2 第三日推理板：第一次答錯只給整體回饋、第二次才說哪裡不對；證據卡不照編號排（信件第三句在前）', /對不起來/.test(fb1) && !/重疊/.test(fb1) && /重疊/.test(fb2) && cardOrder[0] === '信件第三句', fb1.slice(0, 30) + '｜' + fb2.slice(0, 30));
  const wrong = (await S(page)).d3.step !== 'closed';
  for (const z of all.filter(z => !ans.includes(z))) await tap(page, `[data-pl="${z}"]`, dev);
  await shot(page, dev + '-d3-04board'); await tap(page, '#b-judge', dev); await talk(page);
  const t = await settle(page, dev); await shot(page, dev + '-d3-05settle');
  const s3 = await S(page);
  rec(`${P}-307`, dev, '推理板：全選 → 不成立；選出 E08∩E09 的地點並釘上兩張卡 → 結案；地景之印、晚報；結算列出本日取得的描圖筆／等距銅規／路網紡線，時光燈箱留到第四日（V0.3.4）', wrong && s3.d3.step === 'closed' && /地景之印/.test(t) && /路網紡線/.test(t) && !/時光燈箱/.test(t), `答案 ${ans.join(',')}`);
  return ans;
}

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M' : 'D';
  // A. 第二日 → 第三日 → 第四日連續（離線：R- 全部待補）
  { const { ctx, page, errs } = await open(dev);
    try {
      await jump(page, 2);
      const pins = await day2(page, dev, P);
      rec(`${P}-207`, dev, '第二日版面：無橫向捲動', await wide(page), '');
      const t2 = await reason2(page, dev, P, pins);
      rec(`${P}-208`, dev, '晚報「今日真實發現」：R- 沒做 → 兩項都標「尚未調查」（N9：不假裝已完成）並提示可補做，與案件成果分開', /今日真實發現/.test(t2) && (t2.match(/尚未調查/g) || []).length === 2 && /之後可以到地圖室/.test(t2) && !/待補/.test(t2), '');
      const r2 = (await S(page)).research.tasks;
      rec(`${P}-209`, dev, 'R- 待補不阻擋主線：研究紀錄 R-D2-01／02 status=pending；E04–E06 為玩家成果（非暫代）', r2['R-D2-01'].status === 'pending' && r2['R-D2-02'].status === 'pending' && !(await S(page)).evidence.results.E06.stub, '');
      await tap(page, '#b-next', dev); await talk(page);
      const ans = await day3(page, dev, P);
      await tap(page, '#b-next', dev); await talk(page);
      const s4 = await S(page);
      const cands = await page.evaluate(() => window.G2Stubs.candidates(window.__g2.S));
      rec(`${P}-401`, dev, '第三日 → 第四日：第四日候選＝第三日推理板的答案（真實 E08∩E09，不是暫代）', s4.day === 4 && JSON.stringify(cands) === JSON.stringify(ans) && !s4.evidence.results.E08.stub, cands && cands.join(','));
      await page.evaluate(() => { window.__g2.D4.dev.fill('reason'); window.__g2.save(); window.__g2.render(); }); await talk(page);
      for (const k of ['rec', 'light']) await tap(page, `[data-pin=${k}]`, dev); await tap(page, '[data-pl="A"]', dev); await tap(page, '#b-judge', dev); await talk(page);
      const t4 = await settle(page, dev);
      rec(`${P}-402`, dev, '第四日回歸：接在正式第二、三日之後可結案（變遷之印、黃昏圖譜），R-D4 待補不影響', /變遷之印/.test(t4) && /黃昏圖譜/.test(t4) && (await S(page)).d4.step === 'closed', '');
      rec(`${P}-ERRA`, dev, '整段流程無 JS 例外／Console 錯誤', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-ERRA`, dev, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, dev + '-errA'); }
    await ctx.close(); }
}

// B. R- 分支（桌機）：有資料／離線→練習／待補；工具鎖、行程格、存檔恢復、舊存檔
{ const dev = 'desktop', P = 'R';
  { const { ctx, page, errs } = await open(dev, true);
    try {
      await jump(page, 2);
      await page.evaluate(() => { window.__g2.KD.dev.fill('sketch'); window.__g2.S.d2.room = 'maproom'; window.__g2.save(); window.__g2.render(); });
      const slots0 = JSON.stringify((await S(page)).sched);
      if (await page.locator('#pick-T04').count()) { await tap(page, '#pick-T04', dev); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(200); }   // R3.1：圖釘改為拾取
      await takeLens(page, dev); await tap(page, '#dr-1', dev); await tap(page, '#b-desk', dev); await page.waitForSelector('.gd'); await page.waitForSelector('#gd-intro', { state: 'detached' }); await talk(page); await page.waitForTimeout(1500);
      const box = await page.evaluate(() => { const b = document.querySelector('.gd [data-tool=box]'), d = document.querySelector('.gd [data-tool=draw]'); const h0 = getComputedStyle(d).display === 'none'; b.click(); const h1 = getComputedStyle(d).display !== 'none'; b.click(); return [h0, h1]; });
      rec(`${P}-0B`, dev, 'R3.1 調查台情境工具列：本次任務用不到的描線收在「工具箱」，展開才出現', box[0] && box[1], JSON.stringify(box));
      const toolLock = await page.evaluate(() => ({ pin: !document.querySelector('[data-tool=pin]').classList.contains('locked'), swipe: !document.querySelector('[data-tool=swipe]').classList.contains('locked') }));
      await page.evaluate(() => { document.querySelector('#gd-chk-ok') || null; });
      await tap(page, '.gd [data-tab=task]', dev); await page.locator('[data-ch="0"]').check(); await page.locator('[data-ch="1"]').check(); await tap(page, '#gd-chk-ok', dev); await talk(page);
      await page.evaluate(() => { window.__desk.setTool('pin'); window.__desk.click({ lat: 23.6013, lng: 120.4561 }); }); await talk(page);
      await shot(page, dev + '-r-01desk');
      const r = (await S(page)).research.tasks;
      rec(`${P}-01`, dev, '有圖資（攔截回傳本機圖磚）：今昔比對記觀察；照片定位圖釘在已確認車站 200 m 內 → 「真實圖資・相符」', r['R-D2-01'].status === 'done' && r['R-D2-01'].mode === 'real' && r['R-D2-02'].judge === 'ok' && r['R-D2-02'].verify === 'confirmed', JSON.stringify(r['R-D2-02']).slice(0, 120));
      rec(`${P}-02`, dev, '調查台工具依取得順序：第二日已有透視鏡（捲簾）、圖釘', toolLock.pin && toolLock.swipe, JSON.stringify(toolLock));
      await tap(page, '[data-tool=back]', dev); await page.waitForTimeout(300);
      rec(`${P}-03`, dev, '進出調查台不扣行程格；離開回到地圖室', JSON.stringify((await S(page)).sched) === slots0 && !(await page.locator('.gd').count()) && (await S(page)).d2.room === 'maproom', '');
      await page.reload(); await page.waitForSelector('#app > *'); await tap(page, '#go-cont', dev); await talk(page);
      const sr = await S(page);
      rec(`${P}-04`, dev, '存檔恢復：重新整理後研究紀錄、第二日進度（地圖室、手繪圖）都在', sr.research.tasks['R-D2-02'].judge === 'ok' && sr.d2.sketch && sr.d2.room === 'maproom', '');
      await page.evaluate(() => { window.__g2.KD.dev.fill('closed'); window.__g2.save(); window.__g2.render(); window.__g2.end(); });
      const t = await settle(page, dev);
      rec(`${P}-05`, dev, '晚報「今日真實發現」：今昔比對＝觀察・待考證；照片定位＝真實圖資・相符', /觀察・待考證/.test(t) && /真實圖資・相符/.test(t), '');
      rec(`${P}-ERR1`, dev, '無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-ERR1`, dev, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, dev + '-errR1'); }
    await ctx.close(); }
  { const { ctx, page, errs } = await open(dev, false);
    try {
      await jump(page, 3);
      await page.evaluate(() => { window.__g2.KD.dev.fill('transit'); window.__g2.S.d3.room = 'maproom'; window.__g2.save(); window.__g2.render(); });
      await tap(page, '#pick-T05', dev); await tap(page, '#ov-act-take', dev); await page.waitForTimeout(200);   // R3.1：描圖筆在桌上拾取（第三日）
      await takeLens(page, dev); await tap(page, '#dr-1', dev); await tap(page, '#b-desk', dev); await page.waitForSelector('.gd'); await page.waitForSelector('#gd-intro', { state: 'detached' }); await talk(page);
      await page.waitForSelector('#gd-alert:not([hidden])', { timeout: 15000 });
      const alertTxt = await page.locator('#gd-alert').innerText();
      await tap(page, '[data-al=practice]', dev); await talk(page);
      await page.evaluate(() => { const d = window.__desk; d.setTool('draw'); d.click({ lat: 23.6005, lng: 120.4540 }); d.click({ lat: 23.6015, lng: 120.4560 }); d.click({ lat: 23.6025, lng: 120.4575 }); d.finishLine(); }); await talk(page);
      await shot(page, dev + '-r-02practice');
      await tap(page, '[data-tool=back]', dev); await page.waitForTimeout(300);
      const r = (await S(page)).research.tasks;
      rec(`${P}-06`, dev, '離線：提示「目前無法取得真實圖資」→ 改用練習圖；練習數化記為「練習」（不算研究成果）', /無法取得真實圖資/.test(alertTxt) && r['R-D3-01'].mode === 'practice' && r['R-D3-01'].verify === 'practice', '');
      await page.evaluate(() => { window.__g2.KD.dev.fill('closed'); window.__g2.save(); window.__g2.render(); window.__g2.end(); });
      const t = await settle(page, dev);
      rec(`${P}-07`, dev, '晚報：練習 → 「練習」；沒做的量測 → 「尚未調查」；仍可結案、取得地景之印', /練習/.test(t) && /尚未調查/.test(t) && /地景之印/.test(t), '');
      rec(`${P}-ERR2`, dev, '無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-ERR2`, dev, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, dev + '-errR2'); }
    await ctx.close(); }
  // 舊存檔（沒有 research／d2／d3）
  { const { ctx, page, errs } = await open(dev, false);
    try {
      await jump(page, 2);
      const strip = await page.evaluate(k => { const raw = JSON.parse(localStorage.getItem(k)); const walk = o => { if (o && typeof o === 'object') { delete o.research; delete o.d2; delete o.d3; Object.values(o).forEach(v => v && typeof v === 'object' && !Array.isArray(v) && walk(v)); } }; walk(raw); localStorage.setItem(k, JSON.stringify(raw)); return JSON.stringify(raw).includes('"research"'); }, DEVKEY);
      await page.reload(); await page.waitForSelector('#app > *'); await tap(page, '#go-cont', dev); await talk(page);
      const s = await S(page);
      rec(`${P}-08`, dev, '舊存檔（沒有研究紀錄與第二、三日進度）：可讀取、補空白研究紀錄、從事務所開始、schemaVersion 不變', !strip && s.day === 2 && s.research.v === 1 && Object.keys(s.research.tasks).length === 0 && s.d2 && s.d2.step === 'office' && await page.evaluate(k => JSON.parse(localStorage.getItem(k)).schemaVersion, DEVKEY) === 1, JSON.stringify({ strip, day: s.day, r: s.research, d2: s.d2 && s.d2.step, }));
      rec(`${P}-ERR3`, dev, '無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-ERR3`, dev, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); }
    await ctx.close(); }
  // 外勤：第二日照片比對（不扣核心、收工取得收藏）
  { const { ctx, page, errs } = await open(dev, false);
    try {
      await jump(page, 2);
      const ok = await page.evaluate(() => { const g = window.__g2; return g.SC.add ? (g.SC.add(g.S, 2, 'D02-S01'), g.save(), true) : false; });
      const f = await page.evaluate(() => window.G2Field.has('D02-S01') && window.G2Field.has('D03-S01') && window.G2Field.has('D03-S03'));
      rec(`${P}-09`, dev, '外勤場景已登錄：D02-S01 照片比對、D03-S01 拜訪林伯、D03-S03 文史工作室（D02-S02 暗格暫緩）', ok && f, '');
      rec(`${P}-ERR4`, dev, '無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { rec(`${P}-ERR4`, dev, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); }
    await ctx.close(); }
}
// H. 鐵道判定修正後的舊存檔（桌機，開發者存檔模擬）：舊判定時代多記的第 1 段不造成卡關，已取得的 E07 不撤銷
{ const dev = 'desktop', P = 'H';
  const { ctx, page, errs } = await open(dev);
  const rail = async (marked, done) => { await jump(page, 3);
    await page.evaluate(([m, d]) => { const K = window.__g2.KD; K.dev.fill(d ? 'rail' : 'transit'); const q = window.__g2.S.d3; q.marked = m; q.room = 'maproom'; q.step = 'work'; q.tab = 'rail'; if (!window.__g2.S.tools.T05.got) window.__g2.S.tools.T05.got = { day: 3, at: 'x' }; window.__g2.save(); }, [marked, done]);
    await page.reload(); await page.waitForSelector('#app > *'); await page.addStyleTag({ content: '.dev{visibility:hidden}' }); if (await page.locator('#go-cont:visible').count()) await tap(page, '#go-cont', dev); await talk(page); await page.waitForSelector('#side'); await page.waitForTimeout(300); };
  try {
    await rail([0], false); let sd = await page.locator('#side').innerText(); const dis = await page.locator('#b-fix').isDisabled(), sel0 = await page.locator('[data-seg="0"].sel').count();
    await svgTap(page, '[data-seg="1"]', dev); await svgTap(page, '[data-seg="2"]', dev); await tap(page, '#b-fix', dev); await talk(page);
    rec(`${P}-01`, dev, '舊存檔修正進行中、只標了第 1 段（對得上的段）：不顯示「已指出」（0 段）、第 1 段不亮、重描按鈕停用；補標第 2、3 段後可重描，E07 有效', !/已指出|／2/.test(sd) && dis && !sel0 && await ev(page, 'E07') === '有效', sd.replace(/\s+/g, ' ').slice(0, 120));
    await page.goto(page.url()); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    await rail([0, 1], false); sd = await page.locator('#side').innerText();
    await svgTap(page, '[data-seg="2"]', dev); await tap(page, '#b-fix', dev); await talk(page);
    rec(`${P}-02`, dev, '舊存檔已標第 1、2 段：顯示「已指出 1 段」；補標第 3 段即可重描，E07 有效（多出的第 1 段標記不卡關）', /已指出 1 段/.test(sd) && await ev(page, 'E07') === '有效', '');
    await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    await rail([0, 1, 2], true); sd = await page.locator('#side').innerText();
    rec(`${P}-03`, dev, '舊存檔已完成鐵道修正（標記含第 1 段）：讀檔後 E07 仍有效、不撤銷，鐵道分頁顯示已修正', await ev(page, 'E07') === '有效' && /已依交通圖修正/.test(sd), '');
    rec(`${P}-ERR`, dev, '無 JS 例外', errs.length === 0, errs.slice(0, 3).join(' | '));
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.message.replace(/\s+/g, ' ').slice(0, 400)); await shot(page, dev + '-errH'); }
  await ctx.close(); }
await browser.close();
for (const r of results) console.log(`${r.ok ? '✓' : '✗'} ${r.id} ${r.name}${r.d ? '\n    ' + r.d : ''}`);
const f = results.filter(r => !r.ok).length;
console.log(`\n合計 ${results.length}：通過 ${results.length - f}、失敗 ${f}`);
console.log('未覆蓋：真機觸控、真人試玩、真實線上圖磚（以攔截模擬）、外勤場景逐步點擊（另見 field.mjs）。');
process.exit(f ? 1 : 0);
