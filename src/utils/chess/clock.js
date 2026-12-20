/**
 * 棋鐘：每方剩餘毫秒數，輪到的一方從 turnStartedAt 起扣時；走完一步加 increment。
 * 線上對局由伺服器結算，對電腦由瀏覽器結算，兩邊用同一套函式。
 */
import { hasInsufficientMaterial } from './rules/draw';

export const TIME_CONTROLS = {
  none: { id: 'none', label: '無限', initialMs: null, incrementMs: 0 },
  '10+0': { id: '10+0', label: '10 分', initialMs: 10 * 60 * 1000, incrementMs: 0 },
  '5+3': { id: '5+3', label: '5+3', initialMs: 5 * 60 * 1000, incrementMs: 3 * 1000 },
};

export const TIME_CONTROL_IDS = Object.keys(TIME_CONTROLS);

/** @returns {object|null} 無限時間回傳 null */
export function createClock(timeControlId) {
  const control = TIME_CONTROLS[timeControlId];
  if (!control || control.initialMs === null) return null;
  return { timeControl: control.id, incrementMs: control.incrementMs, white: control.initialMs, black: control.initialMs, turnStartedAt: null };
}

/** 對局開始（雙方到齊）時開始計時。 */
export const startClock = (clock, now) => (clock ? { ...clock, turnStartedAt: now } : null);

/** @returns {number|null} color 現在剩下的毫秒數（輪到它才會扣） */
export function remainingMs(clock, color, currentTurn, now) {
  if (!clock) return null;
  const running = clock.turnStartedAt !== null && color === currentTurn;
  return Math.max(0, clock[color] - (running ? now - clock.turnStartedAt : 0));
}

export const isFlagged = (clock, currentTurn, now) =>
  Boolean(clock && clock.turnStartedAt !== null && remainingMs(clock, currentTurn, currentTurn, now) <= 0);

/** mover 走完一步：扣掉這手用的時間再加 increment，換對方開始扣。 */
export function clockAfterMove(clock, mover, now) {
  if (!clock) return null;
  const spent = clock.turnStartedAt === null ? 0 : now - clock.turnStartedAt;
  return { ...clock, [mover]: Math.max(0, clock[mover] - spent) + clock.incrementMs, turnStartedAt: now };
}

/** 對局結束時把輪到方的時間結算掉，畫面停在終局那一刻。 */
export function stopClock(clock, currentTurn, now) {
  if (!clock || clock.turnStartedAt === null) return clock;
  return { ...clock, [currentTurn]: remainingMs(clock, currentTurn, currentTurn, now), turnStartedAt: null };
}

/**
 * 超時的結果：對方子力不足以將死時判和（FIDE 6.9），否則對方勝。
 * @returns {{winner: string, reason: string}}
 */
export function timeoutOutcome(board, flaggedColor) {
  const opponent = flaggedColor === 'white' ? 'black' : 'white';
  const opponentBoard = board.map((cell) => (cell.piece && cell.piece.color === opponent ? cell : { ...cell, piece: null }));
  return hasInsufficientMaterial(opponentBoard) ? { winner: 'draw', reason: 'Timeout vs insufficient material' } : { winner: opponent, reason: 'Timeout' };
}
