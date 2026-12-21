/**
 * 登頂天梯的六個營地：越往上搜尋越深、亂數越小、隨手亂走的機率越低。
 * 欄位意義同 src/engine/levels.js。
 */
export const RANKS = [
  { id: 'trailhead', depth: 1, quiesce: false, noise: 260, blunderRate: 0.25 },
  { id: 'pinewood', depth: 1, quiesce: true, noise: 120, blunderRate: 0.12 },
  { id: 'stonebridge', depth: 2, quiesce: true, noise: 70, blunderRate: 0.06 },
  { id: 'cloudline', depth: 2, quiesce: true, noise: 25, blunderRate: 0.02 },
  { id: 'iceshelf', depth: 3, quiesce: true, noise: 15, blunderRate: 0 },
  { id: 'summit', depth: 3, quiesce: true, noise: 0, blunderRate: 0 },
];

/** 每局玩家可以看廣告悔棋的次數上限。 */
export const UNDOS_PER_GAME = 1;

/** 營地徽章顏色（底色、邊框），順序同 RANKS。 */
export const BADGE_COLORS = {
  trailhead: ['#7a5a3a', '#c99a62'],
  pinewood: ['#2f6b45', '#7fd69b'],
  stonebridge: ['#5d6670', '#b8c3cc'],
  cloudline: ['#3f6f9c', '#a9d4f5'],
  iceshelf: ['#3c8a9e', '#d6f6ff'],
  summit: ['#9a6b12', '#f2b84b'],
};

/** 每個營地的徽章：贏過該營地至少一局就算拿到。 */
export const rankBadges = (progress) => RANKS.map((rank) => ({
  id: rank.id,
  earned: (progress.climb.wins[rank.id] ?? 0) > 0,
}));
