import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { localSettings } from './storage';

export const TRIGGERS = ['Application', 'Device', 'Actions Ring', 'System', 'Shortcut'] as const;
export const STEPS = ['Application', 'Keystroke', 'Text', 'System', 'Delay'] as const;

export interface SmartAction {
  id: string;
  name: string;
  /** "Shortcut: Ctrl + T", or one of TRIGGERS. */
  trigger: string;
  steps: string[];
  label: string;
}

/** Sample templates: the original's were not recorded. */
export const TEMPLATES = [
  { name: 'Start the workday', category: 'Productivity', text: 'Open your mail, calendar and notes together.', trigger: 'System', steps: ['Application', 'Application'] },
  { name: 'Join a meeting', category: 'Meetings', text: 'Open the meeting app and mute the microphone.', trigger: 'Actions Ring', steps: ['Application', 'Keystroke'] },
  { name: 'Email signature', category: 'Writing', text: 'Type your signature in one press.', trigger: 'Device', steps: ['Text'] },
  { name: 'Focus time', category: 'Productivity', text: 'Silence notifications after a short pause.', trigger: 'Actions Ring', steps: ['Delay', 'System'] }
] as const;

export const useSmartActions = create<{ saved: SmartAction[] }>()(
  persist(() => ({ saved: [] as SmartAction[] }), { name: 'smart-actions', storage: localSettings<{ saved: SmartAction[] }>() })
);

/** False when it has no trigger or no step; nothing is saved then. */
export function saveSmartAction(draft: Omit<SmartAction, 'id' | 'name'> & { name?: string }): boolean {
  if (!draft.trigger || !draft.steps.length) return false;
  useSmartActions.setState((s) => ({
    saved: [...s.saved, { ...draft, steps: [...draft.steps], id: crypto.randomUUID(), name: draft.name || `Smart Action ${s.saved.length + 1}` }]
  }));
  return true;
}

export const removeSmartAction = (id: string) => useSmartActions.setState((s) => ({ saved: s.saved.filter((a) => a.id !== id) }));
