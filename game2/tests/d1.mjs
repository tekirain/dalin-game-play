// 黃昏事務所 2.0｜R3.1 階段 3：序章＋第一日 新手完整點擊流程（Playwright，file://，外部網路全部攔截＝離線）
// 層級：瀏覽器自動實測（腳本點擊真實按鈕；不使用開發者捷徑）。用法（專案根目錄）：node game2/tests/d1.mjs [--shot]
// 覆蓋：開場漫畫略過、委託信／殘圖／木箱、T01 拾取與首次使用、小蘭保底交付（手機組）、接受委託→結算；
//       第一日資料室：索引卡、T02 抽屜、兩份真實文獻、年表（含錯誤順序）、名稱（含錯選）、圖資目錄（含 R- 誤選）、
//       圖說座標系統（含錯選）、R-D1-01 屬性比對、R-D1-02 座標卡實算（含誤選 TM2 119）、中途重新整理、推理板（含錯選）、結算、進第二日。
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';

const URL = pathToFileURL(resolve('game2/index.html')).href;
const shotDir = process.argv.includes('--shot') ? resolve('game2/tests/shots-d1') : null; if (shotDir) mkdirSync(shotDir, { recursive: true });
const browser = await chromium.launch();
const out = []; const rec = (id, dev, name, pass, note = '') => out.push({ id, dev, name, pass: !!pass, note });
const S = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__g2.S)));
const pick = (dev, d, m) => dev === 'mobile' ? m : d;
const shot = async (page, n) => { if (shotDir) await page.screenshot({ path: `${shotDir}/${n}.png` }); };
async function open(dev) {
  const ctx = await browser.newContext(dev === 'mobile' ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  const net = []; await ctx.route(/^https?:\/\//, r => { net.push(r.request().url()); r.abort(); });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message)); page.on('console', m => { if (m.type() === 'error') errs.push('Console：' + m.text()); });
  await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs, net };
}
const talk = async page => { if (await page.locator('#chap').count()) await page.locator('#chap').click(); for (let i = 0; i < 90; i++) { await page.waitForTimeout(150); if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 3) break; continue; } await page.locator('#vn').click(); } };
const tap = async (page, sel, dev) => { const el = page.locator(sel).first(); await el.waitFor({ state: 'visible', timeout: 8000 }); await el.scrollIntoViewIfNeeded(); if (dev === 'mobile') await el.tap(); else await el.click(); await page.waitForTimeout(120); if (await page.locator('#chap').count()) { await page.locator('#chap').click(); await page.waitForTimeout(80); } };
const act = async (page, id, dev) => { await page.waitForSelector(`#ov [data-act="${id}"]`); await tap(page, `#ov [data-act="${id}"]`, dev); await page.waitForTimeout(250); };
const ovClose = async (page, dev) => { await page.waitForSelector('#ov-x'); await tap(page, '#ov-x', dev); await page.waitForTimeout(250); };
const ev = (page, k) => page.evaluate(k => window.G2Evidence.status(window.__g2.S, k), k);
const wide = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
const officeItem = (dev, k) => dev === 'mobile' ? `.dock-more [data-go="${k}"]` : `#hot-${k}`;
const archItem = (dev, k) => dev === 'mobile' ? `#dk-ar-${k}` : `#ar-${k}`;
const chip = (page, id, dev) => tap(page, dev === "mobile" ? `.fx-chips [data-spot="${id}"]` : `.fx-spot[data-spot="${id}"]`, dev);
/** 從事務所的調查日誌排入並出發（第一次會確認占格） */
async function field(page, dev, id) { await tap(page, officeItem(dev, 'plan'), dev); await page.waitForSelector('#sched');
  if (await page.locator(`[data-add="${id}"]`).count()) await tap(page, `[data-add="${id}"]`, dev);
  await tap(page, `#sched [data-go="${id}"]`, dev); if (await page.locator('#sb-yes').count()) await tap(page, '#sb-yes', dev); await page.waitForSelector('#fd'); await talk(page); }
async function finishField(page, dev) { await tap(page, '#fx-done', dev); await talk(page); await page.waitForSelector('#fd-done'); const t = await page.locator('.fd-award').innerText(); await tap(page, '#fd-done', dev); await page.waitForTimeout(300); await talk(page); return t; }

