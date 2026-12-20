import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { fromGame, legalMoves, nameOf, TYPE_NAME } from '../../src/engine/position.js';
import { chooseMove } from '../../src/engine/search.js';
import { LEVELS } from '../../src/engine/levels.js';
import { initialPosition, legalTargets, playMove } from '../../src/utils/chess/index.js';
import { fromFen } from '../../src/testSupport/chessPositions.js';

const CORNERS = ['a1', 'e1', 'h1', 'a8', 'e8', 'h8'];
/** 只看 FEN 的擺子與輪到方；入堡權以王與車在原位視為未動。 */
const boardFromFen = (fen) => {
  const [placement, turn] = fen.split(' ');
  return { board: fromFen(placement, CORNERS), currentTurn: turn === 'w' ? 'white' : 'black' };
};

/** mulberry32：同一顆種子永遠產生同一串亂數。 */
const prng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const PROMO_LETTER = { queen: 'q', rook: 'r', bishop: 'b', knight: 'n' };

const engineMoveSet = (game) =>
  legalMoves(fromGame(game.board, game.currentTurn, game.lastMove))
    .map((move) => `${nameOf(move.from)}${nameOf(move.to)}${move.promo ? PROMO_LETTER[TYPE_NAME[move.promo]] : ''}`)
    .sort();

const ruleMoveSet = (game) =>
  game.board
    .filter(({ piece }) => piece?.color === game.currentTurn)
    .flatMap(({ position, piece }) =>
      legalTargets(game.board, position, game.lastMove).flatMap((to) => {
        const promotes = piece.type === 'pawn' && (to[1] === '8' || to[1] === '1');
        return promotes ? ['q', 'n', 'r', 'b'].map((p) => `${position}${to}${p}`) : [`${position}${to}`];
      }))
    .sort();

describe('電腦對手的走子產生與共用規則一致', () => {
  it('隨機 20 局每一手：引擎的合法步集合 = 共用規則的合法步集合', () => {
    const rand = prng(7);
    let plies = 0;
    for (let index = 0; index < 20; index += 1) {
      let game = { ...initialPosition(), status: 'active' };
      for (let ply = 0; ply < 300 && game.status === 'active'; ply += 1) {
        const ours = engineMoveSet(game);
        expect(ours).toEqual(ruleMoveSet(game));
        const pick = ours[Math.floor(rand() * ours.length)];
        const promo = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' }[pick[4]] ?? null;
        const { outcome, notationText, ...position } = playMove(game, { from: pick.slice(0, 2), to: pick.slice(2, 4), promotionPiece: promo });
        game = { ...game, ...position, status: outcome ? 'completed' : 'active' };
        plies += 1;
      }
    }
    expect(plies).toBeGreaterThan(1000);
  });

  it('perft 與 chess.js 相同（含入堡、過路兵、升變的 Kiwipete 局面）', () => {
    const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
    const chess = new Chess(fen);
    const game = { ...boardFromFen(fen), lastMove: null };
    expect(engineMoveSet(game).length).toBe(chess.moves().length);
  });
});

describe('難度', () => {
  it('普通會一步將死', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
    const game = { ...boardFromFen(fen), lastMove: null };
    expect(chooseMove(game, LEVELS.normal, prng(1))).toEqual({ from: 'a1', to: 'a8', promotionPiece: null });
  });

  it('普通不送后：被攻擊的后會走開而不是留在原地被吃', () => {
    const fen = 'rnb1kbnr/pppp1ppp/8/4p3/4P1q1/5N1P/PPPP1PP1/RNBQKB1R b KQkq - 0 1';
    const game = { ...boardFromFen(fen), lastMove: null };
    const move = chooseMove(game, LEVELS.normal, prng(2));
    expect(move.from).toBe('g4');
  });

  it('普通的兵走到底會升變（不升變兵會被吃）', () => {
    const fen = '8/P7/1k6/8/8/8/8/7K w - - 0 1';
    const game = { ...boardFromFen(fen), lastMove: null };
    expect(chooseMove(game, LEVELS.normal, prng(3))).toEqual({ from: 'a7', to: 'a8', promotionPiece: 'queen' });
  });
});
