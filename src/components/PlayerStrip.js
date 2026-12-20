import React, { useEffect, useState } from 'react';
import '../styles/PlayerStrip.css';

const TICK_MS = 200;
const LOW_TIME_MS = 30000;

/** running 時每 200ms 回傳一次現在時間，用來重畫棋鐘。 */
export const useTicker = (running) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [running]);
  return now;
};

/** 毫秒 → m:ss；最後 10 秒加一位小數。 */
export const formatClock = (ms) => {
  const safe = Math.max(0, ms);
  if (safe < 10000) return `0:0${(Math.floor(safe / 100) / 10).toFixed(1)}`;
  const seconds = Math.ceil(safe / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

/**
 * 棋盤上下的玩家列：顏色、名稱、輪到誰、棋鐘。
 * @param {object} props
 * @param {'white'|'black'} props.color
 * @param {string} props.name
 * @param {boolean} [props.isMe]
 * @param {boolean} props.isTurn 輪到這一方（對局進行中）
 * @param {number|null} [props.clockMs] 剩餘毫秒；無限時間為 null
 * @param {string} [props.status] 名稱旁的小字，例如「思考中…」
 */
const PlayerStrip = ({ color, name, isMe = false, isTurn, clockMs = null, status = '' }) => {
  const low = clockMs != null && clockMs < LOW_TIME_MS;
  return (
    <div
      className={`player-strip strip-${color} ${isTurn ? 'is-turn' : ''}`}
      data-testid={`player-strip-${color}`}
      aria-current={isTurn ? 'true' : undefined}
    >
      <span className={`strip-swatch swatch-${color}`} aria-hidden="true" />
      <div className="strip-name">
        <span className="strip-name-text">{name}</span>
        {isMe && <span className="strip-me">（你）</span>}
        <span className="strip-status">{isTurn ? status || '輪到他' : ''}</span>
      </div>
      {clockMs != null && (
        <span
          className={`strip-clock ${isTurn ? 'is-running' : ''} ${low ? 'is-low' : ''}`}
          data-testid={`clock-${color}`}
          role="timer"
          aria-label={`${color === 'white' ? '白方' : '黑方'}剩餘時間 ${formatClock(clockMs)}`}
        >
          {formatClock(clockMs)}
        </span>
      )}
    </div>
  );
};

export default PlayerStrip;
