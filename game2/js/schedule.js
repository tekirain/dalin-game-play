/* 黃昏事務所 2.0｜R2.3 排行程（C+，GDD V0.3.2 第 09 節）
   - 每天在「調查日誌」安排行程：核心欄固定（不可移除），外勤欄格數 D1～D5 依序 1／2／2／2／2。
   - 排入不占格；確認進入外勤才占格；同一外勤再進入不扣格、不重複發收藏。解鎖後可延後；正式結案後自由補查（不占格）。
   - 外勤只給收藏、對話與地方故事，不寫入調查證據（E01～E17）。
   - 規則層（cap／plan／add／remove／move／enter／complete／list／pending／today／free）不碰畫面，單元測試直接呼叫。
   - 外勤候選目前只有第四日試玩用的三項（R2.5 起為探索場景，見 js/field.js）；D04-S02 為練習內容（史料授權未確認）。
   - 外勤進度存在 sched.field[id].prog（選填）；中途離開保留進度、不再扣格；找到關鍵發現才發收藏。 */
(function (root) {
  'use strict';
  const CAP = { 'C+': [0, 1, 2, 2, 2, 2, 0], A: [0, 1, 1, 1, 1, 1, 0] };
  const cfg = { mode: 'C+' };
  const seenHuang = s => !!(s.d4 && s.d4.seen && s.d4.seen.huang);
  // R2.5：三項外勤改為探索場景（js/field.js）；這裡只放排行程與收藏用的資料
  const FIELD = [
    { id: 'D01-S01', day: 1, name: '文史訪談', place: '資料室・陳小姐', gain: '工場的不同名稱與搜尋關鍵字', coll: 'C02', collName: '名稱索引卡', practice: true,
      collText: '練習版：今天查過的名稱索引卡。名稱引自台糖官方網頁；索引卡本身是遊戲內的練習資料。' },
    { id: 'D01-S02', day: 1, name: '舊書架', place: '資料室・書架', gain: '物件上的年代，不一定是它做出來的年代', coll: 'C01', collName: '舊式車票',
      collText: '夾在交通類舊書裡的紀念復刻票（虛構紀念物）。票面印著舊路線，背面寫著「紀念復刻・非原件」。' },
    { id: 'D02-S01', day: 2, name: '照片比對', place: '糖廠外的路邊', gain: '照片定位要靠什麼樣的地標', coll: 'C03', collName: '現況照片卡',
      collText: '今天在糖廠周邊拍的現況照片（2026 年現地拍攝）。這是現在的樣子，不是歷史照片，也不是案件證據。' },
    // R3.1 4E：地圖室調查桌的深度調查（選擇性；進入占 1 格，主線地圖室不占格；結案後可自由補查）。殘圖背面符號暫不判定。
    { id: 'D02-S02', day: 2, kind: '深度調查', name: '調查桌暗格', place: '地圖室・調查桌', gain: '慢慢查看調查桌，找出藏起來的東西', coll: 'C04', collName: '殘圖碎片',
      collText: '藏在地圖室調查桌暗格裡的殘圖碎片（虛構道具）。正面畫著山、水和虛線小路；背面有一個像羅盤的符號，意思還不清楚，不作為推理條件。' },
    { id: 'D03-S01', day: 3, name: '拜訪林伯', place: '糖廠一帶・蒸汽機車展示處', gain: '林伯記得的路，是什麼時候的樣子', coll: 'C05', collName: '口述故事卡',
      need: s => !!(s.d3 && s.d3.lin), needTxt: '林伯來訪之後開放',
      collText: '林伯寫下的回憶小卡（虛構人物）。記憶沒有標年份：他記得的路，混著不同年代的樣子。' },
    { id: 'D03-S02', day: 3, name: '車站周邊', place: '車站前', gain: '觀察地標、方向與相對位置', coll: 'C06', collName: '車站明信片',
      collText: '車站旁小店買到的風景明信片。畫的是想像中的舊站前廣場，是虛構的紀念物。' },
    { id: 'D03-S03', day: 3, name: '文史工作室', place: '地方文史工作室', gain: '交通圖的年代與來源', coll: 'C07', collName: '鐵道圖卡', practice: true,
      collText: '練習版：虛構的鐵道圖卡。真實交通圖卡須確認來源與授權後才會放入。' },
    { id: 'D04-S01', day: 4, name: '黃阿姨訪談', place: '宿舍區・黃阿姨家', gain: '「全都消失」指的是哪個年代、哪個範圍', coll: 'C08', collName: '地方記憶卡',
      need: seenHuang, needTxt: '黃阿姨來訪之後開放',
      collText: '黃阿姨手寫的小卡，畫著她小時候每天走過的路和玩耍的空地。這是個人的記憶：範圍是她走過的地方，年代也交疊在一起。' },
    { id: 'D04-S02', day: 4, name: '停閉紀錄', place: '文史資料室', gain: '分清楚停產、建物與土地用途', coll: 'C09', collName: '糖業沿革卡', practice: true,
      collText: '練習版：以虛構的練習紀錄整理「停產、建物、土地用途」三種變化。正式的糖業沿革內容須確認史料來源與授權後才會放入。' },
  ];
  const F = id => FIELD.find(f => f.id === id);
  const cap = (day, mode) => (CAP[mode || cfg.mode] || CAP['C+'])[day] || 0;
  const rec = (s, id) => s.sched.field[id] || null;
  const free = s => !!(s.milestones && s.milestones.caseClosed);
  function plan(s, day) { const p = s.sched.plan[day]; return Array.isArray(p) && p.includes('core') ? p : (s.sched.plan[day] = ['core']); }
  const used = (s, day) => Object.values(s.sched.field).filter(r => r.day === day && !r.free).length;
  /** 某日可見的外勤：status＝done／entered／open／locked；late＝之前就解鎖、延後到今天 */
  function list(s, day) {
    return FIELD.filter(f => f.day <= day).map(f => { const r = rec(s, f.id);
      const status = r ? (r.done ? 'done' : 'entered') : f.need && !f.need(s) ? 'locked' : 'open';
      return { id: f.id, f, status, late: f.day < day, planned: plan(s, day).includes(f.id) }; });
  }
  const no = why => ({ ok: false, why });
  function add(s, day, id, mode) {
    const f = F(id), p = plan(s, day); if (!f || f.day > day) return no('還沒開放');
    if (p.includes(id)) return no('已經排入'); const r = rec(s, id); if (r && r.done) return no('已經完成');
    if (f.need && !f.need(s)) return no(f.needTxt);
    const fields = p.filter(x => x !== 'core' && !(rec(s, x) && rec(s, x).day !== day)).length;
    if (fields >= cap(day, mode)) return no(`今天的外勤只有 ${cap(day, mode)} 格`);
    p.push(id); return { ok: true };
  }
  function remove(s, day, id) {
    if (id === 'core') return no('核心調查不能移除');
    const p = plan(s, day), i = p.indexOf(id); if (i < 0) return no('不在行程上');
    if (rec(s, id)) return no('已經開始的外勤不能取消');
    p.splice(i, 1); return { ok: true };
  }
  function move(s, day, i, d) {
    const p = plan(s, day), j = i + d; if (i < 0 || j < 0 || i >= p.length || j >= p.length) return no('不能再移');
    [p[i], p[j]] = [p[j], p[i]]; return { ok: true };
  }
  /** 進入外勤：第一次才占格；自由補查不占格 */
  function enter(s, day, id, mode) {
    const f = F(id); if (!f) return no('沒有這項外勤');
    const r = rec(s, id); if (r) return { ok: true, charged: false, replay: !!r.done };
    if (f.need && !f.need(s)) return no(f.needTxt);
    if (free(s)) { s.sched.field[id] = { day, at: new Date().toISOString(), done: false, free: true }; return { ok: true, charged: false }; }
    if (f.day > day) return no('還沒開放');
    if (!plan(s, day).includes(id)) return no('請先排進今天的行程');
    if (used(s, day) >= cap(day, mode)) return no('今天的外勤格已經用完');
    s.sched.field[id] = { day, at: new Date().toISOString(), done: false }; return { ok: true, charged: true };
  }
  /** 完成外勤：收藏只發一次（不寫入調查證據） */
  function complete(s, id) {
    const f = F(id), r = rec(s, id); if (!f || !r) return { newColl: null };
    r.done = true; if (s.collections[f.coll]) return { newColl: null };
    s.collections[f.coll] = { from: id, day: r.day, at: new Date().toISOString() };
    if (f.practice) s.collections[f.coll].practice = true; if (f.tmp) s.collections[f.coll].stub = true;
    return { newColl: f.coll };
  }
  /** 排入但還沒進入的外勤（結束當天時提醒，不阻擋） */
  const pending = (s, day) => plan(s, day).filter(x => x !== 'core' && !rec(s, x));
  /** 當日完成的外勤（結算的外勤收穫） */
  const today = (s, day) => FIELD.filter(f => { const r = rec(s, f.id); return r && r.done && r.day === day; }).map(f => ({ id: f.id, name: f.name, coll: f.coll, collName: f.collName, tmp: !!f.tmp, practice: !!f.practice }));

  // ---------- 畫面：調查日誌（行程簿，沿用原版 planner-book 與行程表版型） ----------
  let X = null;   // game.js：{ S, save, toast, render, coreDone(day), endDay(), devMode }
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sfx = n => root.Sfx && root.Sfx.play(n);
  const $ = q => document.querySelector(q);
  const tags = f => (f.tmp ? '<span class="tag tmp">暫代</span>' : '') + (f.practice ? '<span class="tag tmp">練習內容</span>' : '');
  function close() { const b = $('#sched'); if (b) b.remove(); }
  function open(msg) {
    const s = X.S, day = s.day, isFree = free(s), C = cap(day), p = plan(s, day), core = X.coreDone(day);
    close(); X.save();
    const items = isFree ? list(s, 6).concat() : list(s, day);
    const L = FIELD.filter(f => isFree || f.day <= day).map(f => items.find(x => x.id === f.id) || { id: f.id, f, status: rec(s, f.id) ? (rec(s, f.id).done ? 'done' : 'entered') : 'open' });
    const ticket = (id, i) => {
      if (id === 'core') return `<li class="tk core ${core ? 'fin' : ''}" data-i="${i}"><span class="no">${i + 1}</span><b>核心調查・${esc(X.coreLabel(day))}</b>
        <span class="pl">${core ? '已完成' : '固定行程・不能移除'}</span><span class="mv">${mv(i, p.length)}<button type="button" class="go" data-core="1">${core ? '回到事務所' : '前往調查'}</button></span></li>`;
      const f = F(id), r = rec(s, id), st = r ? (r.done ? '已完成' : '進行中') : '尚未開始';
      return `<li class="tk ${r ? 'started' : ''} ${r && r.done ? 'fin' : ''}" data-i="${i}" data-id="${id}"><span class="no">${i + 1}</span><b>${f.kind || '外勤'}・${esc(f.name)}${tags(f)}</b>
        <span class="pl">${esc(f.place)}｜${st}${r && r.day !== day ? `（第 ${r.day} 日）` : ''}</span><span class="mv">${mv(i, p.length)}${r ? '' : `<button type="button" data-rm="${id}" aria-label="取消 ${esc(f.name)}">取消</button>`}
        <button type="button" class="go" data-go="${id}">${r && r.done ? '重看' : r ? '繼續' : '出發'}</button></span></li>`;
    };
    const fieldSlots = p.filter(x => x !== 'core').length;
    const empty = Math.max(0, C - fieldSlots);
    const el = document.createElement('div'); el.id = 'sched'; el.className = 'sched2'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '調查日誌');
    el.innerHTML = `<div class="sb-book"><button type="button" class="sb-x" id="sb-x" aria-label="闔上調查日誌">闔上</button>
      <section class="sb-page sb-left"><h2>${isFree ? '自由補查' : '調查日誌'}<small>${isFree ? '正式結案後・不占外勤格' : `第 ${day} 日・${esc(X.coreLabel(day))}`}</small></h2>
        <p class="sb-rule">${isFree ? '還沒去過的外勤，都可以在這裡補完，收藏會補進相簿。' : '核心調查固定在行程上；外勤可以自己挑，也可以不排。<br>自由探索、閱讀文件、問小蘭、和物件互動，都不占格。'}</p>
        <h3>候選外勤</h3><ul class="sb-list">${L.length ? L.map(x => { const f = x.f, r = rec(s, f.id), inP = p.includes(f.id);
          const btn = isFree ? (x.status === 'done' ? '<span class="st">已完成</span>' : `<button type="button" class="go" data-go="${f.id}">補查</button>`)
            : x.status === 'locked' ? `<span class="st">${esc(f.needTxt)}</span>` : x.status === 'done' ? '<span class="st">已完成</span>' : inP ? '<span class="st">已排入</span>'
            : r ? '<span class="st">進行中</span>' : `<button type="button" class="add" data-add="${f.id}">排入</button>`;
          return `<li class="sb-it ${x.status}"><div><b>${esc(f.name)}${tags(f)}</b><span class="meta">${esc(f.place)}・收穫：${esc(f.gain)}・收藏 ${f.coll}</span>${x.late && !isFree ? `<span class="late">第 ${f.day} 日開放・延後到今天</span>` : ''}</div>${btn}</li>`; }).join('')
          : '<li class="sb-none">今天還沒有可以去的外勤。</li>'}</ul></section>
      <section class="sb-page sb-right">${isFree ? '<p class="sb-rule">自由補查不需要排行程，直接從左頁進入。</p>' : `<h3>今日行程<span>外勤 ${used(s, day)}／${C} 格已使用</span></h3>
        <ol class="sb-plan">${p.map(ticket).join('')}${Array.from({ length: empty }, () => '<li class="tk empty"><span class="no">・</span><span>外勤空位（可不排）</span></li>').join('')}</ol>
        <p class="sb-note">排入不占格；按「出發」並確認後才占用外勤格。沒去的外勤會留到之後的日子。</p>
        <div class="sb-end"><button type="button" class="primary" id="sb-end" ${core ? '' : 'disabled'}>結束今天</button><span>${core ? '' : '核心調查完成後才能結束今天'}</span></div>`}
        <p class="sb-msg" role="status">${esc(msg || '')}</p>
        ${X.devMode ? `<p class="sb-dev">開發者：外勤格模式 <b>${cfg.mode}</b>（A＝每天 1 格／C+＝1／2／2／2／2）</p>` : ''}</section></div>`;
    document.body.appendChild(el);
    const re = m => open(m);
    $('#sb-x').onclick = () => { sfx('paper'); close(); X.render(); };
    el.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const r = add(s, day, b.dataset.add); sfx('card'); X.save(); re(r.ok ? '' : r.why); });
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const r = remove(s, day, b.dataset.rm); sfx('card'); X.save(); re(r.ok ? '' : r.why); });
    el.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { move(s, day, +b.dataset.mv, +b.dataset.d); sfx('card'); X.save(); re(); });
    el.querySelectorAll('[data-core]').forEach(b => b.onclick = () => { close(); X.render(); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
    const e = $('#sb-end'); if (e) e.onclick = () => { close(); X.endDay(); };
  }
  const mv = (i, n) => `<button type="button" data-mv="${i}" data-d="-1" aria-label="上移" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" data-mv="${i}" data-d="1" aria-label="下移" ${i === n - 1 ? 'disabled' : ''}>↓</button>`;
  /** 出發前確認（第一次進入才占格） */
  function go(id) {
    const s = X.S, f = F(id), r = rec(s, id);
    if (r || free(s)) return run(id);
    const box = document.createElement('div'); box.className = 'sb-confirm'; box.setAttribute('role', 'alertdialog');
    box.innerHTML = `<div><p>前往「${esc(f.name)}」？</p><p class="small">進入後會占用今天 1 格外勤（之後重看不再扣格）。</p>
      <div class="row"><button type="button" class="ghost" id="sb-no">再想想</button><button type="button" class="primary" id="sb-yes">出發</button></div></div>`;
    $('#sched').appendChild(box); $('#sb-yes').focus();
    $('#sb-no').onclick = () => box.remove();
    $('#sb-yes').onclick = () => run(id);
  }
  async function run(id) {
    const s = X.S, f = F(id), r = enter(s, s.day, id);
    if (!r.ok) return open(r.why);
    X.save(); close(); sfx('drawer'); if (X.place) X.place((f.kind || '外勤') + '・' + f.place);
    await root.G2Field.run(id, { X, f, rec: rec(s, id), free: free(s), done: () => complete(s, id), award: (lay, isNew) => award(lay, f, isNew, r.replay) });
    X.render();
  }
  function award(lay, f, isNew, replay) {
    return new Promise(res => { const d = document.createElement('div'); d.className = 'fd-card fd-award';
      d.innerHTML = `<p class="st-kick">${isNew ? '獲得收藏' : replay ? '重看外勤（不重複發放收藏、不占格）' : '這項收藏已經在相簿裡'}</p>
        <h3>${esc(f.collName)}${tags(f)}</h3><p>${esc(f.collText)}</p>
        <div class="row"><button type="button" class="primary" id="fd-done">${isNew ? '收進相簿' : '回到事務所'}</button></div>`;
      lay.appendChild(d); sfx(isNew ? 'item' : 'card'); const b = d.querySelector('#fd-done'); b.focus(); b.onclick = () => res(); });
  }
  /** 結束當日的演出（取代網頁式確認視窗）：今日調查日誌小卡＋小蘭立繪與既有對話框提醒；選項「繼續調查」「今日收工」。
      只在核心完成且行程上還有未去外勤時出現；不改 C+ 規則（未去外勤照舊可延後）。 */
  function wrap(onEnd) {
    const s = X.S, day = s.day, C = cap(day), left = pending(s, day).map(id => FIELD.find(f => f.id === id));
    const done = today(s, day);
    const por = root.G2Vn && root.G2Vn.CAST.alan.art && root.G2Vn.CAST.alan.art.Curious;
    closeWrap(); close();
    document.body.insertAdjacentHTML('beforeend', `<div id="ae" class="ae-layer" role="dialog" aria-modal="true" aria-label="結束今天">
      <div class="talk-veil"></div>
      <section class="ae-log"><p class="ae-kick">調查日誌</p><h3>${esc(X.dayLabel(day))}</h3>
        <ul><li class="ok"><i>✓</i><span>核心調查・${esc(X.coreLabel(day))}<small>已完成</small></span></li>
        ${done.map(r => `<li class="ok"><i>✓</i><span>${esc(r.name)}<small>外勤・已完成</small></span></li>`).join('')}
        ${left.map(f => `<li class="todo"><i>○</i><span>${esc(f.name)}<small>外勤・尚未前往</small></span></li>`).join('')}</ul>
        <p class="ae-cap">外勤格 ${used(s, day)}／${C}・沒去的外勤會留到之後的日子</p></section>
      ${por ? `<img class="ae-por" src="${esc(por)}" alt="">` : ''}
      <div class="vn ae-vn"><div class="who">小蘭<small>助手</small></div>
        <div class="tx">核心調查完成了！不過行程上還有<b>${left.map(f => esc(f.name)).join('、')}</b>沒去……要趁現在去看看，還是今天先收工？</div>
        <div class="ae-row"><button type="button" class="ghost" id="ae-go">繼續調查</button><button type="button" class="primary" id="ae-end">今日收工</button></div></div></div>`);
    sfx('paper');
    $('#ae-go').onclick = () => { closeWrap(); open(); };
    $('#ae-end').onclick = () => { closeWrap(); onEnd(); };
    $('#ae').addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); $('#ae-go').click(); } });
    $('#ae-go').focus({ preventScroll: true });
  }
  function closeWrap() { const a = $('#ae'); if (a) a.remove(); }
  function init(x) { X = x; if (x.mode) cfg.mode = x.mode; }

  root.G2Sched = { FIELD, CAP, cfg, cap, plan, used, list, add, remove, move, enter, complete, pending, today, free, init, open, close, wrap, closeWrap };
})(typeof window !== 'undefined' ? window : globalThis);
