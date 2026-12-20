/** jest 不支援 import.meta，測試時用這支取代 createWorker.js：沒有 Worker，電腦在主執行緒算。 */
export const createEngineWorker = () => null;
