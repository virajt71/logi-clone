/**
 * The last settings the page sent, kept on disk so that they can be applied as the app starts, before
 * the page, which owns them, has loaded.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { SavedSettings } from '../../shared/devices';
import { writeFileAtomic } from '../atomic';

const file = (dir: string) => path.join(dir, 'device-settings.json');

export function readSaved(dir: string): SavedSettings {
  try {
    const settings: unknown = JSON.parse(fs.readFileSync(file(dir), 'utf8'));
    return settings && typeof settings === 'object' && !Array.isArray(settings) ? (settings as SavedSettings) : {};
  } catch {
    return {};
  }
}

export function writeSaved(dir: string, settings: SavedSettings): void {
  try {
    writeFileAtomic(file(dir), JSON.stringify(settings));
  } catch (e) {
    console.warn(`[devices] could not keep the settings: ${(e as Error).message}`);
  }
}
