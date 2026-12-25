import type { ReactNode } from 'react';
import { icon } from './art';

/** One plain line icon per left-menu section (spec: a menu item is an icon and a label). */
export const MENU_ICONS: Record<string, ReactNode> = {
  BUTTONS: icon(<><rect x="6" y="3" width="12" height="18" rx="6" /><path d="M12 3v7M6 10h12" /></>),
  'POINT AND SCROLL': icon(<path d="M5 3l13 8-6 1.5-3 6z" />),
  FLOW: icon(<><rect x="2" y="6" width="9" height="9" rx="1" /><rect x="13" y="9" width="9" height="9" rx="1" /><path d="M11 10h4" /></>),
  SETTINGS: icon(<><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="3" /><circle cx="8" cy="17" r="3" /></>),
  KEYS: icon(<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>),
  BACKLIGHTING: icon(<><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M6 6l1.5 1.5M16.5 16.5L18 18M6 18l1.5-1.5M16.5 7.5L18 6" /></>),
  'EASY-SWITCH': icon(<path d="M4 8h15l-4-4M20 16H5l4 4" />),
  LAYOUT: icon(<circle cx="12" cy="12" r="8" strokeDasharray="1.5 4.8" strokeWidth="3" />),
  TEMPLATES: icon(<><rect x="4" y="4" width="7" height="7" /><rect x="13" y="4" width="7" height="7" /><rect x="4" y="13" width="7" height="7" /><rect x="13" y="13" width="7" height="7" /></>),
  MANAGE: icon(<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />),
  GENERAL: icon(<><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="7" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3" /></>),
  'FEEDBACK & SUPPORT': icon(<path d="M4 5h16v11H10l-5 4v-4H4z" />),
  'LOGI SERVICES': icon(<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z" />),
  'BETA FEATURES': icon(<path d="M9 3h6M10 3v6l-5 10a1.5 1.5 0 0 0 1.4 2h11.2a1.5 1.5 0 0 0 1.4-2l-5-10V3M8 15h8" />),
  NOTIFICATIONS: icon(<path d="M6 17v-6a6 6 0 0 1 12 0v6l2 1H4zM10 21h4" />),
  'PRIVACY & DATA': icon(<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z" />)
};
