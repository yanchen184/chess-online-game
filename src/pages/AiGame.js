import React, { useEffect, useReducer, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ChessBoard from '../components/ChessBoard';
import PlayerStrip, { useTicker } from '../components/PlayerStrip';
import { createEngineClient } from '../engine/engineClient';
import { LEVELS } from '../engine/levels';
import { LOBBY_ORIGIN } from '../lobby';
import { opposite, remainingMs, TIME_CONTROLS } from '../utils/chess';
import { outcomeReasonText } from '../utils/outcomeText';
import { aiGamePath, parseAiParams } from './aiGameParams';
import { aiGameReducer, newAiGame } from './aiGameState';
import '../styles/Game.css';

/** 電腦算完後先高亮起訖格，再停這段時間才落子。 */
export const AI_MOVE_DELAY_MS = { min: 400, max: 800 };

const COLOR_TEXT = { white: '白方', black: '黑方' };

const resultHeadline = (game) => {
  if (game.winner === 'draw') return '和棋';
  return game.winner === game.settings.color ? '你贏了' : '你輸了';
};

const resultTone = (game) => {
  if (game.winner === 'draw') return 'neutral';
  return game.winner === game.settings.color ? 'win' : 'loss';
};

const ICON = { win: '🏆', loss: '♚', neutral: '🤝' };

const AiResultPanel = ({ game, onReplay, onSwitchSide, onBack }) => {
  const tone = resultTone(game);
  const reason = outcomeReasonText(game.winReason);
  return (
    <section className={`result-panel result-${tone}`} aria-label="對局結果" data-testid="ai-result">
      <span className="result-icon" aria-hidden="true">{ICON[tone]}</span>
      <h3 className="result-title">{resultHeadline(game)}</h3>
      <p className="result-reason">
        {game.winner === 'draw' ? reason : `${reason}・${COLOR_TEXT[game.winner]}勝`}
      </p>
      <div className="result-actions">
        <button className="result-primary" onClick={onReplay}>再來一局</button>
        <button className="result-secondary" onClick={onSwitchSide}>
          換邊（改執{game.settings.color === 'white' ? '黑' : '白'}）
        </button>
        <button className="result-secondary" onClick={onBack}>回對局列表</button>
        <a className="result-link" href={LOBBY_ORIGIN}>回遊戲王大廳</a>
      </div>
    </section>
  );
};

const AiGame = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const settingsKey = searchParams.toString();
  const settings = parseAiParams(searchParams);
  const [game, dispatch] = useReducer(aiGameReducer, settings, (initial) => newAiGame(initial, Date.now()));
  const [pendingMove, setPendingMove] = useState(null);
  const [engineError, setEngineError] = useState(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const engineRef = useRef(null);

  const myColor = game.settings.color;
  const aiColor = opposite(myColor);
  const level = LEVELS[game.settings.level];
  const active = game.status === 'active';
  const now = useTicker(active && Boolean(game.clock));
  const clockOf = (color) => remainingMs(game.clock, color, game.currentTurn, now);
  const flagged = active && game.clock != null && clockOf(game.currentTurn) <= 0;

  useEffect(() => {
    const client = createEngineClient();
    engineRef.current = client;
    return () => {
      client.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    dispatch({ type: 'reset', settings: parseAiParams(new URLSearchParams(settingsKey)), now: Date.now() });
    setConfirmResign(false);
  }, [settingsKey]);

  useEffect(() => {
    if (flagged) dispatch({ type: 'timeout', now: Date.now() });
  }, [flagged]);

  const aiToMove = active && game.currentTurn === aiColor;
  const plyCount = game.moves.length;
  useEffect(() => {
    if (!aiToMove || !engineRef.current) return undefined;
    let cancelled = false;
    let timer;
    engineRef.current
      .requestMove(game, game.settings.level)
      .then((move) => {
        if (cancelled || !move) return;
        setPendingMove(move);
        const delay = AI_MOVE_DELAY_MS.min + Math.random() * (AI_MOVE_DELAY_MS.max - AI_MOVE_DELAY_MS.min);
        timer = setTimeout(() => {
          setPendingMove(null);
          dispatch({ type: 'move', move, now: Date.now() });
        }, delay);
      })
      .catch((error) => {
        if (!cancelled) setEngineError(error.message || '電腦對手發生錯誤');
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
      setPendingMove(null);
    };
  }, [aiToMove, plyCount, game.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleMove = (move) => dispatch({ type: 'move', move, now: Date.now() });
  const replay = () => {
    setEngineError(null);
    setConfirmResign(false);
    dispatch({ type: 'reset', settings: game.settings, now: Date.now() });
  };
  const switchSide = () => navigate(aiGamePath({ ...game.settings, color: aiColor }));
  const backToList = () => navigate('/games');

  const bottomColor = myColor;
  const topColor = aiColor;
  const strip = (color) => {
    const isMe = color === myColor;
    const isTurn = active && game.currentTurn === color;
    return (
      <PlayerStrip
        color={color}
        name={isMe ? '玩家' : `電腦（${level.label}）`}
        isMe={isMe}
        isTurn={isTurn}
        clockMs={clockOf(color)}
        status={isTurn ? (isMe ? '輪到你' : '思考中…') : ''}
      />
    );
  };
  const notation = game.notation;
  const moveRows = Array.from({ length: Math.ceil(notation.length / 2) }, (_, i) => notation.slice(i * 2, i * 2 + 2));
  const timeControlLabel = TIME_CONTROLS[game.settings.timeControl]?.label;

  return (
    <div className="game-page ai-game-page">
      <div className="game-header">
        <h2>對電腦・{level.label}</h2>
        <button className="back-button" onClick={backToList}>回對局列表</button>
      </div>

      <div className="game-layout">
        <div className="board-column">
          {strip(topColor)}
          <ChessBoard
            board={game.board}
            currentTurn={game.currentTurn}
            lastMove={game.lastMove}
            playerColor={myColor}
            canPlay={active && game.currentTurn === myColor && !flagged}
            onMove={handleMove}
            pendingMove={pendingMove}
          />
          {strip(bottomColor)}
          <p className="time-control-note">棋鐘：{timeControlLabel}・你執{COLOR_TEXT[myColor]}</p>
        </div>

        <aside className="side-column">
          <div className="game-status card">
            {active ? (
              <>
                <div className="current-turn" data-testid="ai-turn">
                  {game.currentTurn === myColor ? '你的回合' : '電腦思考中…'}
                </div>
                {game.lastMove?.isCheck && (
                  <div className="check-alert" role="alert" data-testid="check-alert">
                    {game.currentTurn === myColor ? '將軍！請應將' : '將軍！'}
                  </div>
                )}
              </>
            ) : (
              <AiResultPanel game={game} onReplay={replay} onSwitchSide={switchSide} onBack={backToList} />
            )}
            {engineError && (
              <div className="action-error" role="alert">
                {engineError}
                <button className="result-secondary" onClick={replay}>重新開始</button>
              </div>
            )}
            {active && (
              <div className="game-actions">
                {confirmResign ? (
                  <div className="resign-confirm" role="group" aria-label="確定投降？">
                    <span className="resign-confirm-text">確定投降？</span>
                    <button className="resign-cancel-button" onClick={() => setConfirmResign(false)}>取消</button>
                    <button
                      className="resign-button resign-confirm-button"
                      onClick={() => dispatch({ type: 'resign', now: Date.now() })}
                    >
                      投降
                    </button>
                  </div>
                ) : (
                  <button className="resign-button" onClick={() => setConfirmResign(true)}>投降</button>
                )}
              </div>
            )}
          </div>

          <div className="move-history card">
            <h3>著法紀錄</h3>
            {notation.length === 0 ? (
              <p className="notation-empty">尚未走棋</p>
            ) : (
              <ol className="notation-list" data-testid="ai-notation">
                {moveRows.map((pair, row) => (
                  <li key={row} className="notation-row">
                    <span className="move-number">{row + 1}.</span>
                    {pair.map((san, i) => (
                      <span key={i} className="notation-item move-notation">{san}</span>
                    ))}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default AiGame;
