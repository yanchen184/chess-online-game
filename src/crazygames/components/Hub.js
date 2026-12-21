import React from 'react';
import { t } from '../i18n';
import RankBadge from './RankBadge';
import { rankBadges, RANKS } from '../ladder';
import {
  GOAL_IDS, GOAL_TARGETS, goalDone, liveStreak, THEMES, totalStars, unlockedThemes,
} from '../progress';
import { dailyPuzzle, nextTrailPuzzle, solvedIn, TRAILS } from '../puzzles';

/**
 * 營地大廳：每日謎題、步道、天梯、今日目標、棋盤主題。
 * @param {object} props
 * @param {object} props.progress
 * @param {string} props.today
 * @param {(screen: object) => void} props.go
 * @param {() => void} props.onClaim
 * @param {(theme: string) => void} props.onTheme
 */
const Hub = ({ progress, today, go, onClaim, onTheme }) => {
  const daily = dailyPuzzle(today);
  const dailyDone = progress.daily.lastSolved === today;
  const next = nextTrailPuzzle(progress);
  const goals = progress.goals.date === today ? progress.goals : { solve3: 0, daily: 0, climbWin: 0, claimed: [] };
  const rolled = { ...progress, goals };
  const claimable = GOAL_IDS.filter((goal) => goalDone(rolled, goal) && !goals.claimed.includes(goal));
  const allBonus = GOAL_IDS.every((goal) => goals.claimed.includes(goal) || claimable.includes(goal)) && !goals.claimed.includes('all');
  const claimCount = claimable.length + (claimable.length > 0 && allBonus ? 1 : 0);
  const themes = unlockedThemes(progress);
  const stars = totalStars(progress);
  const topRank = progress.climb.unlocked;

  return (
    <div className="cg-hub" data-testid="hub">
      <header className="cg-hub-head">
        <h1>{t('title')}</h1>
        <dl className="cg-stats">
          <div><dt>{t('stars')}</dt><dd data-testid="stars">★ {stars}</dd></div>
          <div><dt>{t('hints')}</dt><dd data-testid="hints">{progress.hints}</dd></div>
          <div><dt>{t('streak')}</dt><dd>{liveStreak(progress, today)}</dd></div>
        </dl>
      </header>

      <div className="cg-hub-grid">
        <section className="cg-card">
          <h2>{t('dailyTitle')}</h2>
          <p>{t('mateIn', { n: daily.mateIn })}</p>
          <p className="cg-muted">{t('dailyStreak', { n: liveStreak(progress, today), b: progress.daily.best })}</p>
          <button type="button" className="cg-btn primary" data-testid="daily" onClick={() => go({ name: 'daily' })}>
            {dailyDone ? t('dailySolved') : t('dailySolve')}
          </button>
        </section>

        <section className="cg-card">
          <h2>{t('trailsTitle')}</h2>
          {next ? (
            <p>{t(`trail_${TRAILS[next.trailIndex].id}`)} · {t('puzzleN', { i: next.puzzleIndex + 1 })}</p>
          ) : <p>{t('trailsCleared')}</p>}
          <div className="cg-actions">
            {next && (
              <button type="button" className="cg-btn primary" data-testid="continue" onClick={() => go({ name: 'puzzle', ...next })}>
                {t('trailsContinue')}
              </button>
            )}
            <button type="button" className="cg-btn" data-testid="trails" onClick={() => go({ name: 'trails' })}>{t('trailsBrowse')}</button>
          </div>
          <p className="cg-muted">
            {TRAILS.map((trail) => `${solvedIn(progress, trail)}/${trail.puzzles.length}`).join(' · ')}
          </p>
        </section>

        <section className="cg-card">
          <h2>{t('climbTitle')}</h2>
          <ol className="cg-camps">
            {RANKS.map((rank, index) => (
              <li key={rank.id}>
                <button
                  type="button"
                  className={`cg-camp${index === topRank ? ' current' : ''}`}
                  data-testid={`camp-${index}`}
                  disabled={index > topRank}
                  onClick={() => go({ name: 'climb', rankIndex: index })}
                >
                  <span>{index + 1}. {t(`rank_${rank.id}`)}</span>
                  <span aria-hidden="true">{index > topRank ? '🔒' : (progress.climb.wins[rank.id] ? `✓ ${progress.climb.wins[rank.id]}` : '')}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="cg-badges" aria-label={t('badgesTitle')} data-testid="badges">
            {rankBadges(progress).map((badge) => <RankBadge key={badge.id} rankId={badge.id} earned={badge.earned} size={30} />)}
          </div>
        </section>

        <section className="cg-card">
          <h2>{t('goalsTitle')}</h2>
          <ul className="cg-goals">
            {GOAL_IDS.map((goal) => (
              <li key={goal} className={goalDone(rolled, goal) ? 'done' : ''}>
                <span>{goalDone(rolled, goal) ? '✓' : '○'} {t(`goal_${goal}`)}</span>
                <span className="cg-muted">{Math.min(goals[goal], GOAL_TARGETS[goal])}/{GOAL_TARGETS[goal]}</span>
              </li>
            ))}
          </ul>
          <p className="cg-muted">{t('goalsReward')}</p>
          <button type="button" className="cg-btn primary" data-testid="claim" disabled={claimCount === 0} onClick={onClaim}>
            {claimCount > 0 ? t('goalsClaim', { n: claimCount }) : t('goalsNothing')}
          </button>
        </section>

        <section className="cg-card cg-wide">
          <h2>{t('themesTitle')}</h2>
          <div className="cg-themes">
            {THEMES.map((theme) => {
              const open = themes.includes(theme.id);
              return (
                <button
                  key={theme.id}
                  type="button"
                  className={`cg-theme theme-${theme.id}${progress.theme === theme.id ? ' active' : ''}`}
                  disabled={!open}
                  aria-pressed={progress.theme === theme.id}
                  onClick={() => onTheme(theme.id)}
                >
                  <span className="cg-theme-swatch" aria-hidden="true" />
                  <span>{open ? t(`theme_${theme.id}`) : t('themeLocked', { n: theme.stars })}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};

export default Hub;
