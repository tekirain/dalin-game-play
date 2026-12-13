# 黃昏事務所 2.0（`game2/`）

R2 版：R1 框架（存檔、證據相依、日程、筆記本、工具圖鑑、每日結算）＋**第四日正式可玩關卡**（從開場玩到每日結算）。序章～第三日、第五日、終章仍是「暫代」：第一～三日結束時用案件資料產生標「暫代」的成果（`js/stubs.js`），讓第四日可以照正常流程接著玩；終章不承認暫代成果。

## 開啟
- Chrome／Edge 直接開 `game2/index.html`（file:// 可用、不需網路）。舊版遊戲仍是專案根目錄的 `index.html`，互不影響。
- 開發者模式：網址加 `?dev`。使用獨立測試存檔 `dalin2-dev-save`，測試成果標「測試資料」，正式存檔讀入時會排除。

## 結構
| 檔案 | 內容 |
|---|---|
| `js/store.js` | 版本化存檔（`dalin2-save`、`dalin2-backup-`、schemaVersion 1；不讀寫 v5.1；較新版本唯讀） |
| `js/evidence.js` | E01～E17 證據、相依與過期傳遞、自動重算、印記、結案狀態、終章檢查 |
| `js/state.js` | 遊戲狀態、日程（序章～終章）、工具解鎖（GDD 第 10 節）、結案快照、讀檔補齊 |
| `js/tools.js`、`js/cards.js` | 九件工具資料與收藏卡元件（成果讀證據，不另存） |
| `js/front.js` | 主選單（移植自舊版 `js/opening.js` 的 menu／paper；樣式直接引用 `../css/opening.css`） |
| `js/game.js` | 畫面框架：原版 HUD（標題、問小蘭／筆記本／設置）、工具列、調查筆記本、每日結算、開發者面板；暫代日用原版事務所場景 |
| `js/stubs.js` | 第一～三日暫代成果；第四日候選＝E08 雙環域 ∩ E09 1966 年路網（由 `js/gis` 運算，不寫死） |
| `js/gis/gislib.js`、`js/gis/casedata.js` | GIS 運算與虛構案件圖（與 `prototypes/gis/` 相同，已比對一致） |
| `js/day4/logic.js` | 第四日判定（不碰畫面，可在 Node 測試）：兩期相交、比例、找不同、總量陷阱、推理、結案快照 |
| `js/day4/day4.js` | 第四日場景與流程：事務所（黃阿姨、拆除紀錄）→ 地圖室（收納櫃、土地統計）→ 透視鏡 E10 → 調查桌描圖 E11 → 燈箱 E12 → 推理 E13 → 結算 |
| `js/vn.js`、`css/vn.css` | 原版劇情對話框與立繪（版面數值取自舊版 CSS 疊加結果；對話圖層引用 `../css/talk.css`） |
| `js/sfx.js` | 原版物件音效（Web Audio 合成），設定鍵改為 `dalin2-sfx` |
| `css/scene.css` | 原版事務所／地圖室場景、熱點、名牌、銘牌、HUD 樣式（逐行取自舊版 css，只改路徑；房間名牌改寫成 `.tag[data-for]`） |
| `css/day4.css` | 2.0 補充：HUD 按鈕、工具列、地圖室滿版、工作畫面（透視鏡／調查桌／燈箱／推理）、手機版面 |
| `js/doccard.js`、`css/doccard.css` | PR-15 共用文件卡（剪報／公文／地籍通知空白版型＋程式疊字、放大閱讀）；R3 |
| `js/days/kday.js`、`js/research.js`、`js/desk.js` | 第二、三日（K- 證據 E04–E09）、R- 研究紀錄、GIS 調查台；R3 |
| `art/tools/` | 工具卡 WebP（複製自 `prototypes/cards/art/`；作者、來源與使用權見 `prototypes/cards/ART_CREDITS.md`） |

## 測試（專案根目錄）
```
node game2/tests/unit.mjs
node game2/tests/ui.mjs [--shots <資料夾>]
node game2/tests/{chapter,field,sched,r3,r3field}.mjs [--shots <資料夾>]
```

## 原版開場移植與相容性盤點（2026-12-05）
主選單已移植：大林糖廠事件／塵封的財富／CASE No. 1、五個選單、紙張對話框，與舊版同尺寸比對位置、字型、字級、顏色一致。「開始遊戲／繼續遊戲」接 `dalin2-save`；減少動畫存 `dalin2-motion`（不讀寫舊版 `dalin-motion`）。

| 原版開場元件（檔案） | 2.0 狀態 | 與 GDD V0.3／V0.3.1 的關係（R4 序章處理） |
|---|---|---|
| 主選單、設定、製作團隊、背景資訊（`opening.js` menu／paper、`opening.css`） | 已移植 | 背景資訊改寫成 GDD 序章前提（舊信、殘圖、三枚黃銅印記木箱）；舊版「三道鎖」說法不沿用 |
| 四格漫畫（`comic-panel-1～4.webp`） | 未移植 | 情節（上班→和助手交談→敲門→門外寶箱與信）大致相容；GDD 序章另有「殘缺手繪圖」，漫畫沒有；圖上對白是原圖文字，GDD 第 15 節要求優先找無字原圖 |
| 書桌近景、信封飄起、委託信展開（`opening.js` desk／fly／letter） | 未移植 | 演出可沿用；信件內文衝突（舊版「三道鎖、三個答案」↔ GDD 林月琴舊信與匿名委託人引言），內文須依 GDD |
| 開場對話 `ev_open`（`data/events.json`） | 未移植 | 衝突：「三道鎖刻方框、煙囪、田字格」「九份證據、五條紅線」是 v5.1 規則；GDD 為三枚印記與 E01～E17 |
| 事務所互動場景（`ui.js` showRoom、熱點、名牌、互動提示、手機下方操作卡） | R2 已移植（第四日） | 熱點依第四日劇情接（舊信、筆記本、木箱、證據板、門、今日物件） |
| 地圖室場景（`maproom.svg`、收納櫃銘牌、鏡頭推近） | R2 已移植（第四日） | 熱點改為收納櫃、調查桌、土地統計 |
| 劇情對話框與立繪（`talk.css`、`cast.js`、`ui_dialog.png`、`ui_nameplate.png`） | R2 已移植 | 黃阿姨目前只有名牌，立繪待製（報告 20） |
| 物件音效（`sfx.js`，Web Audio 合成） | R2 已移植 | 設定鍵改為 `dalin2-sfx`，不讀寫舊版 `dalin-sfx` |
| 字型 ThenKhung、Ming A（`fonts/proto/`） | 已沿用 | Ming A 授權待確認，正式公開前須處理 |
