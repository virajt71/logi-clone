import { useId } from 'react';

/**
 * Original drawings of a sculpted thumb-rest mouse in the MX Master 3's proportions, seen from above (Home)
 * and from the thumb side (Buttons, Point and Scroll). Drawn by hand: no Logitech artwork or logo.
 */
export const ANGLED_VIEW = { width: 460, height: 420 } as const;

/** Where each control sits in the angled drawing; dots and callouts are placed from these. */
export const HOTSPOTS = {
  wheel: [276, 86],
  shift: [304, 157],
  forward: [197, 186],
  thumbwheel: [232, 207],
  back: [211, 231],
  gesture: [123, 248],
  pointer: [312, 225]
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
        {stops([0, 'var(--mouse-light)', 0.7], [0.45, 'var(--mouse-mid)', 0.6], [1, 'var(--mouse-mid)', 0])}
      </linearGradient>
      <radialGradient id={`${id}shine`}>{stops([0, 'white', 0.16], [1, 'white', 0])}</radialGradient>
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
      <linearGradient id={`${id}plate`} x1="0" y1="0" x2="1" y2="0.6">
        {stops([0, 'var(--mouse-light)'], [0.4, 'var(--metal-dark)'], [1, 'var(--mouse-dark)'])}
      </linearGradient>
      {/* darkens both ends of a wheel, so it reads as round */}
      <linearGradient id={`${id}barrel`} x1="0" y1="0" x2="0" y2="1">
        {stops([0, 'black', 0.55], [0.28, 'black', 0], [0.68, 'black', 0.05], [1, 'black', 0.65])}
      </linearGradient>
      <filter id={`${id}soft`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4.5" /></filter>
      {/* the fine grain of the matte coating */}
      <filter id={`${id}grain`} x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" />
        <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0.9 0 0 0 -0.3" />
      </filter>
      <radialGradient id={`${id}floor`}>{stops([0, 'black', 0.6], [1, 'black', 0])}</radialGradient>
    </defs>
  );
}

type Stroke = [path: string, tone: 'white' | 'black', width: number, opacity: number];

/** Soft highlights and shadows along the sculpted ridges, with the matte grain over them. */
function Lighting({ id, strokes }: { id: string; strokes: Stroke[] }) {
  return (
    <g clipPath={`url(#${id}clip)`}>
      <g filter={`url(#${id}soft)`} fill="none" strokeLinecap="round">
        {strokes.map(([d, tone, width, opacity]) => <path key={d} d={d} stroke={tone} strokeWidth={width} opacity={opacity} />)}
      </g>
      <rect className="grain" width="460" height="420" filter={`url(#${id}grain)`} />
    </g>
  );
}

const steps = (from: number, to: number, count: number) => Array.from({ length: count }, (_, i) => from + ((i + 0.5) * (to - from)) / count);

/** The main wheel: two knurled metal rims around a smooth centre, centred on (0, 0). */
function Wheel({ id, width, height, ribs }: { id: string; width: number; height: number; ribs: number }) {
  return (
    <>
      <rect fill={`url(#${id}metal)`} x={-width / 2} y={-height / 2} width={width} height={height} rx={width * 0.2} />
      {steps(-height / 2 + 1, height / 2 - 1, ribs).map((y) => (
        <path key={y} className="rib" d={`M${-width / 2} ${y}h${width * 0.34}M${width / 2} ${y}h${-width * 0.34}`} />
      ))}
      <rect className="band" x={-width * 0.12} y={-height / 2 + 1} width={width * 0.24} height={height - 2} />
    </>
  );
}

/**
 * The main wheel seen from the thumb side, in the angled view's own units, measured from a close-up: a smooth
 * side face and two rims that taper to a point where they turn over into the black front of the slot. The
 * teeth lie level and fade out toward the top, where the metal catches the light.
 */
