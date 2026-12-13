// 黃昏事務所 2.0｜場景物件動畫專項驗收（Playwright、headless Chromium、file://、網路封鎖）
// 用法（專案根目錄）：node game2/tests/anim.mjs <輸出資料夾> [--video]
//
// 驗收項目與通過條件（自動＝腳本判定；影格＝產生連續影格與短片，需人工或代理人逐格檢視，腳本不判定美術品質）
//  A1 進入自然        影格：每個物件「進入」10 格（以 Web Animations API 暫停後逐格設定時間，時間準確、不受機器快慢影響）
//  A2 離開復原        自動：移出 1.8 秒後，物件周圍畫面與移入前逐像素比對，差異像素 ≤ 0.5%
//  A3 快速進出不閃爍  自動：同一物件 8 次 40 ms 進出後，沒有殘留的動作狀態，畫面回到移入前（同 A2 標準）；另有影格
//  A4 快速切換物件    自動：連續快速移過場景中所有物件，每一步只有「目前指著的物件」在動作
//  A5 背景重影        影格：「動作中」最後一格放大檢視（腳本不判定）
//  A6 切圖邊緣        影格：同上
//  A7 不遮住其他物件  自動：動作中，其他每個熱點中心點的命中對象和移入前相同
//  A8 不影響點擊判定  自動：動作中，物件自己的熱點中心仍命中熱點；動作圖層 pointer-events 為 none
//  A9 手機按下        自動：觸控點一下時動作播放、點擊照常開啟（出現對話或彈窗），0.9 秒後收回
//  A10 減少動態       自動：減少動態模式下，動作中的切圖沒有位移／旋轉、沒有關鍵影格動畫
//  A11 不洩漏答案     自動：D01-S02 書架四層（其中一層有車票）的動作種類、時間、最終變形完全相同
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { mkdirSync, writeFileSync, rmSync, existsSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const out = process.argv[2]; if (!out) { console.error('用法：node game2/tests/anim.mjs <輸出資料夾> [--video]'); process.exit(2); }
const VIDEO = process.argv.includes('--video');
mkdirSync(join(out, '影格'), { recursive: true }); mkdirSync(join(out, '短片'), { recursive: true });
const URL = pathToFileURL(resolve('game2/index.html')).href + '?dev';
const W = ms => new Promise(r => setTimeout(r, ms));
let ffmpeg = 'ffmpeg'; try { execFileSync(ffmpeg, ['-version'], { stdio: 'ignore' }); } catch (e) { ffmpeg = null; }
const browser = await chromium.launch();
const R = []; const rec = (id, name, ok, note = '') => { R.push({ id, name, ok, note }); console.log(`${ok ? '✓' : '✗'} ${id} ${name}${note ? '｜' + note : ''}`); };
const info = []; const allErrs = [];

async function open(o = {}) {
  const opt = o.mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } };
  if (o.video) opt.recordVideo = { dir: join(out, '短片', '_raw'), size: { width: 1280, height: 800 } };
  const ctx = await browser.newContext(opt); await ctx.route(/^https?:\/\//, r => r.abort());
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push('例外：' + e.message));
  await page.goto(URL); await page.evaluate(m => { localStorage.clear(); if (m) localStorage.setItem('dalin2-motion', m); }, o.motion); await page.reload(); await page.waitForSelector('#app > *');
  return { ctx, page, errs };
}
const talk = async page => { for (let i = 0; i < 120; i++) { await W(150); if (await page.locator('#chap').count()) { await page.locator('#chap').click().catch(() => {}); continue; }
  if (!(await page.locator('#vn:not([hidden])').count())) { if (i > 6) break; continue; } await page.locator('#vn').click({ position: { x: 20, y: 20 } }).catch(() => {}); } };
const jump = async (page, d) => { await page.locator('#go-new').click(); await page.evaluate(() => { const p = document.querySelector('.dev'); if (p) p.classList.add('min'); });
  await page.evaluate(d => document.querySelector(`[data-jump="${d}"]`).click(), d); await W(500); await page.addStyleTag({ content: '.dev{visibility:hidden!important}' }); await talk(page); await W(600); await talk(page); };
const go = async (page, id) => { await page.evaluate(() => window.__g2.SC.open()); await page.waitForSelector('#sched'); await page.locator(`#sched [data-go="${id}"]`).first().click(); if (await page.locator('#sb-yes').count()) await page.locator('#sb-yes').click(); await page.waitForSelector('#fd'); await talk(page); };

