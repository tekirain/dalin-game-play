/* 共用的場景切換（2026-11-28 Sammi 規格四）
   主要玩法不再用浮在背景上的大視窗：點全景裡的物件 → 鏡頭推近 → 換成佔滿整個遊戲視區的近景場景。
   每個近景左上角有「‹ 返回上一個場景」與所在位置（例如：資料室 › 閱讀桌）。
   近景裡的小物件（索引卡、封套、紙條）可以局部展開，但主要玩法本身就是場景。
   用法：
     const sc = SceneKit.make({ el, stage, ov, root: '資料室', onClose: refresh, onLeave: killMap })
     sc.open('desk', html, { label: '閱讀桌', back: { label: '資料室' } })   // back 省略＝回全景
     sc.close()                                                            // 回全景 */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function make(o) {
    const { el, stage, ov } = o, base = stage.className.replace(/\s*(zoom\S*|in-scene)/g, '').trim();
    let current = null;
    // 電腦版第二輪：底部工具列拿掉了，近景下緣貼齊視窗下緣（--barh 固定為 0，提示與主要動作是浮在場景上的單一按鈕）
    el.style.setProperty('--barh', '0px');
    const api = {
      get current() { return current; },
      open(cls, html, opt = {}) {
        if (o.onLeave) o.onLeave();
        const label = opt.label || '', back = opt.back || { label: o.root }, first = !current;
        // 換到另一個近景：上一個場景的操作提示一起收掉，不留在新場景上（同一場景重畫則保留）
        if (window.Guide && current !== cls) Guide.hide();
        current = cls;
        stage.className = `${base} zoom zoom-${cls.split(' ')[0]} in-scene`;
        el.classList.add('in-scene');
        ov.className = `arc-ov scene ${cls}${first ? ' push' : ' swap'}`;
        ov.dataset.scene = label;
        ov.innerHTML = `<nav class="sc-nav"><button type="button" class="arc-x sc-back" id="arc-x" aria-label="返回${esc(back.label)}">‹ ${esc(back.label)}</button><span class="sc-crumb">${esc(o.root)}${label ? ` › ${esc(label)}` : ''}</span></nav>${html}`;
        ov.hidden = false; ov.scrollTop = 0;
        ov.querySelector('#arc-x').onclick = () => { if (o.sfx) o.sfx('card'); if (back.fn) back.fn(); else api.close(); };
        // 設置選單：目前位置加上近景名稱；「返回資料室／返回地圖室」一律回全景（左上的返回鈕才是回上一個近景）
        if (window.Hud) Hud.scene({ label, back: `返回${o.root}`, fn: () => { if (o.sfx) o.sfx('card'); api.close(); } });
        return ov;
      },
      close() {
        if (o.onLeave) o.onLeave();
        current = null;
        ov.hidden = true; ov.innerHTML = ''; ov.className = 'arc-ov';
        stage.className = base; el.classList.remove('in-scene');
        if (window.Hud) Hud.scene(null);
        if (o.onClose) o.onClose();
      }
    };
    return api;
  }
  window.SceneKit = { make };
})();
