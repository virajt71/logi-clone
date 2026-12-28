import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { localSettings } from './storage';

/** 'system' follows the computer's language; anything else is one of the codes in i18n. */
export const useLanguage = create<{ choice: string }>()(
  persist(() => ({ choice: 'system' }), { name: 'language', storage: localSettings<{ choice: string }>() })
);
