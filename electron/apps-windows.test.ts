import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { programId, programNames, startEntries } from './apps-windows';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logi-start-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('the Start menu', () => {
  it('lists the programs its shortcuts start, without uninstallers and documents', () => {
    fs.mkdirSync(path.join(dir, 'Tools'));
    for (const file of ['Editor.lnk', 'Tools/Uninstall Editor.lnk', 'Tools/Manual.lnk', 'Broken.lnk', 'note.txt']) {
      fs.writeFileSync(path.join(dir, file), '');
    }
    const entries = startEntries((file) => {
      if (file.endsWith('Broken.lnk')) throw new Error('unreadable');
      return file.endsWith('Manual.lnk') ? 'C:\\x\\manual.pdf' : 'C:\\x\\Editor.EXE';
    }, [dir, path.join(dir, 'missing')]);
    expect(entries).toEqual([{ name: 'Editor', target: 'C:\\x\\Editor.EXE' }]);
    expect(programNames(entries).get('editor')).toBe('Editor');
  });

  it('knows a program by its file name', () => {
    expect(programId('C:\\Program Files\\Code\\Code.exe')).toBe('code');
  });
});
