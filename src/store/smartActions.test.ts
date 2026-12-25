import { expect, it } from 'vitest';
import { removeSmartAction, saveSmartAction, useSmartActions } from './smartActions';

it('saves only complete smart actions', () => {
  expect(saveSmartAction({ trigger: '', steps: ['Text'], label: '' })).toBe(false);
  expect(saveSmartAction({ trigger: 'Device', steps: [], label: '' })).toBe(false);
  expect(saveSmartAction({ trigger: 'Device', steps: ['Text'], label: '' })).toBe(true);
  const [first] = useSmartActions.getState().saved;
  expect(first!.name).toBe('Smart Action 1');
  removeSmartAction(first!.id);
  expect(useSmartActions.getState().saved).toEqual([]);
});
