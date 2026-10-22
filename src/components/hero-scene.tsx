import { handEggPath } from "@/components/hand-egg";

const INK = "var(--ink)";
const EGG = handEggPath(5, { cx: 0, cy: 0, lean: 9 });
const CODE_LINES: { x: number; w: number; fill: string }[] = [
  { x: 92, w: 38, fill: "var(--mint)" },
  { x: 100, w: 26, fill: "var(--lav)" },
  { x: 100, w: 44, fill: "var(--peach)" },
  { x: 92, w: 20, fill: "var(--mint)" },
];

/**
 * The hero centrepiece: an egg on little legs, typing on a laptop, eyes on a
 * pizza slice dangling just out of bite. Pure CSS motion (see .hs-* in
 * globals.css) so it server-renders and honours reduced-motion.
 */
export function HeroScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 440 300"
      className={`hs ${className ?? ""}`}
      role="img"
      aria-label="An egg typing on a laptop, mouth open, reaching for a pizza slice dangling just out of reach"
      overflow="visible"
    >
      <defs>
        <clipPath id="hs-egg-clip">
          <path d={EGG} transform="translate(6 5)" />
        </clipPath>
      </defs>

      <path
        d="M34 272 C 120 270 300 274 406 271"
        fill="none"
        stroke={INK}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="2 10"
        opacity="0.5"
      />

      <g className="hs-egg">
        <g fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M188 236 L182 270 h-14" />
          <path d="M214 236 L221 270 h14" />
        </g>

        <g transform="translate(200 160) scale(0.62)">
          <path d={EGG} fill="var(--cream)" transform="translate(6 5)" />
          <g clipPath="url(#hs-egg-clip)" opacity="0.26">
            <rect x="-120" y="-150" width="260" height="320" fill="url(#egg-halftone)" mask="url(#egg-shade)" />
          </g>
          <path
            d={EGG}
            fill="none"
            stroke={INK}
            strokeWidth="4.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={100}
            strokeDasharray="94.6 5.4"
            strokeDashoffset={41}
            className="ink-wobble"
          />
        </g>

        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M200 124 q7 -7 15 -3" />
          <path d="M226 118 q7 -7 15 -3" />
        </g>
        <circle cx="210" cy="138" r="3.8" fill={INK} />
        <circle cx="236" cy="133" r="3.8" fill={INK} />

        <g className="hs-mouth">
          <ellipse cx="238" cy="166" rx="8.5" ry="11" transform="rotate(22 238 166)" fill={INK} />
          <ellipse cx="240" cy="172" rx="4.6" ry="4" transform="rotate(22 240 172)" fill="var(--tomato)" />
        </g>

        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" opacity="0.7">
          <path d="M254 112 l8 -7" />
          <path d="M258 126 l10 -2" />
          <path d="M248 102 l4 -9" />
        </g>

        <g fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M252 180 C 266 174 280 164 290 150" />
          <path d="M290 150 l7 -5 M290 150 l8 2" />
        </g>

      </g>

      <g transform="translate(-26 0)">
      <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M58 215 C 100 213 140 212 182 211" />
        <path d="M72 216 L70 270" />
        <path d="M168 212 L170 270" />
      </g>

      <g>
        <path d="M74 214 L166 211 L174 200 L82 203 Z" fill="var(--cream)" transform="translate(3 2)" />
        <path
          d="M74 214 L166 211 L174 200 L82 203 Z"
          fill="none"
          stroke={INK}
          strokeWidth="2.6"
          strokeLinejoin="round"
          className="ink-wobble"
        />
        <g stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.6">
          <path d="M92 208 h6 M102 208 h6 M112 207 h6 M122 207 h6 M132 206 h6 M142 206 h6 M152 205 h6" />
          <path d="M98 212 h8 M110 211 h8 M122 211 h8 M134 210 h8 M146 210 h8" />
        </g>
      </g>

      <g>
        <path d="M84 202 L78 118 L166 112 L170 199 Z" fill="var(--night)" transform="translate(3 3)" />
        <path
          d="M84 202 L78 118 L166 112 L170 199 Z"
          fill="var(--night)"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
          className="ink-wobble"
        />
        <g strokeWidth="4" strokeLinecap="round">
          {CODE_LINES.map((l, i) => (
            <path key={i} d={`M${l.x} ${132 + i * 14} h${l.w}`} stroke={l.fill} />
          ))}
          <path
            d="M100 188 h48"
            stroke="var(--yolk)"
            pathLength={1}
            className="hs-typed"
          />
        </g>
        <rect className="hs-cursor" x="150" y="183" width="3.2" height="10" fill="var(--yolk)" />
      </g>
      </g>

      <g className="hs-egg">
        <g className="hs-arm" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M162 178 C 150 188 138 200 126 207" stroke="var(--cream)" strokeWidth="8" />
          <path d="M162 178 C 150 188 138 200 126 207" stroke={INK} strokeWidth="3.2" />
          <path d="M126 207 l-7 0 M126 207 l-2 6" stroke={INK} strokeWidth="3.2" />
        </g>
      </g>

      <g className="hs-pizza">
        <path d="M438 22 C 400 36 362 56 328 72" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M300 70 L358 92 L292 152 Z" fill="var(--yolk)" transform="translate(4 3)" />
        <path d="M300 70 Q 334 60 358 92 L 352 97 Q 332 72 303 78 Z" fill="var(--peach)" transform="translate(4 3)" />
        <path
          d="M300 70 L358 92 L292 152 Z"
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinejoin="round"
          className="ink-wobble"
        />
        <path
          d="M300 70 Q 334 60 358 92"
          fill="none"
          stroke={INK}
          strokeWidth="2.8"
          strokeLinecap="round"
          className="ink-wobble"
        />
        <g>
          <circle cx="322" cy="96" r="6" fill="var(--tomato)" transform="translate(2 2)" />
          <circle cx="338" cy="110" r="6" fill="var(--tomato)" transform="translate(2 2)" />
          <circle cx="316" cy="120" r="5.5" fill="var(--tomato)" transform="translate(2 2)" />
          <g fill="none" stroke={INK} strokeWidth="2">
            <circle cx="322" cy="96" r="6" />
            <circle cx="338" cy="110" r="6" />
            <circle cx="316" cy="120" r="5.5" />
          </g>
        </g>
        <circle cx="328" cy="72" r="3.4" fill={INK} />
        <g className="hs-drip">
          <path d="M293 150 c -4 9 -3 16 1 20 c 4 -4 5 -11 -1 -20 z" fill="var(--yolk)" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
        </g>
      </g>

      <text
        x="298"
        y="222"
        fill="var(--tomato)"
        fontFamily="var(--f-hand)"
        fontSize="24"
        transform="rotate(-8 298 222)"
      >
        so close…
      </text>
    </svg>
  );
}
