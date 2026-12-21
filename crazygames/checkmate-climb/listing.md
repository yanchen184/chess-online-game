# Checkmate Climb — CrazyGames listing

Paste each row into the CrazyGames developer portal upload form. The game switches between English and Traditional Chinese from the browser language.

| Field | Value |
|---|---|
| Game name | Checkmate Climb |
| Upload | `crazygames/checkmate-climb/checkmate-climb-crazygames.zip` (HTML5, `index.html` at the zip root) |
| Category | Puzzle (second choice: Board) |
| Tags | `chess`, `puzzle`, `checkmate`, `board`, `logic`, `strategy`, `daily-puzzle`, `brain` |
| Orientation | Landscape |
| Devices | Desktop and mobile (mouse, touch, keyboard arrows + Enter, H for a hint) |
| Languages | English, Chinese (Traditional) |
| Age rating | PEGI 12 or lower: abstract chess pieces, no violence, no chat, no purchases |
| Ads | Rewarded: "Watch ad: +2 hints" when hints run out, and one undo per ladder game. Midgame: on Next after a solved puzzle and on Rematch/Next camp after a ladder game, at most once every 3 minutes |
| Covers | `covers/cover-1920x1080.png` (landscape), `covers/cover-800x1200.png` (portrait), `covers/cover-800x800.png` (square) |

## Short description

Solve checkmate puzzles, keep a daily streak, and climb six camps of computer rivals.

## Description

Checkmate Climb is a chess puzzle game with a mountain to climb. Every puzzle asks one thing: find the checkmate.

- Five puzzle trails, twelve puzzles each, from mate-in-1 at Base Camp to mate-in-3 on the Summit Wall. Solve 8 on a trail to open the next one.
- A trail map beside the board shows where you are on the route and which puzzles you have starred.
- Earn up to 3 stars per puzzle: no hints and no wrong moves gives 3 stars. Stars unlock new board themes.
- A new daily puzzle every day. Solve it on consecutive days to grow your streak, shown as a 7-day path.
- Three daily goals reward you with extra hints.
- The Climb: play full games against six computer rivals, from Trailhead to The Summit. Each first win earns that camp's badge and unlocks the next camp.
- Stuck? A hint first lights up the piece to move, then the square to move it to.
- Your progress is saved automatically.

## Controls

- Move: click or tap a piece, then click or tap a highlighted square.
- Keyboard: arrow keys move the cursor on the board, Enter picks a piece and places it.
- Hint: Hint button or H key.

## Retention design

**A 10+ minute first session**

| Minutes | What the player does |
|---|---|
| 0–1 | Lands in Base Camp puzzle 1 with no clicks; the skippable tutorial explains selecting and moving. |
| 1–6 | Solves Base Camp puzzles (mate-in-1). Each solve plays the checkmate banner and stars; the trail map fills in node by node. |
| 6–8 | Daily goals ("solve 3 puzzles" and others) pay out hints; the daily puzzle starts the streak path. |
| 8–15 | Plays a full ladder game against Trailhead (about 35 moves in the automated run), wins the first badge, and Pinewood Camp unlocks. |
| 15+ | Base Camp 8/12 opens the next trail; earned stars unlock board themes. |

**Reasons to come back tomorrow**

- A new daily puzzle; the streak path shows today's empty node next to yesterday's filled ones, and missing a day resets the streak.
- Daily goals reset and pay hints again.
- The next ladder camp and its badge are waiting; the hub shows all six badges with the unearned ones greyed out.
- Unsolved and under-starred trail puzzles stay visible on the trail map.
