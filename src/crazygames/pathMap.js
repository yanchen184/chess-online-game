import { liveStreak, previousDateKey } from './progress';
import { isPuzzleOpen, TRAILS } from './puzzles';

export const STREAK_DAYS = 7;

/**
 * 步道進度圖的節點：done（解過，帶星數）、current（正在解）、open（可解）、locked。
 * @returns {{state: string, stars: number}[]}
 */
export function trailNodes(progress, trailIndex, currentIndex) {
  return TRAILS[trailIndex].puzzles.map((puzzle, index) => {
    const stars = progress.puzzles[puzzle.id] ?? 0;
    if (index === currentIndex) return { state: 'current', stars };
    if (stars > 0) return { state: 'done', stars };
    return { state: isPuzzleOpen(progress, trailIndex, index) ? 'open' : 'locked', stars: 0 };
  });
}

/** 最近 STREAK_DAYS 天（最後一個是今天）的連續解題節點。 */
export function streakNodes(progress, today) {
  const days = [today];
  while (days.length < STREAK_DAYS) days.unshift(previousDateKey(days[0]));
  const solved = new Set();
  let day = progress.daily.lastSolved;
  for (let i = 0; i < liveStreak(progress, today); i += 1) {
    solved.add(day);
    day = previousDateKey(day);
  }
  return days.map((key) => {
    if (solved.has(key)) return { state: 'done', stars: 3 };
    return { state: key === today ? 'current' : 'locked', stars: 0 };
  });
}
