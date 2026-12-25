import type { ReactNode } from 'react';
import type { DeviceId } from '../devices';
import { Keyboard } from './Keyboard';
import { MouseTop } from './MouseArt';

/** Original placeholder art: neutral outlines and generic icons, no Logitech assets. */
export const icon = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);

export const Icons = {
  back: icon(<path d="M20 12H4m6-6-6 6 6 6" />),
  grid: icon(<><circle cx="7" cy="7" r="3" /><circle cx="17" cy="7" r="3" /><circle cx="7" cy="17" r="3" /><circle cx="17" cy="17" r="3" /></>),
  plus: icon(<path d="M12 5v14M5 12h14" />),
  smartActions: icon(<><circle cx="12" cy="12" r="8" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>),
  actionsRing: icon(<circle cx="12" cy="12" r="8" strokeDasharray="1.5 4.8" strokeWidth="3" />),
  account: icon(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 15-5 16 0" /></>),
  gear: icon(<><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="7" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2m0-14-2 2M7 17l-2 2" /></>),
  bluetooth: icon(<path d="m7 7 10 10-5 4V3l5 4L7 17" />),
  battery: icon(<><rect x="7" y="5" width="10" height="16" rx="1.5" fill="currentColor" /><path d="M10 3h4" /></>)
};

/** The device as shown on Home. */
export function DeviceArt({ id }: { id: DeviceId }) {
  return id === 'mouse' ? <MouseTop /> : <Keyboard />;
}
