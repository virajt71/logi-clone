import { expect, it } from 'vitest';
import { listsAgent } from './options-plus';

it('tells whether the Options+ agent is in the task list', () => {
  expect(listsAgent('"logioptionsplus_agent.exe","9448","Console","1","86,824 K"\r\n')).toBe(true);
  expect(listsAgent('INFO: No tasks are running which match the specified criteria.\r\n')).toBe(false);
});
