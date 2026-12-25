import { describe, expect, it } from 'vitest';
import { focusScript, parseFocus } from './focus';

describe('focus reports', () => {
  it('reads the ids after the tag and ignores other lines', () => {
    expect(parseFocus('js: TAG ["brave-browser",""]', 'TAG ')).toEqual(['brave-browser']);
    expect(parseFocus('something else', 'TAG ')).toBeNull();
    expect(parseFocus('TAG {broken', 'TAG ')).toBeNull();
  });

  it('never asks KWin for window titles', () => {
    expect(focusScript('TAG ')).not.toContain('caption');
  });
});
