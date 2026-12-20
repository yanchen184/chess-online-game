/**
 * 對局規則：建局、加入、走棋、投降、和棋、1A2B 猜數字、聊天。
 * 全部是純函式，輸入目前的對局與已驗證的玩家，回傳新的對局與要寫進聊天的系統訊息；不合法時丟 GameError。
 */
import {
  clockAfterMove,
  createClock,
  IllegalMoveError,
  initialPosition,
  isFlagged,
  playMove,
  startClock,
  stopClock,
  TIME_CONTROL_IDS,
  timeoutOutcome,
} from '../../src/utils/chess/index.js';

export const GAME_TYPES = ['chess', '1a2b'];
export const MAX_GUESSES = 10;
export const MAX_MESSAGE_LENGTH = 300;
const PLAYER_CODE_PATTERN = /^[A-Za-z0-9-]{1,64}$/;

export class GameError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'GameError';
    this.status = status;
  }
}

const seat = (player) => ({ uid: player.uid, displayName: player.displayName });

/** 受邀者還沒加入、也讀不到大廳顯示名稱時，畫面上用的名稱。 */
export const OPPONENT_NAME = '對手';

/**
 * player 是驗證過的 { uid, displayName }；invitedUid 是對手的玩家代碼（大廳帳號 id）；
 * invitedName 是對手登入過時記下的大廳顯示名稱，沒有就用 OPPONENT_NAME。
 */
export function createGame({ id, gameType, invitedUid, invitedName, player, now, timeControl = 'none' }) {
  if (!GAME_TYPES.includes(gameType)) throw new GameError(400, '不支援的遊戲類型');
  if (!TIME_CONTROL_IDS.includes(timeControl)) throw new GameError(400, '不支援的棋鐘設定');
  const invited = typeof invitedUid === 'string' ? invitedUid.trim() : '';
  if (!PLAYER_CODE_PATTERN.test(invited)) throw new GameError(400, '請輸入有效的對手玩家代碼');
  if (invited === player.uid) throw new GameError(400, '不能邀請自己');

  const opponentName = invitedName || OPPONENT_NAME;
  const base = {
    id,
    gameType,
    invitedUid: invited,
    player1: seat(player),
    player2: { uid: null, displayName: opponentName },
    status: 'waiting',
    winner: null,
    winReason: null,
    createdAt: now,
    updatedAt: now,
  };
  if (gameType === '1a2b') {
    return { ...base, currentTurn: 'player2', guesses: [], maxGuesses: MAX_GUESSES, remainingGuesses: MAX_GUESSES, secretNumber: null };
  }
  return {
    ...base,
    white: player.displayName,
    black: opponentName,
    whitePlayer: seat(player),
    blackPlayer: { uid: null, displayName: opponentName },
    ...initialPosition(),
    drawOfferBy: null,
    timeControl,
    clock: createClock(timeControl),
  };
}

export const isParticipant = (game, uid) => game.player1.uid === uid || game.player2.uid === uid;

/** 玩家可以看到的對局：1A2B 的答案只在終局後公開。 */
export function gameView(stored) {
  const game = withoutCodeName(stored);
  if (game.gameType !== '1a2b' || game.status === 'completed') return game;
  const { secretNumber, ...rest } = game;
  return { ...rest, secretNumber: null };
}

/** 舊版建局把「玩家 <代碼前 8 碼>」存成受邀者名稱，等待中的對局輸出前換成 OPPONENT_NAME。 */
function withoutCodeName(game) {
  const codeName = `玩家 ${(game.invitedUid ?? '').slice(0, 8)}`;
  if (game.player2?.uid !== null || game.player2.displayName !== codeName) return game;
  const placeholder = { uid: null, displayName: OPPONENT_NAME };
  if (game.gameType !== 'chess') return { ...game, player2: placeholder };
  return { ...game, player2: placeholder, blackPlayer: placeholder, black: OPPONENT_NAME };
}

export function joinGame(game, player, now) {
  if (game.status !== 'waiting') throw new GameError(409, '這局已開始或已結束');
  if (game.player1.uid === player.uid) throw new GameError(409, '不能加入自己建立的對局');
  if (game.invitedUid !== player.uid) throw new GameError(403, '你不是這局的受邀玩家');
  const joined = seat(player);
  const next = { ...game, status: 'active', player2: joined, updatedAt: now };
  if (game.gameType === 'chess') {
    return { game: { ...next, blackPlayer: joined, black: player.displayName, clock: startClock(game.clock ?? null, now) }, events: [] };
  }
  return { game: next, events: [] };
}

const colorOf = (game, uid) => {
  if (game.whitePlayer.uid === uid) return 'white';
  if (game.blackPlayer.uid === uid) return 'black';
  return null;
};

const nameOf = (game, color) => (color === 'white' ? game.white : game.black);