for (const dev of ['desktop', 'mobile']) {
  const P = dev === 'mobile' ? 'M1' : 'D1';
  const { ctx, page, errs, net } = await open(dev);
  try {
    // ---------- 序章 ----------
    await tap(page, '#go-new', dev); await page.waitForSelector('#comic');
    // 試玩修正 4：滑鼠移入、停在漫畫與按鈕上、移出，漫畫都要看得到（全域 button:hover 不可蓋住）
    const comicOk = async () => page.evaluate(() => { const a = document.querySelector('.comic-advance'), r = a.getBoundingClientRect(), bg = getComputedStyle(a).backgroundColor;
      const sh = [...document.querySelectorAll('.comic-panel:not([hidden])')], vis = sh.filter(i => { const c = getComputedStyle(i); return c.opacity !== '0' && c.visibility === 'visible'; }).length; return (bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') && vis > 0 && vis === sh.length && r.width > 0; });   // 已出現的每一格都要真的看得到（v5.1 opening.css 衝突）
    const cm = [];
    if (dev === 'desktop') { await page.mouse.move(640, 400); await page.waitForTimeout(500); cm.push(await comicOk()); await shot(page, dev + '-c0hover');
      await page.mouse.move(1236, 34); await page.waitForTimeout(300); cm.push(await comicOk()); await page.mouse.move(640, 770); await page.waitForTimeout(300); cm.push(await comicOk());
      await page.mouse.click(640, 400); await page.waitForTimeout(600); cm.push(await comicOk(), await page.evaluate(() => window.G2Comic.beat()) > 1); await page.mouse.move(0, 0); await page.mouse.move(-5, -5).catch(() => {}); cm.push(await comicOk()); }
    else { await tap(page, '.comic-advance', dev); await page.waitForTimeout(500); cm.push(await comicOk()); }
    rec(`${P}-00`, dev, '試玩修正 4：開場漫畫在滑鼠移入、停在畫面／略過／繼續上方、點擊逐格、移出時都正常顯示（不被按鈕底色蓋住）', cm.length && cm.every(Boolean), JSON.stringify(cm));
    await tap(page, '.comic-skip', dev); await page.waitForTimeout(300); await talk(page);
    const s0 = await S(page);
    rec(`${P}-01`, dev, '新遊戲：開場漫畫可略過 → 序章事務所；不自動發任何工具；目標面板顯示今日目標', s0.day === 0 && !(await page.locator('#comic').count()) && Object.values(s0.tools).every(t => !t.got) && /委託/.test(await page.locator('#d4-goal').innerText()), '');
    await shot(page, dev + '-p0office');
    const acc0 = await (async () => { await tap(page, pick(dev, '#hot-board', '#dk-board'), dev); await page.waitForTimeout(450); const t = await page.locator('#vn').innerText().catch(() => ''); await talk(page); return t; })();
    await tap(page, officeItem(dev, 'letter'), dev); await page.waitForSelector('.letter-wrap'); const letter = await page.locator('#modal').innerText(); await shot(page, dev + '-p1letter'); await tap(page, '#m-x', dev); await talk(page);
    const noHot = !(await page.locator('#hot-sketch').count()) && !(await page.locator('.dock-more [data-go="sketch"]').count());
    await tap(page, officeItem(dev, 'letter'), dev); await page.waitForSelector('#b-sketch'); await tap(page, '#b-sketch', dev); await page.waitForSelector('#sk-solo'); await shot(page, dev + '-p1sketch');
    const skv = await page.evaluate(() => { const m = document.querySelector('#modal'); return { cap: m.querySelectorAll('figcaption').length, fic: m.querySelectorAll('.fic').length, txt: /唯讀|原稿/.test(m.innerText), h: m.querySelectorAll('h2').length, w: m.querySelector('#sk-svg').getBoundingClientRect().width }; });
    const vw = await page.evaluate(() => innerWidth);
    await tap(page, '#m-x', dev); await talk(page);
    rec(`${P}-06`, dev, '試玩修正 1、2：桌上沒有空白的手繪圖熱點；手繪圖是舊信的附件（信裡按「夾著一張紙」打開）；檢視只有一個標題與一個虛構標示、沒有「原稿（唯讀）」；UR-005／011：不貼虛構標籤、不做點圖放大，整張圖直接放大顯示（寬度 ≥ 視窗 70%）',
      noHot && skv.cap === 0 && skv.fic === 0 && !skv.txt && skv.h === 1 && skv.w >= vw * 0.7 && (await S(page)).d0.seen.sketch && await page.locator('.dock-more [data-go="sketch"]').count() === 1, JSON.stringify(skv));
    await tap(page, officeItem(dev, 'chest'), dev); await page.waitForSelector('#ov'); const chest = await page.locator('#ov').innerText(); await shot(page, dev + '-p2chest'); await ovClose(page, dev); await talk(page);
    rec(`${P}-02`, dev, '委託信（虛構標示、委託人便條）、殘缺手繪圖、木箱（三個凹槽、暫代說明）都能看；沒看完前不能接委託（小蘭提示要先看什麼）',
      /虛構/.test(letter) && /請不要只相信一張地圖/.test(letter) && /三個空著的黃銅凹槽/.test(chest) && !/之後替換|GDD|報告 [0-9]/.test(chest + letter) && /民國七十九年　母 月琴/.test(letter) && /先看看/.test(acc0), acc0.slice(0, 40));
    let t1;
    if (dev === 'desktop') { await tap(page, '#pick-T01', dev); await act(page, 'take', dev); t1 = 'pick'; }
    else { for (let i = 0; i < 4; i++) { await tap(page, '#b-hint', dev); if (await page.locator('#ov [data-act="take"]').count()) break; await talk(page); if (await page.locator('#ov [data-act="take"]').count()) break; }
      t1 = /小蘭幫你拿來/.test(await page.locator('#ov').innerText().catch(() => '')) ? 'give' : 'none'; await act(page, 'take', dev); }
    await talk(page); const s1 = await S(page);
    rec(`${P}-03`, dev, dev === 'desktop' ? '黃昏手帖：在桌上拾取（收下後工具列出現、桌上消失）' : '保底：提示問到第四次，小蘭把黃昏手帖拿來交付（不卡關）', !!s1.tools.T01.got && s1.tools.T01.got.day === 0 && await page.locator('.toolbar [data-tool=T01]').count() === 1 && !(await page.locator('#pick-T01').count()) && t1 === (dev === 'desktop' ? 'pick' : 'give'), t1);
    await tap(page, '.toolbar [data-tool=T01]', dev); await page.waitForTimeout(300); const nb = await page.locator('#modal').innerText(); await tap(page, '#m-x', dev);
    rec(`${P}-04`, dev, '首次使用黃昏手帖：工具列開啟手帖、記錄首次使用；手帖列出看過的東西', !!(await S(page)).tools.T01.firstUse && /看過的東西/.test(nb) && /✓ 舊信/.test(nb), '');
    await tap(page, pick(dev, '#hot-board', '#dk-board'), dev); await act(page, 'yes', dev); await talk(page);
    await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page);
    const st0 = await page.locator('.st-sum').innerText(); await tap(page, '#b-letter', dev); await page.waitForTimeout(4200); await talk(page);
    rec(`${P}-05`, dev, '接受委託 → 序章結算：晚報「一封沒有寄出的信」、信件顯影第一句', /一封沒有寄出的信/.test(st0) && /舊工場/.test(await page.locator('#letter').innerText()), '');
    await tap(page, '#b-next', dev); await talk(page);
    // ---------- 第一日 ----------
    const d1 = await S(page);
    rec(`${P}-10`, dev, '第一日開始：不自動發黃銅經緯尺；小蘭說明今天要查「舊工場」的名稱與年代', d1.day === 1 && !d1.tools.T02.got && /舊工場/.test(await page.locator('#d4-goal').innerText()), '');
    await tap(page, pick(dev, '#hot-door', '#dk-door'), dev); await page.waitForTimeout(800); await talk(page); await shot(page, dev + '-d1archive');
    rec(`${P}-11`, dev, '前往資料室（沿用 SC-04 library.jpg）；陳小姐引導；目標面板可快速回事務所', (await S(page)).d1.room === 'archive' && await page.locator('.arc-bg').count() === 1 && await page.locator('[data-move=office]').count() === 1, '');
    await tap(page, archItem(dev, 'drawer'), dev); await page.waitForSelector('[data-idx]'); await tap(page, '[data-idx="大林糖廠"]', dev); const idx = await page.locator('#d1-idx-out').innerText(); await shot(page, dev + '-d1drawer');
    await act(page, 'take', dev); await act(page, 'take', dev); await talk(page);
    rec(`${P}-12`, dev, '閱讀桌抽屜：索引卡依名稱查到文獻位置；探索發現黃銅經緯尺（T02）', /左邊書架/.test(idx) && (await S(page)).tools.T02.got && (await S(page)).tools.T02.got.day === 1, idx.slice(0, 30));
    await tap(page, archItem(dev, 'shelfL'), dev); const qa = await page.locator('#ov').innerText(); await ovClose(page, dev); await talk(page);
    await tap(page, archItem(dev, 'shelfR'), dev); const qb = await page.locator('#ov').innerText(); await ovClose(page, dev); await talk(page);
    rec(`${P}-13`, dev, '兩份真實文獻：標「真實文獻・引文」、原句與出處網址；不出現未查證的「1966 年稱大林糖廠」原文', /真實文獻/.test(qa) && /民國前3年/.test(qa) && /taisugar\.com\.tw/.test(qa) && /改隸虎尾總廠/.test(qb) && !/1966/.test(qa + qb), '');
    await page.waitForSelector('#d1-cards'); await shot(page, dev + '-d1timeline');
    const nCards = await page.locator('#d1-cards [data-ev]').count();
    await tap(page, '[data-ev="move"]', dev); const wrongMsg = await page.locator('#d1-tl-say').innerText();
    await tap(page, '[data-ev="letter"]', dev); const wrongMsg2 = await page.locator('#d1-tl-say').innerText();
    for (const k of ['found', 'memo', 'move']) await tap(page, `[data-ev="${k}"]`, dev);
    await shot(page, dev + '-d1timeline5');
    await tap(page, '[data-ev="letter"]', dev); await tap(page, '[data-ev="rename"]', dev);
    // Y-09 雙年代對話：逐句收集
    let twoY = ''; await page.waitForSelector('#vn:not([hidden])', { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(600); await shot(page, dev + '-d1twoyears');
    for (let i = 0; i < 12 && await page.locator('#vn:not([hidden])').count(); i++) { twoY += (await page.locator('#vn').innerText().catch(() => '')) + '｜'; await page.locator('#vn').click(); await page.waitForTimeout(450); }
    await page.waitForSelector('#ov [data-act="kohbi"]'); await shot(page, dev + '-d1askname');
    const askT = await page.locator('#ov').innerText().catch(() => '');
    await page.waitForSelector('#ov [data-act="kohbi"]'); await act(page, 'kohbi', dev); const nameWhy = await page.locator('#vn').innerText().catch(() => ''); await talk(page);
    await act(page, 'dalin', dev); await talk(page);
    const e01 = await S(page);
    rec(`${P}-14Y`, dev, '年代修正 Y-01／Y-09：年表 5 張卡（民國五十五年邊註、民國七十九年寫信）；排錯只給換算公式；排完播一次雙年代對話；問名稱標題「記憶中的 1966 年」',
      nCards === 5 && /1911/.test(wrongMsg2) && !/1990|1966/.test(wrongMsg + wrongMsg2) && /民國七十九年寫的/.test(twoY) && /不一定是同一個年代/.test(twoY) && /記憶中的大林/.test(twoY) && e01.d1.seen.twoYears === true
      && /記憶中的 1966 年/.test(askT) && /民國七十九年（1990）寫信/.test(askT) && JSON.stringify(e01.d1.order) === JSON.stringify(['found', 'memo', 'move', 'letter', 'rename']) && e01.evidence.results.E01.result.order.length === 5,
      `卡${nCards}｜${wrongMsg2.slice(0, 30)}｜${twoY.slice(0, 60)}`);
    rec(`${P}-14`, dev, 'E01 年表：順序錯會說明（不扣分、不卡關）；選錯名稱有年代解釋；選「大林糖廠」→ E01 有效（結論卡標推論）',
      /更早/.test(wrongMsg) && /2014/.test(nameWhy) && e01.evidence.results.E01 && !e01.evidence.results.E01.stub && await ev(page, 'E01') === '有效' && /推論/.test(JSON.stringify(e01.evidence.results.E01.result.card)), wrongMsg.slice(0, 30));
    // 中途重新整理：資料室與進度都在
    await page.reload(); await page.waitForSelector('#app > *'); await tap(page, '#go-cont', dev); await page.waitForTimeout(600); await talk(page);
    const rl = await S(page);
    rec(`${P}-15`, dev, '存檔：第一日中途重新整理 → 繼續遊戲回到資料室；文獻、E01、黃銅經緯尺都在', rl.day === 1 && rl.d1.room === 'archive' && rl.d1.docs.A && rl.d1.docs.B && rl.tools.T02.got && await ev(page, 'E01') === '有效', '');
    await tap(page, archItem(dev, 'book'), dev); await act(page, 'jm1921', dev); const rWhy = await page.locator('#vn').innerText().catch(() => ''); await talk(page);
    const stay = await page.locator('#ov [data-act="case66"]').count();   // F9：答錯後留在圖資目錄
    await act(page, 'case66', dev); await talk(page);
    rec(`${P}-16`, dev, 'E02 圖資目錄：真實研究圖（R-）不能當案件底圖（小蘭說明分開記）；答錯後留在目錄（F9），選 1966 年案件參考圖 → E02 有效', /真實/.test(rWhy) && /分開/.test(rWhy) && stay && await ev(page, 'E02') === '有效', '');
    await act(page, 'tm2', dev); const cWhy = await page.locator('#vn').innerText().catch(() => ''); await talk(page);
    await act(page, 'local', dev); await talk(page);
    rec(`${P}-17`, dev, 'E03 用黃銅經緯尺讀圖說：選 TWD97 會被指出原點不同；選獨立平面座標 → E03 有效；T02 記首次使用', /原點/.test(cWhy) && await ev(page, 'E03') === '有效' && !!(await S(page)).tools.T02.firstUse, '');
    await tap(page, archItem(dev, 'map'), dev); await act(page, 'attr', dev); await act(page, 'pick', dev); await talk(page); await act(page, 'diff', dev); await talk(page);
    const r1 = (await S(page)).research.tasks['R-D1-01'];
    rec(`${P}-18`, dev, 'R-D1-01 屬性比對：屬性表 1913 與官方民國前3年（1909）不同 → 兩說並列、待考證（不擅自擇一）；不寫入 E 證據', r1 && r1.status === 'done' && r1.verify === 'observe' && /1913/.test(r1.obs) && /1909/.test(r1.obs), r1 && r1.obs);
    await tap(page, archItem(dev, 'map'), dev); await act(page, 'card', dev); await shot(page, dev + '-d1cards');
    const cardTxt = await page.locator('#ov').innerText();
    await act(page, 'EPSG_3825', dev); const far = await page.locator('#ov').innerText(); await ovClose(page, dev);
    await act(page, 'EPSG_3826', dev); const hit = await page.locator('#ov').innerText(); await shot(page, dev + '-d1hit'); await ovClose(page, dev); await talk(page);
    const r2 = (await S(page)).research.tasks['R-D1-02'];
    const km = +((far.match(/([\d.]+) km/) || [])[1] || 0), mm = +((hit.match(/相距 ([\d.]+) m/) || [])[1] || 99);
    rec(`${P}-19`, dev, 'R-D1-02 座標卡實算：卡 B 數值由 TM2 121 正算；誤選 TM2 119 偏 150 km 以上；選 TM2 121 換回後與卡 A 相距 < 1 m → 真實圖資・相符',
      /194,466\.81/.test(cardTxt) && /2,610,952\.37/.test(cardTxt) && km > 150 && /重合/.test(hit) && mm < 1 && r2 && r2.verify === 'confirmed' && r2.judge === 'ok', `${km} km／${mm} m`);
    await tap(page, pick(dev, '#ar-back', '#dk-ar-back'), dev); await page.waitForTimeout(800); await talk(page);
    // ---------- 第一日外勤 D01-S01 文史訪談（占 1 格；第二項排不進來；收工前離開可免費回來） ----------
    await field(page, dev, 'D01-S01'); await shot(page, dev + '-f1talk');
    const off0 = await page.locator('#fx-done[disabled]').count();
    await tap(page, '[data-q="why"]', dev); await talk(page); await tap(page, '#fx-leave', dev); await page.waitForTimeout(300);
    await tap(page, officeItem(dev, 'plan'), dev); await page.waitForSelector('#sched'); await tap(page, '[data-add="D01-S02"]', dev); const capMsg = await page.locator('.sb-msg').innerText();
    await tap(page, '#sched [data-go="D01-S01"]', dev); await page.waitForSelector('#fd'); await talk(page); const back = await S(page);
    await tap(page, '[data-q="search"]', dev); await talk(page); await chip(page, 'photo', dev); await ovClose(page, dev); await talk(page);
    await tap(page, '[data-q="plate"]', dev); await talk(page); await tap(page, '[data-q="old"]', dev); await talk(page);
    for (const k of ['大林糖廠', '大林工場', '大日本製糖']) { await tap(page, `[data-kw="${k}"]`, dev); await talk(page); }
    await shot(page, dev + '-f1keys'); const aw1 = await finishField(page, dev); const f1 = await S(page);
    rec(`${P}-30`, dev, 'D01-S01 文史訪談：陳小姐（名牌）；問題依觀察與追問逐步出現；自己收集名稱並逐一到索引查，查過 3 個才能收工 → C02（練習版）',
      off0 === 1 && /只有 1 格/.test(capMsg) && back.sched.field['D01-S01'] && f1.collections.C02 && f1.collections.C02.practice && /名稱索引卡/.test(aw1) && f1.sched.field['D01-S01'].done, capMsg);
    rec(`${P}-31`, dev, '第一日外勤 1 格：第二項排不進來；中途離開再回來不再扣格、進度保留', Object.values(back.sched.field).filter(r => r.day === 1 && !r.free).length === 1 && back.sched.field['D01-S01'].prog.asked.why === true, '');
    await tap(page, pick(dev, '#hot-board', '#dk-board'), dev); await page.waitForSelector('#d1-reason'); await talk(page); await shot(page, dev + '-d1board');
    const judge0 = await page.locator('#b-judge').isDisabled();
    // 3F-2：選了不立即判對錯；一次提出；整體回饋逐次具體；證據卡含干擾卡、不照編號排
    const order = await page.locator('.d1-ev .d1-evc b').allInnerTexts();
    await tap(page, '[data-cl="name"][data-ev="E02"]', dev); const instant = (await page.locator('#vn:not([hidden])').count()) + (await page.locator('.d1-claim.good,.d1-claim.bad').count());
    for (const [c, k] of [['base', 'E02'], ['crs', 'E03']]) await tap(page, `[data-cl="${c}"][data-ev="${k}"]`, dev);
    const fbs = []; for (let i = 0; i < 3; i++) { await tap(page, '#b-judge', dev); await page.waitForTimeout(300); fbs.push(await page.locator('#vn').innerText().catch(() => '')); await talk(page); }
    const kept = await page.locator('[data-cl="base"][data-ev="E02"].on').count();
    await tap(page, '[data-cl="name"][data-ev="SK"]', dev); await tap(page, '[data-cl="name"][data-ev="E01"]', dev);
    rec(`${P}-20`, dev, '3F-2 推理板：選了不即時判對錯；全部選好才能提出；答錯三次回饋逐次具體（幾項→哪一項→需要哪類證據）、不說答案；選擇保留；證據含 2 張干擾卡且不照編號排；R- 不放在推理板',
      judge0 && instant === 0 && /有 1 個主張/.test(fbs[0]) && /站不住/.test(fbs[1]) && /名稱和年代/.test(fbs[2]) && !/E01|文獻來源/.test(fbs.join('')) && kept === 1 && order.length === 5 && order[0] === '舊信第一句' && !(await page.locator('#b-judge').isDisabled()) && await wide(page), fbs.map(s => s.slice(0, 24)).join('｜'));
    await tap(page, '#b-judge', dev); await talk(page);
    await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await tap(page, '#st-skip', dev); await page.waitForSelector('.st-sum'); await talk(page);
    const st1 = await page.locator('.st-sum').innerText(); await shot(page, dev + '-d1settle');
    await tap(page, '#b-letter', dev); await page.waitForTimeout(4200); await talk(page);
    rec(`${P}-21`, dev, '第一日結算：晚報「陌生的名字，熟悉的地方」、歷史之印、黃銅經緯尺、今日真實發現（R-D1 兩項）、信件第二句', /陌生的名字/.test(st1) && /歷史之印/.test(st1) && /黃銅經緯尺/.test(st1) && /今日真實發現/.test(st1) && /座標轉換/.test(st1) && (await page.locator('#letter').innerText()).length > 4, st1.replace(/\s+/g, ' ').slice(0, 60));
    await tap(page, '#b-next', dev); await talk(page);
    const d2 = await S(page);
    rec(`${P}-22`, dev, '進入第二日：E01～E03 為玩家成果（非暫代）；時空透視鏡尚未取得（在地圖室抽屜）；小蘭提示透視鏡位置', d2.day === 2 && ['E01', 'E02', 'E03'].every(k => !d2.evidence.results[k].stub) && !d2.tools.T03.got && d2.daysDone.includes(1), '');
    // ---------- D01-S02 舊書架：第一日沒去 → 留到第二日（延後）----------
    await field(page, dev, 'D01-S02'); await shot(page, dev + '-f2shelf');
    await chip(page, 'l1', dev); await talk(page); await chip(page, 'r2', dev); await talk(page); await page.waitForSelector('#ov-flip'); const tkf = await page.locator('#ov').innerText(); await shot(page, dev + '-f2front');
    const src = () => page.evaluate(() => document.querySelector('#ov .ov-pic img').getAttribute('src').split('/').pop());
    const tk0 = await src(); await tap(page, '#ov-flip', dev); const tk1 = await src(); const tkb = await page.locator('#ov').innerText(); await shot(page, dev + '-f2ticket');
    await tap(page, '#ov-flip', dev); const tk2 = await src(); const tkf2 = await page.locator('.ov-label').innerText(); await ovClose(page, dev);
    rec(`${P}-33`, dev, '試玩修正 3：車票翻面實際換成 PR-11B，翻回恢復 PR-11A；正面不寫未確認的日期；背面圖上看到「紀念復刻票」', tk0 === 'PR-11A.webp' && tk1 === 'PR-11B.webp' && tk2 === 'PR-11A.webp' && !/○|年.*月/.test(tkf) && /紀念復刻票/.test(tkb) && /大林 → 嘉義/.test(tkf2), [tk0, tk1, tk2].join('→'));
    const aw2 = await finishField(page, dev); const f2 = await S(page);
    rec(`${P}-32`, dev, 'D01-S02 舊書架（延後到第二日）：逐格翻找、在交通類書找到車票、翻面看出是復刻品才能收工 → C01（虛構紀念物）',
      /大林 → 嘉義/.test(tkf) && /紀念復刻票/.test(tkb) && f2.collections.C01 && f2.sched.field['D01-S02'].day === 2 && /舊式車票/.test(aw2) && f2.sched.field['D01-S02'].prog.seen.l1, '');
    rec(`${P}-23`, dev, '全程無 JS 例外／Console 錯誤；外部網路全部攔截（離線可完成）；無橫向捲動', !errs.length && await wide(page), errs.slice(0, 3).join(' | ') + ` 攔截 ${net.length} 個外部請求`);
  } catch (e) { rec(`${P}-ERR`, dev, '測試程式中斷', false, e.stack.split('\n').slice(0, 3).join(' ')); if (process.env.D1_ERRSHOT) await page.screenshot({ path: process.env.D1_ERRSHOT + '/' + dev + '-err.png' }).catch(() => {}); }
  await ctx.close();
}
await browser.close();
out.forEach(r => console.log(`${r.pass ? '✓' : '✗'} ${r.id} ${r.name}${r.note ? '\n    ' + r.note : ''}`));
console.log(`\n合計 ${out.length}：通過 ${out.filter(r => r.pass).length}、失敗 ${out.filter(r => !r.pass).length}`);
console.log('未覆蓋：真機觸控、真人試玩、第一日外勤的手機實機觸控。');
process.exitCode = out.every(r => r.pass) ? 0 : 1;
