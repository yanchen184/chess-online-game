# checkmate-climb verification

Run at: 2026-12-21T17:57:53.684Z
Result: 65/65 passed

- PASS zip has index.html at its root
- PASS zip within CrazyGames limits (<=1500 files, <=250 MB) — 7 files, 259 KB
- PASS index.html only uses relative paths (plus the SDK)
- PASS SDK runs in local mode
- PASS new player lands in the first puzzle with zero clicks
- PASS English text for an en-US locale — White to move: mate in 1
- PASS in-play tutorial shown with a skip button
- PASS gameplay start sent when the first puzzle opens
- PASS initial download before gameplay start <= 20 MB — 279 KB
- PASS tutorial advances after selecting a piece — Dots show where it can go. Pick a square to move.

Skip tutorial
- PASS mouse solves puzzle 1 and the result card shows
- PASS happytime sent on a solve
- PASS gameplay stop sent on the result card
- PASS audio is running after play
- PASS no midgame ad within 3 minutes of the last ad — 4.2s gameplay start
- PASS H key shows a hint (from square highlighted) — Hint (3)
- PASS keyboard (arrows + Enter) solves puzzle 2
- PASS Next after 3+ minutes requests a midgame ad
- PASS midgame: SDK reported adStarted
- PASS midgame: UI blocked during ad
- PASS midgame: game paused during ad
- PASS midgame: audio silent during ad — {"contexts":["suspended"],"media":[]}
- PASS midgame: UI unblocked after ad
- PASS puzzle 3 opens after the ad and the game is unpaused
- PASS audio resumes after the midgame ad
- PASS hint button turns into a rewarded-ad offer only when hints run out — Watch ad: +2 hints
- PASS hint button requests a rewarded ad
- PASS rewarded: SDK reported adStarted
- PASS rewarded: UI blocked during ad
- PASS rewarded: game paused during ad
- PASS rewarded: audio silent during ad — {"contexts":["suspended"],"media":[]}
- PASS rewarded: UI unblocked after ad
- PASS rewarded ad grants hints (button is no longer an ad offer) — Hint (2)
- PASS hub shows stars after three solves
- PASS daily goal "solve 3" pays out a hint — 2 -> 3
- PASS progress saved through the SDK data module — {"v":1,"puzzles":{"basecamp-1":3,"basecamp-2":2,"basecamp-3":2},"hints":3,"daily
- PASS computer replies and undo becomes available
- PASS undo requests a rewarded ad
- PASS rewarded: SDK reported adStarted
- PASS rewarded: UI blocked during ad
- PASS rewarded: game paused during ad
- PASS rewarded: audio silent during ad — {"contexts":["suspended"],"media":[]}
- PASS rewarded: UI unblocked after ad
- PASS undo takes back the move pair after the ad
- PASS only one undo per game (button disabled afterwards)
- PASS resigning ends the game with a result card
- PASS rematch after 3+ minutes requests a midgame ad
- PASS midgame: SDK reported adStarted
- PASS midgame: UI blocked during ad
- PASS midgame: game paused during ad
- PASS midgame: audio silent during ad — {"contexts":["suspended"],"media":[]}
- PASS midgame: UI unblocked after ad
- PASS a new ladder game starts after the ad (gameplay start)
- PASS SDK loading start/stop come first — game loading start > game loading stop > gameplay start
- PASS exactly two midgame ads, both after the clock moved past 3 minutes
- PASS no page errors
- PASS returning player lands on the hub with progress kept
- PASS SDK muteAudio setting silences the game
- PASS all text >= 11px at 800x450 — 12px (cg-coord cg-rank: 8)
- PASS no scrolling needed at 800x450
- PASS touch taps solve the puzzle at 800x450
- PASS result card text >= 11px at 800x450 — 12px (cg-coord cg-rank: 8)
- PASS hub text >= 11px at 800x450 — 11.9px (SPAN: Meadow)
- PASS touch taps solve the puzzle at 390x844
- PASS no horizontal scrolling at 390x844

Blocked external requests: 0
Page errors: 0
Console errors: 0
Browser: playwright-chromium
Initial download before first gameplay start: game files 249.2 KB in 4 requests, SDK 29.4 KB
SDK events (desktop run):
  - 1.0s game loading start
  - 1.0s game loading stop
  - 1.1s gameplay start
  - 3.6s gameplay stop
  - 3.6s happytime
  - 4.2s gameplay start
  - 10.6s gameplay stop
  - 10.6s happytime
  - 11.0s midgame ad
  - 16.0s gameplay start
  - 17.8s rewarded ad
  - 23.6s gameplay stop
  - 23.6s happytime
  - 25.4s gameplay start
  - 26.9s rewarded ad
  - 34.2s gameplay stop
  - 35.7s midgame ad
  - 40.6s gameplay start
  - 41.6s game loading start
  - 41.6s game loading stop