function AngledWheel({ id }: { id: string }) {
  const slot = 'M251 52L269 54C284 62 296 80 297 100C297 106 296 111 294 116L277 114C270 94 261 72 251 52Z';
  // each rim: its outer edge (also given alone, for the serration), then back along the inner edge
  const rims = [
    { outer: 'M263.5 57.6C280 57 293.5 74 293.5 95C293.5 102 293 108 292 114', back: 'L285.6 113C288 91 284 65 263.5 58.4Z' },
    { outer: 'M254.6 58.4C268 58.6 283.6 73 283.6 93C283.6 101 283 107 282 112', back: 'L276.2 111C278.4 90 274 66 254.6 59.4Z' }
  ];
  return (
    <g clipPath={`url(#${id}slot)`}>
      <clipPath id={`${id}slot`}><path d={slot} /></clipPath>
      <linearGradient id={`${id}face`} gradientUnits="userSpaceOnUse" x1="262" y1="90" x2="284" y2="83">
        <stop offset="0" stopColor="var(--metal-light)" />
        <stop offset="1" stopColor="var(--metal-dark)" />
      </linearGradient>
      <linearGradient id={`${id}level`} gradientUnits="userSpaceOnUse" x1="0" y1="61" x2="0" y2="80">
        <stop offset="0" stopColor="white" stopOpacity="0.05" />
        <stop offset="1" stopColor="white" />
      </linearGradient>
      <mask id={`${id}fadein`} maskUnits="userSpaceOnUse" x="240" y="45" width="70" height="80">
        <rect x="240" y="45" width="70" height="80" fill={`url(#${id}level)`} />
      </mask>
      <pattern id={`${id}teeth`} width="10" height="2.55" patternUnits="userSpaceOnUse" patternTransform="rotate(-5)">
        <rect className="tooth" width="10" height="1.2" />
        <rect className="tooth-lit" y="1.2" width="10" height="0.5" />
      </pattern>
      <path fill={`url(#${id}face)`} d="M256 60C266 63 275 76 277 91C278 99 278 106 277 111C271 94 264 77 256 60Z" />
      {/* the bright groove between the rims */}
      <path fill="white" opacity="0.92" d="M263.5 58.4C284 65 288 91 285.6 113L282 112C283 107 283.6 101 283.6 93C283.6 73 268 58.6 259 58.6Z" />
      {rims.map((rim) => (
        <g key={rim.outer}>
          <path className="serration" d={rim.outer} />
          <path className="tyre" d={rim.outer + rim.back} />
          <path fill={`url(#${id}teeth)`} mask={`url(#${id}fadein)`} d={rim.outer + rim.back} />
        </g>
      ))}
      {/* lit from above, falling into shadow where the wheel goes down into the slot */}
      <path d="M262 60C274 61 286 72 290 84" fill="none" stroke="white" strokeWidth="9" opacity="0.4" filter={`url(#${id}soft)`} />
      <linearGradient id={`${id}sink`} gradientUnits="userSpaceOnUse" x1="0" y1="96" x2="0" y2="116">
        <stop offset="0" stopColor="black" stopOpacity="0" />
        <stop offset="1" stopColor="black" stopOpacity="0.65" />
      </linearGradient>
      <path fill={`url(#${id}sink)`} d={slot} />
    </g>
  );
}

