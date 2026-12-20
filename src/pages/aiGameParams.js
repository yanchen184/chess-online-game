import { LEVEL_IDS } from '../engine/levels';
import { TIME_CONTROL_IDS } from '../utils/chess';

const COLORS = ['white', 'black'];

/** 對電腦對局的網址：設定都放在網址上，重新整理或換邊都只是換網址。 */
export const aiGamePath = ({ level, color, timeControl }) =>
  `/ai?${new URLSearchParams({ level, color, tc: timeControl }).toString()}`;

/**
 * 讀網址上的設定，不認得的值改用預設。
 * @param {URLSearchParams} params
 * @returns {{level: string, color: 'white'|'black', timeControl: string}}
 */
export const parseAiParams = (params) => {
  const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
  return {
    level: pick(params.get('level'), LEVEL_IDS, 'easy'),
    color: pick(params.get('color'), COLORS, 'white'),
    timeControl: pick(params.get('tc'), TIME_CONTROL_IDS, 'none'),
  };
};
