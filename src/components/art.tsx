import type { ReactNode } from 'react';
import type { DeviceId } from '../devices';

/** Original placeholder art: neutral outlines and generic icons, no Logitech assets. */
const icon = (children: ReactNode) => (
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

export function DeviceArt({ id }: { id: DeviceId }) {
  if (id === 'mouse') {
    return (
      <svg className="art mouse" viewBox="0 0 100 150" aria-hidden="true">
        <path className="body" d="M55 6c24 0 38 20 38 52v36c0 30-16 50-40 50S14 126 8 100c-4-16 6-22 12-34C24 30 32 6 55 6Z" />
        <path className="line" d="M55 6v46M20 66c18-4 30 8 30 26" />
        <rect className="key" x="49" y="20" width="12" height="28" rx="6" />
        <rect className="key" x="22" y="72" width="8" height="22" rx="4" />
      </svg>
    );
  }
  const rows = [15, 14, 13, 12, 9];
  return (
    <svg className="art keyboard" viewBox="0 0 320 100" aria-hidden="true">
      <rect className="body" x="1" y="1" width="318" height="98" rx="8" />
      {rows.flatMap((n, r) => Array.from({ length: n }, (_, c) => (
        <rect key={`${r}-${c}`} className="key" x={8 + c * (304 / n)} y={9 + r * 17} width={304 / n - 3} height="13" rx="2" />
      )))}
    </svg>
  );
}
