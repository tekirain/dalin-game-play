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
    app.innerHTML = `<div class="st-wrap" id="st"><img class="st-bg" src="${ART}settle/NIGHT-DESK.webp" alt="" aria-hidden="true"><i class="st-vig" aria-hidden="true"></i><div class="st-dim" id="st-dim"></div>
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
    // 三枚印記美術：R3.1 4D 換成新版木柄印章 SE-S1～S3（舊 SE-01～03 檔案保留）；蓋章流程與印痕不變；名稱對不上時退回原本的通用印記圖
    const SEAL_ART = { '歷史之印': ART + 'props/SE-S1.webp', '地景之印': ART + 'props/SE-S2.webp', '變遷之印': ART + 'props/SE-S3.webp' };
    async function seal(my) {
      dim(true);
      stage().innerHTML = `<div class="st-seal" id="st-sealbox"><span class="st-stamp"><img src="${SEAL_ART[data.seal.name] || ART + 'tools/seal.webp'}" alt=""><i class="st-ink" aria-hidden="true"></i></span><p class="st-kick">今天的調查，留下了一枚印記</p><h2>${esc(data.seal.name)}</h2>
        <p class="small">${esc(data.seal.why || '')}</p></div><button type="button" class="st-go" id="st-go">繼續</button>`;
      await wait(30); document.getElementById('st-sealbox').classList.add('on');
      setTimeout(() => { if (document.getElementById('st-sealbox')) sfx('stamp'); }, reduced() ? 0 : 560);   // 印章落下（延遲 .15s＋過渡 .5s 的著地點）時才出聲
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
    /** 晚報＋信件＋下一日（最後停在這一頁；所有成果都可在這裡回看）
        ART-I08：夜晚書桌（背景）上攤開一份晚報（I08b 空白版面，文字全由程式排）；右側迴紋針便條（I08c）是「今日真實發現」——
        真實調查與虛構案件用兩張不同的紙分開，所以不再需要「虛構」「真實」小標籤（UR-011）。報上三個圓框＝三枚印記；今天的那枚在報紙落定後蓋下。 */
    function summary() {
      token++; dim(false); done();
      document.getElementById('st-skip').hidden = true;
      const n = data.news, EV = window.G2Evidence, D = (window.G2State && G2State.DAYS && G2State.DAYS[day]) || null;
      const seals = EV ? Object.entries(EV.SEALS).map(([k, v]) => ({ name: v.name, on: EV.sealOk(S, k) || (data.seal && data.seal.name === v.name) })) : [];
      const today = data.seal ? data.seal.name : '';
      const toolId = (data.newTools || [])[0] || (data.firstUsed || [])[0];
      const pic = toolId ? `art/tools/${toolId}.webp` : (today && SEAL_ART[today]) || '';
      const gots = [...(data.newTools || []).map(k => { const t = opt.tools.find(x => x.id === k); return `<li><img src="art/tools/${k}.webp" alt=""><span>收到新道具：${esc(t ? t.name : k)}</span></li>`; }),
        ...(data.field || []).map(f => `<li><i class="np-dot" aria-hidden="true"></i><span>外勤收藏：${esc(f.collName)}</span></li>`)];
      const anim = !reduced() && !summary.shownOnce; summary.shownOnce = true;
      stage().innerHTML = `<div class="st-sum ${anim ? 'anim' : ''}"><div class="st-desk">
        <article class="news np" aria-label="糖鄉夜話報">
          <img class="np-paper" src="${ART}settle/NEWS.webp" alt="" aria-hidden="true">
          <h2 class="np-mast">糖 鄉 夜 話 報</h2><p class="np-fic">本報為虛構</p>
          <div class="np-main"><p class="np-date">${D ? esc(D.label) + '・' : ''}晚報・本地新聞</p>${data.stale ? `<p class="stale">${esc(n.staleNote)}</p>` : ''}<h3>${esc(n.head)}</h3><div class="np-body"><p>${n.body}</p></div>${n.note ? `<p class="tmpnote">${n.note}</p>` : ''}</div>
          <div class="np-pic">${pic ? `<img src="${pic}" alt="">` : ''}</div>
          <div class="np-seals" aria-label="印記">${seals.map((x, i) => `<span class="np-seal s${i + 1} ${x.on ? 'on' : ''} ${x.name === today ? 'today' : ''}" title="${esc(x.name)}">${x.on ? `<b>${esc(x.name.slice(0, 2))}</b>` : ''}</span>`).join('')}</div>
          <div class="np-got">${gots.length ? `<h4>今日收穫</h4><ul>${gots.join('')}</ul>` : '<h4>今日收穫</h4><p class="np-none">今天沒有新的道具。</p>'}${today ? `<p class="np-today">${esc(today)}</p>` : ''}</div>
        </article>
        <div class="st-side">
          ${data.research && data.research.length ? `<section class="real-find note" id="st-real" aria-label="你的調查成果（真實圖資）"><img class="note-paper" src="${ART}settle/NOTE-REAL.webp" alt="" aria-hidden="true"><div class="note-txt"><h4>你的調查成果</h4>${(() => { const did = data.research.filter(r => r.label.k !== 'pending'), todo = data.research.filter(r => r.label.k === 'pending');   // UR-048 A（P2-5）：只把玩家實際做過的列成「成果」；沒做的另列一行，不寫內容（#44）
            return `${did.length ? `<ul>${did.map(r => `<li><span class="rk ${r.label.k}">${esc(r.label.t)}</span><b>${esc(r.name)}</b>${r.obs ? `<small>${esc(r.obs)}</small>` : ''}</li>`).join('')}</ul>` : '<p class="small">今天沒有做真實圖資調查（選做）。</p>'}${todo.length ? `<p class="small st-todo">尚未調查（選做）：${todo.map(r => esc(r.name)).join('、')}。之後可以到地圖室的 GIS 調查台補做。</p>` : ''}`; })()}</div></section>` : ''}
          ${data.letter ? `<div class="st-env"><button type="button" class="env-btn" id="b-letter">信件顯影</button><div class="letter" id="letter" aria-live="polite" hidden></div><button type="button" class="tag-btn" id="b-letter-read" hidden>讀完了</button><p class="letter-fic">信件內容為虛構故事</p></div>` : ''}
          <div class="row st-tags">${data.stale ? '<button type="button" class="tag-btn" id="b-redo">重新推理</button>' : ''}<button type="button" class="tag-btn ghost" id="b-replay">重看今天的演出</button><button type="button" class="tag-btn primary" id="b-next">${esc(opt.nextLabel)}</button></div>
        </div></div></div>`;
      if (anim) { sfx('paper'); setTimeout(() => { const g = stage(); if (g && g.querySelector('.np-seal.today')) sfx('stamp'); }, 1700); }   // 報紙上今天的印記：動畫延遲 1.4s＋著地約 .3s
      const bl = document.getElementById('b-letter');
      // 3F-3：顯影後先讓玩家讀，按「讀完了」才接小蘭的話（F15：顯影過就記在 flags.letterShown，讀檔後直接顯示，不重播）
      S.flags.letterShown = S.flags.letterShown || {};
      const lt = data.letter ? '「' + data.letter + '」' : '', br = document.getElementById('b-letter-read');
      const shown = () => { bl.disabled = true; bl.textContent = '已顯影'; bl.closest('.st-env').classList.add('open'); if (data.hook && data.hook.length && br) { br.hidden = false; br.focus({ preventScroll: true }); } };
      if (br) br.onclick = () => { br.hidden = true; window.G2Vn.say(data.hook); };
      if (bl && S.flags.letterShown[day]) { const el = document.getElementById('letter'); el.hidden = false; el.textContent = lt; bl.disabled = true; bl.textContent = '已顯影'; bl.closest('.st-env').classList.add('open', 'done'); }
      else if (bl) bl.onclick = () => { const el = document.getElementById('letter'); let i = 0; bl.disabled = true; el.hidden = false; sfx('paper'); bl.closest('.st-env').classList.add('open');
        S.flags.letterShown[day] = true; if (opt.save) opt.save();
        if (reduced()) { el.textContent = lt; return shown(); }
        const iv = setInterval(() => { el.textContent = lt.slice(0, ++i); if (i >= lt.length) { clearInterval(iv); shown(); } }, 110); };
      if (!data.letter && data.hook && data.hook.length && !summary.hooked) { summary.hooked = true; window.G2Vn.say(data.hook); }
      const rd = document.getElementById('b-redo'); if (rd) rd.onclick = opt.onRedo;
      document.getElementById('b-replay').onclick = () => { summary.hooked = false; summary.shownOnce = false; document.getElementById('st-skip').hidden = false; run(); };
      // 下一日：桌燈熄滅 → 夜色蓋住畫面，再於下一章上方淡出（不延遲進入下一章：流程與存檔照舊立即執行）
      document.getElementById('b-next').onclick = () => { sfx('place');
        if (!reduced()) { const n = document.createElement('i'); n.className = 'st-nightfx'; n.setAttribute('aria-hidden', 'true'); document.body.appendChild(n); setTimeout(() => n.remove(), 1500); }
        opt.onNext(); };
    }
    summary.hooked = false; summary.shownOnce = false;
    if (seen) summary(); else run();
  }
  window.G2Settle = { play };
})();
