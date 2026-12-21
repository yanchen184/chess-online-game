/**
 * 產生殘局謎題：引擎自我對弈，收集「剛好 N 步殺、第一步唯一」的局面。
 * 用法：npx vite-node scripts/gen-puzzles.mjs [輸出路徑]
 * 亂數有固定種子，同一版引擎重跑會得到同一份檔案。
 */
import { writeFileSync } from 'node:fs';
import {
  fromGame, inCheck, legalMoves, makeMove, nameOf, unmakeMove,
} from '../src/engine/position.js';
import { scoreRootMoves } from '../src/engine/search.js';
import { initialPosition } from '../src/utils/chess/index.js';
import {
  attackerMates, longestDefence, matingFirstMoves,
} from '../src/crazygames/chess/mateSolver.js';

const OUTPUT = process.argv[2] ?? 'src/crazygames/data/puzzles.json';
const TARGET = { 1: 100, 2: 200, 3: 30 };
const MAX_GAMES = 6000;
const MATE3_EVERY = 3;

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = mulberry32(20261222);

const LETTERS = ['', 'p', 'n', 'b', 'r', 'q', 'k'];
function toFen(pos) {
  const ranks = [];
  for (let rank = 7; rank >= 0; rank -= 1) {
    let text = '';
    let empty = 0;
    for (let file = 0; file < 8; file += 1) {
      const code = pos.sq[rank * 16 + file];
      if (code === 0) {
        empty += 1;
      } else {
        if (empty) text += empty;
        empty = 0;
        const letter = LETTERS[Math.abs(code)];
        text += code > 0 ? letter.toUpperCase() : letter;
      }
    }
    if (empty) text += empty;
    ranks.push(text);
  }
  const castle = ['K', 'Q', 'k', 'q'].filter((_, i) => pos.castle & (1 << i)).join('') || '-';
  return `${ranks.join('/')} ${pos.side === 1 ? 'w' : 'b'} ${castle} - 0 1`;
}

const uci = (move) => `${nameOf(move.from)}${nameOf(move.to)}${move.promo ? LETTERS[move.promo] : ''}`;
const material = (pos, side) => {
  const values = [0, 1, 3, 3, 5, 9, 0];
  let total = 0;
  for (let s = 0; s < 128; s += 1) if ((s & 0x88) === 0 && pos.sq[s] * side > 0) total += values[Math.abs(pos.sq[s])];
  return total;
};

function solutionLine(pos, n) {
  const line = [];
  const played = [];
  for (let left = n; left >= 1; left -= 1) {
    const [move] = matingFirstMoves(pos, left);
    line.push(uci(move));
    played.push([move, makeMove(pos, move)]);
    if (left === 1) break;
    const reply = longestDefence(pos, left - 1);
    line.push(uci(reply));
    played.push([reply, makeMove(pos, reply)]);
  }
  for (let i = played.length - 1; i >= 0; i -= 1) {
    const [move, undo] = played[i];
    unmakeMove(pos, move, undo);
  }
  return line;
}

function difficulty(pos, move) {
  const undo = makeMove(pos, move);
  const check = inCheck(pos, pos.side);
  unmakeMove(pos, move, undo);
  return (check ? 0 : 3) + (move.captured ? 0 : 1) + legalMoves(pos).length / 25;
}

function classify(pos, ply) {
  if (ply < 12 || pos.ep >= 0) return null;
  const attacker = material(pos, pos.side);
  const defender = material(pos, -pos.side);
  if (attacker - defender > 12 || attacker + defender < 6) return null;
  if (attackerMates(pos, 1)) {
    const firsts = matingFirstMoves(pos, 1);
    return firsts.length === 1 ? { n: 1, first: firsts[0] } : null;
  }
  if (attackerMates(pos, 2)) {
    const firsts = matingFirstMoves(pos, 2);
    return firsts.length === 1 ? { n: 2, first: firsts[0] } : null;
  }
  if (ply % MATE3_EVERY === 0 && attackerMates(pos, 3)) {
    const firsts = matingFirstMoves(pos, 3);
    return firsts.length === 1 ? { n: 3, first: firsts[0] } : null;
  }
  return null;
}

