import { fromGame, inCheck, legalMoves, makeMove, toRequest, unmakeMove } from '../../engine/position';

/** 先試將軍的步，找殺棋時剪枝最快。 */
function checksFirst(pos, moves) {
  const checks = [];
  const quiet = [];
  moves.forEach((move) => {
    const undo = makeMove(pos, move);
    (inCheck(pos, pos.side) ? checks : quiet).push(move);
    unmakeMove(pos, move, undo);
  });
  return [...checks, ...quiet];
}

/**
 * 輪到走的一方能否在 n 步內強制將死。
 * @param {object} pos fromGame 局面（搜尋時會暫時改動，回傳前還原）
 * @param {number} n
 */
export function attackerMates(pos, n) {
  if (n <= 0) return false;
  for (const move of checksFirst(pos, legalMoves(pos))) {
    const undo = makeMove(pos, move);
    const lost = defenderLost(pos, n);
    unmakeMove(pos, move, undo);
    if (lost) return true;
  }
  return false;
}

/** 攻方剛走完、還剩 n - 1 步：守方是否無論怎麼應都被將死。 */
export function defenderLost(pos, n) {
  if (n <= 1) return inCheck(pos, pos.side) && legalMoves(pos).length === 0;
  const replies = legalMoves(pos);
  if (replies.length === 0) return inCheck(pos, pos.side);
  for (const reply of replies) {
    const undo = makeMove(pos, reply);
    const mates = attackerMates(pos, n - 1);
    unmakeMove(pos, reply, undo);
    if (!mates) return false;
  }
  return true;
}

/** 輪到走的一方最短幾步殺（max 內找不到回傳 null）。 */
export function mateDistance(pos, max) {
  for (let n = 1; n <= max; n += 1) if (attackerMates(pos, n)) return n;
  return null;
}

/** 所有能在 n 步內殺的第一步。 */
export function matingFirstMoves(pos, n) {
  return legalMoves(pos).filter((move) => {
    const undo = makeMove(pos, move);
    const lost = defenderLost(pos, n);
    unmakeMove(pos, move, undo);
    return lost;
  });
}

/** 守方挑讓攻方最晚才殺的應著；能逃出 max 步的應著最優先。 */
export function longestDefence(pos, max) {
  let best = null;
  let bestDistance = -1;
  for (const reply of legalMoves(pos)) {
    const undo = makeMove(pos, reply);
    const distance = mateDistance(pos, max) ?? max + 1;
    unmakeMove(pos, reply, undo);
    if (distance > bestDistance) {
      best = reply;
      bestDistance = distance;
    }
  }
  return best;
}

const sameRequest = (move, request) => {
  const engine = toRequest(move);
  if (engine.from !== request.from || engine.to !== request.to) return false;
  return !engine.promotionPiece || engine.promotionPiece === (request.promotionPiece ?? 'queen');
};

const positionOf = (game) => fromGame(game.board, game.currentTurn, game.lastMove);

/**
 * 玩家這步之後，是否仍能在 movesLeft 步（含這步）內強制將死。
 * @param {object} game 共用規則局面
 * @param {{from: string, to: string, promotionPiece?: string|null}} request
 * @param {number} movesLeft
 */
export function keepsForcedMate(game, request, movesLeft) {
  const pos = positionOf(game);
  const move = legalMoves(pos).find((candidate) => sameRequest(candidate, request));
  if (!move) return false;
  makeMove(pos, move);
  return defenderLost(pos, movesLeft);
}

/**
 * 守方最頑強的應著（攻方還剩 movesLeft 步）。
 * @returns {{from: string, to: string, promotionPiece: string|null}|null}
 */
export function defenderReply(game, movesLeft) {
  const reply = longestDefence(positionOf(game), movesLeft);
  return reply ? toRequest(reply) : null;
}

/** 提示用：在 movesLeft 步內能殺的其中一步。 */
export function hintMove(game, movesLeft) {
  const [move] = matingFirstMoves(positionOf(game), movesLeft);
  return move ? toRequest(move) : null;
}
