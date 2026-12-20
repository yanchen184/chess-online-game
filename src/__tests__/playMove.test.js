import { IllegalMoveError, initialPosition, playMove } from '../utils/chess';
import { boardOf, pieceAt } from '../testSupport/chessPositions';

const positionOf = (pieces, currentTurn, { unmoved = [], lastMove = null } = {}) => ({
  ...initialPosition(),
  board: boardOf(pieces, unmoved),
  currentTurn,
  lastMove,
  boardPositions: [],
});

const play = (position, ...moves) =>
  moves.reduce((current, [from, to, promotionPiece = null]) => {
    const { notationText, ...next } = playMove(current, { from, to, promotionPiece });
    return next;
  }, position);

describe('playMove 規則', () => {
  it('入堡：王翼入堡同時移動王與車', () => {
    const position = positionOf({ e1: 'K', h1: 'R', e8: 'k' }, 'white', { unmoved: ['e1', 'h1'] });
    const result = play(position, ['e1', 'g1']);
    expect(pieceAt(result.board, 'g1')).toMatchObject({ type: 'king', color: 'white' });
    expect(pieceAt(result.board, 'f1')).toMatchObject({ type: 'rook', color: 'white' });
    expect(pieceAt(result.board, 'h1')).toBeNull();
    expect(result.notation).toEqual(['O-O']);
  });

  it('入堡：王已動過就不能入堡', () => {
    const position = positionOf({ e1: 'K', h1: 'R', e8: 'k' }, 'white', { unmoved: ['h1'] });
    expect(() => playMove(position, { from: 'e1', to: 'g1' })).toThrow(IllegalMoveError);
  });

  it('吃過路兵：對方兵剛走兩格，下一手可斜吃並移除該兵', () => {
    const position = positionOf({ e1: 'K', e5: 'P', d7: 'p', e8: 'k' }, 'black', { unmoved: ['d7'] });
    const result = play(position, ['d7', 'd5'], ['e5', 'd6']);
    expect(pieceAt(result.board, 'd6')).toMatchObject({ type: 'pawn', color: 'white' });
    expect(pieceAt(result.board, 'd5')).toBeNull();
  });

  it('升變：兵走到底換成指定的棋子', () => {
    const position = positionOf({ a1: 'K', b7: 'P', h8: 'k', h7: 'p' }, 'white');
    const result = play(position, ['b7', 'b8', 'knight']);
    expect(pieceAt(result.board, 'b8')).toMatchObject({ type: 'knight', color: 'white' });
    expect(result.outcome).toBeNull();
  });

  it('將死：底線殺判白勝', () => {
    const position = positionOf({ g1: 'K', a1: 'R', f7: 'p', g7: 'p', h7: 'p', g8: 'k' }, 'white');
    const { outcome, lastMove } = playMove(position, { from: 'a1', to: 'a8' });
    expect(outcome).toEqual({ winner: 'white', reason: 'Checkmate' });
    expect(lastMove.isCheckmate).toBe(true);
  });

  it('逼和：輪到的一方沒有合法步且未被將軍', () => {
    const position = positionOf({ a6: 'K', b1: 'Q', a8: 'k' }, 'white');
    const { outcome } = playMove(position, { from: 'b1', to: 'b6' });
    expect(outcome).toEqual({ winner: 'draw', reason: 'Stalemate' });
  });

  it('三次重複：同一局面出現第三次自動和棋', () => {
    const shuffle = [['g1', 'f3'], ['g8', 'f6'], ['f3', 'g1'], ['f6', 'g8']];
    const twice = play(initialPosition(), ...shuffle, ...shuffle.slice(0, 3));
    expect(twice.outcome).toBeNull();
    const { outcome } = playMove(twice, { from: 'f6', to: 'g8' });
    expect(outcome).toEqual({ winner: 'draw', reason: 'Threefold repetition' });
  });
});
