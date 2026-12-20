/**
 * 電腦對手的搜尋：負極大值 alpha-beta、吃子靜態搜尋、MVV-LVA 排序；評估是子力加位置表。
 */
import {
  BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK,
  fromGame, generateMoves, inCheck, legalMoves, makeMove, onBoard, positionKeyOf, toRequest, unmakeMove,
} from './position';

const VALUE = [0, 100, 320, 330, 500, 900, 0];
const MATE = 100000;
const QUIESCE_LIMIT = 8;

// 位置表（白方視角，第 8 排在前），出自 Tomasz Michniewski 的 Simplified Evaluation Function。
const PST = {
  [PAWN]: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0,
  ],
  [KNIGHT]: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  [BISHOP]: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  [ROOK]: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
  ],
  [QUEEN]: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  [KING]: [
    -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
  ],
};
const KING_ENDGAME = [
  -50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50,
];

const tableIndex = (sq, white) => (white ? (7 - (sq >> 4)) * 8 + (sq & 7) : (sq >> 4) * 8 + (sq & 7));
const centerDistance = (sq) => Math.max(3 - (sq >> 4), (sq >> 4) - 4, 0) + Math.max(3 - (sq & 7), (sq & 7) - 4, 0);
const kingDistance = (a, b) => Math.max(Math.abs((a >> 4) - (b >> 4)), Math.abs((a & 7) - (b & 7)));

/** 輪到的一方視角的分數。殘局時王走向中央；對方只剩王時把它趕到邊角、讓己方王靠近，才收得了將死。 */
export function evaluate(pos) {
  let score = 0;
  let heavy = 0;
  const material = [0, 0];
  const pieces = [0, 0];
  for (let sq = 0; sq < 128; sq += 1) {
    if (!onBoard(sq)) {
      sq += 7;
      continue;
    }
    const code = pos.sq[sq];
    if (code === 0) continue;
    const type = Math.abs(code);
    const white = code > 0;
    if (type !== KING) {
      material[white ? 0 : 1] += VALUE[type];
      pieces[white ? 0 : 1] += 1;
      if (type !== PAWN) heavy += VALUE[type];
      score += (white ? 1 : -1) * (VALUE[type] + PST[type][tableIndex(sq, white)]);
    }
  }
  const endgame = heavy <= 1300;
  pos.kings.forEach((sq, index) => {
    const white = index === 0;
    const table = endgame ? KING_ENDGAME : PST[KING];
    score += (white ? 1 : -1) * table[tableIndex(sq, white)];
  });
  for (const [strong, weak] of [[0, 1], [1, 0]]) {
    if (pieces[weak] === 0 && material[strong] >= VALUE[ROOK]) {
      const mopUp = 10 * centerDistance(pos.kings[weak]) + 4 * (14 - kingDistance(pos.kings[0], pos.kings[1]));
      score += (strong === 0 ? 1 : -1) * mopUp;
    }
  }
  return score * pos.side;
}

const orderKey = (move) => {
  let key = 0;
  if (move.captured) key += 10 * VALUE[Math.abs(move.captured)] + 1000;
  if (move.promo) key += VALUE[move.promo] + 900;
  return key;
};

const ordered = (moves) => moves.sort((a, b) => orderKey(b) - orderKey(a));

function quiesce(pos, alpha, beta, depth, stats) {
  stats.nodes += 1;
  const standPat = evaluate(pos);
  if (standPat >= beta || depth >= QUIESCE_LIMIT) return standPat;
  let best = Math.max(alpha, standPat);
  for (const move of ordered(generateMoves(pos, true))) {
    const side = pos.side;
    const undo = makeMove(pos, move);
    if (!inCheck(pos, side)) {
      const score = -quiesce(pos, -beta, -best, depth + 1, stats);
      if (score > best) best = score;
    }
    unmakeMove(pos, move, undo);
    if (best >= beta) break;
  }
  return best;
}

function negamax(pos, depth, alpha, beta, ply, options, stats) {
  if (depth <= 0) return options.quiesce ? quiesce(pos, alpha, beta, 0, stats) : evaluate(pos);
  stats.nodes += 1;
  const side = pos.side;
  let best = -Infinity;
  let legal = 0;
  for (const move of ordered(generateMoves(pos))) {
    const undo = makeMove(pos, move);
    if (!inCheck(pos, side)) {
      legal += 1;
      const score = -negamax(pos, depth - 1, -beta, -Math.max(alpha, best), ply + 1, options, stats);
      if (score > best) best = score;
    }
    unmakeMove(pos, move, undo);
    if (best >= beta) return best;
  }
  if (legal === 0) return inCheck(pos, side) ? -MATE + ply : 0;
  return best;
}

/**
 * 每個根節點合法步的分數（完整視窗，雜訊才有意義）。走到已出現兩次的局面算和棋 0 分。
 * @param {object} pos fromGame 的局面
 * @param {{depth: number, quiesce: boolean}} options
 * @param {string[]} history 至今的局面鍵（positionKey 格式）
 * @returns {{scored: Array<{move: object, score: number}>, nodes: number}}
 */
export function scoreRootMoves(pos, options, history = []) {
  const stats = { nodes: 0 };
  const seen = new Map();
  history.forEach((key) => seen.set(key, (seen.get(key) || 0) + 1));
  const scored = ordered(legalMoves(pos)).map((move) => {
    const undo = makeMove(pos, move);
    const repeats = (seen.get(positionKeyOf(pos)) || 0) >= 2;
    const score = repeats ? 0 : -negamax(pos, options.depth - 1, -Infinity, Infinity, 1, options, stats);
    unmakeMove(pos, move, undo);
    return { move, score };
  });
  return { scored, nodes: stats.nodes };
}

/**
 * 電腦選一步。
 * @param {{board: Array, currentTurn: string, lastMove: object|null, boardPositions?: string[]}} game
 * @param {{depth: number, quiesce: boolean, noise: number, blunderRate: number}} level
 * @param {() => number} random [0,1) 亂數
 * @returns {{from: string, to: string, promotionPiece: string|null}|null} 沒有合法步時回傳 null
 */
export function chooseMove(game, level, random = Math.random) {
  const pos = fromGame(game.board, game.currentTurn, game.lastMove);
  const { scored } = scoreRootMoves(pos, level, game.boardPositions ?? []);
  if (scored.length === 0) return null;
  if (random() < level.blunderRate) return toRequest(scored[Math.floor(random() * scored.length)].move);
  const noisy = scored.map(({ move, score }) => ({ move, score: score + (random() * 2 - 1) * level.noise }));
  const best = noisy.reduce((top, entry) => (entry.score > top.score ? entry : top));
  return toRequest(best.move);
}
