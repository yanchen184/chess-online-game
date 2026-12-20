/**
 * 一步棋的完整結算：合法性、套用、記譜、局面歷史與終局判定。
 * 線上對局（伺服器）與對電腦（瀏覽器）共用，兩邊的結果因此一致。
 */
import { initialBoardSetup, getPieceAtPosition } from './board';
import { calculatePieceMoves } from './moves';
import { applyMove, checkGameOutcome } from './rules';
import { isInCheck, wouldMoveResultInCheck } from './rules/check';
import { normalizePositionHistory, positionKey } from './rules/draw';
import { PROMOTION_PIECES } from './rules/promotion';
import { toAlgebraic } from './notation';

export class IllegalMoveError extends Error {
  constructor(message) {
    super(message);
    this.name = 'IllegalMoveError';
  }
}

const SQUARE_PATTERN = /^[a-h][1-8]$/;

export const opposite = (color) => (color === 'white' ? 'black' : 'white');

/** @returns {string[]} from 上的棋子可以合法走到的格子 */
export const legalTargets = (board, from, lastMove) => {
  const piece = getPieceAtPosition(board, from);
  if (!piece) return [];
  return calculatePieceMoves(board, from, piece, lastMove)
    .filter((target) => !wouldMoveResultInCheck(board, from, target, piece.color, lastMove));
};

export const isLegalMove = (board, from, to, lastMove) => legalTargets(board, from, lastMove).includes(to);

/** 對局開始時的棋盤欄位。 */
export function initialPosition() {
  const board = initialBoardSetup();
  return {
    board,
    currentTurn: 'white',
    moves: [],
    notation: [],
    boardPositions: [positionKey(board, 'white')],
    lastMove: null,
  };
}

/**
 * @param {{board: Array, currentTurn: string, moves: Array, notation: string[], boardPositions: Array, lastMove: object|null}} position
 * @param {{from: string, to: string, promotionPiece?: string|null}} request
 * @param {object} [meta] 併進這步紀錄的欄位（例如 playerId、timestamp）
 * @returns {{board, currentTurn, lastMove, moves, notation, boardPositions, notationText: string,
 *   outcome: {winner: string, reason: string}|null}}
 * @throws {IllegalMoveError} 棋步格式錯、不是輪到的一方、或不合法
 */
export function playMove(position, { from, to, promotionPiece } = {}, meta = {}) {
  if (!SQUARE_PATTERN.test(from ?? '') || !SQUARE_PATTERN.test(to ?? '')) throw new IllegalMoveError('棋步格式錯誤');
  if (promotionPiece != null && !PROMOTION_PIECES.includes(promotionPiece)) throw new IllegalMoveError('升變棋子不合法');
  const piece = getPieceAtPosition(position.board, from);
  if (!piece || piece.color !== position.currentTurn || !isLegalMove(position.board, from, to, position.lastMove)) {
    throw new IllegalMoveError('不合法的棋步');
  }

  const { board, moveInfo } = applyMove(position.board, from, to, position.lastMove, promotionPiece || 'queen');
  const nextTurn = opposite(piece.color);
  const move = {
    ...moveInfo,
    piece: { type: piece.type, color: piece.color },
    isCheck: isInCheck(board, nextTurn),
    ...meta,
  };
  const moves = [...position.moves, move];
  const boardPositions = [...normalizePositionHistory(position.boardPositions), positionKey(board, nextTurn, move)];
  const outcome = checkGameOutcome(board, nextTurn, move, moves, boardPositions);
  const isCheckmate = outcome?.reason === 'Checkmate';
  const notationText = toAlgebraic(move, { isCheck: move.isCheck, isCheckmate }, position.board, position.lastMove);

  return {
    board,
    currentTurn: nextTurn,
    lastMove: { ...move, isCheckmate },
    moves,
    notation: [...position.notation, notationText],
    boardPositions,
    notationText,
    outcome,
  };
}
