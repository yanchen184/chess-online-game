import data from './data/puzzles.json';

export const TRAILS = data.trails;
export const DAILY_POOL = data.daily;
/** 前一條步道解開這麼多題，下一條才開放。 */
export const TRAIL_UNLOCK_SOLVED = 8;

const DAY_MS = 24 * 60 * 60 * 1000;
const EPOCH = Date.UTC(2026, 0, 1);

export const solvedIn = (progress, trail) => trail.puzzles.filter((p) => progress.puzzles[p.id]).length;
export const starsIn = (progress, trail) => trail.puzzles.reduce((sum, p) => sum + (progress.puzzles[p.id] ?? 0), 0);

export const isTrailOpen = (progress, trailIndex) =>
  trailIndex === 0 || solvedIn(progress, TRAILS[trailIndex - 1]) >= TRAIL_UNLOCK_SOLVED;

export const isPuzzleOpen = (progress, trailIndex, puzzleIndex) => {
  if (!isTrailOpen(progress, trailIndex)) return false;
  const { puzzles } = TRAILS[trailIndex];
  return puzzleIndex === 0 || Boolean(progress.puzzles[puzzles[puzzleIndex - 1].id]) || Boolean(progress.puzzles[puzzles[puzzleIndex].id]);
};

/** 下一題還沒解的步道題；全部解完回傳 null。 */
export function nextTrailPuzzle(progress) {
  for (let t = 0; t < TRAILS.length; t += 1) {
    if (!isTrailOpen(progress, t)) return null;
    const p = TRAILS[t].puzzles.findIndex((puzzle) => !progress.puzzles[puzzle.id]);
    if (p >= 0) return { trailIndex: t, puzzleIndex: p };
  }
  return null;
}

/** 今天的每日謎題（同一天所有玩家同一題）。 */
export function dailyPuzzle(today) {
  const [y, m, d] = today.split('-').map(Number);
  const day = Math.floor((Date.UTC(y, m - 1, d) - EPOCH) / DAY_MS);
  const index = ((day % DAILY_POOL.length) + DAILY_POOL.length) % DAILY_POOL.length;
  return DAILY_POOL[index];
}

export const trailPuzzle = (trailIndex, puzzleIndex) => TRAILS[trailIndex]?.puzzles[puzzleIndex] ?? null;
