import { expect, it } from 'vitest';
import { canAddComputer } from './types';

it('offers another computer only while an Easy-Switch channel is left for it', () => {
  // This computer takes one of the three channels, so two more may be paired.
  expect(canAddComputer(0)).toBe(true);
  expect(canAddComputer(1)).toBe(true);
  expect(canAddComputer(2)).toBe(false);
  expect(canAddComputer(3)).toBe(false);
});
