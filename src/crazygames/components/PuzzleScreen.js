import React, { useCallback, useEffect, useRef, useState } from 'react';
import Board from './Board';
import { t } from '../i18n';
import { sdk } from '../sdk';
import { play, soundForMove } from '../sound';
import {
  addHints, REWARDED_HINTS, spendHint, starsFor,
} from '../progress';
import {
  hintFor, opponentReply, startPuzzle, tryMove,
} from '../puzzleSession';

const REPLY_DELAY_MS = 450;
const CHECKMATE_BANNER_MS = 1100;

const prefersReducedMotion = () => typeof window !== 'undefined'
  && typeof window.matchMedia === 'function'
  && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 解一題謎題。
 * @param {object} props
 * @param {{id: string, fen: string, mateIn: number, line: string[]}} props.puzzle
 * @param {string} props.title 上方標題
 * @param {object} props.progress
 * @param {(update: (p: object) => object) => void} props.updateProgress
 * @param {(stars: number) => void} props.onSolved 解開時（寫進度由父層做）
 * @param {() => void} props.onNext
 * @param {() => void} props.onBack
 * @param {boolean} props.hasNext
 * @param {boolean} props.tutorial 顯示教學
 * @param {() => void} props.onTutorialDone
 * @param {React.ReactNode} [props.pathMap] 面板裡的進度圖
 */
