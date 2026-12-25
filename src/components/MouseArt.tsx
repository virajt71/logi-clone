import { useId } from 'react';

/**
 * Original drawings of a sculpted thumb-rest mouse, seen from above (Home) and from the thumb side
 * (Buttons, Point and Scroll). No Logitech artwork or logo.
 */
export const ANGLED_VIEW = { width: 460, height: 420 } as const;

/** Where each control sits in the angled drawing; dots and callouts are placed from these. */
export const HOTSPOTS = {
  wheel: [244, 92],
  shift: [278, 168],
  forward: [160, 180],
  thumbwheel: [184, 226],
  back: [216, 286],
  gesture: [108, 290],
  pointer: [288, 256]
} as const satisfies Record<string, readonly [number, number]>;

export type Hotspot = keyof typeof HOTSPOTS;

function Paint({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}shell`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="var(--mouse-light)" />
        <stop offset="0.55" stopColor="var(--mouse-mid)" />
        <stop offset="1" stopColor="var(--mouse-dark)" />
      </linearGradient>
      <linearGradient id={`${id}grip`} x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="var(--mouse-dark)" />
        <stop offset="1" stopColor="var(--mouse-mid)" />
      </linearGradient>
      <linearGradient id={`${id}metal`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="var(--metal-dark)" />
        <stop offset="0.45" stopColor="var(--metal-light)" />
        <stop offset="1" stopColor="var(--metal-dark)" />
      </linearGradient>
      <linearGradient id={`${id}button`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="var(--mouse-light)" />
        <stop offset="1" stopColor="var(--mouse-mid)" />
      </linearGradient>
      <radialGradient id={`${id}floor`}>
        <stop offset="0" stopColor="black" stopOpacity="0.55" />
        <stop offset="1" stopColor="black" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** A ribbed metal wheel centred on (0, 0), ribs running across its travel. */
function Wheel({ id, width, height, ribs }: { id: string; width: number; height: number; ribs: number }) {
  return (
    <>
      <rect className="well" x={-width / 2 - 4} y={-height / 2 - 5} width={width + 8} height={height + 10} rx={width / 2 + 3} />
      <rect fill={`url(#${id}metal)`} x={-width / 2} y={-height / 2} width={width} height={height} rx={width / 2.4} />
      {Array.from({ length: ribs }, (_, i) => {
        const y = -height / 2 + ((i + 1) * height) / (ribs + 1);
        return <path key={i} className="rib" d={`M${-width / 2 + 2} ${y}H${width / 2 - 2}`} />;
      })}
    </>
  );
}

export function MouseAngled() {
  const id = useId();
  const shell = 'M170 24C214 8 268 38 304 92C348 160 376 250 368 316C360 378 314 406 262 402C212 398 150 362 102 320C70 292 60 264 84 248C108 232 130 230 139 198C147 168 138 128 141 92C143 54 150 32 170 24Z';
  return (
    <svg className="art mouse angled" viewBox={`0 0 ${ANGLED_VIEW.width} ${ANGLED_VIEW.height}`} aria-hidden="true">
      <Paint id={id} />
      <ellipse cx="232" cy="388" rx="180" ry="30" fill={`url(#${id}floor)`} />
      <path fill={`url(#${id}shell)`} className="shell" d={shell} />
      {/* thumb rest with its ridged texture */}
      <path fill={`url(#${id}grip)`} d="M84 248C108 232 130 230 139 198C152 214 176 252 226 300C268 340 320 368 340 380C316 400 290 404 262 402C212 398 150 362 102 320C70 292 60 264 84 248Z" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} className="texture" d={`M${88 + i * 17} ${270 + i * 5}C${120 + i * 19} ${300 + i * 9} ${150 + i * 21} ${330 + i * 8} ${188 + i * 24} ${356 + i * 6}`} />
      ))}
      {/* thumb scoop holding the thumb wheel and side buttons */}
      <path className="scoop" d="M139 150C160 150 190 190 214 232C236 270 252 300 236 308C216 316 176 282 152 250C132 222 128 176 139 150Z" />
      {/* the two main buttons and the channel between them */}
      <path className="seam" d="M213 20C232 54 250 110 268 196M142 120C168 134 196 150 220 188M300 92C292 130 286 160 268 196" />
      <path className="edge" d="M170 26C214 11 266 40 301 93C343 160 370 248 363 312" />
      <g transform={`translate(${HOTSPOTS.wheel}) rotate(-22)`}><Wheel id={id} width={30} height={70} ribs={11} /></g>
      <g transform={`translate(${HOTSPOTS.shift}) rotate(-24)`}><rect className="button" fill={`url(#${id}button)`} x="-11" y="-17" width="22" height="34" rx="7" /></g>
      <g transform={`translate(${HOTSPOTS.thumbwheel}) rotate(-32)`}><Wheel id={id} width={26} height={60} ribs={9} /></g>
      <g transform={`translate(${HOTSPOTS.forward}) rotate(-28)`}><rect className="button" fill={`url(#${id}button)`} x="-9" y="-22" width="18" height="44" rx="9" /></g>
      <g transform={`translate(${HOTSPOTS.back}) rotate(-40)`}><rect className="button" fill={`url(#${id}button)`} x="-10" y="-23" width="20" height="46" rx="10" /></g>
      <g transform={`translate(${HOTSPOTS.gesture}) rotate(34)`}><ellipse className="button" fill={`url(#${id}button)`} rx="21" ry="12" /></g>
      <circle className="led" cx="222" cy="256" r="3.5" />
    </svg>
  );
}

export function MouseTop() {
  const id = useId();
  const shell = 'M166 14C228 14 262 58 264 134L268 282C270 360 226 406 162 406C106 406 66 376 40 316C27 285 36 266 62 248C80 234 82 206 82 172L83 122C85 52 112 14 166 14Z';
  return (
    <svg className="art mouse top" viewBox="0 0 300 420" aria-hidden="true">
      <Paint id={id} />
      <ellipse cx="162" cy="394" rx="120" ry="24" fill={`url(#${id}floor)`} />
      <path fill={`url(#${id}shell)`} className="shell" d={shell} />
      <path fill={`url(#${id}grip)`} d="M82 190C96 240 100 300 140 404C92 398 62 366 40 316C27 285 36 266 62 248C76 237 81 216 82 190Z" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} className="texture" d={`M${48 + i * 6} ${290 + i * 18}C${66 + i * 9} ${292 + i * 20} ${86 + i * 7} ${304 + i * 20} ${104 + i * 7} ${322 + i * 19}`} />
      ))}
      <path className="seam" d="M172 15V52M172 138V150M84 150C112 176 232 180 264 150" />
      <path className="edge" d="M166 17C226 17 259 60 261 135L265 282" />
      <g transform="translate(172 95)"><Wheel id={id} width={30} height={72} ribs={11} /></g>
      <rect className="button" fill={`url(#${id}button)`} x="160" y="150" width="24" height="38" rx="8" />
      <g transform="translate(83 214) rotate(4)"><Wheel id={id} width={13} height={58} ribs={9} /></g>
      <rect className="button" fill={`url(#${id}button)`} x="66" y="250" width="12" height="30" rx="6" transform="rotate(28 72 265)" />
      <circle className="led" cx="94" cy="262" r="3" />
    </svg>
  );
}
