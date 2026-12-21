/**
 * CrazyGames SDK 的遊戲端包裝：全部轉給 public 的 cg-bridge.js（window.CGBridge），
 * 沒有 bridge（單元測試）時一律不動作。廣告節奏在這裡管。
 */
export const MIDGAME_GAP_MS = 3 * 60 * 1000;

const bridge = () => (typeof window !== 'undefined' ? window.CGBridge : undefined);
const memoryStore = new Map();
const fallbackStorage = {
  getItem: (key) => (memoryStore.has(key) ? memoryStore.get(key) : null),
  setItem: (key, value) => memoryStore.set(key, String(value)),
  removeItem: (key) => memoryStore.delete(key),
};

let lastAdAt = Date.now();
let pauseDepth = 0;

const setPaused = (paused) => {
  pauseDepth = Math.max(0, pauseDepth + (paused ? 1 : -1));
  document.documentElement.dataset.paused = pauseDepth > 0 ? 'true' : 'false';
};
const adHooks = { onPause: () => setPaused(true), onResume: () => setPaused(false) };

export const sdk = {
  init: async () => {
    await bridge()?.init();
  },
  get lang() {
    const fromBridge = bridge()?.lang;
    if (fromBridge) return fromBridge;
    return /^zh/i.test(typeof navigator !== 'undefined' ? navigator.language : '') ? 'zh' : 'en';
  },
  get isMobile() {
    return (bridge()?.deviceType ?? 'desktop') !== 'desktop';
  },
  get adActive() {
    return Boolean(bridge()?.adActive);
  },
  onMuteChange: (listener) => bridge()?.onMuteChange(listener) ?? (() => {}),
  loadingStart: () => bridge()?.loadingStart(),
  loadingStop: () => bridge()?.loadingStop(),
  gameplayStart: () => bridge()?.gameplayStart(),
  gameplayStop: () => bridge()?.gameplayStop(),
  happytime: () => bridge()?.happytime(),
  /** 自然停頓點的插頁廣告；距上一支廣告未滿 3 分鐘就略過。 */
  midgame: async () => {
    const api = bridge();
    if (!api || Date.now() - lastAdAt < MIDGAME_GAP_MS) return false;
    lastAdAt = Date.now();
    return api.midgame(adHooks);
  },
  /** 玩家自己點的獎勵廣告；看完才回傳 true。 */
  rewarded: async () => {
    const api = bridge();
    if (!api) return false;
    const ok = await api.rewarded(adHooks);
    if (ok) lastAdAt = Date.now();
    return ok;
  },
  get storage() {
    return bridge()?.storage ?? fallbackStorage;
  },
};
