/** Mock devices (spec 3.2, 3.4-3.7). No device communication. */
export type DeviceId = 'mouse' | 'keyboard';

export interface Device {
  id: DeviceId;
  name: string;
  /** null: the original showed only the connection icon. */
  battery: number | null;
  sections: readonly string[];
}

export const DEVICES: Record<DeviceId, Device> = {
  mouse: { id: 'mouse', name: 'MX Master 3', battery: null, sections: ['BUTTONS', 'POINT AND SCROLL', 'FLOW', 'SETTINGS'] },
  keyboard: { id: 'keyboard', name: 'MX Mechanical', battery: 80, sections: ['KEYS', 'BACKLIGHTING', 'EASY-SWITCH', 'SETTINGS'] }
};

/** Screens reached from the top bar, with their menus or tabs (spec section 1). */
export const PAGES = {
  'add-device': { title: 'Add Device', sections: [] },
  'smart-actions': { title: 'Smart Actions', sections: ['TEMPLATES', 'MANAGE'] },
  'actions-ring': { title: 'Actions Ring', sections: ['LAYOUT', 'SETTINGS'] },
  settings: {
    title: 'Application Settings',
    sections: ['GENERAL', 'FEEDBACK & SUPPORT', 'LOGI SERVICES', 'BETA FEATURES', 'NOTIFICATIONS', 'PRIVACY & DATA']
  }
} as const satisfies Record<string, { title: string; sections: readonly string[] }>;

export type PageId = keyof typeof PAGES;
