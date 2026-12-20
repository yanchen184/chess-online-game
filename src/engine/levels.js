/**
 * 難度：depth 是搜尋層數；quiesce 決定葉節點要不要把吃子交換算完（不算就會看不到被反吃）；
 * noise 是每步分數加上的 ±亂數（centipawn）；blunderRate 是直接隨機走一步的機率。
 */
export const LEVELS = {
  easy: { id: 'easy', label: '簡單', depth: 1, quiesce: false, noise: 220, blunderRate: 0.2 },
  normal: { id: 'normal', label: '普通', depth: 3, quiesce: true, noise: 8, blunderRate: 0 },
};

export const LEVEL_IDS = Object.keys(LEVELS);
