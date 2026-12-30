import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { SLOT_COUNT } from '../shared/catalog/ring';
import { t } from './i18n';
import { renameSaved } from './store/linuxNames';

/**
 * `.lp5` profile packages (spec 3.9.1, Step 9). The entry names, device type and top-level keys match a real
 * export. How the original stores the ring inside `layout` / `profileActions` was never inspected, so our slots
 * live in their own key and packages from Logi Options+ are refused instead of guessed at.
 */
export const DEVICE_TYPE = 'Loupedeck72';
export const MAX_PACKAGE_BYTES = 1024 * 1024;
const SLOTS_KEY = 'tactileSlots';
/** What packages exported before the app was renamed use. */
const OLD_SLOTS_KEY = 'logiCloneSlots';

export interface PackagedProfile {
  name: string;
  app: string | null;
  slots: (string | null)[];
}

/** The message is shown to the user as it is. */
export class PackageError extends Error {}

const json = (value: unknown) => strToU8(JSON.stringify(value, null, 2));

export function writePackage(profile: PackagedProfile): Uint8Array {
  const id = crypto.randomUUID().replaceAll('-', '').toUpperCase();
  const shared = { deviceType: DEVICE_TYPE, nativePluginName: '', hasNativePlugin: false };
  const application = profile.app ?? '';
  return zipSync({
    'ApplicationInfo.json': json({
      $type: 'tactile', name: application, displayName: application, description: '', ...shared,
      processOrBundleName: application, modes: [{ name: 'main', displayName: 'Main' }], defaultProfileName: id, isEnabled: true
    }),
    'ProfileInfo.json': json({
      $type: 'tactile', name: id, profileFlags: 0, displayName: profile.name, description: '', ...shared,
      applicationName: application, additionalNativePluginNames: [], lastModifiedTimeUtc: new Date().toISOString(),
      profileSettings: {}, actionImages90: {}, actionImages60: {}, wheelImages: {}, actionColors: {}, layout: {},
      macroCommands: [], macroAdjustments: [], profileCommands: [], profileAdjustments: [], conversionHistory: [],
      packageName: id, packageVersion: '1.0', profileActions: [], [SLOTS_KEY]: profile.slots
    }),
    'metadata/LoupedeckPackage.yaml': strToU8(`type: Profile5\nname: ${id}\ndisplayName: ${JSON.stringify(profile.name)}\nversion: 1.0\n`),
    'metadata/AdvancedInfo.json': json({ additionalPluginNames: [] }),
    'metadata/ProfilePreview.json': json({ slots: profile.slots })
  });
}

function parse(files: Record<string, Uint8Array>, entry: string): Record<string, unknown> {
  const data = files[entry];
  if (!data) throw new PackageError(t('This is not a complete profile package: {entry} is missing.', { entry }));
  try {
    const value: unknown = JSON.parse(strFromU8(data).replace(/^\uFEFF/, ''));
    if (value && typeof value === 'object') return value as Record<string, unknown>;
  } catch { /* reported below */ }
  throw new PackageError(t('This profile package is damaged: {entry} cannot be read.', { entry }));
}

/** Throws PackageError; the content decides, not the file extension (spec 7.2 row 9). */
export function readPackage(bytes: Uint8Array): PackagedProfile {
  if (!bytes.length) throw new PackageError(t('This file is empty.'));
  if (bytes.length > MAX_PACKAGE_BYTES) throw new PackageError(t('This file is too large to be a profile package.'));
  let files: Record<string, Uint8Array>;
  try {
    // The size limit per entry guards against a small archive that unpacks to something huge.
    files = unzipSync(bytes, { filter: (f) => f.originalSize <= MAX_PACKAGE_BYTES });
  } catch {
    throw new PackageError(t('This is not a valid profile package.'));
  }
  // Verify actual decompressed byte lengths too, since ZIP header originalSize can be forged.
  let totalBytes = 0;
  for (const data of Object.values(files)) {
    totalBytes += data.byteLength;
    if (data.byteLength > MAX_PACKAGE_BYTES || totalBytes > MAX_PACKAGE_BYTES * 2) {
      throw new PackageError(t('This file is too large to be a profile package.'));
    }
  }
  const info = parse(files, 'ProfileInfo.json');
  const application = parse(files, 'ApplicationInfo.json');
  for (const type of [info.deviceType, application.deviceType]) {
    if (type !== DEVICE_TYPE) throw new PackageError(t('This profile is for another device type ({type}).', { type: String(type ?? 'unknown') }));
  }
  const slots = info[SLOTS_KEY] ?? info[OLD_SLOTS_KEY];
  if (slots === undefined) {
    throw new PackageError(t('This profile was not exported by Tactile. The ring layout of Logi Options+ files cannot be read yet.'));
  }
  const valid = Array.isArray(slots) && slots.length === SLOT_COUNT &&
    slots.every((s) => s === null || (typeof s === 'string' && s.length > 0 && s.length <= 100));
  if (!valid) throw new PackageError(t('This profile package is damaged: its ring slots cannot be read.'));
  const name = typeof info.displayName === 'string' ? info.displayName.trim().slice(0, 100) : '';
  const app = typeof info.applicationName === 'string' ? info.applicationName.slice(0, 100) : '';
  return { name: name || 'Imported Profile', app: app || null, slots: renameSaved(slots as (string | null)[]) };
}

export const exportFileName = (name: string) => `${name.replace(/[^\p{L}\p{N} ()._-]/gu, '_')}_ring.lp5`;
