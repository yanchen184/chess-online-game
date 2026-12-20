import { describe, expect, it } from 'vitest';
import { chooseMove } from '../../src/engine/search.js';
import { LEVELS } from '../../src/engine/levels.js';
import { initialPosition, playMove } from '../../src/utils/chess/index.js';

const MAX_PLIES = 400;
const GAMES = 50;

const prng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** 一局：每一步都交給 playMove 驗證，非法步會丟 IllegalMoveError。 */
function playOneGame(levels, random) {
  let game = initialPosition();
  let slowestNormalMs = 0;
  for (let ply = 0; ply < MAX_PLIES; ply += 1) {
    const level = levels[game.currentTurn];
    const started = performance.now();
    const request = chooseMove(game, level, random);
    const spent = performance.now() - started;
    if (level === LEVELS.normal) slowestNormalMs = Math.max(slowestNormalMs, spent);
    if (!request) throw new Error('有合法步卻回傳 null');
    const { outcome, notationText, ...position } = playMove(game, request);
    game = { ...game, ...position };
    if (outcome) return { outcome, plies: ply + 1, slowestNormalMs };
  }
  return { outcome: { winner: 'draw', reason: 'Move cap' }, plies: MAX_PLIES, slowestNormalMs };
}

describe('引擎自動對局', () => {
  it(`簡單 vs 普通 ${GAMES} 局：不卡死、不下非法步`, () => {
    const random = prng(2026);
    const tally = { easy: 0, normal: 0, draw: 0 };
    const reasons = {};
    let slowest = 0;
    let plies = 0;
    for (let index = 0; index < GAMES; index += 1) {
      const normalIsWhite = index % 2 === 0;
      const levels = normalIsWhite
        ? { white: LEVELS.normal, black: LEVELS.easy }
        : { white: LEVELS.easy, black: LEVELS.normal };
      const result = playOneGame(levels, random);
      const { winner, reason } = result.outcome;
      if (winner === 'draw') tally.draw += 1;
      else tally[(winner === 'white') === normalIsWhite ? 'normal' : 'easy'] += 1;
      reasons[reason] = (reasons[reason] || 0) + 1;
      slowest = Math.max(slowest, result.slowestNormalMs);
      plies += result.plies;
    }
    console.log(`ENGINE_MATCH ${JSON.stringify({ games: GAMES, ...tally, reasons, avgPlies: Math.round(plies / GAMES), slowestNormalMs: Math.round(slowest) })}`);
    expect(tally.easy + tally.normal + tally.draw).toBe(GAMES);
    expect(tally.normal).toBeGreaterThan(tally.easy);
  }, 900000);
});
