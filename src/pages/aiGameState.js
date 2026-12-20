import {
  clockAfterMove,
  createClock,
  IllegalMoveError,
  initialPosition,
  isFlagged,
  opposite,
  playMove,
  startClock,
  stopClock,
  timeoutOutcome,
} from '../utils/chess';

/**
 * 對電腦的本機對局狀態。走子一律經過 playMove，規則與線上對局相同。
 * @param {{level: string, color: 'white'|'black', timeControl: string}} settings
 * @param {number} now
 */
export const newAiGame = (settings, now) => ({
  ...initialPosition(),
  settings,
  status: 'active',
  winner: null,
  winReason: null,
  clock: startClock(createClock(settings.timeControl), now),
});

const finish = (game, outcome, now) => ({
  ...game,
  status: 'completed',
  winner: outcome.winner,
  winReason: outcome.reason,
  clock: stopClock(game.clock, game.currentTurn, now),
});

/**
 * @param {object} game newAiGame 的狀態
 * @param {{type: 'move', move: object, now: number}
 *   | {type: 'timeout', now: number}
 *   | {type: 'resign', now: number}
 *   | {type: 'reset', settings: object, now: number}} action
 */
export function aiGameReducer(game, action) {
  if (action.type === 'reset') return newAiGame(action.settings, action.now);
  if (game.status !== 'active') return game;

  if (action.type === 'timeout') {
    if (!isFlagged(game.clock, game.currentTurn, action.now)) return game;
    return finish(game, timeoutOutcome(game.board, game.currentTurn), action.now);
  }

  if (action.type === 'resign') {
    return finish(game, { winner: opposite(game.settings.color), reason: 'Resignation' }, action.now);
  }

  if (action.type === 'move') {
    if (isFlagged(game.clock, game.currentTurn, action.now)) {
      return finish(game, timeoutOutcome(game.board, game.currentTurn), action.now);
    }
    let played;
    try {
      played = playMove(game, action.move);
    } catch (error) {
      if (error instanceof IllegalMoveError) return game;
      throw error;
    }
    const { outcome, notationText, ...position } = played;
    const next = { ...game, ...position, clock: clockAfterMove(game.clock, game.currentTurn, action.now) };
    return outcome ? finish(next, outcome, action.now) : next;
  }

  return game;
}
