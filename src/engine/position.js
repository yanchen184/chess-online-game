/**
 * 電腦對手用的快速棋盤：0x88 陣列、走子產生、走一步與還原。
 * 棋子用整數：白正黑負，1 兵 2 馬 3 象 4 車 5 后 6 王。格子 = 列(0–7，第 1 排為 0) * 16 + 行(0–7)。
 * 只給搜尋用；實際落子一律交給 src/utils/chess 的規則再驗一次。
 */
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

const TYPE_CODE = { pawn: PAWN, knight: KNIGHT, bishop: BISHOP, rook: ROOK, queen: QUEEN, king: KING };
export const TYPE_NAME = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const LETTER = ['', 'p', 'n', 'b', 'r', 'q', 'k'];

const KNIGHT_STEPS = [33, 31, 18, 14, -33, -31, -18, -14];
const KING_STEPS = [1, -1, 16, -16, 17, 15, -17, -15];
const BISHOP_STEPS = [17, 15, -17, -15];
const ROOK_STEPS = [1, -1, 16, -16];

const WK = 1;
const WQ = 2;
const BK = 4;
const BQ = 8;

export const onBoard = (sq) => (sq & 0x88) === 0;
export const squareOf = (name) => (name.charCodeAt(1) - 49) * 16 + (name.charCodeAt(0) - 97);
export const nameOf = (sq) => String.fromCharCode(97 + (sq & 7)) + String.fromCharCode(49 + (sq >> 4));

const unmoved = (board, name, type, color) => {
  const piece = board.find((cell) => cell.position === name)?.piece;
  return Boolean(piece && piece.type === type && piece.color === color && !piece.hasMoved);
};

/**
 * 從共用規則的棋盤建出引擎局面。
 * @param {Array<{position: string, piece: object|null}>} board
 * @param {'white'|'black'} turn
 * @param {{from: string, to: string}|null} lastMove
 */
export function fromGame(board, turn, lastMove) {
  const sq = new Int8Array(128);
  const kings = [-1, -1];
  board.forEach(({ position, piece }) => {
    if (!piece) return;
    const s = squareOf(position);
    const code = TYPE_CODE[piece.type] * (piece.color === 'white' ? 1 : -1);
    sq[s] = code;
    if (piece.type === 'king') kings[piece.color === 'white' ? 0 : 1] = s;
  });
  let castle = 0;
  if (unmoved(board, 'e1', 'king', 'white')) {
    if (unmoved(board, 'h1', 'rook', 'white')) castle |= WK;
    if (unmoved(board, 'a1', 'rook', 'white')) castle |= WQ;
  }
  if (unmoved(board, 'e8', 'king', 'black')) {
    if (unmoved(board, 'h8', 'rook', 'black')) castle |= BK;
    if (unmoved(board, 'a8', 'rook', 'black')) castle |= BQ;
  }
  let ep = -1;
  if (lastMove) {
    const from = squareOf(lastMove.from);
    const to = squareOf(lastMove.to);
    if (Math.abs(sq[to]) === PAWN && Math.abs(to - from) === 32) ep = (from + to) / 2;
  }
  return { sq, side: turn === 'white' ? 1 : -1, castle, ep, kings };
}

/** bySide（1 白 / -1 黑）是否攻擊 target 格。 */
export function isAttacked(pos, target, bySide) {
  const { sq } = pos;
  const pawnFrom = bySide === 1 ? [target - 15, target - 17] : [target + 15, target + 17];
  for (const s of pawnFrom) if (onBoard(s) && sq[s] === PAWN * bySide) return true;
  for (const step of KNIGHT_STEPS) {
    const s = target + step;
    if (onBoard(s) && sq[s] === KNIGHT * bySide) return true;
  }
  for (const step of KING_STEPS) {
    const s = target + step;
    if (onBoard(s) && sq[s] === KING * bySide) return true;
  }
  for (const step of BISHOP_STEPS) {
    for (let s = target + step; onBoard(s); s += step) {
      if (sq[s] === 0) continue;
      if (sq[s] === BISHOP * bySide || sq[s] === QUEEN * bySide) return true;
      break;
    }
  }
  for (const step of ROOK_STEPS) {
    for (let s = target + step; onBoard(s); s += step) {
      if (sq[s] === 0) continue;
      if (sq[s] === ROOK * bySide || sq[s] === QUEEN * bySide) return true;
      break;
    }
  }
  return false;
}

