// Plays the CrazyGames package with the SDK in local mode: first-visit puzzle with the
// tutorial, a keyboard-solved puzzle, the hint rewarded ad, the 3-minute midgame cap,
// a ladder game with the undo rewarded ad and a midgame before the rematch, the SDK
// mute setting, saving through SDK data, and touch play at 800x450 and 390x844.
// Run from the repo root: node crazygames/checkmate-climb/test/verify.mjs
// CG_CHANNEL=chrome|msedge picks an installed browser; its screenshots go to test/<channel>/.
// CG_OUT overrides that folder.
import fs from 'node:fs';
import path from 'node:path';
import { unzipToTemp, serve, makeChecker, writeResult } from '../../tools/harness.mjs';
import { openCrazy, initialDownload, checkAdCycle, waitEvent, silent, audible, formatEvents } from '../../tools/cg-harness.mjs';

const SLUG = 'checkmate-climb';
const CHANNEL = process.env.CG_CHANNEL || '';
const OUT = process.env.CG_OUT ? path.resolve(process.env.CG_OUT) : path.resolve('crazygames', SLUG, 'test', CHANNEL);
fs.mkdirSync(OUT, { recursive: true });
const ZIP = path.resolve('crazygames', SLUG, `${SLUG}-crazygames.zip`);
const PUZZLES = JSON.parse(fs.readFileSync(path.resolve('src', 'crazygames', 'data', 'puzzles.json'), 'utf8'));
const TRAIL = PUZZLES.trails[0].puzzles;
const STORAGE_KEY = 'checkmate-climb-v1';
const AD_GAP_SHIFT_MS = 4 * 60 * 1000;
const { check, results } = makeChecker(`${SLUG}${CHANNEL ? ` (${CHANNEL})` : ''}`);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name) });
const testId = (id) => `[data-testid="${id}"]`;
const isPaused = (p) => p.evaluate(() => document.documentElement.dataset.paused === 'true');

const zip = unzipToTemp(ZIP);
check('zip has index.html at its root', zip.hasRootIndex);
check('zip within CrazyGames limits (<=1500 files, <=250 MB)', zip.fileCount <= 1500 && zip.bytes <= 250 * 1024 * 1024, `${zip.fileCount} files, ${(zip.bytes / 1024).toFixed(0)} KB`);
const html = fs.readFileSync(path.join(zip.dir, 'index.html'), 'utf8');
const absolute = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => u.startsWith('/') || (/^https?:/.test(u) && !u.startsWith('https://sdk.crazygames.com/')));
check('index.html only uses relative paths (plus the SDK)', absolute.length === 0, absolute.join(', '));

const server = await serve(zip.dir);

/** Moves the Date.now() clock forward so the 3-minute midgame cap can be tested without waiting. */
const shiftClock = (page, ms) => page.evaluate((delta) => {
  if (!window.__realNow) {
    window.__realNow = Date.now.bind(Date);
    window.__shift = 0;
    Date.now = () => window.__realNow() + window.__shift;
  }
  window.__shift += delta;
}, ms);

/** Plays every player move of a puzzle line by clicking or tapping squares. */
async function solveByPointer(page, puzzle, { tap = false } = {}) {
  for (let i = 0; i < puzzle.line.length; i += 2) {
    const uci = puzzle.line[i];
    await page.waitForSelector(`${testId('cg-board')}:not(.locked)`);
    for (const square of [uci.slice(0, 2), uci.slice(2, 4)]) {
      if (tap) await page.tap(`[data-square="${square}"]`);
      else await page.click(`[data-square="${square}"]`);
    }
    if (uci.length === 5) await page.click(`.cg-promotion-option >> nth=${'qrbn'.indexOf(uci[4])}`);
  }
}

/** Plays every player move of a puzzle line with arrow keys and Enter only. */
async function solveByKeyboard(page, puzzle) {
  const white = puzzle.fen.split(' ')[1] === 'w';
  const screen = (sq) => {
    const row = 8 - Number(sq[1]);
    const col = sq.charCodeAt(0) - 97;
    return white ? [row, col] : [7 - row, 7 - col];
  };
  let cursor = null;
  const walkTo = async (sq) => {
    const [r, c] = screen(sq);
    const [cr, cc] = cursor;
    const keys = [
      ...Array(Math.abs(r - cr)).fill(r > cr ? 'ArrowDown' : 'ArrowUp'),
      ...Array(Math.abs(c - cc)).fill(c > cc ? 'ArrowRight' : 'ArrowLeft'),
    ];
    for (const k of keys) await page.keyboard.press(k);
    await page.keyboard.press('Enter');
    cursor = [r, c];
  };
  for (let i = 0; i < puzzle.line.length; i += 2) {
    await page.waitForSelector(`${testId('cg-board')}:not(.locked)`);
    await page.focus(testId('cg-board'));
    if (!cursor) {
      await page.keyboard.press('ArrowUp');
      cursor = [7, 4];
    }
    const uci = puzzle.line[i];
    await walkTo(uci.slice(0, 2));
    await walkTo(uci.slice(2, 4));
    if (uci.length === 5) await page.click(`.cg-promotion-option >> nth=${'qrbn'.indexOf(uci[4])}`);
  }
}

