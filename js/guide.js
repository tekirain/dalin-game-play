/* 共用的情境式操作引導（2026-11-28 Sammi 規格三）
   1. 先用劇情說明為什麼需要這項操作（小蘭／偵探的對話）。
   2. 再教怎麼用工具（依桌機／觸控給不同說法）。
   3. 第一次操作時，在目標旁邊顯示柔和的光圈和小提示，不擋住任何點擊。
   4. 玩家真的操作成功（遊戲呼叫 Guide.done）才收起來。
   5. 學會的操作記在存檔（S.flags.guide_<key>），下次不再強制；新工具才再教。
   6. 可以按「略過」，也可以從「提示」重新看；引導從不替玩家完成調查。
   用法：
     await Guide.show('mark', { ctx, lines, target: 元素或選擇器, root: 搜尋範圍, avoid: 不可遮住的範圍, desk: '桌機說法', touch: '觸控說法' })
     Guide.done('mark', '已記錄')   // 遊戲在玩家成功操作時呼叫
     Guide.replay('mark')           // 提示鈕：只重放光圈與說明，不重播對話 */
(function () {
  const E = () => window.Engine;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const touch = () => window.matchMedia('(max-width:760px), (pointer:coarse)').matches;
  const flags = () => (E() && E().S && E().S.flags) || {};
  const DEF = {};          // key → 最後一次 show 的設定（給 replay 用）
  let cur = null;          // 目前顯示中的引導

  function learned(key) { return !!flags()['guide_' + key]; }
  function mark(key) { const f = flags(); if (!f['guide_' + key]) { f['guide_' + key] = true; try { E().save(); } catch (e) { /* 存檔失敗不影響遊戲 */ } } }

  function remove() {
    if (!cur) return;
    cancelAnimationFrame(cur.raf); cur.box.remove(); cur.ring.remove();
    window.removeEventListener('resize', cur.place);
    cur = null;
  }
  function findTarget(o) {
    if (!o.target) return null;
    if (typeof o.target !== 'string') return o.target.isConnected ? o.target : null;
    const r = o.root || document;
    return [...r.querySelectorAll(o.target)].find(x => x.offsetParent !== null || x.getClientRects().length) || null;
  }
  /** 畫出光圈和說明紙條；跟著目標移動（捲動、版面改變都會重新定位） */
  function draw(key, o) {
    remove();
    const box = document.createElement('div'), ring = document.createElement('div');
    box.className = 'gd-tip'; ring.className = 'gd-ring' + (o.pencil ? ' pencil' : '');
    box.setAttribute('role', 'status'); box.dataset.guide = key;
    const how = touch() ? (o.touch || o.desk) : (o.desk || o.touch);
    box.innerHTML = `<b class="gd-k">操作</b><span class="gd-tx">${esc(how)}</span><button type="button" class="gd-skip">略過</button>`;
    document.body.append(ring, box);
    const me = { key, o, box, ring, raf: 0, place: null };
    me.place = () => {
      const t = findTarget(o);
      if (!t) { ring.style.display = 'none'; box.classList.add('free'); box.style.left = ''; box.style.top = ''; return; }
      const r = t.getBoundingClientRect();
      if (!r.width && !r.height) { ring.style.display = 'none'; return; }
      ring.style.display = ''; box.classList.remove('free');
      Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
      const bw = box.offsetWidth, bh = box.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
      // 不蓋住玩家要讀或要點的範圍（o.avoid，例如整張文件）：先放在範圍下方，放不下就放上方
      const av = o.avoid && (t.closest(o.avoid) || (o.root || document).querySelector(o.avoid));
      const a = av ? av.getBoundingClientRect() : r, bar = document.querySelector('.arc .arc-bar'), lo = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : vh;   // 手機底部工具列不算可用空間
      let top = a.bottom + 12;
      if (top + bh > lo - 8) top = a.top - bh - 12 >= 8 ? a.top - bh - 12 : (lo - a.bottom > a.top ? Math.min(a.bottom + 12, lo - bh - 8) : Math.max(8, a.top - bh - 12));
      let left = Math.min(Math.max(8, r.left + r.width / 2 - bw / 2), vw - bw - 8);
      // o.dock：說明紙條固定在某個區塊的右上角裡面（例如地圖），不壓到區塊下方的控制列（第二輪修正 ART-21）
      const dk = o.dock && (o.root || document).querySelector(o.dock), d = dk && dk.getBoundingClientRect();
      if (d && d.width > bw + 24) { left = Math.min(d.right - bw - 12, vw - bw - 8); top = Math.max(8, d.top + 12); }
      box.style.left = left + 'px'; box.style.top = top + 'px';
    };
    const loop = () => { if (cur !== me) return; me.place(); me.raf = requestAnimationFrame(loop); };
    box.querySelector('.gd-skip').onclick = e => { e.stopPropagation(); mark(key); remove(); };
    window.addEventListener('resize', me.place);
    cur = me; loop();
    return me;
  }
  async function show(key, o = {}) {
    DEF[key] = o;
    if (learned(key) && !o.force) return false;
    if (o.lines && o.lines.length && !o.noLines && !flags()['guide_said_' + key] && o.ctx && o.ctx.say) {
      await o.ctx.say(o.lines, { kind: 'guide' });   // 操作說明：背景不模糊，看得到要操作的東西
      flags()['guide_said_' + key] = true;
    }
    if (o.root && !o.root.isConnected) return false;            // 對話期間換了場景或活動：不把舊場景的操作光圈畫到新場景
    if (learned(key) && !o.force) return false;              // 對話期間玩家已經做到了
    if (o.until && o.until()) { mark(key); return false; }   // 對話期間玩家已經會了
    draw(key, o);
    return true;
  }
  /** 玩家成功做了這個操作：收起引導、記住已學會，給一句簡短回饋 */
  function done(key, msg) {
    const was = cur && cur.key === key;
    mark(key);
    if (was) {
      const box = cur.box; remove();
      if (msg) {
        const ok = document.createElement('div'); ok.className = 'gd-ok'; ok.textContent = msg;
        document.body.appendChild(ok); setTimeout(() => ok.remove(), 1600);
      }
    }
  }
  function replay(key) { const o = DEF[key]; if (!o) return false; draw(key, Object.assign({}, o, { force: true })); return true; }
  const active = () => cur && cur.key;
  window.Guide = { show, done, replay, learned, active, hide: remove };
})();
