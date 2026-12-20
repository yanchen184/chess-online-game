# 對電腦

## Purpose

規定玩家在瀏覽器裡跟電腦對手下西洋棋的流程。電腦對手是自寫的 alpha-beta 搜尋（`src/engine/`），在 Web Worker 執行，不經過對局伺服器。走子結算與線上對局共用 `src/utils/chess` 的 `playMove`。

## Requirements

### Requirement: 開局設定

系統 SHALL 讓玩家從對局列表進入對電腦設定，選難度、執子與棋鐘後開局。

#### Scenario: 進入設定（AI-01）

- **WHEN** 玩家在對局列表按「對電腦」（`src/components/Dashboard.js:59`）
- **THEN** 建局畫面切到「對電腦」，可選難度「簡單」「普通」、執子「執白（先走）」「執黑」、棋鐘「無限」「10 分」「5+3」（`src/pages/GameSelection.js:159`）

#### Scenario: 開始對局（AI-02）

- **WHEN** 按「開始對局」
- **THEN** 進入 `#/ai?level=…&color=…&tc=…`（`src/pages/GameSelection.js:105`）；網址參數不認得時回預設簡單、執白、無限
- **AND** 玩家執黑時電腦先走，棋盤翻轉成黑方在下

### Requirement: 電腦走子

系統 SHALL 在 Web Worker 裡算電腦的棋步，走子前停頓並高亮起訖格。

#### Scenario: 難度（AI-03）

- **WHEN** 難度是簡單
- **THEN** 搜尋 1 層、不算吃子交換、每步分數加 ±220 亂數，且有 20% 機率直接走隨機合法步（`src/engine/levels.js:6`）
- **WHEN** 難度是普通
- **THEN** 搜尋 3 層並把吃子交換算完、亂數 ±8（`src/engine/levels.js:7`）；能一步將死就將死，被攻擊的后會走開

#### Scenario: 停頓與高亮（AI-04）

- **WHEN** 輪到電腦
- **THEN** 算出棋步後先高亮起點與終點，再隨機停 0.4–0.8 秒才落子（`src/pages/AiGame.js:15`、`src/pages/AiGame.js:100`）

#### Scenario: 電腦升變（AI-05）

- **WHEN** 電腦的兵走到底線
- **THEN** 引擎回傳升變棋子並由 `playMove` 結算

#### Scenario: 引擎錯誤（AI-06）

- **WHEN** Worker 回報錯誤
- **THEN** 側欄顯示錯誤與「重新開始」（`src/pages/AiGame.js:185`）

### Requirement: 規則與結束

系統 SHALL 套用與線上對局相同的規則，並在將死、和棋、投降或超時時結束對局。

#### Scenario: 規則（AI-07）

- **WHEN** 走入堡、吃過路兵、升變，或形成將死、逼和、三次重複
- **THEN** 結果與共用規則 `playMove` 一致；非法步不改變局面

#### Scenario: 棋鐘（AI-08）

- **WHEN** 選 10 分或 5+3 且輪到的一方時間用完
- **THEN** 輪到的一方判負（`src/pages/AiGame.js:87`）；5+3 每走一步加 3 秒

#### Scenario: 結果畫面（AI-09）

- **WHEN** 對局結束
- **THEN** 顯示「你贏了／你輸了／和棋」與原因，按鈕「再來一局」「換邊（改執黑／白）」「回對局列表」與連結「回遊戲王大廳」（`src/pages/AiGame.js:35`）；結束後不再接受走子

### Requirement: 棋盤可讀性

系統 SHALL 讓玩家看得出棋子顏色、輪到誰、上一步與被將軍。

#### Scenario: 標示（AI-10）

- **WHEN** 棋盤顯示中
- **THEN** 白子是實心白字形加深色描邊（`src/styles/ChessBoard.css:117`）；輪到的一方玩家列有綠框（`src/styles/PlayerStrip.css:14`）；上一步起訖格黃色高亮；被將軍的王格變紅（`src/components/ChessBoard.js:100`）

#### Scenario: 點擊區（AI-11）

- **WHEN** 視窗寬 390 或 1440
- **THEN** 每個棋格至少 44 CSS px 寬高，頁面沒有水平捲動

## Evidence and limits

測試檔：`src/__tests__/aiGame.test.js`（`src/engine/createWorker.test-double.js` 在 jsdom 裡同步執行引擎）、`src/__tests__/playMove.test.js`、`server/test/engine.test.js`、`server/test/engineMatch.test.js`。瀏覽器實測：`e2e/ai_match.py`（玩家一方由 `e2e/advisor.js` 用「普通」難度選步，不是真人）。

| 編號 | 條件 | 狀態 |
|---|---|---|
| AI-01 | 進入設定 | 通過（`e2e/ai_match.py`） |
| AI-02 | 開始對局 | 通過（`src/__tests__/aiGame.test.js`） |
| AI-03 | 難度 | 通過（`server/test/engine.test.js`；50 局簡單對普通，普通 50 勝） |
| AI-04 | 停頓與高亮 | 通過（`src/__tests__/aiGame.test.js` 驗先高亮再落子；停頓長度讀碼得出） |
| AI-05 | 電腦升變 | 通過（`server/test/engine.test.js`） |
| AI-06 | 引擎錯誤 | 讀碼得出，未寫成測試 |
| AI-07 | 規則 | 通過（`src/__tests__/playMove.test.js`、`src/__tests__/aiGame.test.js`） |
| AI-08 | 棋鐘 | 通過（`src/__tests__/aiGame.test.js`） |
| AI-09 | 結果畫面 | 通過（`src/__tests__/aiGame.test.js`、`e2e/ai_match.py`） |
| AI-10 | 標示 | 通過（`e2e/ai_match.py` 截圖目視） |
| AI-11 | 點擊區 | 通過（`e2e/ai_match.py` 量到 390 寬每格 45.8px、1440 寬 76.5px，水平溢出 0） |

讀碼得出、未寫成測試：

- 停頓長度 0.4–0.8 秒。`e2e/ai_match.py` 的 `aiReplyMs` 從腳本記完玩家這步、拍完截圖後才起算，不是停頓長度。
