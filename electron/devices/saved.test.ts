import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { readSaved, writeSaved } from './saved';

describe('saved device settings', () => {
  const fresh = () => fs.mkdtempSync(path.join(os.tmpdir(), 'tactile-saved-'));
  const file = (dir: string) => path.join(dir, 'device-settings.json');

  it('come back as written, and as nothing when missing', () => {
    const dir = fresh();
    expect(readSaved(dir)).toEqual({});
    writeSaved(dir, { apps: {} });
    expect(readSaved(dir)).toEqual({ apps: {} });
    expect(JSON.parse(fs.readFileSync(file(dir), 'utf8'))).toEqual({ version: 1, settings: { apps: {} } });
    fs.rmSync(dir, { recursive: true });
  });

  it('reads a bare file from before the version', () => {
    const dir = fresh();
    fs.writeFileSync(file(dir), JSON.stringify({ disabledKeys: ['Caps Lock'] }));
    expect(readSaved(dir)).toEqual({ disabledKeys: ['Caps Lock'] });
    fs.rmSync(dir, { recursive: true });
  });

  it('moves a broken file aside and says so', () => {
    const dir = fresh();
    const report = vi.fn();
    fs.writeFileSync(file(dir), 'not json');
    expect(readSaved(dir, report)).toEqual({});
    expect(report).toHaveBeenCalledOnce();
    const aside = fs.readdirSync(dir).filter((f) => f.startsWith('device-settings.json.corrupt-'));
    expect(aside).toHaveLength(1);
    expect(fs.readFileSync(path.join(dir, aside[0]!), 'utf8')).toBe('not json');
    fs.rmSync(dir, { recursive: true });
  });

  it('never writes over a file from a newer version', () => {
    const dir = fresh();
    const newer = JSON.stringify({ version: 2, settings: { apps: {} } });
    fs.writeFileSync(file(dir), newer);
    const report = vi.fn();
    expect(readSaved(dir, report)).toEqual({});
    writeSaved(dir, { disabledKeys: [] }, report);
    expect(fs.readFileSync(file(dir), 'utf8')).toBe(newer);
    expect(report).toHaveBeenCalled();
    fs.rmSync(dir, { recursive: true });
  });
});
