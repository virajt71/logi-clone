import { useId } from 'react';

/**
 * Original drawings of a sculpted thumb-rest mouse in the MX Master 3's proportions, seen from above (Home)
 * and from the thumb side (Buttons, Point and Scroll). Drawn by hand: no Logitech artwork or logo.
 */
export const ANGLED_VIEW = { width: 460, height: 420 } as const;

/** Where each control sits in the angled drawing; dots and callouts are placed from these. */
export const HOTSPOTS = {
  wheel: [272, 87],
  shift: [298, 156],
  forward: [195, 181],
  thumbwheel: [236, 207],
  back: [216, 241],
  gesture: [134, 237],
  pointer: [308, 222]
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
      <linearGradient id={`${id}plate`} x1="0" y1="0" x2="1" y2="0.6">
        {stops([0, 'var(--metal-dark)'], [0.3, 'var(--metal-light)'], [0.6, 'white'], [1, 'var(--metal-dark)'])}
      </linearGradient>
      <radialGradient id={`${id}floor`}>{stops([0, 'black', 0.6], [1, 'black', 0])}</radialGradient>
    </defs>
  );
}

/** A knurled metal wheel centred on (0, 0), ribs running across its travel. */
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
  // Outline and part lines measured from the reference screenshots, in viewBox units.
  const body = 'M181 34C181 17 189 9 200 10C222 13 243 19 262 27C284 39 299 58 308 80C318 107 332 133 339 165C346 196 350 222 348 250C346 275 341 293 335 311C323 343 311 366 297 385C288 399 276 404 262 404C250 404 240 399 222 392C194 381 166 366 140 345C121 329 108 315 106 296C104 270 105 232 108 200C110 184 115 176 125 170C140 165 156 157 168 147C177 139 184 133 186 126C186 108 183 88 182 72Z';
  const wing = 'M186 127C200 150 209 184 214 212C219 243 232 270 252 292C276 318 292 352 297 385C288 399 276 404 262 404C250 404 240 399 222 392C194 381 166 366 140 345C121 329 108 315 106 296C104 270 105 232 108 200C110 184 115 176 125 170C140 165 156 157 168 147C177 139 184 133 186 127Z';
  return (
    <svg className="art mouse angled" viewBox={`0 0 ${ANGLED_VIEW.width} ${ANGLED_VIEW.height}`} aria-hidden="true">
      <Paint id={id} clip={body} />
      <ellipse cx="236" cy="396" rx="170" ry="24" fill={`url(#${id}floor)`} />
      <path className="shell" fill={`url(#${id}shell)`} d={body} />
      <g clipPath={`url(#${id}clip)`}>
        <ellipse cx="236" cy="70" rx="58" ry="96" fill={`url(#${id}shine)`} />
        <ellipse cx="362" cy="290" rx="78" ry="150" fill={`url(#${id}shade)`} />
      </g>
      <path fill={`url(#${id}wing)`} d={wing} />
      <Waves clip={`${id}clip`} fade={`${id}fade`} x={88} y={252} />
      {/* the lit ridge above the thumb, and the lit left edge */}
      <path className="ridge" d="M183 40C185 62 188 86 190 112C197 122 209 140 220 161L214 172C205 152 196 137 188 128C187 98 183 66 183 40Z" />
      {/* polished base plate along the lower left */}
      <path fill={`url(#${id}plate)`} clipPath={`url(#${id}clip)`} d="M106 305C116 322 135 341 160 356C186 372 214 385 240 390C252 392 262 392 272 389C270 399 266 404 258 404C246 403 236 398 222 392C194 381 166 366 140 345C122 330 110 318 106 305Z" />
      {/* button plates: centre split, the wheel slot, the squared left plate and the slanted right one */}
      <path className="seam" d="M236 19C243 34 250 48 256 55M242 50C245 47 262 48 268 52C272 56 290 100 295 118C297 126 305 146 311 154C320 162 332 168 341 175M242 50C240 53 247 68 251 76L280 142C281 147 279 149 275 150L233 164" />
      <path className="seam" d="M186 33C192 58 201 89 210 110L231 156L233 164" />
      <path className="well" d="M250 58L265 60C274 76 286 100 290 114L275 112C268 96 256 74 250 58Z" />
      <g transform="translate(271 87) rotate(-25)"><Drum id={id} width={12} height={56} ribs={19} /></g>
      <g transform={`translate(${HOTSPOTS.shift}) rotate(-24)`}>
        <rect className="button" fill={`url(#${id}button)`} x="-5" y="-15" width="10" height="30" rx="3" />
      </g>
      {/* thumb column: housing, the one thumb wheel, then the bright strip with the status light */}
      <path className="well" d="M213 172C217 164 229 161 234 166C242 190 252 224 257 247C260 262 252 272 241 271C232 269 225 260 223 249C219 222 215 194 213 172Z" />
      <g transform="translate(230 197) rotate(-16)"><Drum id={id} width={18} height={56} ribs={20} /></g>
      <path className="strip" d="M223 228C229 224 241 221 245 224C250 232 255 246 255 254C255 264 248 269 241 268C232 266 227 258 226 249Z" />
      <path className="led" d="M242 235L244 246" />
      {/* side buttons, stacked tight beside the wheel: Forward above, Back below */}
      <g transform={`translate(${HOTSPOTS.forward}) rotate(-19)`}>
        <rect className="button" fill={`url(#${id}button)`} x="-4.5" y="-15" width="9" height="30" rx="4.5" />
      </g>
      <g transform="translate(209 226) rotate(-19)">
        <rect className="button" fill={`url(#${id}button)`} x="-5" y="-30" width="10" height="60" rx="5" />
      </g>
      <path className="edge" d="M205 11C225 14 244 20 261 28C283 40 298 58 307 80C317 107 331 133 338 165C345 196 349 222 347 250" />
    </svg>
  );
}

