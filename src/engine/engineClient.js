import { createEngineWorker } from './createWorker';
import { chooseMove } from './search';
import { LEVELS } from './levels';

/**
 * 電腦對手的呼叫端：有 Web Worker 就在背景執行緒算，否則在主執行緒算（測試環境）。
 * @returns {{ requestMove: (game: object, level: string|object) => Promise<object|null>, dispose: () => void }}
 */
export const createEngineClient = () => {
  const worker = createEngineWorker();
  const pending = new Map();
  let nextId = 0;

  if (worker) {
    worker.onmessage = ({ data }) => {
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      if (data.error) entry.reject(new Error(data.error));
      else entry.resolve(data.move);
    };
    worker.onerror = (event) => {
      pending.forEach(({ reject }) => reject(new Error(event.message || '電腦對手發生錯誤')));
      pending.clear();
    };
  }

  const requestMove = (game, level) => {
    const levelId = typeof level === 'string' ? level : undefined;
    const levelSpec = typeof level === 'string' ? LEVELS[level] : level;
    const snapshot = {
      board: game.board,
      currentTurn: game.currentTurn,
      lastMove: game.lastMove,
      boardPositions: game.boardPositions,
    };
    if (!worker) {
      return new Promise((resolve, reject) => {
        setTimeout(() => {
          try {
            resolve(chooseMove(snapshot, levelSpec));
          } catch (error) {
            reject(error);
          }
        }, 0);
      });
    }
    nextId += 1;
    const id = nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker.postMessage({ id, game: snapshot, levelId, level: levelId ? undefined : levelSpec });
    });
  };

  const dispose = () => {
    pending.clear();
    worker?.terminate();
  };

  return { requestMove, dispose };
};