const PuzzleScreen = ({
  puzzle, title, progress, updateProgress, onSolved, onNext, onBack, hasNext, tutorial, onTutorialDone, pathMap = null,
}) => {
  const [session, setSession] = useState(() => startPuzzle(puzzle));
  const [replying, setReplying] = useState(false);
  const [stats, setStats] = useState({ hintsUsed: 0, mistakes: 0 });
  const [hintStage, setHintStage] = useState(0);
  const [message, setMessage] = useState(null);
  const [result, setResult] = useState(null);
  const [mated, setMated] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(1);
  const timer = useRef(null);

  useEffect(() => {
    sdk.gameplayStart();
    return () => {
      clearTimeout(timer.current);
      sdk.gameplayStop();
    };
  }, []);

  const reset = useCallback((fresh) => {
    clearTimeout(timer.current);
    setSession(startPuzzle(puzzle));
    setReplying(false);
    setHintStage(0);
    setMessage(null);
    if (fresh) {
      setStats({ hintsUsed: 0, mistakes: 0 });
      setResult(null);
      setMated(false);
      sdk.gameplayStart();
    }
  }, [puzzle]);

  const solve = (finalStats) => {
    const stars = starsFor(finalStats);
    setMated(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setResult({ stars }), prefersReducedMotion() ? 0 : CHECKMATE_BANNER_MS);
    sdk.gameplayStop();
    sdk.happytime();
    onSolved(stars);
    if (tutorial) onTutorialDone();
  };

  const handleMove = (request) => {
    const attempt = tryMove(session, request);
    if (!attempt.ok) {
      play('wrong');
      setStats((s) => ({ ...s, mistakes: s.mistakes + 1 }));
      setMessage({ kind: 'bad', text: t('wrong') });
      if (tutorial) setTutorialStep(3);
      return;
    }
    play(soundForMove(attempt.result));
    setHintStage(0);
    setMessage(null);
    setSession(attempt.session);
    if (attempt.session.solved) {
      solve(stats);
      return;
    }
    setReplying(true);
    timer.current = setTimeout(() => {
      const reply = opponentReply(attempt.session);
      play(soundForMove(reply.result));
      setSession(reply.session);
      setReplying(false);
    }, REPLY_DELAY_MS);
  };

  const handleHint = async () => {
    if (hintStage === 1) {
      setHintStage(2);
      setMessage({ kind: 'info', text: t('hintTarget') });
      return;
    }
    if (progress.hints <= 0) {
      const ok = await sdk.rewarded();
      if (!ok) {
        setMessage({ kind: 'info', text: t('adUnavailable') });
        return;
      }
      updateProgress((p) => addHints(p, REWARDED_HINTS));
      setMessage({ kind: 'good', text: t('hintsGained', { n: REWARDED_HINTS }) });
      return;
    }
    updateProgress(spendHint);
    setStats((s) => ({ ...s, hintsUsed: s.hintsUsed + 1 }));
    setHintStage(1);
    setMessage({ kind: 'info', text: t('hintShown') });
  };

  useEffect(() => {
    const onKey = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('input,textarea')) return;
      if ((event.key === 'h' || event.key === 'H') && !result && !replying && !sdk.adActive) handleHint();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const hintMoveNow = hintStage > 0 && !replying && !result ? hintFor(session) : null;
  const hint = hintMoveNow ? { from: hintMoveNow.from, to: hintStage === 2 ? hintMoveNow.to : undefined } : null;
  const side = t(session.player);
  const canPlay = !replying && !result && !mated;
  const status = replying ? t('replying') : t('movesLeft', { n: session.movesLeft });

  return (
    <div className="cg-play">
      <section className="cg-play-board">
        <Board
          board={session.game.board}
          lastMove={session.game.lastMove}
          playerColor={session.player}
          canPlay={canPlay}
          onMove={handleMove}
          hint={hint}
          onSelect={() => tutorial && tutorialStep === 1 && setTutorialStep(2)}
          mated={mated}
        />
        {mated && !result && <p className="cg-mate-banner" data-testid="mate-banner" aria-hidden="true">{t('solvedTitle')}</p>}
      </section>
      <aside className="cg-panel">
        <div className="cg-panel-head">
          <button type="button" className="cg-btn ghost small" onClick={onBack}>← {t('back')}</button>
          <h2 className="cg-panel-title">{title}</h2>
        </div>
        <p className="cg-task" data-testid="puzzle-task">{t('toMove', { side, n: puzzle.mateIn })}</p>
        <p className="cg-status" data-testid="puzzle-status">{status}</p>
        {pathMap}
        {message && <p className={`cg-message ${message.kind}`} role="status">{message.text}</p>}
        {tutorial && !result && (
          <div className="cg-tutorial" data-testid="tutorial">
            <p>{t(`tutorial${tutorialStep}`)}</p>
            <button type="button" className="cg-btn ghost small" onClick={onTutorialDone}>{t('tutorialSkip')}</button>
          </div>
        )}
        <div className="cg-actions">
          <button type="button" className="cg-btn" data-testid="hint" disabled={!canPlay} onClick={handleHint}>
            {progress.hints > 0 || hintStage === 1 ? t('hint', { n: progress.hints }) : t('hintAd')}
          </button>
          <button type="button" className="cg-btn ghost" disabled={!canPlay} onClick={() => reset(false)}>{t('restart')}</button>
        </div>
        {!sdk.isMobile && <p className="cg-keys">{t('keysHelp')}</p>}
      </aside>
      {result && (
        <div className="cg-overlay" role="dialog" aria-modal="true" data-testid="puzzle-solved">
          <div className="cg-card cg-result">
            <h2>{t('solvedTitle')}</h2>
            <p className="cg-result-stars" aria-label={`${result.stars}/3`}>
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= result.stars ? 'on' : ''} style={{ animationDelay: `${n * 0.18}s` }}>★</span>
              ))}
            </p>
            <p className="cg-result-score">{t('starsEarned', { n: result.stars })}</p>
            <p>{t('solvedBody')}</p>
            <div className="cg-actions column">
              {hasNext && <button type="button" className="cg-btn primary" data-testid="next" onClick={onNext}>{t('next')}</button>}
              {result.stars < 3 && <button type="button" className="cg-btn" onClick={() => reset(true)}>{t('retry')}</button>}
              <button type="button" className="cg-btn ghost" data-testid="to-hub" onClick={onBack}>{t('back')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PuzzleScreen;
