import React from 'react';
import { t } from '../i18n';
import {
  isPuzzleOpen, isTrailOpen, solvedIn, starsIn, TRAIL_UNLOCK_SOLVED, TRAILS,
} from '../puzzles';

/**
 * 五條步道的關卡選單。
 * @param {object} props
 * @param {object} props.progress
 * @param {(screen: object) => void} props.go
 * @param {() => void} props.onBack
 */
const Trails = ({ progress, go, onBack }) => (
  <div className="cg-hub" data-testid="trails-screen">
    <header className="cg-hub-head">
      <button type="button" className="cg-btn ghost small" onClick={onBack}>← {t('back')}</button>
      <h1>{t('trailsTitle')}</h1>
    </header>
    <div className="cg-trails">
      {TRAILS.map((trail, trailIndex) => {
        const open = isTrailOpen(progress, trailIndex);
        return (
          <section key={trail.id} className={`cg-card cg-trail${open ? '' : ' locked'}`}>
            <h2>
              {t(`trail_${trail.id}`)}
              <span className="cg-muted"> · {t('mateIn', { n: trail.puzzles[0].mateIn })}</span>
            </h2>
            <p className="cg-muted">
              {open
                ? `${t('trailsSolved', { solved: solvedIn(progress, trail), total: trail.puzzles.length })} · ★ ${starsIn(progress, trail)}`
                : t('trailLocked', { n: TRAIL_UNLOCK_SOLVED, prev: t(`trail_${TRAILS[trailIndex - 1].id}`) })}
            </p>
            <div className="cg-levels">
              {trail.puzzles.map((puzzle, puzzleIndex) => {
                const stars = progress.puzzles[puzzle.id] ?? 0;
                const playable = open && isPuzzleOpen(progress, trailIndex, puzzleIndex);
                return (
                  <button
                    key={puzzle.id}
                    type="button"
                    className={`cg-level${stars ? ' solved' : ''}`}
                    data-testid={`level-${puzzle.id}`}
                    disabled={!playable}
                    aria-label={`${t(`trail_${trail.id}`)} ${puzzleIndex + 1}${stars ? ` ★${stars}` : ''}`}
                    onClick={() => go({ name: 'puzzle', trailIndex, puzzleIndex })}
                  >
                    <span>{puzzleIndex + 1}</span>
                    <span className="cg-level-stars" aria-hidden="true">{stars ? '★'.repeat(stars) : ''}</span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  </div>
);

export default Trails;
