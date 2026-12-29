/** What is shared with the other computers, told to the main process, and what it says back. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { EMPTY_SHARE, SHARE_DEFAULTS, type ShareSettings, type ShareSnapshot } from '../../shared/share/types';
import { localSettings } from './storage';

export const useShare = create<ShareSettings>()(
  persist(() => SHARE_DEFAULTS, { name: 'share', storage: localSettings<ShareSettings>() }));

export const useShareState = create<ShareSnapshot>()(() => EMPTY_SHARE);

const bridge = typeof window === 'undefined' ? undefined : window.shareBridge;

export const cancelTransfer = (id: string) => void bridge?.cancel(id);
export const takeShared = () => void bridge?.take();

export function keepSharingTold(): void {
  if (!bridge) return;
  const send = () => void bridge.apply(useShare.getState());
  useShare.subscribe(send);
  send();
  bridge.onSnapshot((s) => useShareState.setState(s));
  void bridge.getSnapshot().then((s) => useShareState.setState(s));
}