/** Makes one legal move for the side at the bottom by trying pieces until one shows targets. */
async function playAnyMove(page, color) {
  await page.waitForSelector(`${testId('cg-board')}:not(.locked)`, { timeout: 20000 });
  const own = await page.$$eval(`[data-square][aria-label*=" ${color} "]`, (els) => els.map((e) => e.dataset.square));
  for (const sq of own) {
    await page.click(`[data-square="${sq}"]`);
    const target = await page.$('.cg-square.target, .cg-square.capture');
    if (target) {
      await target.click();
      return sq;
    }
  }
  throw new Error('no legal move found');
}

/** Smallest computed font size among visible text nodes. */
const minFontPx = (page) => page.evaluate(() => {
  let min = Infinity;
  let where = '';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (!node.textContent.trim()) continue;
    const el = node.parentElement;
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (rect.width === 0 || style.visibility === 'hidden' || style.display === 'none') continue;
    const size = parseFloat(style.fontSize);
    if (size < min) {
      min = size;
      where = `${el.className || el.tagName}: ${node.textContent.trim().slice(0, 20)}`;
    }
  }
  return { min, where };
});

const fitsViewport = (page) => page.evaluate(() => (
  document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight
));

// ---- Desktop 1440x900: first visit, puzzles, ads, ladder ----
const desk = await openCrazy(server.url, { viewport: { width: 1440, height: 900 } });
const { page, events, net, log } = desk;
await page.waitForSelector(testId('puzzle-task'), { timeout: 20000 });
check('SDK runs in local mode', (await page.evaluate(() => window.CGBridge.environment)) === 'local');
check('new player lands in the first puzzle with zero clicks', (await page.locator(testId('hub')).count()) === 0);
const task = await page.locator(testId('puzzle-task')).innerText();
check('English text for an en-US locale', /to move: mate in 1/.test(task), task);
check('in-play tutorial shown with a skip button', await page.locator(`${testId('tutorial')} button`).isVisible());
check('gameplay start sent when the first puzzle opens', (await waitEvent(events, 'gameplay start')) >= 0);
const dl = initialDownload(events, net);
check('initial download before gameplay start <= 20 MB', dl && dl.gameBytes + dl.sdkBytes <= 20 * 1024 * 1024, dl && `${((dl.gameBytes + dl.sdkBytes) / 1024).toFixed(0)} KB`);
await page.waitForTimeout(300);
await shot(page, '01-title.png');

await page.click(`[data-square="${TRAIL[0].line[0].slice(0, 2)}"]`);
check('tutorial advances after selecting a piece', /Dots|圓點/.test(await page.locator(testId('tutorial')).innerText()), await page.locator(testId('tutorial')).innerText());
await page.click(`[data-square="${TRAIL[0].line[0].slice(2, 4)}"]`);
if (TRAIL[0].line.length > 1) await solveByPointer(page, { ...TRAIL[0], line: TRAIL[0].line.slice(2) });
await page.waitForSelector(testId('puzzle-solved'), { timeout: 10000 });
check('mouse solves puzzle 1 and the result card shows', true);
check('happytime sent on a solve', (await waitEvent(events, 'happytime')) >= 0);
check('gameplay stop sent on the result card', (await waitEvent(events, 'gameplay stop')) >= 0);
check('audio is running after play', !(await silent(page)));

let idx = events.length;
await page.click(testId('next'));
await page.waitForSelector(testId('puzzle-task'));
await page.waitForTimeout(500);
check('no midgame ad within 3 minutes of the last ad', events.slice(idx).every((e) => e.name !== 'midgame ad'), formatEvents(events.slice(idx)).join(', '));

await page.focus(testId('cg-board'));
const hintsBefore = await page.locator(testId('hint')).innerText();
await page.keyboard.press('h');
await page.waitForSelector('.cg-square.hinted');
check('H key shows a hint (from square highlighted)', (await page.locator('.cg-square.hinted').count()) >= 1, hintsBefore);
await shot(page, '02-play.png');
await solveByKeyboard(page, TRAIL[1]);
await page.waitForSelector(testId('puzzle-solved'), { timeout: 10000 });
check('keyboard (arrows + Enter) solves puzzle 2', true);

