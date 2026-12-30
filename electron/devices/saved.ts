/**
 * The last settings the page sent, kept on disk so that they can be applied as the app starts, before
 * the page, which owns them, has loaded.
 */
import path from 'node:path';
import type { SavedSettings } from '../../shared/devices';
import { readJsonFile, writeFileAtomic } from '../atomic';

const file = (dir: string) => path.join(dir, 'device-settings.json');

/** Raise it when the shape changes, and read the older shapes below. A bare object is version 0. */
const VERSION = 1;

const isObject = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const NEWER = 'The device settings were saved by a newer version and are left as they are. Update the app.';

export function readSaved(dir: string, report: (message: string) => void = () => {}): SavedSettings {
  const read = readJsonFile(file(dir), isObject);
  if (read.status === 'corrupt') report(`The device settings were damaged. A copy was kept as ${path.basename(read.movedTo)}.`);
  if (read.status === 'unreadable') report(`The device settings cannot be read: ${read.error}`);
  if (read.status !== 'ok') return {};
  const value = read.value as Record<string, unknown>;
  if (typeof value.version !== 'number') return value as SavedSettings;
  if (value.version > VERSION) {
    report(NEWER);
    return {};
  }
  return isObject(value.settings) ? (value.settings as SavedSettings) : {};
}

export function writeSaved(dir: string, settings: SavedSettings, report: (message: string) => void = () => {}): void {
  try {
    const read = readJsonFile(file(dir), isObject);
    if (read.status === 'unreadable') return report(`The device settings could not be kept: ${read.error}`);
    if (read.status === 'ok' && Number((read.value as Record<string, unknown>).version) > VERSION) return report(NEWER);
    writeFileAtomic(file(dir), JSON.stringify({ version: VERSION, settings }));
  } catch (e) {
    console.warn(`[devices] could not keep the settings: ${(e as Error).message}`);
    report(`The device settings could not be kept: ${(e as Error).message}`);
  }
}