function pickMove(pos, history) {
  const moves = legalMoves(pos);
  if (moves.length === 0) return null;
  if (random() < 0.12) return moves[Math.floor(random() * moves.length)];
  const { scored } = scoreRootMoves(pos, { depth: 2, quiesce: true }, history);
  const noisy = scored.map(({ move, score }) => ({ move, score: score + (random() * 2 - 1) * 90 }));
  return noisy.reduce((top, entry) => (entry.score > top.score ? entry : top)).move;
}

function main() {
  const found = { 1: [], 2: [], 3: [] };
  const seen = new Set();
  const started = Date.now();
  for (let game = 0; game < MAX_GAMES; game += 1) {
    if ([1, 2, 3].every((n) => found[n].length >= TARGET[n])) break;
    const start = initialPosition();
    const pos = fromGame(start.board, start.currentTurn, null);
    for (let ply = 0; ply < 140; ply += 1) {
      const placement = toFen(pos);
      const hit = seen.has(placement) ? null : classify(pos, ply);
      if (hit && found[hit.n].length < TARGET[hit.n]) {
        seen.add(placement);
        found[hit.n].push({
          fen: placement,
          mateIn: hit.n,
          line: solutionLine(pos, hit.n),
          difficulty: Number(difficulty(pos, hit.first).toFixed(2)),
        });
      }
      const move = pickMove(pos, []);
      if (!move) break;
      makeMove(pos, move);
    }
    if (game % 50 === 0) {
      const secs = Math.round((Date.now() - started) / 1000);
      process.stdout.write(`game ${game} ${secs}s m1=${found[1].length} m2=${found[2].length} m3=${found[3].length}\n`);
    }
  }
  const byDifficulty = (a, b) => a.difficulty - b.difficulty;
  const m1 = [...found[1]].sort(byDifficulty);
  const m2 = [...found[2]].sort(byDifficulty);
  const m3 = [...found[3]].sort(byDifficulty);
  const strip = ({ fen, mateIn, line }) => ({ fen, mateIn, line });
  const take = (list, count) => list.splice(0, count).map(strip);
  const pickSpread = (list, count) => {
    const step = list.length / count;
    const chosen = Array.from({ length: count }, (_, i) => list[Math.floor(i * step)]);
    chosen.forEach((item) => list.splice(list.indexOf(item), 1));
    return chosen.map(strip);
  };
  const trails = [
    { id: 'basecamp', puzzles: take(m1, 12) },
    { id: 'foothills', puzzles: pickSpread(m1.slice(m1.length / 2), 12) },
    { id: 'ridge', puzzles: take(m2, 12) },
    { id: 'glacier', puzzles: pickSpread(m2.slice(m2.length / 2), 12) },
    { id: 'summit', puzzles: m3.length >= 12 ? pickSpread(m3, 12) : m2.splice(-12).map(strip) },
  ];
  const used = new Set(trails.flatMap((trail) => trail.puzzles.map((p) => p.fen)));
  const rest = [...found[1], ...found[2], ...found[3]].filter((p) => !used.has(p.fen));
  const daily = rest.map(strip).map((p) => ({ p, k: random() }))
    .sort((a, b) => a.k - b.k).map(({ p }) => p);
  trails.forEach((trail) => trail.puzzles.forEach((p, i) => { p.id = `${trail.id}-${i + 1}`; }));
  daily.forEach((p, i) => { p.id = `daily-${i + 1}`; });
  writeFileSync(OUTPUT, `${JSON.stringify({ version: 1, trails, daily })}\n`);
  process.stdout.write(`wrote ${OUTPUT}: trails ${trails.map((t) => t.puzzles.length).join('/')} daily ${daily.length}\n`);
}

main();