await shiftClock(page, AD_GAP_SHIFT_MS);
idx = events.length;
let bridgeIdx = log.bridge.length;
await page.click(testId('next'));
check('Next after 3+ minutes requests a midgame ad', (await waitEvent(events, 'midgame ad', idx)) >= 0);
await checkAdCycle(page, log.bridge, { type: 'midgame', isPaused, check, startIdx: bridgeIdx, shotDuring: path.join(OUT, '04-midgame-ad.png') });
await page.waitForSelector(testId('puzzle-task'));
check('puzzle 3 opens after the ad and the game is unpaused', !(await isPaused(page)));
check('audio resumes after the midgame ad', await audible(page));

// Spend the remaining hints, then the next hint is offered behind a rewarded ad.
for (let guard = 0; guard < 12 && !/ad/i.test(await page.locator(testId('hint')).innerText()); guard++) {
  await page.click(testId('hint'));
  await page.waitForTimeout(80);
}
const adLabel = await page.locator(testId('hint')).innerText();
check('hint button turns into a rewarded-ad offer only when hints run out', /ad/i.test(adLabel), adLabel);
idx = events.length;
bridgeIdx = log.bridge.length;
await page.click(testId('hint'));
check('hint button requests a rewarded ad', (await waitEvent(events, 'rewarded ad', idx)) >= 0);
await checkAdCycle(page, log.bridge, { type: 'rewarded', isPaused, check, startIdx: bridgeIdx });
await page.waitForTimeout(300);
const afterAd = await page.locator(testId('hint')).innerText();
check('rewarded ad grants hints (button is no longer an ad offer)', !/ad/i.test(afterAd), afterAd);
await solveByPointer(page, TRAIL[2]);
await page.waitForSelector(testId('puzzle-solved'), { timeout: 10000 });
await page.click(testId('to-hub'));
await page.waitForSelector(testId('hub'));
check('hub shows stars after three solves', /★ [1-9]/.test(await page.locator(testId('stars')).innerText()));
const hintsHub = Number(await page.locator(testId('hints')).innerText());
await page.click(testId('claim'));
await page.waitForTimeout(300);
check('daily goal "solve 3" pays out a hint', Number(await page.locator(testId('hints')).innerText()) === hintsHub + 1, `${hintsHub} -> ${await page.locator(testId('hints')).innerText()}`);
await shot(page, '06-hub-1440.png');
const saved = await page.evaluate((key) => window.CrazyGames.SDK.data.getItem(key), STORAGE_KEY);
check('progress saved through the SDK data module', Boolean(saved) && Object.keys(JSON.parse(saved).puzzles).length === 3, saved && saved.slice(0, 80));

// Ladder: one move each, undo through a rewarded ad, resign, rematch with a midgame ad.
await page.click(testId('camp-0'));
await page.waitForSelector(testId('climb-status'));
const boardLabels = () => page.$$eval('[data-square]', (els) => els.map((e) => e.getAttribute('aria-label')).join('|'));
const startBoard = await boardLabels();
await playAnyMove(page, 'White');
await page.waitForFunction(() => !document.querySelector('[data-testid="undo"]').disabled, null, { timeout: 20000 });
check('computer replies and undo becomes available', true);
const movedBoard = await boardLabels();
idx = events.length;
bridgeIdx = log.bridge.length;
await page.click(testId('undo'));
check('undo requests a rewarded ad', (await waitEvent(events, 'rewarded ad', idx)) >= 0);
await checkAdCycle(page, log.bridge, { type: 'rewarded', isPaused, check, startIdx: bridgeIdx });
await page.waitForTimeout(300);
const undoneBoard = await boardLabels();
check('undo takes back the move pair after the ad', undoneBoard !== movedBoard && undoneBoard === startBoard);
check('only one undo per game (button disabled afterwards)', await page.locator(testId('undo')).isDisabled());
await playAnyMove(page, 'White');
await page.waitForFunction(() => !document.querySelector('.cg-board').classList.contains('locked'), null, { timeout: 20000 });
await page.click(testId('resign'));
await page.waitForSelector(testId('climb-result'));
check('resigning ends the game with a result card', /Defeat/.test(await page.locator(testId('climb-result')).innerText()));
await page.waitForTimeout(300);
await shot(page, '03-end.png');