function requireActiveChess(game, uid) {
  if (game.gameType !== 'chess') throw new GameError(400, '這不是西洋棋對局');
  if (game.status !== 'active') throw new GameError(409, '對局不在進行中');
  const color = colorOf(game, uid);
  if (!color) throw new GameError(403, '你不是這局的玩家');
  return color;
}

const resultText = (game, winner) => (winner === 'draw' ? '和棋' : `${nameOf(game, winner)} 獲勝`);

/** 輪到的一方時間用完：結束對局。 */
function finishOnTime(game, now) {
  const flagged = game.currentTurn;
  const { winner, reason } = timeoutOutcome(game.board, flagged);
  return {
    game: {
      ...game,
      status: 'completed',
      winner,
      winReason: reason,
      drawOfferBy: null,
      clock: { ...game.clock, [flagged]: 0, turnStartedAt: null },
      updatedAt: now,
    },
    events: [{ type: 'game-result', result: resultText(game, winner), reason }],
  };
}

/** 棋盤、記譜與勝負都依存檔局面重算，不採用用戶端的結果。走棋時已超時就改判超時。 */
export function makeMove(game, uid, request = {}, now) {
  const color = requireActiveChess(game, uid);
  if (color !== game.currentTurn) throw new GameError(409, '還沒輪到你');
  if (isFlagged(game.clock ?? null, game.currentTurn, now)) return finishOnTime(game, now);

  let result;
  try {
    result = playMove(game, request, { playerId: uid, timestamp: new Date(now).toISOString() });
  } catch (error) {
    if (error instanceof IllegalMoveError) throw new GameError(400, error.message);
    throw error;
  }
  const { notationText, outcome, ...position } = result;
  const movedClock = clockAfterMove(game.clock ?? null, color, now);
  const next = {
    ...game,
    ...position,
    clock: outcome ? stopClock(movedClock, position.currentTurn, now) : movedClock,
    drawOfferBy: null,
    updatedAt: now,
    ...(outcome ? { status: 'completed', winner: outcome.winner, winReason: outcome.reason } : {}),
  };
  const events = [{ type: 'move', player: nameOf(game, color), move: notationText }];
  if (outcome) events.push({ type: 'game-result', result: resultText(game, outcome.winner), reason: outcome.reason });
  return { game: next, events };
}

/** 任一方宣告輪到的一方超時；伺服器用自己的時間確認後才判。 */
export function claimTimeout(game, uid, now) {
  requireActiveChess(game, uid);
  if (!isFlagged(game.clock ?? null, game.currentTurn, now)) throw new GameError(409, '時間還沒用完');
  return finishOnTime(game, now);
}

/** 對局結束時停表，畫面停在終局那一刻的剩餘時間。 */
const stopped = (game, now) => ({ clock: stopClock(game.clock ?? null, game.currentTurn, now) });

export function resign(game, uid, now) {
  const color = requireActiveChess(game, uid);
  const winner = color === 'white' ? 'black' : 'white';
  return {
    game: { ...game, ...stopped(game, now), status: 'completed', winner, winReason: 'Resignation', drawOfferBy: null, updatedAt: now },
    events: [
      { type: 'resignation', player: nameOf(game, color) },
      { type: 'game-result', result: resultText(game, winner), reason: 'Resignation' },
    ],
  };
}

/** action：offer 提和、accept 接受對手的提和、decline 拒絕對手的提和。 */
export function draw(game, uid, action, now) {
  const color = requireActiveChess(game, uid);
  const player = nameOf(game, color);
  const opponentOffered = game.drawOfferBy && game.drawOfferBy !== color;
  if (action === 'offer') {
    if (game.drawOfferBy === color) throw new GameError(409, '你已提出和棋');
    if (opponentOffered) throw new GameError(409, '對手已提出和棋，請接受或拒絕');
    return { game: { ...game, drawOfferBy: color, updatedAt: now }, events: [{ type: 'draw-offer', player }] };
  }
  if (!opponentOffered) throw new GameError(409, '對手沒有提出和棋');
  if (action === 'accept') {
    return {
      game: { ...game, ...stopped(game, now), status: 'completed', winner: 'draw', winReason: 'Agreement', drawOfferBy: null, updatedAt: now },
      events: [{ type: 'draw-accepted', player }, { type: 'game-result', result: '和棋', reason: 'Agreement' }],
    };
  }
  if (action === 'decline') {
    return { game: { ...game, drawOfferBy: null, updatedAt: now }, events: [{ type: 'draw-declined', player }] };
  }
  throw new GameError(400, '不支援的和棋動作');
}

export const isValidNumber = (value) => typeof value === 'string' && /^\d{4}$/.test(value) && new Set(value).size === 4;

/** 四個不同數字，首位不是 0。randomInt(min, max) 回傳 [min, max) 的整數。 */
export function generateSecret(randomInt) {
  const digits = [];
  while (digits.length < 4) {
    const digit = String(randomInt(digits.length === 0 ? 1 : 0, 10));
    if (!digits.includes(digit)) digits.push(digit);
  }
  return digits.join('');
}

