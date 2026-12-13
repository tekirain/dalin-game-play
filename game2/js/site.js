/* 黃昏事務所 2.0｜網站設定（本機開發版預設值）。
   公開試玩版由 tools/export_play.mjs 以公開設定覆寫本檔：
   offlineTiles：不連線讀取授權未確認的外部圖磚，GIS 調查台直接改用練習圖（成果記為「練習」）。
   playtest：首頁標示「開發中試玩版」。 */
window.G2_SITE = window.G2_SITE || { offlineTiles: false, playtest: false };
