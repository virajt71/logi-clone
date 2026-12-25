import { createJSONStorage, type StateStorage } from 'zustand/middleware';

// Tests run without a window, so they keep settings in memory.
const memory: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

export const localSettings = <T>() => createJSONStorage<T>(() => (typeof window === 'undefined' ? memory : window.localStorage));
