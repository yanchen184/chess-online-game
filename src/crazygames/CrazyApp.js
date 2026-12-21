import React, { useCallback, useEffect, useState } from 'react';
import Hub from './components/Hub';
import Trails from './components/Trails';
import PuzzleScreen from './components/PuzzleScreen';
import ClimbScreen from './components/ClimbScreen';
import PathMap from './components/PathMap';
import { t } from './i18n';
import { sdk } from './sdk';
import {
  claimGoals, dateKey, finishTutorial, liveStreak, recordClimbWin, recordDaily, recordPuzzle, rollDay, saveProgress, setTheme,
} from './progress';
import { dailyPuzzle, isPuzzleOpen, isTrailOpen, solvedIn, starsIn, trailPuzzle, TRAILS } from './puzzles';
import { streakNodes, trailNodes } from './pathMap';

const FIRST_PUZZLE = { name: 'puzzle', trailIndex: 0, puzzleIndex: 0 };

/** 下一題步道題的位置（同一步道的下一題，或下一條已開放步道的第一題）。 */
function followingPuzzle(progress, { trailIndex, puzzleIndex }) {
  if (puzzleIndex + 1 < TRAILS[trailIndex].puzzles.length) {
    return isPuzzleOpen(progress, trailIndex, puzzleIndex + 1) ? { trailIndex, puzzleIndex: puzzleIndex + 1 } : null;
  }
  return trailIndex + 1 < TRAILS.length && isTrailOpen(progress, trailIndex + 1) ? { trailIndex: trailIndex + 1, puzzleIndex: 0 } : null;
}

/**
 * CrazyGames 版的根元件。新玩家直接進第一題（含教學），老玩家進大廳。
 * @param {{initialProgress: object}} props
 */
const CrazyApp = ({ initialProgress }) => {
  const [today, setToday] = useState(dateKey);
  const [progress, setProgress] = useState(() => rollDay(initialProgress, dateKey()));
  const [screen, setScreen] = useState(() => (initialProgress.tutorialDone ? { name: 'hub' } : FIRST_PUZZLE));
  const [toast, setToast] = useState(null);

  const updateProgress = useCallback((update) => setProgress(update), []);

  useEffect(() => {
    saveProgress(sdk.storage, progress);
  }, [progress]);

  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme;
  }, [progress.theme]);

  useEffect(() => {
    const id = setInterval(() => setToday(dateKey()), 60 * 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  const goHub = () => setScreen({ name: 'hub' });

  const afterBreak = async (next) => {
    await sdk.midgame();
    setScreen(next);
  };

  const handleClaim = () => {
    const claimed = claimGoals(progress, today);
    setProgress(claimed.progress);
    if (claimed.gained > 0) setToast(t('hintsGained', { n: claimed.gained }));
  };

  if (screen.name === 'trails') {
    return <Trails progress={progress} go={setScreen} onBack={goHub} />;
  }

  if (screen.name === 'climb') {
    return (
      <ClimbScreen
        rankIndex={screen.rankIndex}
        unlocked={progress.climb.unlocked}
        wins={progress.climb.wins}
        onWin={(rankIndex) => updateProgress((current) => recordClimbWin(current, rankIndex, today))}
        onNewGame={async (rankIndex) => {
          await sdk.midgame();
          setScreen({ name: 'climb', rankIndex });
        }}
        onBack={goHub}
      />
    );
  }

  if (screen.name === 'daily') {
    const puzzle = dailyPuzzle(today);
    return (
      <PuzzleScreen
        key={puzzle.id}
        puzzle={puzzle}
        title={t('dailyTitle')}
        pathMap={(
          <PathMap
            nodes={streakNodes(progress, today)}
            label={t('streakMapLabel')}
            caption={t('dailyStreak', { n: liveStreak(progress, today), b: progress.daily.best })}
            testId="streak-map"
          />
        )}
        progress={progress}
        updateProgress={updateProgress}
        onSolved={(stars) => updateProgress((current) => recordDaily(recordPuzzle(current, puzzle.id, stars, today), today))}
        hasNext={false}
        onNext={goHub}
        onBack={goHub}
        tutorial={false}
        onTutorialDone={() => {}}
      />
    );
  }

  if (screen.name === 'puzzle') {
    const puzzle = trailPuzzle(screen.trailIndex, screen.puzzleIndex);
    const trail = TRAILS[screen.trailIndex];
    const tutorial = !progress.tutorialDone && screen.trailIndex === 0 && screen.puzzleIndex === 0;
    const next = followingPuzzle(progress, screen);
    return (
      <PuzzleScreen
        key={puzzle.id}
        puzzle={puzzle}
        title={`${t(`trail_${trail.id}`)} · ${screen.puzzleIndex + 1}/${trail.puzzles.length}`}
        pathMap={(
          <PathMap
            nodes={trailNodes(progress, screen.trailIndex, screen.puzzleIndex)}
            label={t('trailMapLabel')}
            caption={t('trailMapCaption', {
              s: starsIn(progress, trail), max: trail.puzzles.length * 3, d: solvedIn(progress, trail), n: trail.puzzles.length,
            })}
            testId="trail-map"
          />
        )}
        progress={progress}
        updateProgress={updateProgress}
        onSolved={(stars) => updateProgress((current) => recordPuzzle(current, puzzle.id, stars, today))}
        hasNext={Boolean(next)}
        onNext={() => next && afterBreak({ name: 'puzzle', ...next })}
        onBack={goHub}
        tutorial={tutorial}
        onTutorialDone={() => updateProgress(finishTutorial)}
      />
    );
  }

  return (
    <>
      <Hub
        progress={progress}
        today={today}
        go={setScreen}
        onClaim={handleClaim}
        onTheme={(theme) => updateProgress((current) => setTheme(current, theme))}
      />
      {toast && <p className="cg-toast" role="status">{toast}</p>}
    </>
  );
};

export default CrazyApp;
