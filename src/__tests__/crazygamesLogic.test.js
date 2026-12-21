import { fenToGame } from '../crazygames/chess/fen';
import { hintMove, keepsForcedMate, mateDistance } from '../crazygames/chess/mateSolver';
import { hintFor, opponentReply, startPuzzle, tryMove } from '../crazygames/puzzleSession';
import {
  addHints, claimGoals, dateKey, emptyProgress, finishTutorial, liveStreak, MAX_HINTS, recordClimbWin, recordDaily,
  recordPuzzle, sanitize, setTheme, spendHint, starsFor, totalStars, unlockedThemes,
} from '../crazygames/progress';
import { keysOf, LANGS, setLang, t } from '../crazygames/i18n';
import { RANKS } from '../crazygames/ladder';
import { fromGame } from '../engine/position';
import { getPieceAtPosition } from '../utils/chess';

const MATE_IN_1 = '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1';
const MATE_IN_2 = 'k7/8/2K5/8/8/8/8/7R w - - 0 1';
const posOf = (fen) => {
  const game = fenToGame(fen);
  return fromGame(game.board, game.currentTurn, game.lastMove);
};

describe('fenToGame', () => {
  it('places pieces and side to move', () => {
    const game = fenToGame('4k3/8/8/8/8/8/8/R3K2R b KQ - 0 1');
    expect(game.currentTurn).toBe('black');
    expect(getPieceAtPosition(game.board, 'a1')).toMatchObject({ type: 'rook', color: 'white', hasMoved: false });
    expect(getPieceAtPosition(game.board, 'e8')).toMatchObject({ type: 'king', color: 'black', hasMoved: true });
  });

  it('rejects malformed FEN and en passant squares', () => {
    expect(() => fenToGame('not a fen')).toThrow();
    expect(() => fenToGame('4k3/8/8/8/4P3/8/8/4K3 b - e3 0 1')).toThrow();
  });
});

describe('mate solver', () => {
  it('measures mate distance', () => {
    expect(mateDistance(posOf(MATE_IN_1), 3)).toBe(1);
    expect(mateDistance(posOf(MATE_IN_2), 3)).toBe(2);
  });

  it('checks whether a move keeps a forced mate', () => {
    const game = fenToGame(MATE_IN_1);
    expect(keepsForcedMate(game, { from: 'a1', to: 'a8' }, 1)).toBe(true);
    expect(keepsForcedMate(game, { from: 'a1', to: 'a7' }, 1)).toBe(false);
    expect(hintMove(game, 1)).toMatchObject({ from: 'a1', to: 'a8' });
  });
});

describe('puzzle session', () => {
  const puzzle = { id: 'basecamp-1', fen: MATE_IN_1, mateIn: 1, line: ['a1a8'] };

  it('solves on the mating move and rejects other moves', () => {
    const session = startPuzzle(puzzle);
    expect(tryMove(session, { from: 'a1', to: 'a2' }).ok).toBe(false);
    const solved = tryMove(session, { from: 'a1', to: 'a8' });
    expect(solved.ok).toBe(true);
    expect(solved.session.solved).toBe(true);
  });

  it('plays a full mate in 2 through the defender', () => {
    const mateIn2 = { id: 'ridge-1', fen: MATE_IN_2, mateIn: 2, line: [] };
    let session = startPuzzle(mateIn2);
    const first = hintFor(session);
    const step = tryMove(session, first);
    expect(step.ok).toBe(true);
    session = opponentReply(step.session).session;
    expect(session.movesLeft).toBe(1);
    const finish = tryMove(session, hintFor(session));
    expect(finish.session.solved).toBe(true);
  });
});

describe('progress', () => {
  const today = '2026-12-22';

  it('scores stars by hints and mistakes', () => {
    expect(starsFor({ hintsUsed: 0, mistakes: 0 })).toBe(3);
    expect(starsFor({ hintsUsed: 1, mistakes: 0 })).toBe(2);
    expect(starsFor({ hintsUsed: 2, mistakes: 3 })).toBe(1);
  });

  it('keeps best stars and counts the solve goal', () => {
    let p = recordPuzzle(emptyProgress(), 'basecamp-1', 2, today);
    p = recordPuzzle(p, 'basecamp-1', 1, today);
    expect(p.puzzles['basecamp-1']).toBe(2);
    expect(p.goals.solve3).toBe(2);
    expect(totalStars(p)).toBe(2);
  });

  it('extends the daily streak only on consecutive days', () => {
    let p = recordDaily(emptyProgress(), '2026-12-20');
    p = recordDaily(p, '2026-12-21');
    expect(p.daily.streak).toBe(2);
    expect(liveStreak(p, today)).toBe(2);
    expect(liveStreak(p, '2026-12-24')).toBe(0);
    p = recordDaily(p, '2026-12-24');
    expect(p.daily).toMatchObject({ streak: 1, best: 2 });
  });

  it('unlocks the next camp on a climb win', () => {
    const p = recordClimbWin(emptyProgress(), 0, today);
    expect(p.climb.unlocked).toBe(1);
    expect(recordClimbWin(p, RANKS.length - 1, today).climb.unlocked).toBe(RANKS.length - 1);
  });

  it('claims each goal once and pays a bonus for all three', () => {
    let p = recordPuzzle(recordPuzzle(recordPuzzle(emptyProgress(), 'a-1', 3, today), 'a-2', 3, today), 'a-3', 3, today);
    const first = claimGoals(p, today);
    expect(first.gained).toBe(1);
    expect(claimGoals(first.progress, today).gained).toBe(0);
    p = recordClimbWin(recordDaily(first.progress, today), 0, today);
    const second = claimGoals(p, today);
    expect(second.gained).toBe(3);
  });

  it('caps hints and themes', () => {
    expect(addHints(emptyProgress(), 50).hints).toBe(MAX_HINTS);
    expect(spendHint({ ...emptyProgress(), hints: 0 }).hints).toBe(0);
    expect(unlockedThemes(emptyProgress())).toEqual(['meadow']);
    expect(setTheme(emptyProgress(), 'gold').theme).toBe('meadow');
    expect(finishTutorial(emptyProgress()).tutorialDone).toBe(true);
  });

  it('sanitizes untrusted saves', () => {
    expect(sanitize(null)).toEqual(emptyProgress());
    const cleaned = sanitize({ puzzles: { 'basecamp-1': 3, bad: 9, 'x-1': 7 }, hints: -4, theme: 'nope' });
    expect(cleaned.puzzles).toEqual({ 'basecamp-1': 3 });
    expect(cleaned.hints).toBeGreaterThanOrEqual(0);
    expect(cleaned.theme).toBe('meadow');
  });

  it('formats local dates', () => {
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('i18n', () => {
  afterEach(() => setLang('en'));

  it('has the same keys in every language', () => {
    LANGS.forEach((lang) => expect(keysOf(lang).sort()).toEqual(keysOf('en').sort()));
  });

  it('interpolates and falls back to English', () => {
    setLang('zh');
    expect(t('mateIn', { n: 2 })).toBe('2 步殺');
    setLang('fr');
    expect(t('mateIn', { n: 2 })).toBe('Mate in 2');
  });
});
