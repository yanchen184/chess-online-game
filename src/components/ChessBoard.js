import React, { useEffect, useState } from 'react';
import {
  getPieceAtPosition,
  indicesToPosition,
  isInCheck,
  isPromotionMove,
  legalTargets,
} from '../utils/chess';
import '../styles/ChessBoard.css';

const PIECE_NAMES = { king: '王', queen: '后', rook: '城堡', bishop: '主教', knight: '騎士', pawn: '兵' };
const PROMOTION_TYPES = ['queen', 'rook', 'bishop', 'knight'];
/** 兩方都用實心字形，白子靠 CSS 填白加深色描邊；U+FE0E 讓手機不換成彩色 emoji。 */
const GLYPHS = { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' };
const glyphOf = (type) => `${GLYPHS[type]}\uFE0E`;
const COLOR_NAMES = { white: '白', black: '黑' };

const Piece = ({ piece }) => (
  <span
    className={`chess-piece piece-${piece.color}`}
    data-piece={`${piece.color}-${piece.type}`}
    aria-hidden="true"
  >
    {glyphOf(piece.type)}
  </span>
);

/**
 * 西洋棋棋盤：只負責顯示與點選，走子結果由父層決定。
 * @param {object} props
 * @param {Array} props.board 64 格局面
 * @param {'white'|'black'} props.currentTurn 輪到哪一方
 * @param {object|null} props.lastMove 上一步（過路兵判斷與起訖格高亮）
 * @param {'white'|'black'|null} props.playerColor 我方顏色；觀戰者為 null（白方在下）
 * @param {boolean} props.canPlay 現在能不能點選走子
 * @param {(move: {from: string, to: string, promotionPiece: string|null}) => void} props.onMove
 * @param {{from: string, to: string}|null} [props.pendingMove] 電腦即將走的步（預告高亮）
 */
const ChessBoard = ({ board, currentTurn, lastMove = null, playerColor, canPlay, onMove, pendingMove = null }) => {
  const [selected, setSelected] = useState(null);
  const [targets, setTargets] = useState([]);
  const [promotion, setPromotion] = useState(null);
  const flipped = playerColor === 'black';

  useEffect(() => {
    setSelected(null);
    setTargets([]);
    setPromotion(null);
  }, [currentTurn, canPlay]);

  const clearSelection = () => {
    setSelected(null);
    setTargets([]);
    setPromotion(null);
  };

  const select = (position) => {
    setSelected(position);
    setTargets(legalTargets(board, position, lastMove));
  };

  const submit = (from, to, promotionPiece = null) => {
    clearSelection();
    onMove({ from, to, promotionPiece });
  };

  const handleSquareClick = (position) => {
    if (!canPlay || promotion) return;
    const piece = getPieceAtPosition(board, position);
    if (selected && targets.includes(position)) {
      const mover = getPieceAtPosition(board, selected);
      if (isPromotionMove(selected, position, mover)) {
        setPromotion({ from: selected, to: position });
        return;
      }
      submit(selected, position);
      return;
    }
    if (piece && piece.color === playerColor) {
      select(position);
      return;
    }
    clearSelection();
  };

  const checkedColor = ['white', 'black'].find((color) => isInCheck(board, color));

  const squareClasses = (position, piece, light) => {
    const isTarget = targets.includes(position);
    return [
      'chess-square',
      light ? 'light' : 'dark',
      selected === position && 'selected',
      isTarget && !piece && 'valid-move',
      isTarget && piece && 'valid-capture',
      lastMove?.from === position && 'last-move-from',
      lastMove?.to === position && 'last-move-to',
      pendingMove?.from === position && 'pending-from',
      pendingMove?.to === position && 'pending-to',
      piece?.type === 'king' && piece.color === checkedColor && 'in-check',
      !canPlay && 'is-locked',
    ].filter(Boolean).join(' ');
  };

  const rows = Array.from({ length: 8 }, (_, row) => (
    <div key={row} className="row">
      {Array.from({ length: 8 }, (__, col) => {
        const actualRow = flipped ? 7 - row : row;
        const actualCol = flipped ? 7 - col : col;
        const position = indicesToPosition(actualRow, actualCol);
        const piece = getPieceAtPosition(board, position);
        const label = piece ? `${position} ${COLOR_NAMES[piece.color]}${PIECE_NAMES[piece.type]}` : position;
        return (
          <button
            type="button"
            key={position}
            className={squareClasses(position, piece, (row + col) % 2 === 0)}
            data-square={position}
            aria-label={label}
            onClick={() => handleSquareClick(position)}
          >
            {piece && <Piece piece={piece} />}
          </button>
        );
      })}
    </div>
  ));

  const files = Array.from({ length: 8 }, (_, i) => String.fromCharCode(97 + (flipped ? 7 - i : i)));
  const ranks = Array.from({ length: 8 }, (_, i) => String(flipped ? i + 1 : 8 - i));

  return (
    <div className="chess-board-container">
      <div className={`chess-board turn-${currentTurn}`} data-testid="chess-board">
        {rows}
        <div className="file-labels">{files.map((file) => <div key={file} className="file-label">{file}</div>)}</div>
        <div className="rank-labels">{ranks.map((rank) => <div key={rank} className="rank-label">{rank}</div>)}</div>
      </div>
      {promotion && (
        <div className="promotion-overlay">
          <div className="promotion-modal" role="dialog" aria-modal="true" aria-labelledby="promotion-title">
            <div className="promotion-title" id="promotion-title">選擇升變棋子</div>
            <div className="promotion-options">
              {PROMOTION_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className="promotion-option"
                  aria-label={PIECE_NAMES[type]}
                  onClick={() => submit(promotion.from, promotion.to, type)}
                >
                  <Piece piece={{ type, color: playerColor }} />
                </button>
              ))}
            </div>
            <button type="button" className="promotion-cancel" onClick={clearSelection}>取消</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChessBoard;
