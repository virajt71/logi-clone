import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readSaved, writeSaved } from './saved';

describe('saved device settings', () => {
  it('come back as written, and as nothing when missing or broken', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logi-saved-'));
    expect(readSaved(dir)).toEqual({});
    writeSaved(dir, { apps: {} });
    expect(readSaved(dir)).toEqual({ apps: {} });
    fs.writeFileSync(path.join(dir, 'device-settings.json'), 'not json');
    expect(readSaved(dir)).toEqual({});
    fs.rmSync(dir, { recursive: true });
  });
});
