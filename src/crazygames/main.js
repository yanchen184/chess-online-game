import React from 'react';
import ReactDOM from 'react-dom/client';
import './crazygames.css';
import CrazyApp from './CrazyApp';
import { setLang } from './i18n';
import { sdk } from './sdk';
import { initSound } from './sound';
import { loadProgress } from './progress';

/** CrazyGames 版開機流程：SDK → 語系 → 讀存檔 → 畫面。 */
export async function startCrazyGames() {
  await sdk.init();
  sdk.loadingStart();
  setLang(sdk.lang);
  document.documentElement.lang = sdk.lang === 'zh' ? 'zh-Hant' : 'en';
  initSound();
  const progress = loadProgress(sdk.storage);
  sdk.loadingStop();
  ReactDOM.createRoot(document.getElementById('root')).render(<CrazyApp initialProgress={progress} />);
}
