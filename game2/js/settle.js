/* 黃昏事務所 2.0｜每日結算演出（五日共用；R2.1 先接第四日）
   順序：回到事務所 → 人物對話 → 獲得重要線索 → 有效案件印記（如有）→ 學會新的工具（如有）→ 晚報 → 信件顯影（如有）→ 下一日的動機。
   - 每一段依「實際取得條件」決定播不播；內容由各日提供（data），本模組只負責演出，不判斷案件。
   - 全部可略過；看過一次之後，下次進結算先提供「略過已讀演出」。遵守「減少場景動畫」設定。
   - 只用 CSS transform／opacity／transition；不引入動畫框架。 */
(function () {
  'use strict';
  const IMG = '../assets/img/', ART = 'art/';
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const reduced = () => !!(window.G2Front && G2Front.reduced());
  const wait = ms => new Promise(r => setTimeout(r, reduced() ? 0 : ms));
  const sfx = n => window.Sfx && Sfx.play(n);

  /** opt：{ app, S, day, data, cards, tools, save, onNext, onRedo, nextLabel }
      data：{ stale, talk, research:[{name,label,obs}]（V0.3.3 今日真實發現）, clue:{title,lines[],unsolved}, seal:{name}, firstUsed:[id], newTools:[id], news:{head,body,note,staleNote}, letter, hook } */
  function play(opt) {
    const { app, S, day, data } = opt;
    S.flags.settleSeen = S.flags.settleSeen || {};
    const seen = !!S.flags.settleSeen[day];
    document.body.classList.remove('in-day');
    app.innerHTML = `<div class="st-wrap" id="st"><img class="st-bg" src="${IMG}room.jpg" alt="" aria-hidden="true"><div class="st-dim" id="st-dim"></div>
      <div class="st-stage" id="st-stage" aria-live="polite"></div>
      </div>
      <div class="st-ctl"><button type="button" class="st-skip" id="st-skip">略過演出</button></div>`;   // 放在 .st-wrap 外：wrap 是 fixed 圖層，裡面的按鈕會被對話模糊層蓋住
    let token = 0;   // 略過時讓進行中的段落停止
    const stage = () => document.getElementById('st-stage');
    const dim = on => document.getElementById('st-dim').classList.toggle('on', on);
    const done = () => { S.flags.settleSeen[day] = true; opt.save(); };
    document.getElementById('st-skip').onclick = () => { token++; window.G2Vn.cancel(); summary(); };

    /** 等玩家按「繼續」（或略過） */
    const cont = (label, my) => new Promise(res => { const b = document.getElementById('st-go'); if (!b) return res(); b.textContent = label || '繼續'; b.onclick = () => { if (my === token) res(); }; b.focus({ preventScroll: true }); });

    async function run() {
      const my = ++token, alive = () => my === token;
      // 1. 人物對話
      if (data.talk && data.talk.length) { await wait(300); if (!alive()) return; await window.G2Vn.say(data.talk); if (!alive()) return; }
      // 2. 獲得重要線索（證據不足時標「尚未解決」，不宣稱破案）
      if (data.clue) { await clue(my); if (!alive()) return; }
      // 3. 有效案件印記
      if (data.seal) { await seal(my); if (!alive()) return; }
      // 4. 學會新的工具：只揭曉當日首次成功使用的工具
      for (const id of data.firstUsed || []) { await tool(id, my); if (!alive()) return; }
      // 5. 外勤收穫（R2.3；沒做外勤的日子跳過）
      if (data.field && data.field.length) { await field(my); if (!alive()) return; }
      done();
      summary();
    }
    async function clue(my) {
      dim(true); sfx('paper');
      const c = data.clue;
      stage().innerHTML = `<div class="clue ${c.unsolved ? 'unsolved' : ''}" id="clue"><div class="clue-art"><img src="${ART}settle/clue_hand.webp" alt="偵探手上拿著寫有今日線索的紙">
          <div class="clue-txt"><b class="clue-h">${esc(c.title)}</b>${c.lines.map(l => `<p>${l}</p>`).join('')}</div>
          ${c.sign ? `<div class="clue-sign">${c.sign}</div>` : ''}</div></div>
        <button type="button" class="st-go" id="st-go">繼續</button>`;
      await wait(30); document.getElementById('clue').classList.add('up');
      await cont('讀完了', my); dim(false);
    }
    // 三枚印記正式美術（SE-01～03，帶握柄的印章）；名稱對不上時退回原本的通用印記圖
    const SEAL_ART = { '歷史之印': ART + 'props/SE-01.webp', '地景之印': ART + 'props/SE-02.webp', '變遷之印': ART + 'props/SE-03.webp' };
    async function seal(my) {
      dim(true); sfx('stamp');
      stage().innerHTML = `<div class="st-seal" id="st-sealbox"><span class="st-stamp"><img src="${SEAL_ART[data.seal.name] || ART + 'tools/seal.webp'}" alt=""><i class="st-ink" aria-hidden="true"></i></span><p class="st-kick">木箱上的黃銅印記亮起來了</p><h2>${esc(data.seal.name)}</h2>
        <p class="small">${esc(data.seal.why || '')}</p></div><button type="button" class="st-go" id="st-go">繼續</button>`;
      await wait(30); document.getElementById('st-sealbox').classList.add('on');
      await cont('繼續', my); dim(false);
    }
    async function tool(id, my) {
      const t = opt.tools.find(x => x.id === id), L = opt.cards.lesson(S, t);
      dim(true); sfx('item');
      stage().innerHTML = `<div class="st-tool" id="st-toolbox"><p class="st-kick">學會新的調查工具！</p>
          <div class="st-art"><img src="art/tools/${t.id}.webp" alt="${esc(t.name)}"></div>
          <div class="st-tinfo"><h2>${esc(t.name)}</h2><p class="term"><small>這次學會</small><b>${esc(L.focus || t.term)}</b></p>
            <p>今天你${esc(L.review)}。</p><p class="small">✦ 已收錄至黃昏手帖的「工具圖鑑」。</p></div></div>
        <button type="button" class="st-go" id="st-go">繼續</button>`;
      await wait(30); document.getElementById('st-toolbox').classList.add('on');
      await cont('收進手帖', my); dim(false);
    }
    async function field(my) {
      dim(true); sfx('card');
      stage().innerHTML = `<div class="st-field" id="st-fieldbox"><p class="st-kick">今天的外勤收穫</p><ul>${data.field.map(f => `<li><b>${esc(f.name)}</b><span>收藏 ${esc(f.coll)}・${esc(f.collName)}${f.tmp ? ' <span class="tag tmp">暫代</span>' : ''}${f.practice ? ' <span class="tag tmp">練習內容</span>' : ''}</span></li>`).join('')}</ul></div>
        <button type="button" class="st-go" id="st-go">繼續</button>`;
      await wait(30); document.getElementById('st-fieldbox').classList.add('on');
      await cont('繼續', my); dim(false);
    }
    /** 晚報＋信件＋下一日（最後停在這一頁；所有成果都可在這裡回看） */
    function summary() {
      token++; dim(false); done();
      document.getElementById('st-skip').hidden = true;
      const n = data.news;
      stage().innerHTML = `<div class="st-sum"><div class="news"><div class="mast">糖 鄉 夜 話 報 <span class="fic">虛構</span></div>
          ${data.stale ? `<p class="stale">${esc(n.staleNote)}</p>` : ''}<h3>${esc(n.head)}</h3><p>${n.body}</p>${n.note ? `<p class="tmpnote">${n.note}</p>` : ''}
          <div class="got">${data.seal ? `<span>${esc(data.seal.name)}</span>` : ''}${(data.newTools || []).map(k => `<span>收到新道具：${esc(opt.tools.find(t => t.id === k).name)}</span>`).join('')}${(data.field || []).map(f => `<span>外勤收藏：${esc(f.collName)}</span>`).join('')}</div>
          ${data.research && data.research.length ? `<div class="real-find" id="st-real"><h4>今日真實發現 <small>真實地方調查・與案件分開</small></h4><ul>${data.research.map(r => `<li><span class="rk ${r.label.k}">${r.label.t === '待補' ? '真實調查：待補' : esc(r.label.t)}</span><b>${esc(r.name)}</b>${r.obs ? `<small>${esc(r.obs)}</small>` : ''}</li>`).join('')}</ul></div>` : ''}</div>
        ${data.letter ? `<div class="letter" id="letter" aria-live="polite"></div><div class="row"><button type="button" id="b-letter">信件顯影</button></div><p class="tmpnote" style="margin:0">信件文字：GDD V0.3 虛構台詞草案</p>` : ''}
        <div class="row">${data.stale ? '<button type="button" id="b-redo">重新推理</button>' : ''}<button type="button" class="ghost" id="b-replay">重看今天的演出</button><button type="button" class="primary" id="b-next">${esc(opt.nextLabel)}</button></div></div>`;
      const bl = document.getElementById('b-letter');
      if (bl) bl.onclick = () => { const el = document.getElementById('letter'), t = '「' + data.letter + '」'; let i = 0; bl.disabled = true; sfx('paper');
        const after = () => data.hook && data.hook.length && window.G2Vn.say(data.hook);
        if (reduced()) { el.textContent = t; return after(); }
        const iv = setInterval(() => { el.textContent = t.slice(0, ++i); if (i >= t.length) { clearInterval(iv); after(); } }, 110); };
      if (!data.letter && data.hook && data.hook.length && !summary.hooked) { summary.hooked = true; window.G2Vn.say(data.hook); }
      const rd = document.getElementById('b-redo'); if (rd) rd.onclick = opt.onRedo;
      document.getElementById('b-replay').onclick = () => { summary.hooked = false; document.getElementById('st-skip').hidden = false; run(); };
      document.getElementById('b-next').onclick = opt.onNext;
    }
    summary.hooked = false;
    if (seen) summary(); else run();
  }
  window.G2Settle = { play };
})();
