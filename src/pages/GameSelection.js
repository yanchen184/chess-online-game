import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { createGame, parseInvite } from '../services/GameService';
import { LEVELS, LEVEL_IDS } from '../engine/levels';
import { TIME_CONTROLS, TIME_CONTROL_IDS } from '../utils/chess';
import { aiGamePath } from './aiGameParams';
import '../styles/GameSelection.css';

const COLOR_CHOICES = [
  { id: 'white', label: '執白（先走）' },
  { id: 'black', label: '執黑' },
];

/** 一組單選按鈕：用 aria-pressed 標示目前選到哪個，手機好點。 */
const ChoiceGroup = ({ legend, name, options, value, onChange }) => (
  <fieldset className="choice-group" data-testid={`choice-${name}`}>
    <legend>{legend}</legend>
    <div className="choice-options">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`choice-option ${value === option.id ? 'selected' : ''}`}
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  </fieldset>
);

const TIME_CHOICES = TIME_CONTROL_IDS.map((id) => ({ id, label: TIME_CONTROLS[id].label }));
const LEVEL_CHOICES = LEVEL_IDS.map((id) => ({ id, label: LEVELS[id].label }));

/**
 * GameSelection component for selecting game type and creating a new game
 */
const GameSelection = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [selectedGame, setSelectedGame] = useState('chess');
  const [mode, setMode] = useState(searchParams.get('mode') === 'ai' ? 'ai' : 'online');
  const [level, setLevel] = useState('easy');
  const [playerColor, setPlayerColor] = useState('white');
  const [timeControl, setTimeControl] = useState('none');
  const [opponentCode, setOpponentCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Available game types
  const gameTypes = [
    { 
      id: 'chess', 
      name: '西洋棋', 
      description: '經典的國際象棋遊戲，完整實現所有規則包括王車易位、吃過路兵等。',
      icon: '♞'
    },
    { 
      id: '1a2b', 
      name: '1A2B 猜數字', 
      description: '系統出一個4位不同數字的答案，雙方輪流猜，先猜中的獲勝。A表示數字和位置都對，B表示數字對但位置錯。',
      icon: '🔢'
    }
  ];
  
  const handleSelectGame = (gameId) => {
    setSelectedGame(gameId);
  };
  
  const handleCreateGame = async (e) => {
    e.preventDefault();
    
    if (!currentUser) {
      setError('請先登入');
      return;
    }
    
    let opponent;
    try {
      opponent = parseInvite(opponentCode);
    } catch (err) {
      setError(err.message);
      return;
    }

    try {
      setLoading(true);
      setError('');
      const game = await createGame(selectedGame, opponent, selectedGame === 'chess' ? timeControl : 'none');
      navigate(`/games/${game.id}`);
    } catch (err) {
      setError(`建立對局失敗：${err.message}`);
    } finally {
      setLoading(false);
    }
  };
  
  const handleStartAi = (e) => {
    e.preventDefault();
    navigate(aiGamePath({ level, color: playerColor, timeControl }));
  };

  const isAi = selectedGame === 'chess' && mode === 'ai';

  const handleCancel = () => {
    navigate('/games');
  };
  
  return (
    <div className="game-selection-page">
      <h2>選擇遊戲類型</h2>
      
      <div className="game-types-grid">
        {gameTypes.map(game => (
          <div 
            key={game.id}
            className={`game-type-card ${selectedGame === game.id ? 'selected' : ''}`}
            onClick={() => handleSelectGame(game.id)}
          >
            <div className="game-icon">{game.icon}</div>
            <div className="game-info">
              <h3>{game.name}</h3>
              <p>{game.description}</p>
            </div>
          </div>
        ))}
      </div>
      
      {selectedGame === 'chess' && (
        <div className="mode-switch" role="group" aria-label="對局模式">
          <button
            type="button"
            className={`mode-option ${mode === 'online' ? 'selected' : ''}`}
            aria-pressed={mode === 'online'}
            onClick={() => setMode('online')}
          >
            線上對戰
          </button>
          <button
            type="button"
            className={`mode-option ${mode === 'ai' ? 'selected' : ''}`}
            aria-pressed={mode === 'ai'}
            onClick={() => setMode('ai')}
          >
            對電腦
          </button>
        </div>
      )}

      {isAi ? (
        <div className="create-game-form">
          <h3>對電腦</h3>
          <form onSubmit={handleStartAi}>
            <ChoiceGroup legend="難度" name="level" options={LEVEL_CHOICES} value={level} onChange={setLevel} />
            <ChoiceGroup legend="執子" name="color" options={COLOR_CHOICES} value={playerColor} onChange={setPlayerColor} />
            <ChoiceGroup legend="棋鐘" name="time" options={TIME_CHOICES} value={timeControl} onChange={setTimeControl} />
            <div className="form-actions">
              <button type="button" className="cancel-button" onClick={handleCancel}>取消</button>
              <button type="submit" className="create-button">開始對局</button>
            </div>
          </form>
        </div>
      ) : (
      <div className="create-game-form">
        <h3>邀請對手</h3>
        <form onSubmit={handleCreateGame}>
          <div className="form-group">
            <label htmlFor="opponent-code">對手玩家代碼</label>
            <input
              id="opponent-code"
              type="text"
              autoComplete="off"
              value={opponentCode}
              onChange={(e) => setOpponentCode(e.target.value)}
              placeholder="對方「我的對局」頁上的玩家代碼"
              required
            />
          </div>
          
          {selectedGame === 'chess' && (
            <ChoiceGroup legend="棋鐘" name="time" options={TIME_CHOICES} value={timeControl} onChange={setTimeControl} />
          )}

          {error && <div className="error-message">{error}</div>}
          
          <div className="form-actions">
            <button 
              type="button" 
              className="cancel-button"
              onClick={handleCancel}
            >
              取消
            </button>
            
            <button 
              type="submit" 
              className="create-button"
              disabled={loading}
            >
              {loading ? '創建中...' : '創建遊戲'}
            </button>
          </div>
        </form>
      </div>
      )}
    </div>
  );
};

export default GameSelection;