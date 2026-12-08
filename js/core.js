/* 最小共用工具：讀 JSON、跳脫 HTML。js/map.js（從正式遊戲複製）需要 Game.loadJSON 與 Game.esc。 */
(function () {
  'use strict';
  async function loadJSON(path) {
    // 可直接遊玩版（點兩下 index.html，file://）：資料已打包在 js/data_bundle.js，不用 fetch
    if (window.__BUNDLE && window.__BUNDLE[path]) return JSON.parse(window.__BUNDLE[path]);
    const r = await fetch(path, { cache: 'no-cache' });
    if (!r.ok) throw new Error('讀不到 ' + path + '（HTTP ' + r.status + '）');
    return r.json();
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.Game = { loadJSON, esc };
})();
