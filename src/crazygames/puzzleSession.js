/**
 * 一題謎題的進行狀態（純函式）。主線照題目的解答走；玩家走了別的也能殺的步，
 * 就改用解題器算守方最頑強的應著。
 */
import { playMove } from '../utils/chess';
import { fenToGame } from './chess/fen';
import { defenderReply, hintMove, keepsForcedMate } from './chess/mateSolver';

const PROMO_LETTER = { queen: 'q', rook: 'r', bishop: 'b', knight: 'n' };
const PROMO_TYPE = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };

export const uciOf = ({ from, to, promotionPiece }) => `${from}${to}${promotionPiece ? PROMO_LETTER[promotionPiece] : ''}`;
export const requestOf = (uci) => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
  promotionPiece: uci.length > 4 ? PROMO_TYPE[uci[4]] : null,
});

/** @param {{id: string, fen: string, mateIn: number, line: string[]}} puzzle */
export function startPuzzle(puzzle) {
  const game = fenToGame(puzzle.fen);
  return { puzzle, game, player: game.currentTurn, ply: 0, onLine: true, movesLeft: puzzle.mateIn, solved: false };
}

const lineMove = (session) => (session.onLine ? session.puzzle.line[session.ply] : null);

/**
 * 玩家走一步。不能強制殺就回傳 ok:false，局面不變。
 * @returns {{ok: false} | {ok: true, session: object, result: object}}
 */
export function tryMove(session, request) {
  const expected = lineMove(session);
  const matchesLine = expected !== null && uciOf(request) === expected;
  const firstOfLongMate = session.ply === 0 && session.movesLeft > 2;
  const accepted = matchesLine || (!firstOfLongMate && keepsForcedMate(session.game, request, session.movesLeft));
  if (!accepted) return { ok: false };
  const result = playMove(session.game, request);
  const solved = result.outcome?.reason === 'Checkmate';
  return {
    ok: true,
    result,
    session: {
      ...session,
      game: result,
      ply: session.ply + 1,
      onLine: matchesLine,
      movesLeft: session.movesLeft - 1,
      solved,
    },
  };
}

/** 守方應一步。 */
export function opponentReply(session) {
  const uci = lineMove(session);
  const request = uci ? requestOf(uci) : defenderReply(session.game, session.movesLeft);
  const result = playMove(session.game, request);
  return { session: { ...session, game: result, ply: session.ply + 1 }, result };
}

/** 現在該走的正解（提示用）。 */
export function hintFor(session) {
  const uci = lineMove(session);
  return uci ? requestOf(uci) : hintMove(session.game, session.movesLeft);
}
