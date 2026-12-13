/* A01 歷史資料室（Sammi 規格 v1.0 第一階段）：檔案櫃抽屜 → 索引卡 → 閱讀桌鉛筆標記 → 筆記本年表（年份、來源、關係）。
   進度存在 S.drafts[act.id]，中途離開或重新整理可以接著做；重看（replay）不存。完成才回傳 done。 */
(function () {
  const E = () => window.Engine;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function blankDraft() { return { opened: [], read: [], docs: [], marks: {}, bad: {}, opt: [], slips: [], placed: {}, src: {}, rel: null }; }

  async function archive(el, ctx, act) {
    const A = act.archive, S = E().S;
    S.drafts = S.drafts || {};
    const st = ctx.replay ? blankDraft() : (S.drafts[act.id] = Object.assign(blankDraft(), S.drafts[act.id] || {}));
    const save = () => { if (!ctx.replay) E().save(); };
    const sfx = n => window.Sfx && Sfx.play(n);
    let fresh = {};   // 剛發生的動作，重畫時加上一次性的動畫
    const fx = (k, v) => { const r = fresh[k] === v ? ' ' + k : ''; return r; };
    const cards = A.drawers.flatMap((d, di) => d.cards.map(c => {
      if (c.cat && !c.title) { const x = E().source(c.cat); return Object.assign({ title: x.title, kind: x.kind, years: x.year, note: x.desc, status: x.status }, c, { di }); }
      return Object.assign({}, c, { di, status: c.status || (c.cat ? E().source(c.cat).status : '') });
    }));
    const card = k => cards.find(c => c.key === k);
    const docKeys = Object.keys(A.docs);
    const targets = k => A.docs[k].text.filter(p => Array.isArray(p) && p[1] === 't').map(p => p[0]);
    const docDone = k => targets(k).every(t => (st.marks[k] || []).includes(t));
    const allSlips = () => docKeys.every(docDone);
    const yearOk = s => st.placed[s] === A.slips[s].year;
    const srcOk = s => st.src[s] === A.slips[s].src;
    const relOk = () => st.rel != null && A.rels[st.rel].ok;
    const finished = () => Object.keys(A.slips).every(s => yearOk(s) && srcOk(s)) && relOk();

    el.innerHTML = `<div class="arc" data-act="${act.id}">
      <div class="arc-stage">
        <img class="arc-bg" src="assets/img/library.jpg" alt="資料室（插畫，不代表特定建築）">
        <button type="button" class="arc-hot arc-cab" id="arc-cab" aria-label="歷史檔案"><span class="brass-plate">歷史檔案</span></button>
        <button type="button" class="arc-hot arc-card" id="arc-card" data-tip="看卡片"><b>${esc(A.card)}</b></button>
        <button type="button" class="arc-hot arc-desk" id="arc-desk" data-tip="閱讀文件"><span class="desk-docs"></span></button>
        <button type="button" class="arc-hot arc-note" id="arc-note" data-tip="翻開筆記"><span>調查筆記</span></button>
        <div class="arc-place" aria-hidden="true"><span>目前位置</span><b>資料室</b></div>${(() => { const S = window.Engine && Engine.S; return S && S.phase === 'running' && S.plan.length ? `<div class="arc-route" aria-hidden="true">第 ${S.day} 日・行程 ${Math.min(S.run + 1, S.plan.length)}／${S.plan.length}</div>` : ''; })()}
        <p class="arc-say" id="arc-say" role="status" hidden></p>
        <div class="arc-ov" id="arc-ov" hidden></div>
      </div>
      <nav class="arc-dock" aria-label="資料室的物件">${[['arc-cab', '歷史檔案'], ['arc-card', '委託卡片'], ['arc-desk', '閱讀桌'], ['arc-note', '調查筆記']].map(([id, t]) => `<button type="button" data-for="${id}">${t}</button>`).join('')}</nav>
      ${Hud.hint('arc-hint', S.hintLog[act.id] || 0)}
    </div>`;   // 電腦版第二輪：拿掉底部工具列。左下只留「提示」；音量與結束本次調查在右上角的「設置」
    const $ = s => el.querySelector(s), ov = $('#arc-ov');
    let bubbleT;
    // 角色台詞用統一的對話框（js/cast.js），依角色 ID 顯示名牌與頭像；字多就留久一點
    // 場景裡的角色台詞也用統一的角色對話（背景柔化、立繪、對話框）；正在對話時接在後面說，不另開對話框
    const bubble = (t, who = 'alan', kind = 'guide') => { ctx.say([[who, t]], { kind }); };   // 場景裡的說明：教學提示模式（不模糊）
    // 操作回饋（2026-12-01 依語意分類）：只是告訴玩家「動作完成／這步不對」、不需要停下來聽的，用簡短通知，不叫角色出場。
    // 線索發現、推理說明、教學、提示、結論仍是角色對話。
    const note = t => ctx.toast(t);
    let warned = false;
    // 手機直向的操作卡（第二輪修正 ART-12）：點卡片＝點場景裡的同一個物件；停用、發亮狀態跟著物件
    const dockSync = () => el.querySelectorAll('.arc-dock [data-for]').forEach(b => { const h = $('#' + b.dataset.for); b.disabled = !!(h && h.disabled); b.classList.toggle('glow', !!(h && h.classList.contains('glow'))); });
    el.querySelectorAll('.arc-dock [data-for]').forEach(b => b.onclick = () => { const h = $('#' + b.dataset.for); if (h && !h.disabled) h.click(); });
    const glow = sel => { el.querySelectorAll('.glow').forEach(x => x.classList.remove('glow')); if (sel) el.querySelectorAll(sel).forEach(x => x.classList.add('glow')); dockSync(); };
    const stage = $('.arc-stage');
    if (window.Sfx) Sfx.wire(el);
    if (!st.seenRoom) { $('#arc-cab').classList.add('first-glow'); const cab0 = $('#arc-cab'); setTimeout(() => cab0.classList.remove('first-glow'), 2600); st.seenRoom = true; save(); }
    // 場景切換：資料室全景 → 檔案櫃／閱讀桌／調查筆記本近景（佔滿遊戲視區），左上角返回
    const G = A.guide || {}, guide = (k, o) => window.Guide ? Guide.show(k, Object.assign({ ctx, lines: (G[k] || {}).lines, desk: (G[k] || {}).desk, touch: (G[k] || {}).touch, root: el }, o)) : null;
    const learned = k => window.Guide && Guide.done(k, (G[k] || {}).ok);
    const sc = SceneKit.make({ el: $('.arc'), stage, ov, root: '資料室', onClose: () => { if (window.Guide) Guide.hide(); refresh(); }, sfx });
    const close = () => sc.close();
    // 只捲動近景場景本身，不捲動整個頁面（否則底列會跑到畫面中間）
    const inView = x => { const r = x.getBoundingClientRect(), o = ov.getBoundingClientRect(); ov.scrollTo({ top: ov.scrollTop + r.top - o.top - (o.height - r.height) / 2, behavior: 'smooth' }); };
    const LABEL = { cabinet: '檔案櫃', desk: '閱讀桌', note: '調查筆記本', cardz: '委託卡片' };
    const open = (cls, html) => sc.open(cls, html, { label: LABEL[cls] });

    function refresh() {
      $('.desk-docs').innerHTML = st.docs.map(k => `<i class="${docDone(k) ? 'ok' : ''}${fx('drop', k)}"></i>`).join('');
      fresh = {};
      $('#arc-desk').classList.toggle('has', st.docs.length > 0);
      $('#arc-note').classList.toggle('ready', allSlips());
      $('#arc-desk').disabled = !st.docs.length;
      dockSync();
    }

    // ---------- 檔案櫃 ----------
    function openCabinet(di) {
      const d = di == null ? null : A.drawers[di];
      // 檔案櫃近景（2026-11-30）：左邊是整座檔案櫃，拉開的抽屜裡露出索引卡；右邊是檔案櫃旁的查閱台，
      // 拿出來的索引卡攤在台面上讀（台角放著委託卡片當對照）；按「調出文件」後文件送到閱讀桌
      const cardBtn = c0 => { const c = card(c0.key); return `<button type="button" class="icard ${st.read.includes(c.key) ? 'seen' : ''} ${c.doc && st.docs.includes(c.key) ? 'took' : ''}" data-c="${c.key}"><small>${esc(c.no)}</small><b>${esc(c.title)}</b></button>`; };
      open('cabinet', `<div class="cab-scene"><div class="cab-unit"><div class="cab-crown"><span class="brass-plate">歷史檔案</span></div>
        <div class="cab-big">${A.drawers.map((x, i) => `<div class="drw-row ${i === di ? 'is-open' : ''}"><button type="button" class="drw ${i === di ? 'out' : ''}${i === di ? fx('opening', i) : ''} ${st.opened.includes(i) ? 'seen' : ''}" data-d="${i}" aria-expanded="${i === di}"><span class="plate-b">${esc(x.name)}</span><span class="knob"></span></button>${i === di ? `<div class="drw-in">${x.cards.map(cardBtn).join('')}</div>` : ''}</div>`).join('')}</div>
        <div class="cab-base"></div></div>
        <div class="cab-desk"><div class="desk-top"><div class="desk-ref" aria-hidden="true"><b>${esc(A.card)}</b></div>
          <div class="icard-big" id="icard-big" hidden></div></div></div></div>`);
      ov.querySelectorAll('.drw').forEach(b => b.onclick = () => { const i = +b.dataset.d; if (!st.opened.includes(i)) { st.opened.push(i); save(); } sfx(i === di ? 'drawerClose' : 'drawer'); if (i !== di) fresh.opening = i; openCabinet(i === di ? null : i); });
      ov.querySelectorAll('.icard').forEach(b => b.onclick = () => showCard(b.dataset.c, di));
      if (!st.read.length) guide('cabinet', { target: di == null ? '.drw' : '.icard', noLines: true });
    }
    function showCard(k, di) {
      const c = card(k), big = ov.querySelector('#icard-big');
      if (!st.read.includes(k)) { st.read.push(k); save(); }
      learned('cabinet');
      const cats = c.cats || (c.cat ? [c.cat] : []); cats.forEach(x => E().addCatalog(x));
      big.innerHTML = `<p class="no">${esc(c.no)}</p><h4>${esc(c.title)}</h4>
        <dl><dt>性質</dt><dd>${esc(c.kind)}${c.status ? ` <i class="st st-${c.status}">${esc(c.status)}</i>` : ''}</dd><dt>年代</dt><dd>${esc(c.years || '—')}</dd><dt>來源</dt><dd>${esc(cats.length ? cats.map(x => E().source(x).source).join('；') : '遊戲劇情')}</dd></dl>
        ${c.doc ? '' : `<p class="nt">${esc(c.note || '')}</p>`}
        <div class="row">${c.doc ? (st.docs.includes(k) ? '<span class="took-tag">已在桌上</span>' : '<button type="button" class="plate" id="take">調出文件</button>') : ''}<button type="button" class="b ghost" id="put">放回</button></div>`;
      big.hidden = false; big.classList.remove('pull', 'fly'); void big.offsetWidth; big.classList.add('pull'); sfx('card');
      // 抽出的那張在抽屜裡留空位；手機上把查閱台捲進畫面
      ov.querySelectorAll('.icard.lifted').forEach(x => x.classList.remove('lifted'));
      const lc = ov.querySelector(`.icard[data-c="${k}"]`); if (lc) lc.classList.add('lifted');
      if (matchMedia('(max-width:760px)').matches) inView(big);
      big.querySelector('#put').onclick = () => { big.hidden = true; if (lc) lc.classList.remove('lifted'); sfx('card'); };
      const t = big.querySelector('#take');
      if (t) t.onclick = () => { st.docs.push(k); save(); sfx('paper'); big.classList.add('fly'); fresh.drop = k;
        const ic = ov.querySelector(`.icard[data-c="${k}"]`); if (ic) ic.classList.add('took');
        setTimeout(() => { if (big.classList.contains('fly')) { big.hidden = true; big.classList.remove('fly'); } }, 260);
        refresh(); fresh.drop = k; note(st.docs.length === 1 ? '已放到閱讀桌上' : '兩份文件都在閱讀桌上'); };
      if (!c.doc && c.key.startsWith('x')) note('這份資料與卡片上的問題無關');
    }

    // ---------- 閱讀桌 ----------
    function openDesk(k) {
      k = k && st.docs.includes(k) ? k : st.docs.find(x => !docDone(x)) || st.docs[0];
      const D = A.docs[k], marks = st.marks[k] || [], bad = st.bad[k] || [];
      open('desk', `<div class="doc-tabs">${st.docs.map(x => `<button type="button" class="dtab ${x === k ? 'on' : ''} ${docDone(x) ? 'ok' : ''}" data-k="${x}">${esc(A.docs[x].title)}</button>`).join('')}</div>
        <article class="paper"><h4>${esc(D.title)}</h4><p class="ptx">${D.text.map(p => Array.isArray(p) ? `<span class="ph${fx('just', p[0])} ${marks.includes(p[0]) ? 'mk' : ''} ${bad.includes(p[0]) ? 'gr' : ''} ${p[1] === 'o' && st.opt.includes(p[0]) ? 'op' : ''}" data-p="${esc(p[0])}" tabindex="0" role="button">${esc(p[0])}</span>` : esc(p)).join('')}</p><p class="src">${esc(D.source)}</p>
        <p class="pen">✎ ${marks.length}／${targets(k).length}</p></article>
        <button type="button" class="desk-nb ${allSlips() ? 'ready' : ''}" id="desk-nb" aria-label="調查筆記本"${allSlips() ? '' : ' disabled'}><span>調查筆記</span></button>`);
      ov.querySelector('#desk-nb').onclick = () => { sfx('paper'); openNote(); };
      ov.querySelectorAll('.dtab').forEach(b => b.onclick = () => { sfx('paper'); openDesk(b.dataset.k); });
      ov.querySelectorAll('.ph').forEach(sp => { const go = () => { if (penDrag) return; mark(k, sp.dataset.p); }; sp.onclick = go; sp.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
      // 桌機：按住調查鉛筆拖過好幾段文字，一次畫上記號（自訂標記，不靠瀏覽器反白）
      const ptx = ov.querySelector('.ptx');
      ptx.onpointerdown = e => {
        if (e.pointerType !== 'mouse' || e.button) return;
        const first = e.target.closest('.ph'); if (!first) return;
        const hit = [first.dataset.p]; first.classList.add('pen-on');
        const mv = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY), ph = t && t.closest && t.closest('.ph'); if (ph && ptx.contains(ph) && !hit.includes(ph.dataset.p)) { hit.push(ph.dataset.p); ph.classList.add('pen-on'); } };
        const up = async () => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
          ptx.querySelectorAll('.pen-on').forEach(x => x.classList.remove('pen-on'));
          if (hit.length < 2) return;   // 只點一段：交給 click
          penDrag = true; setTimeout(() => { penDrag = false; }, 0);
          for (const p of hit) await mark(k, p, true);
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      };
      if (!st.marks[k] || !st.marks[k].length) {
        const first = targets(k).find(t => !(st.marks[k] || []).includes(t));
        guide('mark', { pencil: true, avoid: '.paper', target: `.ph[data-p="${CSS.escape(first)}"]`, until: () => Object.values(st.marks).some(m => m.length) });
      }
    }
    let penDrag = false;
    async function mark(k, p, many) {
      const D = A.docs[k], part = D.text.find(x => Array.isArray(x) && x[0] === p);
      const m = st.marks[k] = st.marks[k] || [], b = st.bad[k] = st.bad[k] || [], before = allSlips();
      fresh.just = p; sfx('pencil');
      if (part[1] === 't') { if (m.includes(p)) return; m.push(p); if (!many || p === m[m.length - 1]) ctx.toast('已記錄一項歷史資訊'); learned('mark'); }
      else if (part[1] === 'o') {   // 可選補充（1935 改名）：記在筆記角落，留給後面的深入調查，不影響通關
        if (st.opt.includes(p)) st.opt.splice(st.opt.indexOf(p), 1); else { st.opt.push(p); bubble(A.optional, 'alan', 'story'); }   // 線索發現：劇情對話
        if (!ctx.replay && st.opt.length) S.flags['note_' + act.id + '_extra'] = true;
      }
      else { if (b.includes(p)) b.splice(b.indexOf(p), 1); else { b.push(p); if (warned) note('已標記，但這段還不能回答目前的問題'); else { warned = true; bubble(A.wrong_mark); } } }   // 第一次由小蘭說明為什麼，之後只給通知
      if (docDone(k) && !st.slips.includes(D.slip)) st.slips.push(D.slip);
      save(); openDesk(k); refresh();
      if (!before && allSlips()) { close(); await ctx.say([['alan', A.both_found]]); glow('#arc-note'); }
    }

    // ---------- 調查筆記：年表 ----------
    let pick = null;   // 目前拿在手上的：{type:'slip'|'src'|'rel', id}
    function openNote() {
      const held = (t, id) => pick && pick.type === t && pick.id === id ? 'held' : '';
      const slipHTML = s => `<button type="button" class="slip ${held('slip', s)}${st.placed[s] ? fx('snap', 'y' + s) : ''}" data-slip="${s}">${esc(A.slips[s].text)}${st.placed[s] && !yearOk(s) ? '<i class="q">？</i>' : ''}</button>`;
      const loose = st.slips.filter(s => !st.placed[s]);
      const srcHTML = k => `<button type="button" class="srcc ${held('src', k)}" data-src="${k}">${esc(A.docs[k].title)}</button>`;
      const usedSrc = Object.values(st.src);
      const row = y => { const s = Object.keys(st.placed).find(x => st.placed[x] === y);
        const lab = ((A.timeline || {}).rows || {})[y];
        return `<li class="yr-row" data-year="${y}"><span class="yr">${y}</span>${lab ? `<p class="yr-lab">${esc(lab)}</p>` : ''}<div class="slot-y" data-drop="year" data-year="${y}">${s ? slipHTML(s) : '<em>事件紙條</em>'}</div>
          ${s ? `<div class="slot-s ${st.src[s] ? (srcOk(s) ? 'ok' : 'no') : ''}" data-drop="src" data-slip="${s}">${st.src[s] ? `<span class="srcc set${fx('snap', 's' + s)}" data-unsrc="${s}">${esc(A.docs[st.src[s]].title)}</span>` : '<em>來源</em>'}</div>` : ''}</li>`; };
      const relSlot = `<li class="rel-row">${(A.timeline || {}).rel_q ? `<p class="rel-q">↓ ${esc(A.timeline.rel_q)}</p>` : ''}<div class="rel-slot ${st.rel != null ? (relOk() ? 'ok' : 'no') : ''}" data-drop="rel">${st.rel != null ? `<span class="strip set${fx('snap', 'rel')}">${esc(A.rels[st.rel].t)}</span>` : '<em>把關係紙條貼在這裡</em>'}</div></li>`;
      const T = A.timeline || { title: '工場歷史年表', rows: {} }, done = finished();
      // 目前這一步：先排年份 → 再配出處 → 最後判斷關係（只是提示重點，任何順序都還是能放）
      const slipIds = Object.keys(A.slips), yearsDone = slipIds.every(yearOk), srcDone = yearsDone && slipIds.every(srcOk);
      const stg = done ? 'done' : !yearsDone ? 'year' : !srcDone ? 'src' : 'rel';
      const say = (k, t) => { st.said = st.said || {}; if (st.said[k]) return; st.said[k] = true; save(); bubble(t); };
      if (stg === 'src' && Object.keys(st.src).length === 0) say('src', '年份排好了，接下來把資料來源放到對應的事件旁邊吧。');
      if (stg === 'rel' && st.rel == null) say('rel', '出處都對上了。最後想一想，前後兩段資料是什麼關係？');
      const STEPS = [['year', '排年份'], ['src', '配出處'], ['rel', '判斷關係']];
      const openQ = (T.open || []).filter(q => !(q.unless && E().cond(q.unless)));
      open('note', `<div class="nb stg-${stg}"><ol class="nb-steps" aria-label="整理步驟">${STEPS.map(([k, t], i) => `<li class="${k === stg ? 'now' : ''} ${STEPS.findIndex(x => x[0] === stg) > i || done ? 'ok' : ''}">${i + 1}　${t}</li>`).join('')}</ol><section class="pg left"><p class="pile-h ph-ev">事件紙條</p><div class="pile pile-ev">${loose.map(slipHTML).join('') || `<em class="pile-empty">${st.slips.length ? '都貼上了' : '先到閱讀桌用鉛筆標出年份'}</em>`}</div>
          <p class="pile-h ph-src">資料來源</p><div class="pile pile-src">${st.docs.filter(k => !usedSrc.includes(k)).map(srcHTML).join('') || `<em class="pile-empty">${st.docs.length ? '都配好了' : '先到檔案櫃調出文件'}</em>`}</div>
          <p class="pile-h ph-rel">關係紙條</p><div class="pile pile-rel strips">${A.rels.map((r, i) => i === st.rel ? '' : `<button type="button" class="strip ${held('rel', i)}" data-rel="${i}">${esc(r.t)}</button>`).join('')}</div>
          ${st.opt.length ? `<p class="corner">✎ ${st.opt.map(esc).join('，')}</p>` : ''}</section>
        <section class="pg right"><h4>${esc(T.title)}</h4>${T.topic ? `<p class="tl-topic">${esc(T.topic)}</p>` : ''}
          <p class="tl-dir"><span>早</span><i></i><span>晚</span><small>${esc(T.dir || '')}</small></p>
          <ol class="tl">${A.years.map((y, i) => (i ? relSlot : '') + row(y)).join('')}
          ${T.extra ? `<li class="yr-row extra ${st.opt.length ? 'noted' : ''}"><span class="yr">${esc(T.extra.year)}</span><div class="tl-extra"><b>${esc(T.extra.label)}</b><small>${esc(st.opt.length ? '已記在筆記角落。' : '')}${esc(T.extra.note)}</small></div></li>` : ''}</ol>
          <div class="tl-end ${done ? 'on' : ''}"${done ? ' data-vnkeep' : ''}><p class="tl-c"><b>調查結論</b>${done ? esc(T.conclusion || '') : '<em>年表完成後寫上</em>'}</p>
          ${done && openQ.length ? `<p class="tl-q"><b>還沒解開</b>${openQ.map(q => `<span>${esc(q.t)}</span>`).join('')}</p>` : ''}
          ${T.caution ? `<p class="tl-caution">✎ ${esc(T.caution)}</p>` : ''}</div></section></div>`);
      ov.querySelectorAll('.slip[data-slip]').forEach(b => grab(b, { type: 'slip', id: b.dataset.slip }));
      ov.querySelectorAll('.srcc[data-src]').forEach(b => grab(b, { type: 'src', id: b.dataset.src }));
      ov.querySelectorAll('.strip[data-rel]').forEach(b => grab(b, { type: 'rel', id: +b.dataset.rel }));
      ov.querySelectorAll('[data-unsrc]').forEach(b => b.onclick = e => { e.stopPropagation(); delete st.src[b.dataset.unsrc]; save(); openNote(); });
      ov.querySelectorAll('[data-drop]').forEach(z => { z.onclick = () => drop(z); });
      fresh = {};
      if (!Object.keys(st.placed).length && loose.length) guide('strip', { target: '.slip[data-slip]' });   // 第二輪修正（N2）：手上沒有紙條時不出現拖曳說明
      if (finished() && !sealing) setTimeout(check, 300);   // 讀檔回來時年表已經完成：直接接上收尾，不會卡住
    }
    /** 紙條可以直接拖（滑鼠、觸控都行），也可以「點一下拿起 → 點放的位置」 */
    function grab(b, item) {
      b.onclick = e => { e.stopPropagation(); if (b._dragged) { b._dragged = false; return; } hold(item); };
      b.onpointerdown = e => {
        if (e.button || sealing) return;
        const x0 = e.clientX, y0 = e.clientY; let ghost = null;
        const mv = ev => {
          if (!ghost && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
          if (!ghost) { ghost = b.cloneNode(true); ghost.classList.add('drag-ghost'); ghost.style.width = b.offsetWidth + 'px'; document.body.appendChild(ghost); b.classList.add('lifting'); }
          ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
          ov.querySelectorAll('.over').forEach(z => z.classList.remove('over'));
          const z = document.elementFromPoint(ev.clientX, ev.clientY); const dz = z && z.closest('[data-drop]'); if (dz) dz.classList.add('over');
        };
        const up = ev => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
          if (!ghost) return;
          ghost.remove(); b.classList.remove('lifting'); b._dragged = true;
          const z = document.elementFromPoint(ev.clientX, ev.clientY); const dz = z && z.closest('[data-drop]');
          if (dz && ov.contains(dz)) { pick = item; drop(dz); } else openNote();
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      };
    }
    function hold(x) {
      if (sealing) return;   // 年表完成後不再改動
      pick = pick && pick.type === x.type && pick.id === x.id ? null : x; openNote();
      // 手機：拿起紙條後，把該放的空格捲進畫面
      if (pick && matchMedia('(max-width:760px)').matches) {
        const z = ov.querySelector(pick.type === 'slip' ? '.slot-y:not(:has(.slip))' : pick.type === 'src' ? '.slot-s:not(.ok)' : '.rel-slot');
        if (z) inView(z);
      }
    }
    function drop(z) {
      if (!pick || sealing) return;
      const kind = z.dataset.drop;
      if (kind === 'year' && pick.type === 'slip') {
        const y = z.dataset.year, other = Object.keys(st.placed).find(s => st.placed[s] === y);
        if (other && other !== pick.id) { delete st.placed[other]; delete st.src[other]; }
        st.placed[pick.id] = y; fresh.snap = 'y' + pick.id;
        if (!yearOk(pick.id)) note('年份不對，再對照一次文件');
      } else if (kind === 'src' && pick.type === 'src') {
        st.src[z.dataset.slip] = pick.id; fresh.snap = 's' + z.dataset.slip;
        if (!srcOk(z.dataset.slip)) note('出處不對，再核對一次文件');
      } else if (kind === 'rel' && pick.type === 'rel') {
        st.rel = pick.id; fresh.snap = 'rel';
        if (!relOk()) bubble(A.rels[pick.id].why);
      } else return;
      pick = null; save(); sfx('place'); learned('strip'); openNote(); check();
    }
    let finish;
    // 年表完成後的收尾（2026-11-30 修正）：狀態依序 open → sealed（蓋章、結論）→ 小蘭說明（筆記本保持完整）→ closing → closed → completed。
    // 動畫只管畫面：每一步都有計時保底，動畫沒跑完、被跳過或玩家中途返回，也一定會完成並交出結果；獎勵與存檔由引擎在 finish 之後處理一次。
    let sealing = false, completed = false;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nbState = s => { const nb = ov.querySelector('.nb'); if (nb) nb.dataset.state = s; return nb; };
    function complete() {
      if (completed) return; completed = true;
      ov.querySelectorAll('.nb').forEach(nb => { nb.classList.remove('closing'); nb.dataset.state = 'completed'; });
      stage.querySelectorAll('.arc-get').forEach(x => x.remove());   // 不留道具動畫的殘影
      if (!ctx.replay) delete S.drafts[act.id];
      finish({ facts: [], done: true, saidOutro: true });
    }
    async function check() {
      if (sealing || completed || !finished()) return;
      sealing = true;
      // 收尾期間按「返回」或設置的「結束本次調查」：直接完成（不用確認），不會半途卡在動畫裡，也不會變成未完成
      if (window.Hud) { Hud.scene(null); Hud.exit({ now: true, replay: ctx.replay, fn: complete }); }
      const bk = ov.querySelector('#arc-x'); if (bk) bk.onclick = complete;
      if (window.Guide) Guide.hide();
      const nb = nbState('sealed'); if (!nb) return complete();
      nb.classList.add('sealed');
      const te = ov.querySelector('.tl-end');   // 結論與還沒解開的問題捲進可見範圍
      if (te) { const r = te.getBoundingClientRect(), o = ov.getBoundingClientRect(); ov.scrollTo({ top: ov.scrollTop + r.top - o.top - (r.height > o.height - 80 ? 8 : o.height - r.height - 12), behavior: reduce() ? 'auto' : 'smooth' }); }
      await wait(250);
      if (!nb.querySelector('.arc-stamp')) { nb.insertAdjacentHTML('beforeend', '<span class="arc-stamp">已整理完成</span>'); sfx('stamp'); }
      await wait(reduce() ? 300 : 900);
      // 小蘭說明調查結論：筆記本保持完整可讀，說完才闔上
      if (!completed && act.outro && act.outro.length) await ctx.say(act.outro, { focus: nb });   // 只模糊周圍環境，筆記本與結論保持清楚
      if (completed) return;
      const nb2 = nbState('closing');
      if (nb2 && !reduce()) {
        sfx('paper'); nb2.classList.add('closing');
        await Promise.race([new Promise(r => nb2.addEventListener('animationend', r, { once: true })), wait(600)]);
      }
      if (completed) return;
      nbState('closed');
      sc.close();   // 回到資料室全景
      const it = act.items && act.items[0] && E().item(act.items[0]);
      if (it && !reduce()) {   // 在資料室裡短暫顯示收好的索引卡（純畫面，道具由結果頁發放）
        stage.insertAdjacentHTML('beforeend', `<div class="arc-get soft"><div class="get-card"><b>${esc(it.name)}</b><span class="ok-stamp">調查完成</span></div></div>`);
        sfx('item'); await wait(950);
      } else await wait(reduce() ? 200 : 400);
      complete();
    }

    // ---------- 提示（依進度） ----------
    // 按「提示」：小蘭依目前進度與提示等級親自說明，說完才發亮或重看操作說明；分級不變，不直接給答案
    $('#arc-hint').onclick = async () => {
      let lv = (E().S.hintLog[act.id] || 0);
      if (lv < 3) { lv++; E().useHint(act.id, lv); }
      Hud.dots($('#arc-hint'), lv);
      const next = !st.docs.includes('doc1') ? 0 : !st.docs.includes('doc2') ? 1 : null;
      const gk = sc.current === 'desk' ? 'mark' : sc.current === 'note' ? 'strip' : sc.current === 'cabinet' ? 'cabinet' : null;
      if (window.Guide) Guide.hide();
      await ctx.say([ctx.hintLine(act.hints[lv - 1])], { kind: 'guide' });
      if (gk && window.Guide) Guide.replay(gk);   // 說完再重看目前這一步的操作光圈
      if (lv >= 2) { glow(next != null ? '#arc-cab' : !allSlips() ? '#arc-desk' : '#arc-note'); if (lv === 2 && next != null && !ov.hidden && ov.classList.contains('cabinet')) { const d = ov.querySelector(`.drw[data-d="${next}"]`); if (d) d.classList.add('glow'); } }
    };

    $('#arc-cab').onclick = () => { glow(null); sfx('drawerClose'); openCabinet(null); };
    $('#arc-card').onclick = () => open('cardz', `<div class="old-card"><b>${esc(A.card)}</b></div>`);
    $('#arc-desk').onclick = () => { glow(null); sfx('paper'); openDesk(); };
    $('#arc-note').onclick = () => { glow(null); sfx('paper'); openNote(); };
    refresh();
    return new Promise(res => {
      finish = res;
      // 設置的「結束本次調查」（草稿保留版）：算未完成、用掉這一格；草稿留在存檔裡，之後排入可以接著做
      Hud.exit({ keep: true, replay: ctx.replay, fn: () => { if (window.Guide) Guide.hide(); res({ facts: [], done: false }); } });
    });
  }
  window.Games = Object.assign(window.Games || {}, { archive });
})();