await shiftClock(page, AD_GAP_SHIFT_MS);
idx = events.length;
bridgeIdx = log.bridge.length;
await page.click(testId('rematch'));
check('rematch after 3+ minutes requests a midgame ad', (await waitEvent(events, 'midgame ad', idx)) >= 0);
await checkAdCycle(page, log.bridge, { type: 'midgame', isPaused, check, startIdx: bridgeIdx });
check('a new ladder game starts after the ad (gameplay start)', (await waitEvent(events, 'gameplay start', idx)) >= 0);

const names = events.map((e) => e.name);
check('SDK loading start/stop come first', names[0] === 'game loading start' && names[1] === 'game loading stop', names.slice(0, 3).join(' > '));
check('exactly two midgame ads, both after the clock moved past 3 minutes', names.filter((n) => n === 'midgame ad').length === 2);
check('no page errors', log.pageErrors.length === 0, log.pageErrors.join(' | '));

await page.reload();
await page.waitForSelector(testId('hub'), { timeout: 20000 });
check('returning player lands on the hub with progress kept', /★ [1-9]/.test(await page.locator(testId('stars')).innerText()));
const deskEvents = formatEvents(events);
await desk.browser.close();

// SDK mute setting must keep the game silent.
const muted = await openCrazy(`${server.url}?muteAudio=true`);
await muted.page.waitForSelector(testId('puzzle-task'), { timeout: 20000 });
await muted.page.click(`[data-square="${TRAIL[0].line[0].slice(0, 2)}"]`);
await muted.page.click(`[data-square="${TRAIL[0].line[0].slice(2, 4)}"]`);
await muted.page.waitForTimeout(500);
check('SDK muteAudio setting silences the game', (await muted.page.evaluate(() => window.CGBridge.isMuted)) && (await silent(muted.page)));
await muted.browser.close();

// Phone-sized iframe 800x450 with touch.
const m800 = await openCrazy(server.url, { viewport: { width: 800, height: 450 }, isMobile: true, hasTouch: true });
await m800.page.waitForSelector(testId('puzzle-task'), { timeout: 20000 });
const font800 = await minFontPx(m800.page);
check('all text >= 11px at 800x450', font800.min >= 11, `${font800.min}px (${font800.where})`);
check('no scrolling needed at 800x450', await fitsViewport(m800.page));
await m800.page.waitForTimeout(300);
await shot(m800.page, '05-mobile-800x450.png');
await solveByPointer(m800.page, TRAIL[0], { tap: true });
await m800.page.waitForSelector(testId('puzzle-solved'), { timeout: 10000 });
check('touch taps solve the puzzle at 800x450', true);
const font800b = await minFontPx(m800.page);
check('result card text >= 11px at 800x450', font800b.min >= 11, `${font800b.min}px (${font800b.where})`);
await m800.page.click(testId('to-hub'));
await m800.page.waitForSelector(testId('hub'));
const font800c = await minFontPx(m800.page);
check('hub text >= 11px at 800x450', font800c.min >= 11, `${font800c.min}px (${font800c.where})`);
await shot(m800.page, '07-hub-800x450.png');
await m800.browser.close();

// Phone portrait 390x844 with touch.
const m390 = await openCrazy(server.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await m390.page.waitForSelector(testId('puzzle-task'), { timeout: 20000 });
await m390.page.waitForTimeout(300);
await shot(m390.page, '08-mobile-390.png');
await solveByPointer(m390.page, TRAIL[0], { tap: true });
await m390.page.waitForSelector(testId('puzzle-solved'), { timeout: 10000 });
check('touch taps solve the puzzle at 390x844', true);
check('no horizontal scrolling at 390x844', await m390.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await m390.page.waitForTimeout(1000);
await shot(m390.page, '09-mobile-390-solved.png');
await m390.browser.close();
server.close();

const summary = {
  browser: CHANNEL || 'playwright-chromium',
  zipBytes: fs.statSync(ZIP).size,
  unpackedBytes: zip.bytes,
  fileCount: zip.fileCount,
  initialDownload: dl,
  events: deskEvents,
};
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
const { passed, total } = writeResult(OUT, SLUG, results, { blocked: [], ...desk.log });
fs.appendFileSync(path.join(OUT, 'result.md'), [
  `Browser: ${summary.browser}`,
  `Initial download before first gameplay start: game files ${(dl.gameBytes / 1024).toFixed(1)} KB in ${dl.gameRequests} requests, SDK ${(dl.sdkBytes / 1024).toFixed(1)} KB`,
  'SDK events (desktop run):',
  ...deskEvents.map((e) => `  - ${e}`),
  '',
].join('\n'));
console.log(`${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
