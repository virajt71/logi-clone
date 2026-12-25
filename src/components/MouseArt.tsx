import { useId } from 'react';

/**
 * Original drawings of a sculpted thumb-rest mouse in the MX Master 3's proportions, seen from above (Home)
 * and from the thumb side (Buttons, Point and Scroll). Drawn by hand: no Logitech artwork or logo.
 */
export const ANGLED_VIEW = { width: 460, height: 420 } as const;

/** Where each control sits in the angled drawing; dots and callouts are placed from these. */
export const HOTSPOTS = {
  wheel: [278, 90],
  shift: [301, 160],
  forward: [193, 172],
  thumbwheel: [239, 216],
  back: [214, 266],
  gesture: [132, 240],
  pointer: [312, 252]
} as const satisfies Record<string, readonly [number, number]>;

export type Hotspot = keyof typeof HOTSPOTS;

/** Gradients shared by both views; `id` keeps them unique when several drawings are on a page. */
function Paint({ id, clip }: { id: string; clip: string }) {
  const stops = (...list: [number, string, number?][]) =>
    list.map(([offset, color, opacity = 1]) => <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />);
  return (
    <defs>
      <clipPath id={`${id}clip`}><path d={clip} /></clipPath>
      <linearGradient id={`${id}shell`} x1="0" y1="0" x2="1" y2="0.35">
        {stops([0, 'var(--mouse-mid)'], [0.3, 'var(--mouse-light)'], [0.62, 'var(--mouse-mid)'], [1, 'var(--mouse-dark)'])}
      </linearGradient>
      <linearGradient id={`${id}wing`} x1="0" y1="0" x2="1" y2="1">
        {stops([0, 'var(--mouse-light)'], [0.45, 'var(--mouse-mid)', 0.75], [1, 'var(--mouse-mid)', 0])}
      </linearGradient>
      <radialGradient id={`${id}shine`}>{stops([0, 'white', 0.5], [1, 'white', 0])}</radialGradient>
      <radialGradient id={`${id}shade`}>{stops([0, 'black', 0.32], [1, 'black', 0])}</radialGradient>
      <linearGradient id={`${id}fade`} x1="0" y1="0" x2="0" y2="1">
        {stops([0, 'var(--mouse-dark)', 0], [0.45, 'var(--mouse-dark)'])}
      </linearGradient>
      <linearGradient id={`${id}metal`} x1="0" y1="0" x2="1" y2="0">
        {stops([0, 'var(--metal-dark)'], [0.35, 'var(--metal-light)'], [0.55, 'white'], [0.75, 'var(--metal-light)'], [1, 'var(--metal-dark)'])}
      </linearGradient>
      <linearGradient id={`${id}button`} x1="0" y1="0" x2="1" y2="1">
        {stops([0, 'var(--mouse-light)'], [1, 'var(--mouse-dark)'])}
      </linearGradient>
      <radialGradient id={`${id}floor`}>{stops([0, 'black', 0.6], [1, 'black', 0])}</radialGradient>
    </defs>
  );
}

/** A knurled metal drum centred on (0, 0), ribs running across its travel. */
function Drum({ id, width, height, ribs }: { id: string; width: number; height: number; ribs: number }) {
  return (
    <>
      <rect fill={`url(#${id}metal)`} x={-width / 2} y={-height / 2} width={width} height={height} rx={width * 0.28} />
      {Array.from({ length: ribs }, (_, i) => {
        const y = -height / 2 + ((i + 1) * height) / (ribs + 1);
        return <path key={i} className="rib" d={`M${-width / 2 + 1} ${y}H${width / 2 - 1}`} />;
      })}
      <path className="hub" d={`M0 ${-height / 2 + 2}V${height / 2 - 2}`} />
    </>
  );
}

/** The soft diagonal waves moulded into the grip: one curve repeated side by side, so they never cross. */
const Waves = ({ clip, fade, x, y }: { clip: string; fade: string; x: number; y: number }) => (
  <g clipPath={`url(#${clip})`}>
    {Array.from({ length: 9 }, (_, i) => (
      <path key={i} className="wave" stroke={`url(#${fade})`} d={`M${x + i * 21} ${y + i * 9}c38 14 68 62 74 170`} />
    ))}
  </g>
);

