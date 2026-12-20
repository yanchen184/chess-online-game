/** 建立跑電腦對手的 Web Worker；環境沒有 Worker（例如測試）時回傳 null。 */
export const createEngineWorker = () =>
  typeof Worker === 'undefined' ? null : new Worker(new URL('./ai.worker.js', import.meta.url));
