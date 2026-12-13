// 黃昏事務所 2.0｜第五日林以安來訪＋終章與結案正式模組（UR-030）
// 序章～第四日用開發者函式代填（模擬環境）→ 第四日推理板真的點 → 第五日：林以安上午來訪、製圖（代填＋完成）、看地圖說傳聞 → 結束第五日
// → 第五日推理板 C＋實際點擊寫入 E17（UR-031，不代填）→ 終章：開箱檢查 → 三枚印記、地圖框、三張底片對位、會合符號、掀蓋、
//   箱內探索（紀錄冊翻頁＋傳聞回收、照片翻面、信、謝禮）、殘圖拼合與翻面（選做）、END-A、交談、END-B、結案對話、報告書、真實調查、名單、熄燈、END-C 五個功能；
//   中途重新整理、通關後重新整理、舊存檔（沒有 fin）相容。
// 驗證方式：瀏覽器操作（Playwright 點擊）＋模擬環境（代填前四日、第二日殘圖收藏 C04）。
// 用法（專案根目錄）：node game2/tests/fin.mjs [截圖資料夾]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || ''; if (out) mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch(); const W = ms => new Promise(r => setTimeout(r, ms));
const res = []; const rec = (id, name, ok, info = '') => { res.push(ok); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${info ? '｜' + info : ''}`); };
const heard = [];
const talk = async page => { for (let i = 0; i < 160; i++) { await W(110); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (await page.locator('.ov-layer').count() && !(await page.locator('#vn:not([hidden])').count())) { await page.keyboard.press('Escape'); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; }
  heard.push(await page.evaluate(() => document.querySelector('#vn').textContent.replace(/\s+/g, ''))); await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const shot = async (page, n) => { if (out) await page.screenshot({ path: `${out}/${n}.png` }); };
const settle = async page => { await page.waitForSelector('.st-wrap'); if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click(); await page.waitForSelector('.st-sum'); await W(1500); await talk(page); };
const next = async page => { await page.locator('#b-next').click(); await W(500); await talk(page); };
const hit = async (page, k) => { const d = page.locator('#dk-' + k); if (await d.isVisible().catch(() => false)) return d.click(); return page.locator('#hot-' + k).click(); };
const st = page => page.evaluate(() => window.__g2.S.fin && window.__g2.S.fin.stage);
const resume = async page => { await page.reload(); await page.waitForSelector('#go-cont'); await page.locator('#go-cont').click(); await W(600); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); };
for (const mobile of [false, true]) { const T = mobile ? 'M' : 'D'; heard.length = 0;
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, reducedMotion: 'reduce' } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
  await ctx.route(/^https?:\/\//, r => r.abort()); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  try {
    await page.goto(URL); await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('#app > *');
    await page.locator('#go-new').click(); await W(300); if (await page.locator('#comic').count()) await page.locator('.comic-skip').click(); await talk(page); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' });
    await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); }); await W(300); await talk(page); await settle(page); await next(page);
    for (const d of [1, 2, 3, 4]) {
      if (d === 1) await page.evaluate(() => { const g = window.__g2; g.D1.dev.fill('closed'); g.save(); g.render(); g.end(); });
      else if (d < 4) await page.evaluate(() => { const g = window.__g2; g.KD.dev.fill('closed'); g.save(); g.render(); g.end(); });
      else { await page.evaluate(() => { const g = window.__g2; g.D4.dev.fill('reason'); g.save(); g.render(); }); await talk(page);
        for (const k of ['rec', 'light']) await page.locator(`[data-pin=${k}]`).click(); await page.locator('[data-pl="A"]').click(); await page.locator('#b-judge').click(); await talk(page); }
      await W(300); await talk(page); await settle(page); await next(page);
    }
    // ---- 第五日：林以安上午來訪 ----
    await W(300); await talk(page); const am = heard.filter(t => /林以安|相簿|結論先不說/.test(t)).join('|');
    rec(`${T}-1`, '第五日上午：林以安提早帶相簿來訪，不說出答案', /林以安/.test(am) && /相簿/.test(am) && /結論先不說/.test(am) && !/會合棚在|就是A|A地/.test(am) && await page.evaluate(() => window.__g2.S.d5.seen.yianAM === 1), am.slice(0, 60));
    await shot(page, `${T}-01-第五日事務所_林以安來訪後`);
    await page.evaluate(() => { const g = window.__g2; g.D5.dev.fill('done'); g.save(); g.render(); }); await W(300); await talk(page);
    await page.evaluate(() => window.__g2.D5._review()); await W(400); await talk(page);
    const h1 = heard.length; await page.locator('#d5-back').click(); await W(400); await talk(page); const pm = heard.slice(h1).join('|');
    rec(`${T}-2`, '地圖完成回事務所：林以安看地圖、偏差只說量得到、說出三句家族傳聞、想一起開箱', /歪了多少/.test(pm) && /聽得到火車的地方等/.test(pm) && /大樹/.test(pm) && /舊工場那邊/.test(pm) && /一起打開/.test(pm), `${pm.length} 字`);
    // 第五日最終推理板 C＋：依卡上的數字實際點擊（E17 正式寫入，不代填）
    await hit(page, 'board'); await W(500);
    const F = await page.evaluate(() => { const f = G2Board5.facts(window.__g2.S); return { fail: Object.fromEntries(Object.keys(f.COND).map(q => [q, f.ids.filter(id => f.COND[q].measured(id) && f.COND[q].fail(id))])), sur: f.survivors }; });
    for (const [ev, q] of [['E08', 'dist'], ['E09', 'walk'], ['E13', 'change']]) { await page.locator(`.b5-tray [data-ev=${ev}]`).click(); await page.locator(`[data-q=${q}]`).click(); for (const id of F.fail[q]) await page.locator(`[data-cand=${id}]`).click(); await page.locator(`[data-q=${q}]`).click(); }
    await page.locator(`[data-cand=${F.sur[0]}]`).click(); await page.locator('[data-pa=circle]').click(); await page.locator('#b5-go').click(); await W(300);
    await W(1200); await talk(page); await W(300);
    await hit(page, 'door'); await W(300); await talk(page); await settle(page); await next(page); await W(400); await talk(page);
    // ---- 終章：開箱檢查 ----
    const g0 = await page.evaluate(() => ({ day: window.__g2.S.day, t: document.querySelector('#scene').innerText, dis: document.querySelector('#b-open') && document.querySelector('#b-open').disabled, st: window.__g2.S.fin && window.__g2.S.fin.stage }));
    rec(`${T}-3`, '終章開箱檢查：E17 由第五日推理板正式寫入（不是測試值），打開木箱可以按', g0.day === 6 && !g0.dis && g0.st === 'gate' && await page.evaluate(() => { const r = window.__g2.S.evidence.results.E17; return !!r && !r.test && !r.stub; }), g0.t.replace(/\s+/g, ' ').slice(0, 60));
    await shot(page, `${T}-02-終章開箱檢查`);
    // 模擬：殘圖收藏 C04（第二日暗格；桌機有、手機沒有，用來驗證兩種分支）
    await page.evaluate(m => { const g = window.__g2; if (!m) g.S.collections.C04 = { from: 'D02-S02', day: 2, at: new Date().toISOString() }; g.save(); g.render(); }, mobile); await W(300);
    rec(`${T}-5`, '打開木箱可按', !(await page.locator('#b-open').isDisabled()));
    await page.locator('#b-open').click(); await W(300); await talk(page);
    // ---- 印記 ----
    rec(`${T}-6`, '進入印記：木箱 BOX-01＋三枚印記', await st(page) === 'seal' && await page.locator('.fn6 [data-seal]').count() === 3);
    await shot(page, `${T}-03-印記嵌入前`);
    for (const [s, k] of [['C', 2], ['H', 0], ['L', 1]]) { await page.locator(`[data-seal="${s}"]`).click(); await page.locator(`[data-sock="${k}"]`).click(); await W(500); }
    await W(1600); await talk(page); await W(300);
    rec(`${T}-7`, '三枚嵌入 → 地圖框彈開（BOX-02）', await st(page) === 'frame', await st(page));
    await shot(page, `${T}-04-地圖框彈開`);
    await page.locator('#hot-frame').click(); await W(400);
    // ---- 底片對位 ----
    const mi = await page.evaluate(() => { const i = document.querySelector('.mapcard img'); return !!(i && i.src.startsWith('data:image/png')); });
    rec(`${T}-8`, '平台上是玩家第五日畫的地圖', mi);
    await page.locator('[data-fcard="1"]').click(); await page.locator('#pmap').click({ position: { x: 30, y: 30 } }); await W(300);
    await shot(page, `${T}-05-底片放上平台_歪的`);
    const before = await page.evaluate(() => window.__g2.FIN._T().films[1]);
    await page.locator('[data-nudge="1,0"]').click(); await W(150);
    const after = await page.evaluate(() => window.__g2.FIN._T().films[1] || { ok: 1 });
    rec(`${T}-9`, '方向鈕可以微調底片', after.ok || after.dx === before.dx + 1, `${before.dx}→${after.dx}`);
    if (!after.ok) await page.locator('#b-auto').click(); await W(300);
    for (const f of [2, 3]) { await page.locator(`[data-fcard="${f}"]`).click(); await page.locator('#pmap').click({ position: { x: 30, y: 30 } }); await W(200); await page.locator('#b-auto').click(); await W(500); }
    await W(2600); await shot(page, `${T}-06-三張對準_會合符號浮現`);
    const sy = await page.evaluate(() => { const s = document.querySelector('#sym'), p = window.__g2.S.closure.place, [a, b] = window.G2MapMaker.siteAt(p); return { ok: !!(s && s.classList.contains('rise')), l: parseFloat(s.style.left), e: a * 100, t: parseFloat(s.style.top), f: b * 100, p }; });
    rec(`${T}-10`, '三張對準：會合符號浮在玩家結案地點（不寫死）', sy.ok && Math.abs(sy.l - sy.e) < .01 && Math.abs(sy.t - sy.f) < .01, JSON.stringify(sy));
    await talk(page); await W(900);
    rec(`${T}-11`, '鎖扣解除（BOX-04），提示和林以安一起掀蓋', await st(page) === 'unlock' && /林以安/.test(await page.locator('#fn-tip').innerText()));
    await shot(page, `${T}-07-鎖扣解除_按住掀蓋`);
    // 中途重新整理：回到同一段
    await resume(page); rec(`${T}-12`, '中途重新整理 → 繼續遊戲：回到掀蓋這一步', await st(page) === 'unlock' && await page.locator('#hot-lid').count() === 1);
    if (mobile) { for (let i = 0; i < 3; i++) { await page.locator('#hot-lid').tap(); await W(120); } }
    else { const b = await page.locator('#hot-lid').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await W(1500); await page.mouse.up(); }
    await W(1200); await talk(page);
    rec(`${T}-13`, mobile ? '連點三下也能掀開' : '按住 1.2 秒掀開 → 箱內', await st(page) === 'inside');
    await shot(page, `${T}-08-箱內`);
    // ---- 箱內 ----
    await page.locator('[data-item="book"]').click(); await W(500); await shot(page, `${T}-09-紀錄冊第一頁_傳聞回收`);
    let hb = heard.length; await page.locator('#bk-x').click(); await W(500); await shot(page, `${T}-09b-翻頁後_林以安`); await talk(page); const r1 = heard.slice(hb).join('|') + (await page.evaluate(() => JSON.stringify(window.__g2.S.fin.recall)));
    rec(`${T}-14`, '紀錄冊第一跨頁：R1 回收＋「她寫下的」不解釋偏差', /不只一處/.test(r1) && /跟地圖歪不歪沒有關係/.test(r1) && /"book0":1/.test(r1) && /"book1":1/.test(r1), r1.replace(/\s+/g, ' ').slice(0, 50));
    await page.locator('#bk-x').click(); await W(400); await shot(page, `${T}-10-紀錄冊第三頁`);
    const scv = await page.locator('#bk-scrap').isVisible().catch(() => false);
    hb = heard.length; if (scv) await page.locator('#bk-scrap').click(); else await page.locator('#m-close').click(); await W(400); await talk(page); const r2 = heard.slice(hb).join('|') + (await page.evaluate(() => JSON.stringify(window.__g2.S.fin.recall)));
    rec(`${T}-15`, '第三跨頁：R2 回收（不說長椅現在還在）', /長椅/.test(r2) && /空地/.test(r2) && !/去坐坐/.test(r2) && /"book4":1/.test(r2), r2.replace(/\s+/g, ' ').slice(0, 40));
    rec(`${T}-16`, mobile ? '沒有第二日殘圖：封底不出現殘圖' : '有第二日殘圖：封底出現「夾著東西」', mobile ? !scv : scv);
    if (mobile) { await page.evaluate(() => { const g = window.__g2; g.S.collections.C04 = { from: 'D02-S02', day: 2, at: new Date().toISOString() }; g.save(); }); await page.locator('[data-item="book"]').click(); await W(300); await page.locator('#bk-x').click(); await W(200); await page.locator('#bk-x').click(); await W(300); await page.locator('#bk-scrap').click(); }
    await W(600); await shot(page, `${T}-11-殘圖拼合前`);
    const aBox = await page.evaluate(() => { const a = document.querySelector('.sc-a'), c = document.querySelector('.sc-c'); return { aw: a.offsetWidth / c.offsetWidth, ok: a.complete && c.complete && a.naturalWidth > 0 && c.naturalWidth > 0 }; });
    await page.locator('.sc-a').click(); await W(1200); await shot(page, `${T}-12-殘圖拼合後`); await talk(page);
    const jn = await page.evaluate(() => { const card = document.querySelector('#sc-card'), a = document.querySelector('.sc-a'), c = document.querySelector('.sc-c'); return { joined: card.classList.contains('joined'), ta: getComputedStyle(a).transform, tc: getComputedStyle(c).transform }; });
    rec(`${T}-17`, '殘圖拼合：兩片圖載入、PR-05A 依原檔比例放回、點一下歸位（無位移）', aBox.ok && Math.abs(aBox.aw - 1448 / 2125) < .01 && jn.joined && jn.ta === 'none' && jn.tc === 'none', JSON.stringify(aBox));
    await page.locator('#sc-flip').click(); await W(1400); await shot(page, `${T}-13-殘圖翻面_背面`); await talk(page);
    const fl = await page.evaluate(() => ({ flip: document.querySelector('#sc-card').classList.contains('flip'), scrap: window.__g2.S.fin.scrap, back: document.querySelector('.sc-back img').naturalWidth }));
    rec(`${T}-18`, '翻面看背面（PR-05-JOIN-B）、拼合紀錄寫入 fin.scrap', fl.flip && fl.scrap === 1 && fl.back > 0, JSON.stringify(fl));
    await page.locator('#m-close').click(); await W(300);
    await page.locator('[data-item="PHOTO-02"]').click(); await W(300); await page.locator('#ph').click(); await W(1000); await shot(page, `${T}-14-照片背面`);
    rec(`${T}-19`, '照片可以翻面', await page.locator('#ph.flip').count() === 1); await page.locator('#m-close').click(); await W(200);
    for (const k of ['PHOTO-01', 'PHOTO-03']) { await page.locator(`[data-item="${k}"]`).click(); await W(250); await page.locator('#m-close').click(); await W(200); }
    rec(`${T}-20`, '信還沒讀之前，不能闔上箱子', await page.locator('#fn-endA').count() === 0);
    await page.locator('[data-item="letter"]').click(); await W(400); await shot(page, `${T}-15-信`);
    hb = heard.length; await page.locator('#m-close').click(); await W(400); await talk(page); rec(`${T}-21`, '信：R3 回收（林以安在讀信時說出）', /怕我們走不回來/.test(heard.slice(hb).join('|')) && await page.evaluate(() => window.__g2.S.fin.recall.letter === 1)); 
    await page.locator('[data-item="reward"]').click(); await W(300); await page.locator('#b-take').click(); await W(200); await page.locator('#m-close').click(); await W(200);
    rec(`${T}-22`, '謝禮收下（寫入 fin.reward）', await page.evaluate(() => window.__g2.S.fin.reward === 1));
    await shot(page, `${T}-16-箱內全部看過`);
    // ---- END-A → 交談 → END-B → 結案對話 ----
    await page.locator('#fn-endA').click(); await W(400); await shot(page, `${T}-17-END-A第1格_無字幕`);
    const comic = async (k, n) => { for (let i = 0; i < n; i++) { await page.waitForSelector('#c-next:not([disabled])', { timeout: 6000 }); if (i === 1) await shot(page, `${T}-18-END-${k}第2格`); await page.locator('#c-next').click(); await W(250); } };
    const cap0 = await page.locator('.panel figcaption').innerText();
    await comic('A', 5); rec(`${T}-23`, 'END-A 五格（第 1 格無字幕）→ 交談', cap0.trim() === '' && await st(page) === 'talk', await st(page));
    const h2 = heard.length; await talk(page); const tk = heard.slice(h2).join('|');
    rec(`${T}-24`, '交談：證據說在哪裡，心情是她寫的；報酬台詞不在這裡重複', /她自己寫給妳/.test(tk) && !/謝禮/.test(tk), tk.slice(0, 40));
    await W(400); await comic('B', 6); await W(300);
    const h3 = heard.length; await talk(page); const fn = heard.slice(h3).join('|');
    rec(`${T}-25`, 'END-B 六格 → 事務所對話（已收下謝禮的版本）→ 正式結案蓋章', /請一定收下/.test(fn) && /正式結案/.test(fn), fn.slice(-30));
    await W(1600);
    // ---- 報告書 ----
    rec(`${T}-26`, '結案報告書', await st(page) === 'report'); await shot(page, `${T}-19-結案報告書`);
    const rp = await page.evaluate(() => ({ t: document.querySelector('.paper').innerText, map: (document.querySelector('.r-map img') || {}).src || '' }));
    rec(`${T}-27`, '報告書讀存檔：地點、玩家地圖、殘圖已拼合、傳聞 3／3、謝禮', /會合棚的位置：A/.test(rp.t) && rp.map.startsWith('data:image/png') && /已拼合/.test(rp.t) && /對上的家族傳聞：3／3/.test(rp.t) && /已收下/.test(rp.t) && !/DEMO|回收|E1[0-7]|R[123] /.test(rp.t), rp.t.replace(/\s+/g, ' ').slice(0, 60));
    await page.locator('#r-next').click(); await W(400); await shot(page, `${T}-20-真實地方調查`);
    rec(`${T}-28`, '真實地方調查成果（真實資料與案件分開、不顯示內部編號，讀存檔）', await st(page) === 'real' && await page.locator('.n-t').innerText().then(t => /真實資料/.test(t) && /分開/.test(t) && !/R-D[0-9]/.test(t) && !/object Object/.test(t) && /尚未調查|練習|相符|待考證/.test(t)));
    await page.locator('#r-next').click(); await W(600); await shot(page, `${T}-21-工作人員名單`);
    await page.locator('#r-next').click(); await W(4000); await shot(page, `${T}-22-END-C`);
    const pc = await page.evaluate(() => ({ st: window.__g2.S.fin.stage, done: window.__g2.S.fin.done, n: document.querySelectorAll('[data-end]').length, on: document.querySelector('#endc').classList.contains('on'), v: (() => { const e = JSON.parse(localStorage.getItem('dalin2-dev-save') || '{}'); return e.schemaVersion + ':' + !!(e.state && e.state.fin) + ':' + JSON.stringify(e).length; })() }));
    rec(`${T}-29`, '熄燈 → END-C：通關紀錄 done、五個功能、schemaVersion 仍是 1', pc.st === 'post' && pc.done === 1 && pc.n === 5 && pc.on && /^1:true:/.test(pc.v) && +pc.v.split(':')[2] < 200000, JSON.stringify(pc));
    // ---- 通關後 ----
    await resume(page); rec(`${T}-30`, '通關後重新整理 → 繼續遊戲：直接是 END-C', await st(page) === 'post' && await page.locator('#endc.on').count() === 1);
    await page.locator('[data-end="0"]').click(); await W(300); rec(`${T}-31`, '回顧調查紀錄：報告書＋回到結案畫面', await page.locator('.paper').count() === 1 && /回到結案畫面/.test(await page.locator('#r-next').innerText()));
    await page.locator('#r-next').click(); await W(300);
    await page.locator('[data-end="2"]').click(); await W(300); await page.locator('[data-item="letter"]').click(); await W(200);
    rec(`${T}-32`, '繼續自由探索：可以再讀箱內物件', await page.locator('.lt-t').count() === 1); await page.locator('#m-close').click(); await W(200); await page.locator('#fn-back').click(); await W(300);
    await page.locator('[data-end="3"]').click(); await W(300); const rA = await page.locator('.c-t').innerText(); await page.locator('#c-skip').click(); await W(300); const rB = await page.locator('.c-t').innerText(); await page.locator('#c-skip').click(); await W(300);
    rec(`${T}-33`, '重新觀看結局：END-A → END-B → 回到 END-C（不改通關紀錄）', /END-A/.test(rA) && /END-B/.test(rB) && await page.locator('#endc').count() === 1 && await st(page) === 'post');
    await page.locator('[data-end="1"]').click(); await W(400); const nb = await page.evaluate(() => !!document.querySelector('.modal, .nb, #modal:not([hidden])')); await shot(page, `${T}-23-黃昏收藏室`); await page.keyboard.press('Escape'); await W(300);
    rec(`${T}-34`, '黃昏收藏室：打開手帖', nb);
    if (await page.locator('[data-end="4"]').isVisible().catch(() => false)) { await page.locator('[data-end="4"]').click(); } else { await page.evaluate(() => document.querySelector('[data-end="4"]').click()); } await W(400);
    rec(`${T}-35`, '返回主選單', await page.locator('#go-cont').count() === 1 && !(await page.evaluate(() => document.body.classList.contains('fin-on'))));
    // 舊存檔相容：沒有 fin 欄位
    await page.locator('#go-cont').click(); await W(300); await page.evaluate(() => { const g = window.__g2; delete g.S.fin; g.save(); }); await resume(page);
    rec(`${T}-36`, '舊存檔（沒有 fin 欄位）讀入：補預設值、回到開箱檢查', await st(page) === 'gate' && await page.locator('#b-open').count() === 1);
  } catch (e) { rec(`${T}-ERR`, '測試程式中斷', false, e.message.split('\n')[0]); await shot(page, `${T}-中斷`); }
  rec(`${T}-E`, '全程無頁面例外／Console 錯誤', errs.length === 0, errs.slice(0, 3).join(' / '));
  await ctx.close();
}
await browser.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} 通過`); process.exit(res.every(Boolean) ? 0 : 1);