// 場景與物件
const SCENES = [
  { key: '事務所', setup: async p => { await jump(p, 1); },
    objs: ['#hot-door', '#hot-chest', '#hot-window', '#hot-board', '#hot-lamp', '#hot-letter', '#hot-plan'] },
  { key: '資料室', setup: async p => { await jump(p, 1); await p.locator('#hot-door').click(); await talk(p); },
    objs: ['#ar-shelfL', '#ar-shelfR', '#ar-drawer', '#ar-cab', '#ar-book', '#ar-map', '#ar-window', '#ar-flower'] },
  { key: '地圖室', setup: async p => { await jump(p, 2); await p.locator('#hot-door').click(); await talk(p); },
    objs: ['#mr-compass', '#dr-1', '#dr-3', '#dr-5', '#mr-scrolls', '#mr-window', '#mr-desk'] },
  { key: '第四日事務所', setup: async p => { await jump(p, 4); }, objs: ['#hot-flower', '#hot-lens'] },
  { key: '第四日地圖室', setup: async p => { await jump(p, 4); await p.evaluate(() => { const g = window.__g2; g.S.d4.room = 'maproom'; g.save(); g.render(); }); await talk(p); },
    objs: ['#mr-vase', '#mr-lamp', '#mr-log', '#mr-top'] },
  { key: '暗格', setup: async p => { await jump(p, 2); await p.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 2, 'D02-S02'); g.save(); g.render(); }); await go(p, 'D02-S02'); await p.locator('#fd .fx-spot[data-spot="top"]').click(); await talk(p); },
    objs: ['#fd .fx-spot[data-spot="drawer"]'] },
  { key: '文史工作室', setup: async p => { await jump(p, 3); await p.evaluate(() => { const g = window.__g2, s = g.S; s.d3.lin = true; g.SC.add(s, 3, 'D03-S03'); g.save(); g.render(); }); await go(p, 'D03-S03'); },
    objs: ['#fd .fx-spot[data-spot="shelf"]', '#fd .fx-spot[data-spot="cabinet"]'] },
];
const HOT = '.arc-hot,.fx-spot,.room .hot';
const nameOf = s => s.replace(/#fd \.fx-spot\[data-spot="(\w+)"\]/, 'spot-$1').replace('#', '');

// 工具：頁面內狀態
const state = (page, sel) => page.evaluate(sel => {
  const h = document.querySelector(sel), room = h && h.closest('.room');
  const on = [...document.querySelectorAll('.ofx.on')].map(l => l.dataset.on);
  return { roomHover: room ? room.dataset.hover || '' : null, on, onMatch: on.every(s => { try { return h.matches(s); } catch (e) { return false; } }) };
}, sel);
const hits = page => page.evaluate(HOT => [...document.querySelectorAll(HOT)].filter(h => { const r = h.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(h).visibility !== 'hidden'; }).map(h => {
  const r = h.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, e = document.elementFromPoint(x, y);
  return { id: h.id || h.dataset.spot || h.dataset.tag, ok: !!e && (e === h || h.contains(e)), who: e ? (e.id || e.className || e.tagName).toString().slice(0, 40) : 'null' };
}), HOT);
const pauseAll = page => page.evaluate(() => { const a = document.getAnimations(); a.forEach(x => x.pause()); return Math.max(0, ...a.map(x => { const t = x.effect && x.effect.getComputedTiming(); return t && isFinite(t.endTime) ? t.endTime : 0; })); });
const seek = (page, t) => page.evaluate(t => document.getAnimations().forEach(x => { const e = x.effect && x.effect.getComputedTiming(); x.currentTime = Math.min(t, e && isFinite(e.endTime) ? e.endTime : t); }), t);
const playAll = page => page.evaluate(() => document.getAnimations().forEach(x => { try { x.finish(); } catch (e) { x.play(); } }));
async function diffPct(page, a, b) {   // 兩張同尺寸 PNG：差異像素比例（任一通道差 > 24）
  return page.evaluate(async ([a, b]) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [A, B] = await Promise.all([load(a), load(b)]); const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(A, 0, 0); const da = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(B, 0, 0); const db = g.getImageData(0, 0, w, h).data;
    let n = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) > 24 || Math.abs(da[i + 1] - db[i + 1]) > 24 || Math.abs(da[i + 2] - db[i + 2]) > 24) n++;
    return n / (w * h) * 100;
  }, [a.toString('base64'), b.toString('base64')]);
}
const clipOf = async (page, sel, pad = 36) => { const b = await page.locator(sel).first().boundingBox(); if (!b) return null; const vp = page.viewportSize();
  const x = Math.max(0, Math.floor(b.x - pad)), y = Math.max(0, Math.floor(b.y - pad)); return { x, y, width: Math.min(vp.width - x, Math.ceil(b.width + pad * 2)), height: Math.min(vp.height - y, Math.ceil(b.height + pad * 2)) }; };
