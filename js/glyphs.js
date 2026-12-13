/* 寶箱的三個刻紋（方框、煙囪、田字格），寶箱畫面與 A02 地圖室共用。圖案依 chest.json 的 glyph 文字畫成，不代表任何真實文物。 */
(function () {
  const SVG = {
    frame: '<rect x="16" y="16" width="68" height="68" fill="none" stroke="currentColor" stroke-width="6"/><rect x="26" y="26" width="48" height="48" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M16 38h-8M16 62h-8M92 38h-8M92 62h-8M38 16v-8M62 16v-8M38 92v-8M62 92v-8" stroke="currentColor" stroke-width="3"/>',
    chimney: '<path d="M44 10h12l4 58H40z" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><rect x="20" y="68" width="60" height="22" fill="none" stroke="currentColor" stroke-width="5"/><g fill="currentColor"><rect x="27" y="75" width="7" height="8"/><rect x="40" y="75" width="7" height="8"/><rect x="53" y="75" width="7" height="8"/><rect x="66" y="75" width="7" height="8"/></g>',
    field: '<g fill="currentColor"><rect x="18" y="18" width="32" height="32" opacity=".15"/><rect x="50" y="18" width="32" height="32" opacity=".55"/><rect x="18" y="50" width="32" height="32" opacity=".35"/><rect x="50" y="50" width="32" height="32" opacity=".75"/></g><path d="M18 18h64v64H18zM50 18v64M18 50h64" fill="none" stroke="currentColor" stroke-width="5"/>'
  };
  const NAME = { frame: '方框', chimney: '煙囪', field: '田字格' };
  const svg = (id, cls) => `<svg class="glyph ${cls || ''}" viewBox="0 0 100 100" aria-hidden="true">${SVG[id] || ''}</svg>`;
  window.Glyphs = { svg, name: id => NAME[id] || '', ids: Object.keys(SVG) };
})();
