// 黃昏事務所 2.0｜第二批美術接入截圖組（ART-I07 座標卡、I08 夜晚書桌結算、G3 門後走廊、I09 T08；不是驗收測試）。
// 用法（專案根目錄）：node game2/tests/shots-art2.mjs <輸出資料夾> [desktop|mobile|both]
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/shots-art2.mjs <輸出資料夾>'); process.exit(2); }
mkdirSync(out, { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const browser = await chromium.launch();
// 桌機用 2 倍像素，局部圖才看得清楚動作
const W = ms => new Promise(r => setTimeout(r, ms));
const log = [];
async function open(o = {}) {
  const ctx = await browser.newContext(o.mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message));
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, o.motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 4) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await W(400); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); await talk(page); };
const go = async (page, id) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); await page.locator(`#sched [data-go="${id}"]`).first().click(); if (await page.locator('#sb-yes').count()) await page.locator('#sb-yes').click(); await page.waitForSelector('#fd'); await talk(page); };
const box = async (page, sel) => page.locator(sel).first().boundingBox();
const clip = (b, pad = 40) => ({ x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * 2 });

const which = process.argv[3] || 'both';
const shot = (page, name, o = {}) => page.screenshot({ path: `${out}/${name}.png`, ...o });
const settle = async (page, mobile, tag) => {
  await page.evaluate(() => { const g = window.__g2; (g.S.day <= 1 ? g.D1 : g.KD).dev.fill('closed'); g.save(); g.render(); g.end(); });
  await page.waitForSelector('.st-wrap'); await W(300); await shot(page, `${tag}-a結算開場`);
  if (await page.locator('#st-skip:visible').count()) await page.locator('#st-skip').click();
  await page.waitForSelector('.st-sum'); for (const t of [80, 450, 900, 1500, 2300]) { await W(t - (t > 80 ? [80, 450, 900, 1500][[450, 900, 1500, 2300].indexOf(t)] : 0)); await shot(page, `${tag}-b晚報-${t}ms`); }
  await talk(page); await shot(page, `${tag}-c晚報全頁`, { fullPage: true });
  if (await page.locator('#b-letter').count()) { await page.locator('#b-letter').scrollIntoViewIfNeeded(); await page.locator('#b-letter').click(); await W(700); await shot(page, `${tag}-d信封打開中`); await W(4200); await shot(page, `${tag}-e信件顯影`, { fullPage: true }); await talk(page); }
  await page.locator('#b-next').scrollIntoViewIfNeeded(); await page.locator('#b-next').click(); await W(350); await shot(page, `${tag}-f下一日轉場`);
};
for (const dev of which === 'both' ? ['desktop', 'mobile'] : [which]) {
  const mobile = dev === 'mobile', P = mobile ? 'M' : 'D';
  // 1) 座標卡
  { const { ctx, page, errs } = await open({ mobile }); await jump(page, 1);
    await page.evaluate(() => { const g = window.__g2; g.GS.unlockTool(g.S, 'T02', 1); g.S.d1.room = 'archive'; g.save(); g.render(); }); await W(500); await talk(page);
    await page.locator(mobile ? '#dk-ar-map' : '#ar-map').first().click(); await page.waitForSelector('#ov [data-act="card"]'); await page.locator('#ov [data-act="card"]').click(); await W(120); await shot(page, `${P}1a-座標卡-出現中`); await W(700); await shot(page, `${P}1b-座標卡`);
    await page.locator('#ov [data-act="EPSG_3826"]').click(); await W(150); await shot(page, `${P}1c-換算重合-動畫中`); await W(800); await shot(page, `${P}1d-換算重合`);
    log.push(`${P} 座標卡錯誤：${errs.join('；') || '無'}`); await ctx.close(); }
  // 2) 第一日結算（晚報、便條、信封、轉場）
  { const { ctx, page, errs } = await open({ mobile }); await jump(page, 1); await settle(page, mobile, `${P}2-第一日`); log.push(`${P} 第一日結算錯誤：${errs.join('；') || '無'}`); await ctx.close(); }
  // 3) 第二日結算（不同印記、外勤收藏）
  { const { ctx, page, errs } = await open({ mobile }); await jump(page, 2); await settle(page, mobile, `${P}3-第二日`); log.push(`${P} 第二日結算錯誤：${errs.join('；') || '無'}`); await ctx.close(); }
  if (!mobile) {
    // 4) 門後走廊：移入前、開門中、開門後
    { const { ctx, page, errs } = await open({}); await jump(page, 1); const b = await box(page, '#hot-door');
      await shot(page, `${P}4a-門-前`, { clip: clip(b, 60) }); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      for (const t of [120, 260, 600]) { await W(t === 120 ? 120 : t === 260 ? 140 : 340); await shot(page, `${P}4b-門-${t}ms`, { clip: clip(b, 60) }); }
      await shot(page, `${P}4c-事務所全景-門開`); log.push(`${P} 門錯誤：${errs.join('；') || '無'}`); await ctx.close(); }
    // 5) T08：工具列、圖鑑
    { const { ctx, page, errs } = await open({}); await jump(page, 4); await page.evaluate(() => { const g = window.__g2; g.GS.unlockTool(g.S, 'T08', 4); g.save(); g.render(); }); await W(400); await talk(page);
      const tb = await box(page, '.toolbar'); if (tb) await shot(page, `${P}5a-工具列T08`, { clip: clip(tb, 20) });
      await page.evaluate(() => window.__g2.openCard && window.__g2.openCard('T08')); await W(600); await shot(page, `${P}5b-T08工具卡`);
      log.push(`${P} T08 錯誤：${errs.join('；') || '無'}`); await ctx.close(); }
  }
}
console.log(log.join('\n')); await browser.close();
