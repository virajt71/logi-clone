import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppInfo } from '../../shared/apps';
import { localSettings } from './storage';

/** Programs the user added by hand; kept so their names and icons survive a restart. */
export const useCustomApps = create<{ custom: AppInfo[] }>()(
  persist(() => ({ custom: [] as AppInfo[] }), { name: 'custom-apps', storage: localSettings<{ custom: AppInfo[] }>() })
);

const useInstalled = create<{ installed: AppInfo[] }>()(() => ({ installed: [] }));

export function refreshApps(): void {
  void window.appsBridge?.list().then((installed) => useInstalled.setState({ installed }));
}

/** Every known application, sorted by name. */
export function useAppList(): AppInfo[] {
  const installed = useInstalled((s) => s.installed);
  const custom = useCustomApps((s) => s.custom);
  const names = new Set(installed.map((a) => a.name));
  return [...installed, ...custom.filter((a) => !names.has(a.name))].sort((a, b) => a.name.localeCompare(b.name));
}

export const useAppIcon = (name: string) => useAppList().find((a) => a.name === name)?.icon;

export async function pickOtherApp(): Promise<string | null> {
  const app = await window.appsBridge?.pick();
  if (!app) return null;
  useCustomApps.setState((s) => ({ custom: [...s.custom.filter((a) => a.name !== app.name), app] }));
  return app.name;
}
