/**
 * 玩家進度：存在 CrazyGames Data（沒有時 localStorage），全部是純函式，回傳新物件。
 */
import { RANKS } from './ladder';

export const STORAGE_KEY = 'checkmate-climb-v1';
export const START_HINTS = 3;
export const MAX_HINTS = 9;
export const REWARDED_HINTS = 2;
export const GOAL_IDS = ['solve3', 'daily', 'climbWin'];
export const GOAL_TARGETS = { solve3: 3, daily: 1, climbWin: 1 };
export const GOAL_REWARD = 1;
export const ALL_GOALS_BONUS = 1;

/** 棋盤主題與解鎖所需星數。 */
export const THEMES = [
  { id: 'meadow', stars: 0 },
  { id: 'dusk', stars: 10 },
  { id: 'glacier', stars: 25 },
  { id: 'ember', stars: 45 },
  { id: 'aurora', stars: 70 },
  { id: 'gold', stars: 100 },
];

export const emptyProgress = () => ({
  v: 1,
  puzzles: {},
  hints: START_HINTS,
  daily: { lastSolved: null, streak: 0, best: 0 },
  goals: { date: null, solve3: 0, daily: 0, climbWin: 0, claimed: [] },
  climb: { unlocked: 0, wins: {} },
  theme: 'meadow',
  tutorialDone: false,
});

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const isCount = (value) => Number.isInteger(value) && value >= 0 && value < 1e6;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** 本地日期 YYYY-MM-DD。 */
export const dateKey = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export const previousDateKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d - 1));
};

/** 把不可信的存檔內容整理成合法進度；看不懂的欄位用預設值。 */
export function sanitize(raw) {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const puzzles = {};
  if (raw.puzzles && typeof raw.puzzles === 'object') {
    Object.entries(raw.puzzles).forEach(([id, stars]) => {
      if (/^[a-z]+-\d+$/.test(id) && [1, 2, 3].includes(stars)) puzzles[id] = stars;
    });
  }
  const daily = raw.daily ?? {};
  const goals = raw.goals ?? {};
  const climb = raw.climb ?? {};
  const wins = {};
  if (climb.wins && typeof climb.wins === 'object') {
    RANKS.forEach(({ id }) => {
      if (isCount(climb.wins[id])) wins[id] = climb.wins[id];
    });
  }
  return {
    v: 1,
    puzzles,
    hints: isCount(raw.hints) ? clamp(raw.hints, 0, MAX_HINTS) : base.hints,
    daily: {
      lastSolved: DATE_PATTERN.test(daily.lastSolved ?? '') ? daily.lastSolved : null,
      streak: isCount(daily.streak) ? daily.streak : 0,
      best: isCount(daily.best) ? daily.best : 0,
    },
    goals: {
      date: DATE_PATTERN.test(goals.date ?? '') ? goals.date : null,
      solve3: isCount(goals.solve3) ? goals.solve3 : 0,
      daily: isCount(goals.daily) ? goals.daily : 0,
      climbWin: isCount(goals.climbWin) ? goals.climbWin : 0,
      claimed: Array.isArray(goals.claimed) ? goals.claimed.filter((id) => GOAL_IDS.includes(id) || id === 'all') : [],
    },
    climb: {
      unlocked: Number.isInteger(climb.unlocked) ? clamp(climb.unlocked, 0, RANKS.length - 1) : 0,
      wins,
    },
    theme: THEMES.some(({ id }) => id === raw.theme) ? raw.theme : base.theme,
    tutorialDone: raw.tutorialDone === true,
  };
}

export function loadProgress(storage) {
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text ? sanitize(JSON.parse(text)) : emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(storage, progress) {
  storage.setItem(STORAGE_KEY, JSON.stringify(progress));
}

export const totalStars = (progress) => Object.values(progress.puzzles).reduce((sum, stars) => sum + stars, 0);

export const unlockedThemes = (progress) => {
  const stars = totalStars(progress);
  return THEMES.filter((theme) => theme.stars <= stars).map(({ id }) => id);
};

/** 換日時歸零每日目標。 */
export function rollDay(progress, today) {
  if (progress.goals.date === today) return progress;
  return { ...progress, goals: { date: today, solve3: 0, daily: 0, climbWin: 0, claimed: [] } };
}

const bump = (progress, goal, today) => {
  const rolled = rollDay(progress, today);
  return { ...rolled, goals: { ...rolled.goals, [goal]: rolled.goals[goal] + 1 } };
};

/** 星數：沒用提示又沒走錯 3 星；用了提示或走錯其中之一 2 星；其餘 1 星。 */
export const starsFor = ({ hintsUsed, mistakes }) => {
  const slips = (hintsUsed > 0 ? 1 : 0) + (mistakes > 0 ? 1 : 0);
  return 3 - slips;
};

export function recordPuzzle(progress, puzzleId, stars, today) {
  const best = Math.max(progress.puzzles[puzzleId] ?? 0, stars);
  const solved = { ...progress, puzzles: { ...progress.puzzles, [puzzleId]: best } };
  return bump(solved, 'solve3', today);
}

export function recordDaily(progress, today) {
  if (progress.daily.lastSolved === today) return rollDay(progress, today);
  const streak = progress.daily.lastSolved === previousDateKey(today) ? progress.daily.streak + 1 : 1;
  const withStreak = {
    ...progress,
    daily: { lastSolved: today, streak, best: Math.max(progress.daily.best, streak) },
  };
  return bump(withStreak, 'daily', today);
}

/** 目前連續天數（昨天或今天解過才算還連著）。 */
export const liveStreak = (progress, today) => {
  const { lastSolved, streak } = progress.daily;
  return lastSolved === today || lastSolved === previousDateKey(today) ? streak : 0;
};

export function recordClimbWin(progress, rankIndex, today) {
  const rank = RANKS[rankIndex];
  const unlocked = Math.max(progress.climb.unlocked, Math.min(rankIndex + 1, RANKS.length - 1));
  const climbed = {
    ...progress,
    climb: { unlocked, wins: { ...progress.climb.wins, [rank.id]: (progress.climb.wins[rank.id] ?? 0) + 1 } },
  };
  return bump(climbed, 'climbWin', today);
}

export const goalDone = (progress, goal) => progress.goals[goal] >= GOAL_TARGETS[goal];

/** 領取已達成的每日目標獎勵（提示）；三個都領完再加碼。 */
export function claimGoals(progress, today) {
  const rolled = rollDay(progress, today);
  const ready = GOAL_IDS.filter((goal) => goalDone(rolled, goal) && !rolled.goals.claimed.includes(goal));
  if (ready.length === 0) return { progress: rolled, gained: 0 };
  const claimed = [...rolled.goals.claimed, ...ready];
  const allDone = GOAL_IDS.every((goal) => claimed.includes(goal)) && !claimed.includes('all');
  const gained = ready.length * GOAL_REWARD + (allDone ? ALL_GOALS_BONUS : 0);
  return {
    progress: {
      ...rolled,
      hints: Math.min(MAX_HINTS, rolled.hints + gained),
      goals: { ...rolled.goals, claimed: allDone ? [...claimed, 'all'] : claimed },
    },
    gained,
  };
}

export const spendHint = (progress) => ({ ...progress, hints: Math.max(0, progress.hints - 1) });
export const addHints = (progress, count) => ({ ...progress, hints: Math.min(MAX_HINTS, progress.hints + count) });
export const setTheme = (progress, theme) => (unlockedThemes(progress).includes(theme) ? { ...progress, theme } : progress);
export const finishTutorial = (progress) => ({ ...progress, tutorialDone: true });
