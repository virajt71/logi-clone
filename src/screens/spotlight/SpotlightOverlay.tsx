import { useEffect, useState } from 'react';
import type { SpotlightFrame } from '../../../shared/spotlight';
import { Lens } from './Lens';

/** Fills the window over one display. Sizes are shares of its height, so they look alike on every display. */
export function SpotlightOverlay() {
  const [frame, setFrame] = useState<SpotlightFrame | null>(null);
  useEffect(() => window.spotlightBridge?.onShow(setFrame), []);
  if (!frame) return null;
  const { effect, settings, pointer } = frame;
  if (effect === 'magnify') return pointer && <Lens pointer={pointer} settings={settings} />;
  if (effect === 'highlight') {
    const dark = `rgb(0 0 0 / ${settings.contrast}%)`;
    if (!pointer) return <div style={{ position: 'fixed', inset: 0, background: dark }} />;
    const size = window.innerHeight * (0.05 + 0.0045 * settings.highlightSize);
    return <div className="spot" style={{ left: pointer.x, top: pointer.y, width: size, height: size, boxShadow: `0 0 12px 200vmax ${dark}` }} />;
  }
  if (!pointer) return null;
  const size = window.innerHeight * (0.005 + 0.00045 * settings.laserSize);
  const colour = `hsl(${settings.laserHue} 100% 50%)`;
  return <div className="spot" style={{ left: pointer.x, top: pointer.y, width: size, height: size, background: colour, boxShadow: `0 0 ${size / 2}px ${size / 4}px ${colour}` }} />;
}
