import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useEscape } from './useEscape';

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));

/**
 * A card beside the element `anchor` selects: outwards from the middle of the window, else under or over it.
 * Escape or a press elsewhere closes it; a press on another anchor is left to that anchor,
 * unless the card stands `alone`.
 */
export function Popover({ anchor, label, onClose, below = false, alone = false, children }:
  { anchor: string; label: string; onClose(): void; below?: boolean; alone?: boolean; children: ReactNode }) {
  const card = useRef<HTMLElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  // Escape belongs to a question asked from inside the card while one is open.
  useEscape(true, () => { if (!document.querySelector('dialog[open]')) onClose(); });

  useLayoutEffect(() => {
    const element = card.current!;
    const place = () => {
      const a = document.querySelector(anchor)?.getBoundingClientRect();
      const { offsetWidth: w, offsetHeight: h } = element;
      if (!a) return setAt({ left: (window.innerWidth - w) / 2, top: (window.innerHeight - h) / 2 });
      const before = a.left - w - 12;
      const after = a.right + 12;
      const fits = (x: number) => x >= 8 && x + w <= window.innerWidth - 8;
      // Outwards first; from the edge of the window, inwards.
      const [first, second] = a.left + a.width / 2 < window.innerWidth / 2 ? [before, after] : [after, before];
      let left = fits(first) ? first : second;
      let top = a.top + a.height / 2 - h / 2;
      if (below || left < 8 || left + w > window.innerWidth - 8) {
        left = clamp(a.left + a.width / 2 - w / 2, 8, window.innerWidth - w - 8);
        top = a.bottom + 10;
        // Over the anchor when it does not fit under it; with room for neither, the clamp below has the last word.
        if (top + h > window.innerHeight - 8) top = a.top - h - 10;
      }
      setAt({ left, top: clamp(top, 100, Math.max(100, window.innerHeight - h - 8)) });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener('resize', place);
    return () => { observer.disconnect(); window.removeEventListener('resize', place); };
  }, [anchor, below]);

  useEffect(() => {
    const press = (e: PointerEvent) => {
      const target = e.target as Element;
      // A press on a sibling anchor moves the card there; a card that stands alone closes instead, as does any for the gear.
      const kept = alone ? `${anchor}, .toast` : '[data-anchor]:not([data-anchor=device-settings]), .toast';
      if (!card.current?.contains(target) && !target.closest?.(kept)) onClose();
    };
    window.addEventListener('pointerdown', press);
    return () => window.removeEventListener('pointerdown', press);
  }, [anchor, alone, onClose]);

  return (
    <section ref={card} className="popover" role="dialog" aria-label={label} style={at ?? { left: 0, top: 0, visibility: 'hidden' }}>
      {children}
    </section>
  );
}