export const inCheck = (pos, side) => isAttacked(pos, pos.kings[side === 1 ? 0 : 1], -side);

const pushPawnMoves = (moves, from, to, captured, side, promoteRank) => {
  if (to >> 4 === promoteRank) {
    for (const promo of [QUEEN, KNIGHT, ROOK, BISHOP]) moves.push({ from, to, captured, promo, flag: 0 });
  } else {
    moves.push({ from, to, captured, promo: 0, flag: 0 });
  }
};

function pawnMoves(pos, from, moves, capturesOnly) {
  const { sq, side, ep } = pos;
  const dir = side === 1 ? 16 : -16;
  const startRank = side === 1 ? 1 : 6;
  const promoteRank = side === 1 ? 7 : 0;
  const one = from + dir;
  if (onBoard(one) && sq[one] === 0 && (!capturesOnly || one >> 4 === promoteRank)) {
    pushPawnMoves(moves, from, one, 0, side, promoteRank);
    const two = one + dir;
    if (!capturesOnly && from >> 4 === startRank && sq[two] === 0) moves.push({ from, to: two, captured: 0, promo: 0, flag: 0 });
  }
  for (const to of [one - 1, one + 1]) {
    if (!onBoard(to)) continue;
    if (sq[to] * side < 0) pushPawnMoves(moves, from, to, sq[to], side, promoteRank);
    else if (to === ep) moves.push({ from, to, captured: -PAWN * side, promo: 0, flag: 1 });
  }
}

function stepMoves(pos, from, steps, slide, moves, capturesOnly) {
  const { sq, side } = pos;
  for (const step of steps) {
    for (let to = from + step; onBoard(to); to += step) {
      const target = sq[to];
      if (target * side > 0) break;
      if (target !== 0) {
        moves.push({ from, to, captured: target, promo: 0, flag: 0 });
        break;
      }
      if (!capturesOnly) moves.push({ from, to, captured: 0, promo: 0, flag: 0 });
      if (!slide) break;
    }
  }
}

function castleMoves(pos, moves) {
  const { sq, side, castle } = pos;
  const base = side === 1 ? 0 : 112;
  const [kingSide, queenSide] = side === 1 ? [WK, WQ] : [BK, BQ];
  if (!(castle & (kingSide | queenSide)) || inCheck(pos, side)) return;
  if (castle & kingSide && sq[base + 5] === 0 && sq[base + 6] === 0
    && !isAttacked(pos, base + 5, -side) && !isAttacked(pos, base + 6, -side)) {
    moves.push({ from: base + 4, to: base + 6, captured: 0, promo: 0, flag: 2 });
  }
  if (castle & queenSide && sq[base + 3] === 0 && sq[base + 2] === 0 && sq[base + 1] === 0
    && !isAttacked(pos, base + 3, -side) && !isAttacked(pos, base + 2, -side)) {
    moves.push({ from: base + 4, to: base + 2, captured: 0, promo: 0, flag: 2 });
  }
}

/** 偽合法步（可能讓自己被將）；capturesOnly 只產生吃子與升變。 */
export function generateMoves(pos, capturesOnly = false) {
  const moves = [];
  const { sq, side } = pos;
  for (let from = 0; from < 128; from += 1) {
    if (!onBoard(from)) {
      from += 7;
      continue;
    }
    const piece = sq[from] * side;
    if (piece <= 0) continue;
    if (piece === PAWN) pawnMoves(pos, from, moves, capturesOnly);
    else if (piece === KNIGHT) stepMoves(pos, from, KNIGHT_STEPS, false, moves, capturesOnly);
    else if (piece === BISHOP) stepMoves(pos, from, BISHOP_STEPS, true, moves, capturesOnly);
    else if (piece === ROOK) stepMoves(pos, from, ROOK_STEPS, true, moves, capturesOnly);
    else if (piece === QUEEN) stepMoves(pos, from, KING_STEPS, true, moves, capturesOnly);
    else if (piece === KING) {
      stepMoves(pos, from, KING_STEPS, false, moves, capturesOnly);
      if (!capturesOnly) castleMoves(pos, moves);
    }
  }
  return moves;
}