export const scoreGuess = (secret, guess) =>
  [...guess].reduce(
    (score, digit, index) => {
      if (secret[index] === digit) return { ...score, a: score.a + 1 };
      if (secret.includes(digit)) return { ...score, b: score.b + 1 };
      return score;
    },
    { a: 0, b: 0 },
  );

export function guessNumber(game, uid, guess, { now, randomInt }) {
  if (game.gameType !== '1a2b') throw new GameError(400, '這不是 1A2B 對局');
  if (game.status !== 'active') throw new GameError(409, '對局不在進行中');
  const role = game.player1.uid === uid ? 'player1' : game.player2.uid === uid ? 'player2' : null;
  if (!role) throw new GameError(403, '你不是這局的玩家');
  if (role !== game.currentTurn) throw new GameError(409, '還沒輪到你');
  if (!isValidNumber(guess)) throw new GameError(400, '請輸入 4 個不同的數字');

  const secret = isValidNumber(game.secretNumber) ? game.secretNumber : generateSecret(randomInt);
  const { a, b } = scoreGuess(secret, guess);
  const remainingGuesses = game.remainingGuesses - 1;
  const isWin = a === 4;
  const isGameOver = isWin || remainingGuesses <= 0;
  const playerName = game[role].displayName;

  const next = {
    ...game,
    secretNumber: secret,
    guesses: [...game.guesses, { guess, a, b, player: role, playerName, timestamp: new Date(now).toISOString() }],
    remainingGuesses,
    currentTurn: role === 'player1' ? 'player2' : 'player1',
    updatedAt: now,
    ...(isGameOver
      ? { status: 'completed', winner: isWin ? role : 'draw', winReason: isWin ? 'Guessed the number' : 'Ran out of guesses' }
      : {}),
  };
  const events = [{ type: 'guess', player: playerName, guess, result: `${a}A${b}B` }];
  if (isWin) events.push({ type: 'game-result', result: `${playerName} 獲勝`, reason: '猜出正確數字' });
  else if (isGameOver) events.push({ type: 'game-result', result: '和局', reason: '剩餘猜測次數用完' });
  return { game: next, events, result: { a, b, isWin, isGameOver, remainingGuesses } };
}

/** 聊天訊息：身分來自登入，playerStatus 依座位判斷，用戶端只能給文字。 */
export function chatMessage(game, player, text) {
  const body = typeof text === 'string' ? text.trim() : '';
  if (!body) throw new GameError(400, '訊息不能是空的');
  if ([...body].length > MAX_MESSAGE_LENGTH) throw new GameError(400, `訊息最多 ${MAX_MESSAGE_LENGTH} 字`);
  let playerStatus = 'spectator';
  if (game.gameType === '1a2b') {
    if (game.player1.uid === player.uid) playerStatus = 'player1';
    else if (game.player2.uid === player.uid) playerStatus = 'player2';
  } else if (game.whitePlayer.uid === player.uid) playerStatus = 'white';
  else if (game.blackPlayer.uid === player.uid) playerStatus = 'black';
  return { text: body, uid: player.uid, displayName: player.displayName, playerStatus };
}

/**
 * 再來一局：終局後任一方可發起，新局交換執子、直接開始。
 * 舊局已有 rematchId 時回傳同一個編號，雙方同時按也只會建一局。
 * @returns {{ game: object, rematch: object|null, events: Array }} rematch 為 null 代表沿用既有的新局
 */
export function rematch(game, uid, { id, now }) {
  if (game.gameType !== 'chess') throw new GameError(400, '這不是西洋棋對局');
  if (game.status !== 'completed') throw new GameError(409, '對局還沒結束');
  const color = colorOf(game, uid);
  if (!color) throw new GameError(403, '你不是這局的玩家');
  if (game.rematchId) return { game, rematch: null, events: [] };

  const self = color === 'white' ? game.whitePlayer : game.blackPlayer;
  const opponent = color === 'white' ? game.blackPlayer : game.whitePlayer;
  const timeControl = game.timeControl ?? 'none';
  const next = {
    id,
    gameType: 'chess',
    invitedUid: opponent.uid,
    player1: seat(self),
    player2: seat(opponent),
    status: 'active',
    winner: null,
    winReason: null,
    createdAt: now,
    updatedAt: now,
    white: game.black,
    black: game.white,
    whitePlayer: seat(game.blackPlayer),
    blackPlayer: seat(game.whitePlayer),
    ...initialPosition(),
    drawOfferBy: null,
    timeControl,
    clock: startClock(createClock(timeControl), now),
    rematchOf: game.id,
  };
  return {
    game: { ...game, rematchId: id, updatedAt: now },
    rematch: next,
    events: [{ type: 'rematch', player: nameOf(game, color) }],
  };
}
