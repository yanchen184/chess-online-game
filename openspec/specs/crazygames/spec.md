# CrazyGames 版

## Purpose

規定 Checkmate Climb：給 CrazyGames 平台的單機西洋棋版本。內容是殘局解謎步道、每日謎題、今日目標和六座營地的天梯電腦對手。沒有登入和大廳，進度存在 CrazyGames SDK Data，SDK 不在時存 localStorage。程式在 `src/crazygames/`，送審包在 `crazygames/checkmate-climb/`。

## Requirements

### Requirement: 建置分流

系統 SHALL 用同一份原始碼產出正式站與 CrazyGames 兩種建置，正式站行為不變。

#### Scenario: 入口分流（CG-01）

- **WHEN** 建置時 `REACT_APP_TARGET` 是 `crazygames`
- **THEN** 入口啟動 CrazyGames 版，否則載入原本的正式站入口 `src/webMain.js`（`src/index.js:1`）
- **AND** `.env.production` 固定 `REACT_APP_TARGET=web`，正式站 bundle 不含 `src/crazygames/` 的程式碼

#### Scenario: CrazyGames 建置（CG-02）

- **WHEN** 執行 `npm run build:crazygames`（`package.json:21`）
- **THEN** 輸出到 `dist-crazygames/`，資源用相對路徑；`index.html` 先載入 CrazyGames SDK 與 `cg-bridge.js`（`scripts/build-crazygames.mjs`）
- **AND** `crazygames/checkmate-climb/build.sh` 建置後用 `crazygames/tools/pack.py` 打包成 `checkmate-climb-crazygames.zip`

### Requirement: SDK 與廣告

系統 SHALL 只透過 CrazyGames SDK 回報遊戲狀態與播放廣告。

#### Scenario: 遊戲狀態事件（CG-03）

- **WHEN** 載入、開始一題或一局、解完或結束
- **THEN** 依序呼叫 loading start／stop、gameplay start／stop，解題成功與天梯獲勝時呼叫 happytime（`src/crazygames/sdk.js:40`、`src/crazygames/components/PuzzleScreen.js:66`、`src/crazygames/components/ClimbScreen.js:55`）

#### Scenario: midgame（CG-04）

- **WHEN** 解完一題按下一題，或天梯結算後再來一局（`src/crazygames/CrazyApp.js:56`、`src/crazygames/CrazyApp.js:78`）
- **THEN** 距離上一次廣告未滿 3 分鐘時不播，滿了才播 midgame（`src/crazygames/sdk.js:5`、`src/crazygames/sdk.js:48`）

#### Scenario: rewarded（CG-05）

- **WHEN** 提示用完後按「Watch ad: +2 hints」
- **THEN** 播 rewarded，看完加 2 個提示（`src/crazygames/components/PuzzleScreen.js:104`、`src/crazygames/progress.js:9`）
- **WHEN** 天梯對局中按悔棋（每局 1 次，`src/crazygames/ladder.js:15`）
- **THEN** 播 rewarded，看完退回玩家上一步之前（`src/crazygames/components/ClimbScreen.js:97`）

#### Scenario: 靜音與裝置（CG-06）

- **WHEN** SDK 設定 muteAudio
- **THEN** 音效關閉（`src/crazygames/sdk.js:39`）
- **AND** 是否為手機依 SDK 的 deviceType 判斷，不看觸控（`src/crazygames/sdk.js:33`）

### Requirement: 進度與存檔

系統 SHALL 不需登入就保存進度。

#### Scenario: 存檔位置（CG-07）

- **WHEN** 進度改變
- **THEN** 寫入 SDK Data；沒有 SDK 時寫 localStorage，key 為 `checkmate-climb-v1`（`src/crazygames/sdk.js:60`、`src/crazygames/progress.js:6`）

#### Scenario: 星星與主題（CG-08）

- **WHEN** 解完一題
- **THEN** 沒用提示也沒走錯得 3 星，兩者有一項得 2 星，兩項都有得 1 星；每題記最高星數（`src/crazygames/progress.js:127`、`src/crazygames/progress.js:132`）
- **AND** 累積 10、25、45、70、100 星依序解鎖棋盤主題（`src/crazygames/progress.js:16`）

