/**
 * e2e 用的玩家替身：記住整局棋步，替玩家方用同一套引擎選步。
 * 只在 e2e/ai_match.py 打包後注入測試頁，不進正式 bundle。
 * 打包：npx esbuild e2e/advisor.js --bundle --format=iife --global-name=Advisor --outfile=<檔案>
 */
import { initialPosition, playMove } from '../src/utils/chess';
import { chooseMove } from '../src/engine/search';
import { LEVELS } from '../src/engine/levels';

let position = initialPosition();

export const reset = () => {
  position = initialPosition();
};

/** 套用一步（玩家或電腦），回傳這步的記譜。 */
export const apply = (move) => {
  const { outcome, notationText, ...next } = playMove(position, move);
  position = next;
  return notationText;
};

export const best = (levelId) => chooseMove(position, LEVELS[levelId]);

export const turn = () => position.currentTurn;

/** 目前局面某格的棋子種類（沒有棋子回傳 null）。 */
export const pieceTypeAt = (square) => position.board.find((cell) => cell.position === square)?.piece?.type ?? null;
