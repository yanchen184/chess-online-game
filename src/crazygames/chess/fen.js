import { indicesToPosition, positionKey } from '../../utils/chess';

const TYPES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const FEN_PATTERN = /^([pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+ [wb] (-|[KQkq]{1,4}) -( \d+ \d+)?$/;

/** 王車易位權利對應的「沒動過」棋子格。 */
const CASTLE_SQUARES = {
  K: ['e1', 'h1'],
  Q: ['e1', 'a1'],
  k: ['e8', 'h8'],
  q: ['e8', 'a8'],
};

/**
 * 把謎題用的 FEN（不含過路兵格）轉成共用規則的局面。
 * @param {string} fen
 * @returns {{board: Array, currentTurn: 'white'|'black', moves: Array, notation: string[], boardPositions: string[], lastMove: null}}
 * @throws {Error} FEN 格式不符
 */
export function fenToGame(fen) {
  if (typeof fen !== 'string' || !FEN_PATTERN.test(fen.trim())) throw new Error(`Invalid puzzle FEN: ${fen}`);
  const [placement, side, castling] = fen.trim().split(' ');
  const unmoved = new Set(castling === '-' ? [] : [...castling].flatMap((flag) => CASTLE_SQUARES[flag]));
  const board = [];
  placement.split('/').forEach((rankText, row) => {
    let col = 0;
    for (const char of rankText) {
      if (/\d/.test(char)) {
        for (let i = 0; i < Number(char); i += 1) {
          board.push({ position: indicesToPosition(row, col), piece: null });
          col += 1;
        }
      } else {
        const position = indicesToPosition(row, col);
        const type = TYPES[char.toLowerCase()];
        const color = char === char.toUpperCase() ? 'white' : 'black';
        const piece = type === 'king' || type === 'rook'
          ? { type, color, hasMoved: !unmoved.has(position) }
          : { type, color };
        board.push({ position, piece });
        col += 1;
      }
    }
    if (col !== 8) throw new Error(`Invalid puzzle FEN rank: ${rankText}`);
  });
  const currentTurn = side === 'w' ? 'white' : 'black';
  return {
    board,
    currentTurn,
    moves: [],
    notation: [],
    boardPositions: [positionKey(board, currentTurn)],
    lastMove: null,
  };
}