function sheet(dir, prefix, outFile) {   // ffmpeg：把影格拼成一張（5 欄）
  if (!ffmpeg) return false;
  try { execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-framerate', '1', '-i', join(dir, `${prefix}%02d.png`), '-vf', 'scale=320:-2,tile=5x2:padding=6:color=0x222222', '-frames:v', '1', outFile]); return true; } catch (e) { info.push('ffmpeg 拼圖失敗：' + outFile); return false; }
}
function clip(dir, outFile) {   // 逐格短片：進入 10 格＋停 6 格＋離開 10 格，12 fps
  if (!ffmpeg) return false;
  try { execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-framerate', '12', '-i', join(dir, 'seq%02d.png'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-pix_fmt', 'yuv420p', outFile]); return true; } catch (e) { info.push('ffmpeg 短片失敗：' + outFile); return false; }
}

// ---------- 桌機：A1～A8 ----------
for (const S of SCENES) {
  const { ctx, page, errs } = await open();
  await S.setup(page); await W(500);
  for (const sel of S.objs) {
    const nm = `${S.key}-${nameOf(sel)}`;
    if (!(await page.locator(sel).count())) { rec('A0', `${nm} 存在`, false, '找不到熱點'); continue; }
    const fdir = join(out, '影格', nm); mkdirSync(fdir, { recursive: true });
    const c = await clipOf(page, sel); const b = await page.locator(sel).first().boundingBox(); const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await page.mouse.move(3, 3); await W(1800);
    const base = await page.screenshot({ clip: c }); const hit0 = await hits(page);
    // A1 進入：逐格
    await page.mouse.move(cx, cy); let dur = await pauseAll(page); dur = Math.max(dur, 300);
    const seq = []; for (let i = 0; i < 10; i++) { await seek(page, dur * i / 9); const f = await page.screenshot({ clip: c }); writeFileSync(join(fdir, `in${String(i).padStart(2, '0')}.png`), f); seq.push(f); }
    const st = await state(page, sel);
    // A7、A8：動作中（停在最後一格）
    const hit1 = await hits(page); const self = hit1.find(h => h.id === (sel.match(/#([\w-]+)$/) || [])[1] || sel.includes(`"${h.id}"`));
    const ptr = await page.evaluate(() => [...document.querySelectorAll('.ofx,.room .fx-obj')].every(l => getComputedStyle(l).pointerEvents === 'none'));
    const changed = hit1.filter(h => { const o = hit0.find(x => x.id === h.id); return o && o.ok !== h.ok; });
    rec('A7', `${nm} 動作中不遮住其他熱點`, changed.length === 0, changed.map(h => `${h.id}→${h.who}`).join('、'));
    rec('A8', `${nm} 動作中自己的熱點仍可點、圖層不攔截點擊`, !!(self && self.ok) && ptr, self ? (self.ok ? '' : '命中 ' + self.who) : '找不到自己');
    const moved = await diffPct(page, base, seq[9]); info.push(`${nm}：動作量（與移入前差異像素）${moved.toFixed(1)}%；狀態 ${st.roomHover ? 'room=' + st.roomHover : ''}${st.on.length ? ' ofx×' + st.on.length : ''}`);
    await playAll(page);
    // 離開：逐格
    await page.mouse.move(3, 3); let dur2 = await pauseAll(page); dur2 = Math.max(dur2, 300);
    const seq2 = []; for (let i = 0; i < 10; i++) { await seek(page, dur2 * i / 9); const f = await page.screenshot({ clip: c }); writeFileSync(join(fdir, `out${String(i).padStart(2, '0')}.png`), f); seq2.push(f); }
    await playAll(page); await W(1800);
    const after = await page.screenshot({ clip: c }); const d2 = await diffPct(page, base, after);
    rec('A2', `${nm} 移出後復原`, d2 <= 0.5, `差異 ${d2.toFixed(2)}%`);
    // 影格整理：拼圖、逐格短片
    const all = [...seq, ...Array(6).fill(seq[9]), ...seq2]; all.forEach((f, i) => writeFileSync(join(fdir, `seq${String(i).padStart(2, '0')}.png`), f));
    sheet(fdir, 'in', join(out, '影格', `${nm}-進入.png`)); sheet(fdir, 'out', join(out, '影格', `${nm}-離開.png`)); clip(fdir, join(out, '短片', `${nm}.mp4`));
    // A3 快速進出
    for (let i = 0; i < 8; i++) { await page.mouse.move(cx, cy); await W(40); await page.mouse.move(3, 3); await W(40); }
    await W(1800); const st3 = await state(page, sel); const d3 = await diffPct(page, base, await page.screenshot({ clip: c }));
    rec('A3', `${nm} 快速進出 8 次後無殘留`, d3 <= 0.5 && !st3.on.length && !st3.roomHover, `差異 ${d3.toFixed(2)}%${st3.on.length ? '；殘留 ' + st3.on.join(',') : ''}${st3.roomHover ? '；room=' + st3.roomHover : ''}`);
  }
  // A4 快速切換：依序快速移過所有物件
  let bad = []; for (const sel of S.objs) { const b = await page.locator(sel).first().boundingBox(); if (!b) continue; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 }); await W(60);
    const st = await state(page, sel); if (!st.onMatch) bad.push(`${nameOf(sel)}：${st.on.join(',')}`); }
  await page.mouse.move(3, 3); await W(1800); const left = await page.evaluate(() => document.querySelectorAll('.ofx.on').length + (document.querySelector('.room[data-hover]') ? 1 : 0));
  rec('A4', `${S.key} 快速切換物件：只有目前的物件在動作、最後全部收回`, !bad.length && !left, bad.join('；') + (left ? `；殘留 ${left}` : ''));
  if (errs.length) allErrs.push(`${S.key}：${errs.join('；')}`);
  await ctx.close();
}

// ---------- A9 手機按下 ----------
{ const { ctx, page, errs } = await open({ mobile: true });
  await jump(page, 1); await page.locator('#dk-door,#hot-door').first().tap(); await talk(page); await W(400);
  for (const sel of ['#ar-drawer', '#ar-shelfL']) {
    const b = await page.locator(sel).boundingBox(); if (!b) { rec('A9', `手機 ${sel}`, false, '找不到'); continue; }
    const t0 = Date.now(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    const on = await page.evaluate(() => document.querySelectorAll('.ofx.on').length); const dt = Date.now() - t0;
    await W(450); const opened = await page.evaluate(() => !!document.querySelector('#vn:not([hidden])') || !!document.querySelector('#modal:not([hidden]) .sheet, .ov-box, .op-modal'));
    await W(900); const off = await page.evaluate(() => document.querySelectorAll('.ofx.on').length);
    rec('A9', `手機按下 ${sel}：先播動作、約 0.26 秒後照常開啟、之後收回`, on > 0 && opened && off === 0, `按下後 ${dt} ms 動作圖層 ${on}；開啟 ${opened}；0.9 秒後 ${off}`);
    await talk(page); for (let i = 0; i < 3; i++) { await page.keyboard.press('Escape'); await W(150); }
  }
  if (errs.length) allErrs.push(`手機：${errs.join('；')}`); await ctx.close(); }

// ---------- A10 減少動態 ----------
{ const { ctx, page, errs } = await open({ motion: 'reduce' });
  await jump(page, 1); await page.locator('#hot-door').click(); await talk(page); await W(400);
  const bad = [];
  for (const sel of ['#ar-shelfL', '#ar-drawer', '#ar-cab', '#ar-book', '#ar-flower', '#ar-window']) {
    const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await W(500);
    const r = await page.evaluate(() => [...document.querySelectorAll('.ofx.on')].map(l => { const pc = getComputedStyle(l.querySelector('.pc')), gp = getComputedStyle(l.querySelector('.gap'));
      return { k: l.className, t: pc.transform, a: pc.animationName + '/' + gp.animationName, gt: gp.transform }; }));
    r.forEach(x => { if (x.t !== 'none' || x.a !== 'none/none' || x.gt !== 'none') bad.push(`${sel} ${x.k}：${x.t} ${x.a}`); });
    await page.mouse.move(3, 3); await W(300);
  }
  rec('A10', '減少動態：切圖沒有位移／旋轉、沒有關鍵影格動畫', bad.length === 0, bad.join('；'));
  if (errs.length) allErrs.push(`減少動態：${errs.join('；')}`); await ctx.close(); }

// ---------- A11 不洩漏答案（D01-S02 書架四層）----------
{ const { ctx, page, errs } = await open();
  await jump(page, 1); await page.evaluate(() => { const g = window.__g2; g.SC.add(g.S, 1, 'D01-S02'); g.save(); g.render(); });
  let ok = false, note = '';
  try { await go(page, 'D01-S02');
    const sig = [];
    for (const id of ['l1', 'l2', 'r1', 'r2']) { const sel = `#fd .fx-spot[data-spot="${id}"]`; const b = await page.locator(sel).boundingBox(); if (!b) { note += `缺 ${id}；`; continue; }
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await W(600);
      sig.push(await page.evaluate(() => [...document.querySelectorAll('.ofx.on')].map(l => { const pc = getComputedStyle(l.querySelector('.pc')); return [l.className, pc.transitionDuration, pc.filter, pc.transform.replace(/[\d.-]+/g, n => (+n).toFixed(2))].join('|'); }).join(' + ')));
      await page.mouse.move(3, 3); await W(500); }
    ok = sig.length === 4 && sig.every(s => s && s.split('|')[0] === sig[0].split('|')[0] && s.split('|').slice(1).join('|').replace(/matrix\([^)]*\)/, 'M') === sig[0].split('|').slice(1).join('|').replace(/matrix\([^)]*\)/, 'M'));
    const scales = sig.map(s => (s.match(/matrix\(([\d.-]+)/) || [])[1]); ok = ok && scales.every(x => x === scales[0]);
    note += sig.map((s, i) => ['l1', 'l2', 'r1', 'r2'][i] + '=' + (s.split('|')[0] || '無')).join('；') + `；放大倍率 ${scales.join('/')}`;
  } catch (e) { note += '無法進入 D01-S02：' + e.message.slice(0, 80); }
  rec('A11', 'D01-S02 書架四層動作相同（不暗示車票）', ok, note);
  if (errs.length) allErrs.push(`D01-S02：${errs.join('；')}`); await ctx.close(); }

// ---------- 即時錄影（--video）：真實速度巡一遍，供人工看流暢度 ----------
if (VIDEO) {
  const { ctx, page } = await open({ video: true });
  await jump(page, 1);
  for (const sel of ['#hot-door', '#hot-chest', '#hot-letter', '#hot-plan']) { const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await W(1100); await page.mouse.move(640, 760, { steps: 8 }); await W(500); }
  await page.locator('#hot-door').click(); await talk(page); await W(400);
  for (const sel of ['#ar-shelfL', '#ar-drawer', '#ar-cab', '#ar-book', '#ar-window', '#ar-flower']) { const b = await page.locator(sel).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await W(1300); await page.mouse.move(640, 400, { steps: 8 }); await W(400); }
  // 快速進出示範
  { const b = await page.locator('#ar-drawer').boundingBox(); for (let i = 0; i < 8; i++) { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await W(60); await page.mouse.move(b.x + b.width / 2, b.y - 60); await W(60); } await W(800); }
  const v = page.video(); await ctx.close(); const raw = await v.path(); const webm = join(out, '短片', '即時巡覽_事務所與資料室.webm'); renameSync(raw, webm);
  if (ffmpeg) try { execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', webm, '-pix_fmt', 'yuv420p', webm.replace('.webm', '.mp4')]); } catch (e) { info.push('轉 mp4 失敗'); }
  try { rmSync(join(out, '短片', '_raw'), { recursive: true, force: true }); } catch (e) { /* 無 */ }
}

await browser.close();
const pass = R.filter(r => r.ok).length, fail = R.length - pass;
const md = [`# 動畫專項驗收結果（${new Date().toISOString().slice(0, 16).replace('T', ' ')}）`, '', `自動判定 ${R.length} 項：通過 ${pass}、失敗 ${fail}。影格與短片（A1、A5、A6）需人工逐格檢視，腳本不判定美術品質。${ffmpeg ? '' : '（找不到 ffmpeg：沒有拼圖與短片）'}`, '',
  '| 項目 | 內容 | 結果 | 備註 |', '|---|---|---|---|', ...R.map(r => `| ${r.id} | ${r.name} | ${r.ok ? '通過' : '**失敗**'} | ${r.note || ''} |`), '', '## 動作量與狀態', ...info.map(s => '- ' + s), '', '## 例外', allErrs.length ? allErrs.map(s => '- ' + s).join('\n') : '- 無'].join('\n');
writeFileSync(join(out, '結果.md'), md);
console.log(`合計 ${R.length}：通過 ${pass}、失敗 ${fail}${allErrs.length ? '；例外 ' + allErrs.length : ''}`);
process.exit(fail || allErrs.length ? 1 : 0);
