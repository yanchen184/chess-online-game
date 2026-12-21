/**
 * 合成音效（WebAudio，無音檔）。靜音時把 AudioContext 暫停，CrazyGames 的 muteAudio 與廣告播放都走這條。
 */
import { sdk } from './sdk';

let ctx = null;
let muted = false;

const TONES = {
  move: [[520, 0.06]],
  capture: [[330, 0.05], [260, 0.07]],
  check: [[700, 0.07], [880, 0.07]],
  wrong: [[220, 0.12], [180, 0.14]],
  win: [[523, 0.1], [659, 0.1], [784, 0.16]],
  lose: [[392, 0.12], [330, 0.12], [262, 0.2]],
};

const ensureContext = () => {
  if (ctx || typeof window === 'undefined') return ctx;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  ctx = new AudioCtor();
  if (muted) ctx.suspend();
  return ctx;
};

const applyMute = (value) => {
  muted = value;
  if (!ctx) return;
  if (muted) ctx.suspend();
  else ctx.resume();
};

/** 第一次使用者操作時建立 AudioContext，之後跟著 SDK 的靜音狀態走。 */
export function initSound() {
  sdk.onMuteChange(applyMute);
  const unlock = () => {
    ensureContext();
    if (ctx && !muted) ctx.resume();
  };
  window.addEventListener('pointerdown', unlock, { once: true, capture: true });
  window.addEventListener('keydown', unlock, { once: true, capture: true });
}

/** @param {keyof typeof TONES} name */
export function play(name) {
  const audio = ensureContext();
  if (!audio || muted) return;
  let at = audio.currentTime;
  TONES[name].forEach(([freq, length]) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.18, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
    at += length;
  });
}

export const soundForMove = (result) => {
  if (result.outcome?.reason === 'Checkmate') return 'win';
  if (result.lastMove?.isCheck) return 'check';
  return result.lastMove?.capturedPiece ? 'capture' : 'move';
};
