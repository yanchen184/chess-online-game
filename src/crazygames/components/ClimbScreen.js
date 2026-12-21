import React, { useEffect, useRef, useState } from 'react';
import Board from './Board';
import RankBadge from './RankBadge';
import { t } from '../i18n';
import { sdk } from '../sdk';
import { play, soundForMove } from '../sound';
import { RANKS, UNDOS_PER_GAME } from '../ladder';
import { createEngineClient } from '../../engine/engineClient';
import { initialPosition, opposite, playMove } from '../../utils/chess';

const MIN_THINK_MS = 400;

const newMatch = (round) => ({
  game: initialPosition(),
  history: [],
  outcome: null,
  undosLeft: UNDOS_PER_GAME,
  player: round % 2 === 0 ? 'white' : 'black',
});

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * 天梯對戰：和某個營地的電腦對手下一整局。
 * @param {object} props
 * @param {number} props.rankIndex
 * @param {number} props.unlocked 已解鎖的最高營地
 * @param {Record<string, number>} [props.wins] 各營地勝場數
 * @param {(rankIndex: number) => void} props.onWin
 * @param {(rankIndex: number) => Promise<void>} props.onNewGame 開下一局前（插頁廣告）
 * @param {() => void} props.onBack
 */
const ClimbScreen = ({ rankIndex, unlocked, wins = {}, onWin, onNewGame, onBack }) => {
  const [round, setRound] = useState(0);
  const [match, setMatch] = useState(() => newMatch(0));
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState(null);
  const engine = useRef(null);
  const token = useRef(0);
  const rank = RANKS[rankIndex];

  useEffect(() => {
    engine.current = createEngineClient();
    sdk.gameplayStart();
    return () => {
      token.current += 1;
      engine.current.dispose();
      sdk.gameplayStop();
    };
  }, []);

  const finish = (outcome) => {
    sdk.gameplayStop();
    const won = outcome.winner === match.player;
    play(won ? 'win' : 'lose');
    if (won) {
      sdk.happytime();
      onWin(rankIndex);
    }
  };

  const apply = (request) => {
    const result = playMove(match.game, request);
    const { outcome, notationText, ...game } = result;
    play(soundForMove(result));
    setMatch({ ...match, game, history: [...match.history, match.game], outcome: outcome ?? null });
    if (outcome) finish(outcome);
  };

  const aiTurn = !match.outcome && match.game.currentTurn !== match.player;
  useEffect(() => {
    if (!aiTurn) return undefined;
    const mine = token.current + 1;
    token.current = mine;
    setThinking(true);
    const level = { depth: rank.depth, quiesce: rank.quiesce, noise: rank.noise, blunderRate: rank.blunderRate };
    Promise.all([engine.current.requestMove(match.game, level), wait(MIN_THINK_MS)])
      .then(([move]) => {
        if (token.current !== mine || !move) return;
        apply(move);
        setThinking(false);
      })
      .catch(() => {
        if (token.current === mine) setThinking(false);
      });
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiTurn, match.game]);

  const handleMove = (request) => {
    setNotice(null);
    apply(request);
  };

  const canUndo = !aiTurn && !match.outcome && match.undosLeft > 0 && match.history.length >= 2
    && match.history[match.history.length - 2].currentTurn === match.player;

  const handleUndo = async () => {
    const ok = await sdk.rewarded();
    if (!ok) {
      setNotice(t('adUnavailable'));
      return;
    }
    setMatch((current) => ({
      ...current,
      game: current.history[current.history.length - 2],
      history: current.history.slice(0, -2),
      undosLeft: current.undosLeft - 1,
    }));
  };

  const handleResign = () => {
    token.current += 1;
    setThinking(false);
    const outcome = { winner: opposite(match.player), reason: 'Resigned' };
    setMatch({ ...match, outcome });
    finish(outcome);
  };

  const startNext = async (nextRank) => {
    await onNewGame(nextRank);
    const nextRound = round + 1;
    token.current += 1;
    setRound(nextRound);
    setMatch(newMatch(nextRound));
    setNotice(null);
    setThinking(false);
    sdk.gameplayStart();
  };

  const { outcome, player, game } = match;
  const won = outcome && outcome.winner === player;
  const resultTitle = !outcome ? '' : (outcome.winner === null ? t('draw') : t(won ? 'victory' : 'defeat'));
  const firstBadge = Boolean(won) && wins[rank.id] === 1;
  const hasNextCamp = won && rankIndex + 1 < RANKS.length && unlocked > rankIndex;
  let status = t('yourMove');
  if (thinking) status = t('rivalThinking');
  else if (game.lastMove?.isCheck && !outcome) status = t('check');

  return (
    <div className="cg-play">
      <section className="cg-play-board">
        <Board
          board={game.board}
          lastMove={game.lastMove}
          playerColor={player}
          canPlay={!aiTurn && !outcome}
          onMove={handleMove}
        />
      </section>
      <aside className="cg-panel">
        <div className="cg-panel-head">
          <button type="button" className="cg-btn ghost small" onClick={onBack}>← {t('back')}</button>
          <RankBadge rankId={rank.id} earned={(wins[rank.id] ?? 0) > 0} size={34} />
          <h2 className="cg-panel-title">{t(`rank_${rank.id}`)}</h2>
        </div>
        <p className="cg-task">{t('camp', { i: rankIndex + 1 })} · {t('youPlay', { side: t(player) })}</p>
        <p className="cg-status" data-testid="climb-status">{status}</p>
        {notice && <p className="cg-message info" role="status">{notice}</p>}
        <div className="cg-actions">
          <button type="button" className="cg-btn" data-testid="undo" disabled={!canUndo} onClick={handleUndo}>
            {match.undosLeft > 0 ? t('undoAd') : t('undoUsed')}
          </button>
          <button type="button" className="cg-btn ghost" data-testid="resign" disabled={Boolean(outcome)} onClick={handleResign}>{t('resign')}</button>
        </div>
        {!sdk.isMobile && <p className="cg-keys">{t('keysHelp')}</p>}
      </aside>
      {outcome && (
        <div className="cg-overlay" role="dialog" aria-modal="true" data-testid="climb-result">
          <div className="cg-card cg-result">
            <h2>{resultTitle}</h2>
            <p>{t(`reason_${outcome.reason}`)}</p>
            {firstBadge && (
              <p className="cg-badge-new" data-testid="badge-new">
                <RankBadge rankId={rank.id} earned size={52} />
                {t('badgeNew', { rank: t(`rank_${rank.id}`) })}
              </p>
            )}
            {won && rankIndex + 1 < RANKS.length && unlocked > rankIndex && (
              <p className="cg-message good">{t('unlockedCamp', { rank: t(`rank_${RANKS[rankIndex + 1].id}`) })}</p>
            )}
            <div className="cg-actions column">
              {hasNextCamp && (
                <button type="button" className="cg-btn primary" data-testid="next-camp" onClick={() => startNext(rankIndex + 1)}>{t('nextCamp')}</button>
              )}
              <button type="button" className={`cg-btn${hasNextCamp ? '' : ' primary'}`} data-testid="rematch" onClick={() => startNext(rankIndex)}>{t('rematch')}</button>
              <button type="button" className="cg-btn ghost" onClick={onBack}>{t('back')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClimbScreen;
