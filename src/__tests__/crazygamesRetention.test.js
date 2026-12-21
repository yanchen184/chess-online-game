import { emptyProgress, recordClimbWin, recordDaily, recordPuzzle } from '../crazygames/progress';
import { rankBadges, RANKS } from '../crazygames/ladder';
import { STREAK_DAYS, streakNodes, trailNodes } from '../crazygames/pathMap';
import { TRAILS } from '../crazygames/puzzles';

const TODAY = '2026-12-22';

describe('rank badges', () => {
  it('starts with every badge locked', () => {
    const badges = rankBadges(emptyProgress());
    expect(badges).toHaveLength(RANKS.length);
    expect(badges.every((badge) => !badge.earned)).toBe(true);
  });

  it('earns a badge for each camp with a win', () => {
    let progress = recordClimbWin(emptyProgress(), 0, TODAY);
    progress = recordClimbWin(progress, 1, TODAY);
    expect(rankBadges(progress).filter((badge) => badge.earned).map((badge) => badge.id)).toEqual([RANKS[0].id, RANKS[1].id]);
  });
});

describe('trail path map', () => {
  it('marks the current, solved, open and locked puzzles', () => {
    const first = TRAILS[0].puzzles[0].id;
    const progress = recordPuzzle(emptyProgress(), first, 3, TODAY);
    const nodes = trailNodes(progress, 0, 1);
    expect(nodes).toHaveLength(TRAILS[0].puzzles.length);
    expect(nodes[0]).toEqual({ state: 'done', stars: 3 });
    expect(nodes[1].state).toBe('current');
    expect(nodes.slice(2).every((node) => node.state === 'open' || node.state === 'locked')).toBe(true);
  });
});

describe('streak path map', () => {
  it('shows seven days ending today with nothing solved', () => {
    const nodes = streakNodes(emptyProgress(), TODAY);
    expect(nodes).toHaveLength(STREAK_DAYS);
    expect(nodes[STREAK_DAYS - 1].state).toBe('current');
    expect(nodes.slice(0, -1).every((node) => node.state === 'locked')).toBe(true);
  });

  it('fills the live streak days', () => {
    let progress = recordDaily(emptyProgress(), '2026-12-20');
    progress = recordDaily(progress, '2026-12-21');
    progress = recordDaily(progress, TODAY);
    const states = streakNodes(progress, TODAY).map((node) => node.state);
    expect(states.slice(-3)).toEqual(['done', 'done', 'done']);
    expect(states.slice(0, -3).every((state) => state === 'locked')).toBe(true);
  });

  it('keeps the streak from yesterday while today is still open', () => {
    const progress = recordDaily(recordDaily(emptyProgress(), '2026-12-20'), '2026-12-21');
    const states = streakNodes(progress, TODAY).map((node) => node.state);
    expect(states.slice(-3)).toEqual(['done', 'done', 'current']);
  });
});