/** The thumb wheel: ridged along its length, with a smooth ring round the middle. */
function ThumbWheel({ id, width, height }: { id: string; width: number; height: number }) {
  const half = height / 2 - 2.5;
  return (
    <>
      <rect fill={`url(#${id}metal)`} x={-width / 2 + 1} y={-4} width={width - 2} height={8} />
      {[-height / 2, 2.5].map((top) => (
        <g key={top}>
          <rect fill={`url(#${id}metal)`} x={-width / 2} y={top} width={width} height={half} rx={2.5} />
          {steps(-width / 2, width / 2, 6).map((x) => <path key={x} className="rib" d={`M${x} ${top + 1}v${half - 2}`} />)}
          <rect fill={`url(#${id}barrel)`} x={-width / 2} y={top} width={width} height={half} rx={2.5} />
        </g>
      ))}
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
  // Outline and part lines measured from a render of the thumb side, in viewBox units.
  const body = 'M183 22C184 10 192 4 201 4C216 5 234 10 250 15C270 23 288 32 299 41C310 56 318 74 325 91C332 111 338 134 344 155C350 182 356 207 356 228C356 250 352 270 348 290C342 318 334 336 325 351C316 367 308 383 298 395C290 404 276 410 262 410C248 409 228 401 205 390C190 382 176 374 165 367C143 354 125 340 117 330C108 318 104 306 103 285C103 262 104 235 105 215C106 196 110 184 118 176C130 167 142 162 151 155C164 143 176 133 187 125C186 108 183 88 182 70C181 52 181 36 183 22Z';
  const wing = 'M187 126C196 146 210 186 222 226C232 258 252 280 270 304C290 332 300 366 298 395C290 404 276 410 262 410C248 409 228 401 205 390C190 382 176 374 165 367C143 354 125 340 117 330C108 318 104 306 103 285C103 262 104 235 105 215C106 196 110 184 118 176C130 167 142 162 151 155C164 143 176 133 187 126Z';
  return (
    <svg className="art mouse angled" viewBox={`0 0 ${ANGLED_VIEW.width} ${ANGLED_VIEW.height}`} aria-hidden="true">
      <Paint id={id} clip={body} />
      <ellipse cx="236" cy="398" rx="170" ry="22" fill={`url(#${id}floor)`} />
      <path className="shell" fill={`url(#${id}shell)`} d={body} />
      <g clipPath={`url(#${id}clip)`}>
        <ellipse cx="206" cy="128" rx="30" ry="64" fill={`url(#${id}shine)`} />
        <ellipse cx="300" cy="230" rx="70" ry="120" fill={`url(#${id}shine)`} />
        <ellipse cx="366" cy="310" rx="66" ry="140" fill={`url(#${id}shade)`} />
      </g>
      <path fill={`url(#${id}wing)`} d={wing} />
      <Waves clip={`${id}clip`} fade={`${id}fade`} x={104} y={196} />
      {/* base plate, under the line where it meets the grip */}
      <path fill={`url(#${id}plate)`} clipPath={`url(#${id}clip)`} d="M100 306C130 330 172 358 216 383C238 395 252 399 266 399C282 399 292 394 302 386L320 420H90Z" />
      <path className="bevel" transform="translate(1.3 0.7)" clipPath={`url(#${id}clip)`} d="M105 309C130 330 172 358 216 383C238 395 252 399 266 399C282 399 292 394 301 387" />
      <path className="seam" clipPath={`url(#${id}clip)`} d="M105 309C130 330 172 358 216 383C238 395 252 399 266 399C282 399 292 394 301 387" />
      <Lighting id={id} strokes={[
        ['M188 34C191 80 204 132 224 172', 'white', 9, 0.2],
        ['M236 164C254 208 272 250 270 272', 'white', 7, 0.2],
        ['M302 56C328 108 346 168 350 226', 'white', 7, 0.18],
        ['M110 196C120 176 148 168 170 142', 'white', 7, 0.24],
        ['M118 326C152 362 208 397 264 404', 'white', 5, 0.55],
        ['M128 190C150 230 176 296 214 372', 'white', 8, 0.09],
        ['M160 176C188 232 222 300 262 360', 'white', 8, 0.09],
        ['M196 168C204 220 222 268 250 284', 'black', 12, 0.45],
        ['M186 128C206 204 244 280 300 338', 'black', 14, 0.22],
        ['M106 210C101 262 103 302 126 330', 'black', 11, 0.28],
        ['M352 240C346 312 320 372 288 402', 'black', 16, 0.3]
      ]} />
      {/* button plates: centre split, the wheel slot, the squared left plate and the slanted right one */}
      <path className="bevel" transform="translate(1.3 0.7)" d="M240 14C245 25 251 36 257 44M245 44C248 42 264 44 271 47C277 52 292 82 300 101C306 118 310 134 314 145C321 156 336 164 347 172M245 44C242 48 252 62 257 74L284 141C285 145 283 146 279 147L236 162" />
      <path className="seam" d="M240 14C245 25 251 36 257 44M245 44C248 42 264 44 271 47C277 52 292 82 300 101C306 118 310 134 314 145C321 156 336 164 347 172M245 44C242 48 252 62 257 74L284 141C285 145 283 146 279 147L236 162" />
      <path className="bevel" transform="translate(1.3 0.7)" d="M184 28C188 52 199 92 212 130L236 166" />
      <path className="seam" d="M184 28C188 52 199 92 212 130L236 166" />
      <path className="well black" d="M251 52L269 54C284 62 296 80 297 100C297 106 296 111 294 116L277 114C270 94 261 72 251 52Z" />
      <AngledWheel id={id} />
      {/* the wheel-mode button: a raised key in its gap, lit down the left side, with a knurled lower end */}
      <path className="gap" d="M294.3 142.6C295 141.6 297 141.8 303 143C305 143.6 306 145 306.6 146.8L313.4 167C314 170 313 171.6 310.4 171.2L304.8 170C303 169.5 302 168.2 301.4 166.4L294.6 145.4C294 144 293.9 143.2 294.3 142.6Z" />
      <path className="key-face" d="M295.8 144L305.9 145.7L313.3 167.3L303.4 165.8Z" />
      <path className="key-side" d="M295.8 144L299.4 144.7L306.2 166.2L303.4 165.8Z" />
      <path className="key-top" d="M299.4 144.7L305.9 145.7L313.3 167.3L306.2 166.2Z" />
      <path className="key-end" d="M303.4 165.8L313.3 167.3L312.2 169.8L304.8 168.8Z" />
      <path className="key-knurl" d="M304.9 167.4L311.8 168.5" />
      {/* thumb column: housing, the thumb wheel, then the nose with the status light */}
      <path className="well" d="M208 170C213 164 230 159 236 163C244 188 254 224 258 246C261 260 253 267 243 266C233 265 228 254 225 244C220 222 213 196 208 170Z" />
      <path className="lip" d="M202 171C207 161 232 154 240 162C248 188 259 224 263 246C266 264 255 273 242 272C229 271 222 258 219 245C214 222 208 196 202 171" />
      <g transform="translate(229 195) rotate(-17)"><ThumbWheel id={id} width={23} height={56} /></g>
      <path className="strip" d="M226 227C232 223 243 220 248 221C252 232 256 244 256 252C256 261 250 265 243 264C234 262 229 250 226 227Z" />
      <path className="led" d="M244 237L247 247" />
      {/* Forward above Back: one slim bar in two parts, beside the wheel */}
      <g transform={`translate(${HOTSPOTS.forward}) rotate(-17)`}>
        <rect className="button" fill={`url(#${id}button)`} x="-4.5" y="-20" width="9" height="39" rx="4.5" />
        <rect className="bevel" x="-4.5" y="-20" width="9" height="39" rx="4.5" transform="translate(1 1)" />
      </g>
      <g transform="translate(210 228) rotate(-17)">
        <rect className="button" fill={`url(#${id}button)`} x="-4.5" y="-19" width="9" height="40" rx="4.5" />
        <rect className="bevel" x="-4.5" y="-19" width="9" height="40" rx="4.5" transform="translate(1 1)" />
      </g>
      <rect className="groove" x="121" y="239" width="4" height="19" rx="2" transform="rotate(3 123 248)" />
      <path className="edge" d="M186 12C192 6 200 6 209 7C224 9 238 13 250 17C270 24 286 33 298 43C308 57 316 74 323 91C332 114 340 142 346 168C351 188 354 208 354 226" />
    </svg>
  );
}

export function MouseTop() {
  const id = useId();
  const body = 'M74 62C78 36 90 22 108 19C128 18 148 21 160 24C186 29 214 38 232 47C242 57 246 70 248 90C251 122 251 160 252 190C255 226 258 250 258 280C259 306 254 328 244 348C228 376 196 399 160 400C140 400 120 392 95 378C70 363 44 346 30 335C16 322 9 308 9 290C9 268 13 240 18 212C23 188 30 178 44 170C54 164 62 158 65 148C68 140 72 134 73 126C72 108 72 82 74 62Z';
  return (
    <svg className="art mouse top" viewBox="0 0 300 420" aria-hidden="true">
      <Paint id={id} clip={body} />
      <ellipse cx="142" cy="394" rx="128" ry="22" fill={`url(#${id}floor)`} />
      <path className="shell" fill={`url(#${id}shell)`} d={body} />
      <g clipPath={`url(#${id}clip)`}>
        <ellipse cx="190" cy="130" rx="54" ry="130" fill={`url(#${id}shine)`} />
        <ellipse cx="244" cy="270" rx="26" ry="100" fill={`url(#${id}shine)`} />
        <ellipse cx="150" cy="330" rx="100" ry="80" fill={`url(#${id}shade)`} />
      </g>
      <path fill={`url(#${id}wing)`} d="M66 150C62 158 54 164 44 170C30 178 23 188 18 212C13 240 9 268 9 290C9 308 16 322 30 335C44 346 70 363 95 378C106 340 80 290 68 262C58 224 58 180 66 150Z" />
      <Waves clip={`${id}clip`} fade={`${id}fade`} x={4} y={236} />
      <path fill={`url(#${id}plate)`} clipPath={`url(#${id}clip)`} d="M6 304C40 328 86 362 132 383C160 393 186 392 212 380C234 366 248 346 256 318L290 420H0Z" />
      <path className="bevel" transform="translate(1.3 0.7)" clipPath={`url(#${id}clip)`} d="M11 308C44 332 88 362 132 383C160 393 186 392 212 380C233 367 246 348 254 322" />
      <path className="seam" clipPath={`url(#${id}clip)`} d="M11 308C44 332 88 362 132 383C160 393 186 392 212 380C233 367 246 348 254 322" />
      <Lighting id={id} strokes={[
        ['M80 62C80 100 80 120 74 146', 'white', 8, 0.2],
        ['M76 176C76 250 90 300 132 350', 'white', 9, 0.1],
        ['M244 70C248 140 252 220 250 300', 'white', 6, 0.18],
        ['M30 214C40 184 58 176 72 150', 'white', 7, 0.24],
        ['M26 330C70 364 120 396 176 394', 'white', 4, 0.3],
        ['M60 172C56 240 70 300 118 356', 'black', 14, 0.28],
        ['M14 260C10 300 16 320 34 336', 'black', 10, 0.25],
        ['M256 290C250 350 214 390 166 396', 'black', 16, 0.3]
      ]} />
      <path className="bevel" transform="translate(1.3 0.7)" d="M157 24V56M135 68C135 58 141 55 149 55H168C176 55 180 60 180 68V158C181 162 184 164 188 165L233 180C239 182 241 179 241 176C241 130 238 80 234 50M135 68V158C134 162 131 163 128 164L74 180" />
      <path className="seam" d="M157 24V56M135 68C135 58 141 55 149 55H168C176 55 180 60 180 68V158C181 162 184 164 188 165L233 180C239 182 241 179 241 176C241 130 238 80 234 50M135 68V158C134 162 131 163 128 164L74 180" />
      <rect className="well" x="144" y="65" width="28" height="60" rx="4" />
      <g transform="translate(158 96)"><Wheel id={id} width={22} height={55} ribs={18} /></g>
      <rect className="button" fill={`url(#${id}button)`} x="150" y="156" width="17" height="26" rx="4" />
      <rect className="bevel" x="150" y="156" width="17" height="26" rx="4" transform="translate(1 1)" />
      {/* the thumb column seen edge-on */}
      <path className="well" d="M62 176C66 172 70 176 72 182L76 262C76 272 70 276 68 268C62 240 60 196 62 176Z" />
      <g transform="translate(69 208) rotate(-5)"><ThumbWheel id={id} width={10} height={50} /></g>
      <path className="strip" d="M69 241C72 238 75 240 75 246L76 264C75 270 71 270 70 264Z" />
      <rect className="groove" x="24.5" y="238" width="3.5" height="18" rx="1.7" transform="rotate(8 26 247)" />
      <path className="edge" d="M162 26C188 31 214 40 230 49C240 59 244 72 246 90C249 122 249 160 250 190C253 226 256 250 256 280" />
    </svg>
  );
}
