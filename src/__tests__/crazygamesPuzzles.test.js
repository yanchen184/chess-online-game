import { Chess } from 'chess.js';
import data from '../crazygames/data/puzzles.json';
import { fenToGame } from '../crazygames/chess/fen';
import { mateDistance } from '../crazygames/chess/mateSolver';
import { opponentReply, requestOf, startPuzzle, tryMove } from '../crazygames/puzzleSession';
import { fromGame } from '../engine/position';

const TRAIL_COUNT = 5;
const PER_TRAIL = 12;
const all = [...data.trails.flatMap((trail) => trail.puzzles), ...data.daily];

describe('puzzles.json', () => {
  it('has five trails of twelve puzzles, a daily pool, and unique ids and positions', () => {
    expect(data.trails).toHaveLength(TRAIL_COUNT);
    data.trails.forEach((trail) => expect(trail.puzzles).toHaveLength(PER_TRAIL));
    expect(data.daily.length).toBeGreaterThan(0);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    expect(new Set(all.map((p) => p.fen)).size).toBe(all.length);
  });

  it.each(all.map((p) => [p.id, p]))('%s: chess.js accepts the line and it ends in mate', (id, puzzle) => {
    const chess = new Chess(puzzle.fen);
    expect(puzzle.line).toHaveLength(puzzle.mateIn * 2 - 1);
    puzzle.line.forEach((uci) => {
      chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    });
    expect(chess.isCheckmate()).toBe(true);
  });

  it.each(all.map((p) => [p.id, p]))('%s: the game rules play the line to a solved puzzle', (id, puzzle) => {
    let session = startPuzzle(puzzle);
    puzzle.line.forEach((uci, ply) => {
      if (ply % 2 === 0) {
        const step = tryMove(session, requestOf(uci));
        expect(step.ok).toBe(true);
        session = step.session;
      } else {
        session = opponentReply(session).session;
      }
    });
    expect(session.solved).toBe(true);
  });

  it.each(all.map((p) => [p.id, p]))('%s: no mate is shorter than the stated length', (id, puzzle) => {
    const game = fenToGame(puzzle.fen);
    expect(mateDistance(fromGame(game.board, game.currentTurn, game.lastMove), puzzle.mateIn)).toBe(puzzle.mateIn);
  });
});
