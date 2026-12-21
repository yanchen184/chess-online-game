import React, { useEffect, useState } from 'react';
import {
  getPieceAtPosition, indicesToPosition, isInCheck, isPromotionMove, legalTargets,
} from '../../utils/chess';
import { t } from '../i18n';

const PROMOTION_TYPES = ['queen', 'rook', 'bishop', 'knight'];
const GLYPHS = { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' };
const glyphOf = (type) => `${GLYPHS[type]}\uFE0E`;

const Piece = ({ piece }) => (
  <span className={`cg-piece cg-piece-${piece.color}`} data-piece={`${piece.color}-${piece.type}`} aria-hidden="true">
    {glyphOf(piece.type)}
  </span>
);

const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };

/**
 * 棋盤：點選或鍵盤（方向鍵移動游標、Enter/空白鍵選子與落子）走棋。
 * @param {object} props
 * @param {Array} props.board
 * @param {object|null} props.lastMove
 * @param {'white'|'black'} props.playerColor 我方顏色（在下方）
 * @param {boolean} props.canPlay
 * @param {(move: {from: string, to: string, promotionPiece: string|null}) => void} props.onMove
 * @param {{from?: string, to?: string}|null} [props.hint] 提示高亮
 * @param {(position: string) => void} [props.onSelect] 選子時通知（教學用）
 * @param {boolean} [props.mated] 被將死的王格加上 mated
 */
const Board = ({ board, lastMove, playerColor, canPlay, onMove, hint = null, onSelect, mated = false }) => {
  const [selected, setSelected] = useState(null);
  const [targets, setTargets] = useState([]);
  const [promotion, setPromotion] = useState(null);
  const [cursor, setCursor] = useState(null);
  const flipped = playerColor === 'black';

  useEffect(() => {
    setSelected(null);
    setTargets([]);
    setPromotion(null);
  }, [board, canPlay]);

  const clearSelection = () => {
    setSelected(null);
    setTargets([]);
    setPromotion(null);
  };

  const submit = (from, to, promotionPiece = null) => {
    clearSelection();
    onMove({ from, to, promotionPiece });
  };

  const activate = (position) => {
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
      setSelected(position);
      setTargets(legalTargets(board, position, lastMove));
      onSelect?.(position);
      return;
    }
    clearSelection();
  };

  const toScreen = (position) => {
    const col = position.charCodeAt(0) - 97;
    const row = 8 - Number(position[1]);
    return flipped ? [7 - row, 7 - col] : [row, col];
  };
  const fromScreen = (row, col) => (flipped ? indicesToPosition(7 - row, 7 - col) : indicesToPosition(row, col));

  const handleKeyDown = (event) => {
    if (promotion) {
      if (event.key === 'Escape') clearSelection();
      return;
    }
    const step = ARROWS[event.key];
    if (step) {
      event.preventDefault();
      const [row, col] = cursor ? toScreen(cursor) : [7, 4];
      const next = fromScreen(Math.min(7, Math.max(0, row + step[0])), Math.min(7, Math.max(0, col + step[1])));
      setCursor(cursor ? next : fromScreen(row, col));
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && cursor) {
      event.preventDefault();
      activate(cursor);
    }
  };

  const checkedColor = ['white', 'black'].find((color) => isInCheck(board, color));

  const rows = Array.from({ length: 8 }, (_, row) => Array.from({ length: 8 }, (__, col) => {
    const position = fromScreen(row, col);
    const piece = getPieceAtPosition(board, position);
    const isTarget = targets.includes(position);
    const classes = [
      'cg-square',
      (row + col) % 2 === 0 ? 'light' : 'dark',
      selected === position && 'selected',
      isTarget && (piece ? 'capture' : 'target'),
      (lastMove?.from === position || lastMove?.to === position) && 'last',
      (hint?.from === position || hint?.to === position) && 'hinted',
      cursor === position && 'cursor',
      piece?.type === 'king' && piece.color === checkedColor && 'checked',
      mated && piece?.type === 'king' && piece.color === checkedColor && 'mated',
    ].filter(Boolean).join(' ');
    const label = piece ? `${position} ${t(piece.color)} ${t(`piece_${piece.type}`)}` : position;
    return (
      <button
        type="button"
        key={position}
        className={classes}
        data-square={position}
        aria-label={label}
        tabIndex={-1}
        onClick={() => {
          setCursor(null);
          activate(position);
        }}
      >
        {piece && <Piece piece={piece} />}
        {col === 0 && <span className="cg-coord cg-rank">{position[1]}</span>}
        {row === 7 && <span className="cg-coord cg-file">{position[0]}</span>}
      </button>
    );
  }));

  return (
    <div className="cg-board-wrap">
      <div
        className={`cg-board ${canPlay ? '' : 'locked'}`}
        data-testid="cg-board"
        tabIndex={0}
        role="grid"
        aria-label="board"
        onKeyDown={handleKeyDown}
      >
        {rows}
      </div>
      {promotion && (
        <div className="cg-promotion" role="dialog" aria-modal="true" aria-label={t('choosePromotion')}>
          <div className="cg-promotion-title">{t('choosePromotion')}</div>
          <div className="cg-promotion-options">
            {PROMOTION_TYPES.map((type) => (
              <button key={type} type="button" className="cg-btn cg-promotion-option" aria-label={t(`piece_${type}`)} onClick={() => submit(promotion.from, promotion.to, type)}>
                <Piece piece={{ type, color: playerColor }} />
              </button>
            ))}
          </div>
          <button type="button" className="cg-btn ghost" onClick={clearSelection}>{t('cancel')}</button>
        </div>
      )}
    </div>
  );
};

export default Board;
