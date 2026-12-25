import { expect, it } from 'vitest';
import { greeting } from './greeting';

it('greets by time of day', () => {
  expect([0, 5, 12, 17].map(greeting)).toEqual(['Good Evening', 'Good Morning', 'Good Afternoon', 'Good Evening']);
});