const CASTLE_MASK = new Uint8Array(128).fill(15);
CASTLE_MASK[0] = 15 & ~WQ;
CASTLE_MASK[7] = 15 & ~WK;
CASTLE_MASK[4] = 15 & ~(WK | WQ);
CASTLE_MASK[112] = 15 & ~BQ;
CASTLE_MASK[119] = 15 & ~BK;
CASTLE_MASK[116] = 15 & ~(BK | BQ);

/** 走一步（直接改 pos），回傳還原用的資料。 */
export function makeMove(pos, move) {
  const { sq } = pos;
  const { from, to, promo, flag } = move;
  const piece = sq[from];
  const undo = { castle: pos.castle, ep: pos.ep, kings: [pos.kings[0], pos.kings[1]], piece, target: sq[to] };
  sq[to] = promo ? promo * pos.side : piece;
  sq[from] = 0;
  if (flag === 1) sq[to - (pos.side === 1 ? 16 : -16)] = 0;
  if (flag === 2) {
    const [rookFrom, rookTo] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
    sq[rookTo] = sq[rookFrom];
    sq[rookFrom] = 0;
  }
  if (Math.abs(piece) === KING) pos.kings[pos.side === 1 ? 0 : 1] = to;
  pos.castle &= CASTLE_MASK[from] & CASTLE_MASK[to];
  pos.ep = Math.abs(piece) === PAWN && Math.abs(to - from) === 32 ? (from + to) / 2 : -1;
  pos.side = -pos.side;
  return undo;
}

export function unmakeMove(pos, move, undo) {
  const { sq } = pos;
  const { from, to, flag } = move;
  pos.side = -pos.side;
  sq[from] = undo.piece;
  sq[to] = undo.target;
  if (flag === 1) sq[to - (pos.side === 1 ? 16 : -16)] = -PAWN * pos.side;
  if (flag === 2) {
    const [rookFrom, rookTo] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
    sq[rookFrom] = sq[rookTo];
    sq[rookTo] = 0;
  }
  pos.castle = undo.castle;
  pos.ep = undo.ep;
  pos.kings = undo.kings;
}

/** 合法步。 */
export function legalMoves(pos) {
  const side = pos.side;
  return generateMoves(pos).filter((move) => {
    const undo = makeMove(pos, move);
    const legal = !inCheck(pos, side);
    unmakeMove(pos, move, undo);
    return legal;
  });
}

/** 與 src/utils/chess 的 positionKey 相同格式，用來判斷三次重複。 */
export function positionKeyOf(pos) {
  let placement = '';
  for (let rank = 7; rank >= 0; rank -= 1) {
    for (let file = 0; file < 8; file += 1) {
      const code = pos.sq[rank * 16 + file];
      const letter = LETTER[Math.abs(code)] || '.';
      placement += code > 0 ? letter.toUpperCase() : letter;
    }
  }
  const castle = ['K', 'Q', 'k', 'q'].filter((_, index) => pos.castle & (1 << index)).join('') || '-';
  const epCapturable = pos.ep >= 0 && legalMoves(pos).some((move) => move.flag === 1);
  return [placement, pos.side === 1 ? 'white' : 'black', castle, epCapturable ? nameOf(pos.ep) : '-'].join(' ');
}

/** 轉成共用規則的棋步格式。 */
export const toRequest = (move) => ({
  from: nameOf(move.from),
  to: nameOf(move.to),
  promotionPiece: move.promo ? TYPE_NAME[move.promo] : null,
});