### Requirement: 解謎

系統 SHALL 提供 5 條步道、每條 12 題的將殺謎題，以及每日謎題。

#### Scenario: 步道解鎖（CG-09）

- **WHEN** 上一條步道解開 8 題
- **THEN** 下一條步道解鎖（`src/crazygames/puzzles.js:6`）

#### Scenario: 每日謎題（CG-10）

- **WHEN** 打開 Hub
- **THEN** 依日期從 270 題每日題庫選一題（`src/crazygames/puzzles.js:34`）；連續天數解開時 streak 加 1，中斷則從 1 重新算（`src/crazygames/progress.js:140`）

#### Scenario: 提示（CG-11）

- **WHEN** 按提示或 H 鍵（`src/crazygames/components/PuzzleScreen.js:107`）
- **THEN** 第一段花 1 個提示，標出要動的棋子；第二段不再扣提示，標出目標格。新玩家起始有 3 個提示（`src/crazygames/progress.js:7`）

#### Scenario: 題庫產生（CG-12）

- **WHEN** 執行 `npx vite-node scripts/gen-puzzles.mjs`
- **THEN** 用固定亂數種子讓引擎自我對弈，收集一步殺、兩步殺、三步殺，且第一步唯一的局面，寫入 `src/crazygames/data/puzzles.json`

#### Scenario: 山路進度圖（CG-17）

- **WHEN** 打開步道謎題或每日謎題
- **THEN** 右側面板顯示山路進度圖：步道題標出目前題、已解（含 3 星標記）、可玩與未解鎖的題（`src/crazygames/pathMap.js:10`）；每日謎題顯示最近 7 天，連續天數內的日子亮起，今天為目前節點（`src/crazygames/pathMap.js:20`、`src/crazygames/CrazyApp.js:96`、`src/crazygames/CrazyApp.js:126`）

#### Scenario: 將殺特效（CG-18）

- **WHEN** 解開謎題
- **THEN** 被將死的國王格震動並倒下，棋盤上出現「Checkmate!」橫幅，1.1 秒後顯示結算卡與這題得到的星數；系統設定減少動態時不播動畫、立即顯示結算卡（`src/crazygames/components/PuzzleScreen.js:14`、`src/crazygames/components/PuzzleScreen.js:74`、`src/crazygames/components/PuzzleScreen.js:191`）

### Requirement: 天梯

系統 SHALL 提供六座營地的電腦對手，難度逐級提高。

#### Scenario: 營地（CG-13）

- **WHEN** 玩家在某座營地獲勝
- **THEN** 解鎖下一座營地；六座營地的搜尋深度、亂數與失誤率定義在 `src/crazygames/ladder.js:5`

#### Scenario: 營地徽章（CG-16）

- **WHEN** 玩家第一次贏下某座營地
- **THEN** 結算卡顯示該營地的新徽章（`src/crazygames/components/ClimbScreen.js:134`、`src/crazygames/components/ClimbScreen.js:173`）
- **AND** Hub 的天梯卡列出六枚徽章，贏過至少一局的亮起，其餘反灰（`src/crazygames/ladder.js:28`、`src/crazygames/components/Hub.js:89`）

### Requirement: 操作

系統 SHALL 讓滑鼠、觸控、鍵盤都能完成操作。

#### Scenario: 鍵盤（CG-14）

- **WHEN** 焦點在棋盤上
- **THEN** 方向鍵移動游標，Enter 或空白鍵選子、落子，Escape 取消選取（`src/crazygames/components/Board.js:17`、`src/crazygames/components/Board.js:85`、`src/crazygames/components/Board.js:96`）

#### Scenario: 教學（CG-15）

- **WHEN** 新玩家打開遊戲
- **THEN** 直接進入第一題，教學在題目上分步顯示，可以跳過（`src/crazygames/components/PuzzleScreen.js:45`、`src/crazygames/CrazyApp.js:119`）
