// Plays one full ladder game (White, camp 0) in the CrazyGames package until the result
// overlay appears, then screenshots the end. Moves are picked by a 2-ply material search
// over the position read from the board DOM.
// Run from the repo root: node crazygames/checkmate-climb/test/climb-full.mjs
// CG_CHANNEL=chrome|msedge picks an installed browser; CG_OUT overrides the output folder.
import fs from 'node:fs';
import path from 'node:path';
import { Chess } from 'chess.js';
import { unzipToTemp, serve } from '../../tools/harness.mjs';
import { openCrazy } from '../../tools/cg-harness.mjs';

const SLUG = 'checkmate-climb';
const OUT = process.env.CG_OUT ? path.resolve(process.env.CG_OUT) : path.resolve('crazygames', SLUG, 'test');
const ZIP = path.resolve('crazygames', SLUG, `${SLUG}-crazygames.zip`);
const MAX_MOVES = 200;
const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const TYPES = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const testId = (id) => `[data-testid="${id}"]`;
fs.mkdirSync(OUT, { recursive: true });

const readBoard = (page) => page.$$eval('[data-square]', (els) => els.map((e) => e.getAttribute('aria-label')));

function toChess(labels) {
  const game = new Chess();
  game.clear();
  labels.forEach((label) => {
    const [square, color, kind] = label.split(' ');
    if (kind && TYPES[kind.toLowerCase()]) game.put({ type: TYPES[kind.toLowerCase()], color: color === 'White' ? 'w' : 'b' }, square);
  });
  const fen = game.fen().split(' ');
  const has = (sq, p) => game.get(sq) && `${game.get(sq).color}${game.get(sq).type}` === p;
  const rights = [
    has('e1', 'wk') && has('h1', 'wr') ? 'K' : '', has('e1', 'wk') && has('a1', 'wr') ? 'Q' : '',
    has('e8', 'bk') && has('h8', 'br') ? 'k' : '', has('e8', 'bk') && has('a8', 'br') ? 'q' : '',
  ].join('') || '-';
  return new Chess([fen[0], 'w', rights, '-', '0', '1'].join(' '));
}

function material(game) {
  return game.board().flat().filter(Boolean)
    .reduce((sum, p) => sum + (p.color === 'w' ? 1 : -1) * VALUES[p.type], 0);
}

function score(game) {
  if (game.isCheckmate()) return game.turn() === 'w' ? -1000 : 1000;
  if (game.isDraw()) return -50;
  return material(game);
}

function pickMove(game) {
  let best = null;
  let bestScore = -Infinity;
  game.moves({ verbose: true }).forEach((move) => {
    game.move(move);
    let worst = Infinity;
    if (game.isGameOver()) worst = score(game);
    else {
      game.moves({ verbose: true }).forEach((reply) => {
        game.move(reply);
        worst = Math.min(worst, score(game));
        game.undo();
      });
    }
    const value = worst + (move.captured ? 0.01 : 0) + Math.random() * 0.001;
    if (value > bestScore) { bestScore = value; best = move; }
    game.undo();
  });
  return best;
}

const zip = unzipToTemp(ZIP);
const server = await serve(zip.dir);
const run = await openCrazy(server.url, { viewport: { width: 1440, height: 900 } });
const { page, log } = run;
await page.waitForSelector(`${testId('tutorial')}, ${testId('camp-0')}`);
if (await page.locator(testId('tutorial')).isVisible()) {
  await page.click(`${testId('tutorial')} button`);
  await page.click('.cg-btn.ghost.small');
}
await page.click(testId('camp-0'));
await page.waitForSelector(testId('cg-board'));

let moves = 0;
while (moves < MAX_MOVES && !(await page.locator(testId('climb-result')).isVisible())) {
  await page.waitForFunction(() => document.querySelector('[data-testid="climb-result"]')
    || !document.querySelector('[data-testid="cg-board"]').classList.contains('locked'), null, { timeout: 30000 });
  if (await page.locator(testId('climb-result')).isVisible()) break;
  const before = await readBoard(page);
  const move = pickMove(toChess(before));
  if (!move) break;
  await page.click(`[data-square="${move.from}"]`);
  await page.click(`[data-square="${move.to}"]`);
  if (move.promotion) {
    await page.locator('.cg-promotion-option').filter({ hasText: /queen|后/i }).first().click()
      .catch(() => page.locator('.cg-promotion-option').first().click());
  }
  moves += 1;
  await page.waitForFunction((prev) => {
    const now = [...document.querySelectorAll('[data-square]')].map((e) => e.getAttribute('aria-label')).join('|');
    return now !== prev;
  }, before.join('|'), { timeout: 10000 });
  await page.waitForTimeout(150);
}

await page.waitForTimeout(1000);
const finished = await page.locator(testId('climb-result')).isVisible();
const resultText = finished ? (await page.locator(testId('climb-result')).innerText()).replace(/\s+/g, ' ') : '';
const badge = await page.locator(testId('badge-new')).isVisible().catch(() => false);
await page.screenshot({ path: path.join(OUT, '10-climb-complete.png') });
const summary = { finished, moves, resultText, badgeShown: badge, pageErrors: log.pageErrors, consoleErrors: log.consoleErrors };
fs.writeFileSync(path.join(OUT, 'climb-full.json'), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary));
await run.browser.close();
server.close();
process.exit(finished && log.pageErrors.length === 0 ? 0 : 1);
