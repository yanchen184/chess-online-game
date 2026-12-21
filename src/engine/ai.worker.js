/* eslint-disable no-restricted-globals */
import { chooseMove } from './search';
import { LEVELS } from './levels';

self.onmessage = ({ data }) => {
  const { id, game, levelId, level } = data;
  try {
    self.postMessage({ id, move: chooseMove(game, level ?? LEVELS[levelId]) });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
