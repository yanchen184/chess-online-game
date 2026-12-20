/* eslint-disable no-restricted-globals */
import { chooseMove } from './search';
import { LEVELS } from './levels';

self.onmessage = ({ data }) => {
  const { id, game, levelId } = data;
  try {
    self.postMessage({ id, move: chooseMove(game, LEVELS[levelId]) });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
