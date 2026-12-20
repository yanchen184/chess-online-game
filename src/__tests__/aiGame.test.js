import '@testing-library/jest-dom';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import AiGame from '../pages/AiGame';
import { aiGameReducer, newAiGame } from '../pages/aiGameState';
import { aiGamePath, parseAiParams } from '../pages/aiGameParams';

const AI_REPLY_TIMEOUT = { timeout: 5000 };

const squareOf = (container, position) => {
  const labels = (kind) => [...container.querySelectorAll(`.${kind}-label`)].map((label) => label.textContent);
  const index = labels('rank').indexOf(position[1]) * 8 + labels('file').indexOf(position[0]);
  return container.querySelectorAll('.chess-square')[index];
};

const pieceAt = (container, position) => squareOf(container, position).querySelector('[data-piece]')?.dataset.piece;

const LocationProbe = () => <p data-testid="location">{useLocation().search}</p>;

const openAiGame = (search) =>
  render(
    <MemoryRouter initialEntries={[`/ai${search}`]}>
      <Routes>
        <Route path="/ai" element={<><AiGame /><LocationProbe /></>} />
        <Route path="/games" element={<p>對局列表</p>} />
      </Routes>
    </MemoryRouter>
  );

describe('對電腦網址參數', () => {
  test('aiGamePath 與 parseAiParams 互為反函式，不認得的值回預設', () => {
    const path = aiGamePath({ level: 'normal', color: 'black', timeControl: '5+3' });
    expect(parseAiParams(new URLSearchParams(path.split('?')[1]))).toEqual({
      level: 'normal', color: 'black', timeControl: '5+3',
    });
    expect(parseAiParams(new URLSearchParams('level=hard&color=red&tc=1'))).toEqual({
      level: 'easy', color: 'white', timeControl: 'none',
    });
  });
});

describe('對電腦對局狀態', () => {
  const settings = { level: 'easy', color: 'white', timeControl: '10+0' };

  test('時間用完判負，對方勝', () => {
    const game = newAiGame(settings, 0);
    expect(aiGameReducer(game, { type: 'timeout', now: 1000 })).toBe(game);
    const flagged = aiGameReducer(game, { type: 'timeout', now: 10 * 60 * 1000 + 1 });
    expect(flagged).toMatchObject({ status: 'completed', winner: 'black', winReason: 'Timeout' });
  });

  test('非法步不改變局面', () => {
    const game = newAiGame(settings, 0);
    expect(aiGameReducer(game, { type: 'move', move: { from: 'e2', to: 'e5' }, now: 1 })).toBe(game);
  });

  test('投降判對方勝；結束後不再接受走子', () => {
    const resigned = aiGameReducer(newAiGame(settings, 0), { type: 'resign', now: 1 });
    expect(resigned).toMatchObject({ status: 'completed', winner: 'black', winReason: 'Resignation' });
    expect(aiGameReducer(resigned, { type: 'move', move: { from: 'e2', to: 'e4' }, now: 2 })).toBe(resigned);
  });

  test('5+3 每走一步加 3 秒', () => {
    const game = newAiGame({ ...settings, timeControl: '5+3' }, 0);
    const next = aiGameReducer(game, { type: 'move', move: { from: 'e2', to: 'e4' }, now: 2000 });
    expect(next.clock.white).toBe(5 * 60 * 1000 - 2000 + 3000);
  });
});

describe('對電腦畫面', () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = () => {};
  });

  test('玩家執白走一步，電腦先高亮起訖格再回一步', async () => {
    const { container } = openAiGame('?level=easy&color=white&tc=none');
    expect(screen.getByText('電腦（簡單）')).toBeInTheDocument();

    fireEvent.click(squareOf(container, 'e2'));
    fireEvent.click(squareOf(container, 'e4'));
    expect(pieceAt(container, 'e4')).toBe('white-pawn');
    expect(screen.getByTestId('ai-turn')).toHaveTextContent('電腦思考中');

    await waitFor(() => expect(container.querySelector('.pending-from')).not.toBeNull(), AI_REPLY_TIMEOUT);
    await waitFor(() => expect(screen.getByTestId('ai-turn')).toHaveTextContent('你的回合'), AI_REPLY_TIMEOUT);
    expect(container.querySelector('.pending-from')).toBeNull();
    expect(container.querySelectorAll('.move-notation')).toHaveLength(2);
  });

  test('玩家執黑時電腦先走，棋盤翻轉成黑方在下', async () => {
    const { container } = openAiGame('?level=normal&color=black&tc=10%2B0');
    const ranks = [...container.querySelectorAll('.rank-label')].map((label) => label.textContent);
    expect(ranks[0]).toBe('1');
    await waitFor(() => expect(container.querySelectorAll('.move-notation')).toHaveLength(1), AI_REPLY_TIMEOUT);
    expect(screen.getByTestId('ai-turn')).toHaveTextContent('你的回合');
  });

  test('投降後顯示結果，換邊改執黑、再來一局重新開始', async () => {
    const { container } = openAiGame('?level=easy&color=white&tc=none');
    fireEvent.click(screen.getByRole('button', { name: '投降' }));
    fireEvent.click(screen.getAllByRole('button', { name: '投降' }).at(-1));
    expect(screen.getByTestId('ai-result')).toHaveTextContent('你輸了');
    expect(screen.getByTestId('ai-result')).toHaveTextContent('黑方勝');
    expect(screen.getByRole('link', { name: '回遊戲王大廳' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '再來一局' }));
    expect(screen.queryByTestId('ai-result')).toBeNull();
    expect(pieceAt(container, 'e2')).toBe('white-pawn');

    fireEvent.click(screen.getByRole('button', { name: '投降' }));
    fireEvent.click(screen.getAllByRole('button', { name: '投降' }).at(-1));
    fireEvent.click(screen.getByRole('button', { name: /換邊/ }));
    expect(screen.getByTestId('location')).toHaveTextContent('color=black');
    await waitFor(() => expect(container.querySelectorAll('.move-notation')).toHaveLength(1), AI_REPLY_TIMEOUT);
  });
});