export function MouseTop() {
  const id = useId();
  const body = 'M96 40C99 26 112 18 126 18C150 18 176 24 200 30C222 36 240 43 250 52C260 62 262 80 264 110C266 130 265 154 266 175C270 205 276 232 276 262C276 290 273 317 262 345C249 376 214 399 178 399C152 398 130 386 104 370C74 352 46 335 30 320C20 308 18 296 18 282C19 256 24 222 33 188C38 176 48 171 64 166C76 160 80 150 84 138C87 132 93 130 93 122C94 96 94 62 96 40Z';
  return (
    <svg className="art mouse top" viewBox="0 0 300 420" aria-hidden="true">
      <Paint id={id} clip={body} />
      <ellipse cx="156" cy="394" rx="128" ry="24" fill={`url(#${id}floor)`} />
      <path className="shell" fill={`url(#${id}shell)`} d={body} />
      <g clipPath={`url(#${id}clip)`}>
        <ellipse cx="146" cy="96" rx="60" ry="124" fill={`url(#${id}shine)`} />
        <ellipse cx="292" cy="280" rx="70" ry="160" fill={`url(#${id}shade)`} />
      </g>
      <path fill={`url(#${id}wing)`} d="M86 136C80 150 76 160 64 166C48 171 38 176 33 188C24 222 19 256 18 282C18 296 20 308 30 320C46 335 74 352 104 370C110 340 100 296 90 262C82 230 82 180 86 136Z" />
      <Waves clip={`${id}clip`} fade={`${id}fade`} x={4} y={250} />
      <path fill={`url(#${id}plate)`} clipPath={`url(#${id}clip)`} d="M21 303C30 318 52 334 80 351C112 372 148 392 180 392C214 392 244 374 259 348C270 326 275 300 275 275C279 300 274 325 262 345C249 376 214 399 178 399C152 398 130 386 104 370C74 352 46 335 30 320C24 314 21 309 21 303Z" />
      <path className="seam" d="M175 24L176 58M156 62C156 58 160 57 164 57H188C194 57 196 60 196 66V162C214 168 232 174 250 178C255 150 255 90 249 54M156 62V150C156 156 152 158 146 159L90 170" />
      <rect className="well" x="164" y="68" width="25" height="55" rx="4" />
      <g transform="translate(176.5 96)"><Drum id={id} width={13} height={50} ribs={18} /></g>
      <rect className="button" fill={`url(#${id}button)`} x="168" y="154" width="17" height="26" rx="4" />
      {/* the thumb column seen edge-on */}
      <path className="ridge" d="M86 136C92 134 92 160 92 182L94 262C90 268 86 262 84 250C82 214 82 166 86 136Z" />
      <rect className="well" x="83" y="183" width="10" height="50" rx="4" />
      <g transform="translate(88 208)"><Drum id={id} width={7} height={44} ribs={16} /></g>
      <path className="edge" d="M200 31C222 37 240 44 249 53C259 63 261 81 263 110C265 130 264 154 265 175C269 205 275 232 275 262" />
    </svg>
  );
}
