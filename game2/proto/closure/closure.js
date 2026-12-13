/* 黃昏事務所 2.0｜正式結束畫面原型（2026-12-13，UR-019、UR-028 §六）
   順序：最後的事務所對話（41 號 §10）→ 結案蓋章 → END-A（5 格）→ END-B（6 格）→ 結案報告書（玩家的地圖、五日歷程、三枚印記、收藏、額外探索）
        → 真實地方調查成果（R-，與案件分開）→ 工作人員與素材來源 → 回到事務所熄燈 → END-C 結案畫面（五個功能）。
   - END 分格本身沒有文字（已逐張確認），字幕放在畫面下方；若日後換成有字的分格，要拿掉字幕（漫畫有字不重複字幕）。
   - 報告書的收藏數、R- 狀態是 DEMO（標示），正式版讀 dalin2-save。玩家地圖讀製圖原型的 dalin2-proto-map-png。 */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], sfx = n => window.Sfx && Sfx.play(n);
  const FA = '../finale/art/', GA = '../../art/', reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fin = (() => { try { return JSON.parse(localStorage.getItem('dalin2-proto-finale') || '{}'); } catch (e) { return {}; } })();
  const mapPng = (() => { try { return localStorage.getItem('dalin2-proto-map-png'); } catch (e) { return null; } })();
  const TALK = [['小蘭', '偵探，我們找了整整五天，結果寶箱裡居然沒有金銀珠寶呢！'], ['偵探', '怎麼？妳有點失望？'], ['小蘭', '才沒有呢！'], ['小蘭', '能把一個已經消失的地方找回來，感覺比找到寶藏還厲害！'], ['林以安', '對我來說，這就是最珍貴的寶藏了。'],
    ['林以安', fin.reward ? '那份報酬是你們應得的，真的很謝謝你們。' : '還有，別忘了收下我準備的委託報酬。'], ['小蘭', '嘿嘿！那今天是不是可以吃點好吃的了？'], ['偵探', '好啊。先把這次的調查紀錄整理好吧。'], ['偵探', '黃昏事務所，本次委託——正式結案。']];
  const END = {
    A: { t: 'END-A：曾經的約定', cap: ['那時候，她總喜歡把生活中的小事記下來。', '一天之中，最期待的時刻……', '就是看見家人朝著自己走來。', '他們曾經約好，無論多晚，都要一起回家。', '只是後來，熟悉的風景，也慢慢成為了回憶。'] },
    B: { t: 'END-B：重新找回的財富', cap: ['數十年過去了，那座木棚早已消失。', '但她留下的記憶，仍然靜靜地等待著有人翻開。', '透過一張張地圖、一份份紀錄，我們重新拼湊起了那段過去。', '林以安終於明白，外婆想留下的究竟是什麼。', '「謝謝你們，替我們家找回了這份財富。」', '那些曾經消失的故事，如今又有了可以被記住的地方。'] },
  };
  const DAYS = [['序章', '一封沒有寄出的信', '接下委託，拾起黃昏手帖'], ['第一日', '神祕檔案室', '名字會隨年代改變', 'SE-S1', '歷史之印'], ['第二日', '失真的世界', '把記憶手繪圖配準到參考圖'], ['第三日', '記錯的鐵道', '近，不等於走得到', 'SE-S2', '地景之印'], ['第四日', '被時間掩埋的地方', '停閉後，土地變成了什麼', 'SE-S3', '變遷之印'], ['第五日', '記憶真正的意義', '為她畫一張地圖']];
  const SEC = ['talk', 'comicA', 'comicB', 'report', 'real', 'credits', 'night'];
  let sec = 'talk', i = 0;
  const who = n => n === '小蘭' ? '../../../assets/art/characters/Alan_Normal.webp' : n === '偵探' ? '../../../assets/art/characters/Detective_Smile.webp' : FA + 'LIN.webp';
  function next() { const k = SEC.indexOf(sec); if (k < SEC.length - 1) go(SEC[k + 1]); }
  function go(s) { sec = s; i = 0; sfx('paper'); draw(); }
  function draw() {
    document.body.dataset.sec = sec; const el = $('#cl');
    if (sec === 'talk') { const [n, t] = TALK[i]; el.innerHTML = `<section class="office"><div class="vn" id="vn" tabindex="0" role="button" aria-label="下一句"><img src="${who(n)}" alt=""><div><b>${n}</b><p>${t}</p></div><span class="more">▼</span></div>${i === TALK.length - 1 ? '<div class="stamp" id="stamp">正式結案</div>' : ''}</section>`;
      if (i === TALK.length - 1) { sfx('stamp'); }
      const adv = () => { if (i < TALK.length - 1) { i++; sfx('card'); draw(); } else next(); }; $('#vn').onclick = adv; $('#vn').onkeydown = e => { if (/^( |Enter)$/.test(e.key)) adv(); }; }
    if (sec === 'comicA' || sec === 'comicB') { const k = sec.slice(-1), E = END[k], n = E.cap.length;
      el.innerHTML = `<section class="comic"><p class="c-t">${E.t}</p><figure class="panel" id="panel"><img src="${FA}END-${k}-${i + 1}.webp" alt="${E.t} 第 ${i + 1} 格"><figcaption>${E.cap[i]}</figcaption></figure>
        <div class="c-nav"><span>${i + 1}／${n}</span><button type="button" id="c-next">${i < n - 1 ? '下一格' : k === 'A' ? '繼續' : '翻開結案報告書'}</button><button type="button" class="ghost" id="c-skip">略過</button></div></section>`;
      $('#c-next').onclick = () => { if (i < n - 1) { i++; sfx('card'); draw(); } else next(); }; $('#c-skip').onclick = next; $('#panel').onclick = () => $('#c-next').click(); }
    if (sec === 'report') el.innerHTML = `<section class="report"><article class="paper">
        <header><small>黃昏事務所・結案報告書</small><h2>塵封的財富</h2><p>委託人：林以安　受託：黃昏事務所　本案判定：A（虛構案件）</p></header>
        <div class="r-grid"><figure class="r-map">${mapPng ? `<img src="${mapPng}" alt="玩家親手製作的調查地圖">` : '<div class="r-nomap"><p>第五日的地圖還沒完成</p><a href="../map/index.html">到製圖原型畫一張</a></div>'}<figcaption>偵探親手製作的調查地圖</figcaption></figure>
        <div class="r-side"><h3>五日調查歷程</h3><ol class="days">${DAYS.map(d => `<li><b>${d[0]}</b><span>${d[1]}</span><small>${d[2]}</small>${d[3] ? `<img src="${GA}props/${d[3]}.webp" alt="${d[4]}" title="${d[4]}">` : ''}</li>`).join('')}</ol>
          <h3>三枚印記</h3><div class="seals">${['H', 'L', 'C'].map((s, n) => `<figure><img src="${FA}SEAL-${s}.webp" alt=""><figcaption>${['歷史', '地景', '變遷'][n]}</figcaption></figure>`).join('')}</div>
          <h3>收藏與額外探索 <span class="demo">DEMO 數字</span></h3><ul class="col"><li>外勤收藏：7／9</li><li>真實地方調查：4／9 完成</li><li>第二日暗格殘圖：${fin.scrap ? '已拼合' : '未取得（選做）'}</li><li>家族傳聞回收：${(fin.recall || []).length}／3</li><li>委託報酬：${fin.reward ? '已收下' : '未領取'}</li></ul>
          <p class="r-note">不評分、不排名；收藏多寡不影響結局。</p></div></div></article><button type="button" class="r-next" id="r-next">下一頁：真實地方調查</button></section>`;
    if (sec === 'report') $('#r-next').onclick = next;
    if (sec === 'real') { const T = window.G2Research ? G2Research.TASKS : {}; const by = {}; Object.entries(T).forEach(([id, t]) => { (by[t.day] = by[t.day] || []).push([id, t.name]); });
      el.innerHTML = `<section class="real"><article class="note"><img src="${GA}settle/NOTE-REAL.webp" alt=""><div class="n-t"><h3>真實地方調查成果</h3><p class="n-sub">這一頁是<b>真實資料（R-）</b>，和虛構的會合棚案件分開。狀態為 <span class="demo">DEMO</span>。</p>
        ${Object.entries(by).map(([d, list]) => `<h4>第${'一二三四五'[d - 1]}日</h4><ul>${list.map(([id, n], k) => `<li><em>${k % 2 ? '練習' : '完成'}</em>${n}<small>${id}</small></li>`).join('')}</ul>`).join('')}</div></article><button type="button" class="r-next" id="r-next">下一頁：工作人員與素材來源</button></section>`; $('#r-next').onclick = next; }
    if (sec === 'credits') { el.innerHTML = `<section class="credits"><div class="roll" id="roll">${[['黃昏事務所：塵封的財富', ''], ['企劃・製作', '製作人'], ['程式・系統', 'Claude Code（Anthropic）'], ['美術', 'ChatGPT 圖像生成（製作人提供，依 23 號美術資產總表）'], ['人物立繪', '小蘭、偵探、林以安、林月琴、黃阿姨、林伯、陳小姐'],
        ['地圖與圖資', '中央研究院人文社會科學研究中心 地理資訊科學研究專題中心、內政部國土測繪中心（真實地方調查；授權依各來源）'], ['字型', '依 fonts/ 授權檔'], ['音效', '程式合成'], ['特別感謝', '大林的每一條小路'], ['', '素材授權未全部確認前，不公開散布'], ['', '本作的會合棚與家族故事為虛構']].map(([a, b]) => `<p><small>${a}</small>${b}</p>`).join('')}</div><button type="button" class="r-next" id="r-next">回到事務所</button></section>`;
      $('#r-next').onclick = next; if (!reduced()) $('#roll').classList.add('run'); }
    if (sec === 'night') { el.innerHTML = `<section class="night"><img class="room" src="${GA}scenes/OFFICE-1.webp" alt=""><i class="lamp"></i><i class="dark" id="dark"></i>
        <div class="endc" id="endc"><img src="${FA}END-C.webp" alt=""><div class="ec-t"><small>黃昏事務所</small><h2>塵封的財富</h2><p>地圖記錄了世界的模樣，<br>而故事，記錄了我們曾經如何生活。</p><b>——案件完結——</b>
        <nav>${['回顧調查紀錄', '黃昏收藏室', '繼續自由探索', '重新觀看結局', '返回主選單'].map((t, n) => `<button type="button" data-end="${n}">${t}</button>`).join('')}</nav></div></div></section>`;
      setTimeout(() => { $('#dark').classList.add('on'); sfx('drawer'); }, reduced() ? 50 : 1600); setTimeout(() => { $('#endc').classList.add('on'); sfx('stamp'); }, reduced() ? 100 : 3400);
      $$('[data-end]').forEach(b => b.onclick = () => { const n = +b.dataset.end; if (n === 3) go('comicA'); else if (n === 0) go('report'); else alert('原型：此功能接正式遊戲後才有作用'); }); }
  }
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  window.__cl = { go, get sec() { return sec; } };
  go(new URLSearchParams(location.search).get('at') || 'talk');
})();
