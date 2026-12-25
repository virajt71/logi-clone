import { ANGLED_VIEW, HOTSPOTS, type Hotspot } from './MouseArt';

const at = (name: Hotspot) => {
  const [x, y] = HOTSPOTS[name];
  return { x: (x / ANGLED_VIEW.width) * 100, y: (y / ANGLED_VIEW.height) * 100 };
};

export const dotStyle = (name: Hotspot) => ({ left: `${at(name).x}%`, top: `${at(name).y}%` });

/** The callout starts 24 px to one side of its dot, or under it, clear of the control it names. */
export function calloutStyle(name: Hotspot, side: 'left' | 'right' | 'below') {
  const { x, y } = at(name);
  if (side === 'below') return { left: `${x}%`, top: `calc(${y}% + 24px)`, transform: 'translateX(-50%)' };
  const horizontal = side === 'right' ? { left: `calc(${x}% + 24px)` } : { right: `calc(${100 - x}% + 24px)` };
  return { ...horizontal, top: `${y}%`, transform: 'translateY(-40%)' };
}