export function MouseAngled() {
  const id = useId();
  const body = 'M182 24C186 12 196 9 206 10C236 13 268 31 296 70C326 112 350 170 352 228C354 286 330 340 296 382C280 402 268 409 250 409C222 408 190 394 158 368C122 338 104 308 105 270C106 236 106 206 112 188C120 172 148 166 166 152C180 140 182 120 181 92C181 66 179 40 182 24Z';
  const wing = 'M112 188C120 172 148 166 166 152C172 148 176 142 178 136C190 170 206 218 236 268C258 306 288 340 318 353C298 380 278 409 250 409C222 408 190 394 158 368C122 338 104 308 105 270C106 236 106 206 112 188Z';
  return (
    <svg className="art mouse angled" viewBox={`0 0 ${ANGLED_VIEW.width} ${ANGLED_VIEW.height}`} aria-hidden="true">
      <Paint id={id} clip={body} />
      <ellipse cx="236" cy="394" rx="170" ry="28" fill={`url(#${id}floor)`} />
      <path className="shell" fill={`url(#${id}shell)`} d={body} />
      <g clipPath={`url(#${id}clip)`}>
        <ellipse cx="232" cy="80" rx="62" ry="100" fill={`url(#${id}shine)`} />
        <ellipse cx="362" cy="285" rx="80" ry="150" fill={`url(#${id}shade)`} />
      </g>
      <path fill={`url(#${id}wing)`} d={wing} />
      <Waves clip={`${id}clip`} fade={`${id}fade`} x={88} y={258} />
      {/* polished base rim */}
      <path className="rim" d="M108 284C112 314 132 344 162 368C194 394 224 408 250 408C268 408 278 402 294 385" />
      {/* the two button plates, their curved lower seam, and the central column */}
      <path className="seam" d="M182 92C182 128 190 154 214 166C234 174 252 167 263 154M296 141C312 150 332 170 348 194M203 11C226 36 242 52 256 66M263 154C272 166 290 176 306 176C316 172 318 160 312 148" />
      <path className="well" d="M250 60C256 52 266 54 272 62L312 140C316 150 312 158 302 164C294 168 286 166 282 158L246 80C243 72 245 66 250 60Z" />
      <g transform={`translate(${HOTSPOTS.wheel}) rotate(-28)`}><Drum id={id} width={25} height={60} ribs={16} /></g>
      <g transform={`translate(${HOTSPOTS.shift}) rotate(-27)`}>
        <rect className="button" fill={`url(#${id}button)`} x="-8" y="-13" width="16" height="26" rx="5" />
      </g>
      {/* thumb channel: two drums, then the bright strip with the status light */}
      <path className="well" d="M214 156C224 154 232 162 240 178C250 198 262 228 266 246C270 262 262 272 252 268C244 262 232 238 222 214C212 192 204 172 206 164C208 159 210 157 214 156Z" />
      <g transform="translate(229 184) rotate(-23)"><Drum id={id} width={23} height={33} ribs={9} /></g>
      <g transform="translate(243 217) rotate(-23)"><Drum id={id} width={23} height={33} ribs={9} /></g>
      <path className="strip" d="M248 235C255 232 262 244 264 252C266 262 260 268 254 264C248 258 243 240 248 235Z" />
      <path className="led" d="M252 241L256 252" />
      {/* side buttons */}
      <g transform={`translate(${HOTSPOTS.forward}) rotate(-31)`}>
        <rect className="button" fill={`url(#${id}button)`} x="-8" y="-21" width="16" height="42" rx="8" />
      </g>
      <g transform={`translate(${HOTSPOTS.back}) rotate(-38)`}>
        <rect className="button" fill={`url(#${id}button)`} x="-9" y="-23" width="18" height="46" rx="9" />
      </g>
      <g transform={`translate(${HOTSPOTS.gesture}) rotate(-52)`}><rect className="groove" x="-16" y="-4" width="32" height="8" rx="4" /></g>
      <path className="edge" d="M205 12C236 15 267 33 294 71C324 112 348 170 350 228" />
    </svg>
  );
}

export function MouseTop() {
  const id = useId();
  const body = 'M99 24C100 18 104 17 112 17H180C214 19 246 30 257 44C268 70 272 120 275 165C280 205 286 240 284 278C282 318 270 345 250 362C232 382 214 401 190 401C168 401 148 396 126 386C92 372 66 350 46 326C28 308 16 296 18 270C20 244 24 222 32 204C40 184 52 170 68 164C82 159 90 148 93 130C98 100 98 56 99 24Z';
  return (
    <svg className="art mouse top" viewBox="0 0 300 420" aria-hidden="true">
      <Paint id={id} clip={body} />
      <ellipse cx="156" cy="394" rx="128" ry="24" fill={`url(#${id}floor)`} />
      <path className="shell" fill={`url(#${id}shell)`} d={body} />
      <g clipPath={`url(#${id}clip)`}>
        <ellipse cx="146" cy="96" rx="60" ry="124" fill={`url(#${id}shine)`} />
        <ellipse cx="292" cy="280" rx="74" ry="160" fill={`url(#${id}shade)`} />
      </g>
      <path fill={`url(#${id}wing)`} d="M93 130C90 148 82 159 68 164C52 170 40 184 32 204C24 222 20 244 18 270C16 296 28 308 46 326C66 350 92 372 126 386C112 346 102 300 96 268C90 232 90 170 93 130Z" />
      <Waves clip={`${id}clip`} fade={`${id}fade`} x={4} y={250} />
      <path className="rim" d="M20 286C24 302 34 312 46 326C66 350 92 372 126 386C148 396 168 401 190 401C208 401 224 390 238 376" />
      <path className="seam" d="M181 17V51M96 168C116 170 140 164 160 152M203 154C222 164 244 174 262 180" />
      <path className="well" d="M160 58C160 50 164 48 172 48H192C200 48 204 52 204 60V174C204 182 200 184 192 184H170C162 184 160 180 160 172Z" />
      <g transform="translate(182 94)"><Drum id={id} width={24} height={60} ribs={17} /></g>
      <rect className="button" fill={`url(#${id}button)`} x="173" y="150" width="18" height="29" rx="5" />
      <rect className="well" x="80" y="140" width="19" height="130" rx="9" />
      <g transform="translate(90 188)"><Drum id={id} width={12} height={27} ribs={8} /></g>
      <g transform="translate(90 217)"><Drum id={id} width={12} height={27} ribs={8} /></g>
      <rect className="groove" x="35" y="234" width="6" height="20" rx="3" transform="rotate(14 38 244)" />
      <path className="edge" d="M184 19C216 21 244 31 255 45C266 70 270 120 273 165C278 205 284 240 282 278" />
    </svg>
  );
}
