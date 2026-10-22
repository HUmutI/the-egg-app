import { handEggPath } from "@/components/hand-egg";

const INK = "var(--ink)";
const EGG = handEggPath(5, { cx: 0, cy: 0, lean: -3 });
const LID = "M114 202 L108 118 L196 112 L200 199 Z";
const BASE = "M104 214 L196 211 L204 200 L112 203 Z";
const SLICE = "M298 208 L346 192 L354 212 Z";
const CODE_LINES: { x: number; w: number; fill: string }[] = [
  { x: 122, w: 36, fill: "var(--mint-deep)" },
  { x: 130, w: 24, fill: "var(--lav-deep)" },
  { x: 130, w: 44, fill: "var(--peach-deep)" },
  { x: 122, w: 18, fill: "var(--mint-deep)" },
];

/**
 * The hero centrepiece: an egg on little legs typing at a laptop, a slice of
 * pizza steaming on a plate beside it that it glances at now and then. Pure
 * CSS motion (see .hs-* in globals.css) so it server-renders and honours
 * reduced-motion.
 */
export function HeroScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 440 300"
      className={`hs ${className ?? ""}`}
      role="img"
      aria-label="An egg with little legs typing on a laptop, a slice of pizza steaming on a plate beside it"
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
          <path d="M208 236 L202 270 h-14" />
          <path d="M234 236 L241 270 h14" />
        </g>

        <g transform="translate(220 160) scale(0.62)">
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

        <g className="hs-eyes">
          <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
            <path d="M210 124 q7 -5 14 -2" />
            <path d="M236 122 q7 -5 14 -2" />
          </g>
          <circle cx="218" cy="138" r="3.8" fill={INK} />
          <circle cx="244" cy="136" r="3.8" fill={INK} />
        </g>
        <path d="M226 158 q6 4 12 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
      </g>

      <g fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M58 215 C 160 212 280 213 384 211" />
        <path d="M74 216 L72 270" />
        <path d="M368 212 L370 270" />
      </g>

      <g>
        <path d="M78 196 h20 v18 h-20 z" fill="var(--lav)" transform="translate(3 2)" />
        <path
          d="M78 196 h20 v18 h-20 z"
          fill="none"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
          className="ink-wobble"
        />
        <path d="M98 200 q9 4 0 10" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      </g>

      <g>
        <path d={BASE} fill="var(--cream)" transform="translate(3 2)" />
        <path d={BASE} fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" className="ink-wobble" />
        <g stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.6">
          <path d="M122 208 h6 M132 208 h6 M142 207 h6 M152 207 h6 M162 206 h6 M172 206 h6 M182 205 h6" />
          <path d="M128 212 h8 M140 211 h8 M152 211 h8 M164 210 h8 M176 210 h8" />
        </g>
      </g>

      <g>
        <path d={LID} fill="var(--cream)" transform="translate(3 3)" />
        <path d={LID} fill="var(--cream)" stroke={INK} strokeWidth="2.8" strokeLinejoin="round" className="ink-wobble" />
        <path d="M121 195 L116 125 L189 120 L192 192 Z" fill="none" stroke={INK} strokeWidth="1.6" opacity="0.4" />
        <g strokeWidth="4" strokeLinecap="round">
          {CODE_LINES.map((l, i) => (
            <path key={i} d={`M${l.x} ${134 + i * 13} h${l.w}`} stroke={l.fill} />
          ))}
          <path d="M130 186 h44" stroke="var(--yolk-deep)" pathLength={1} className="hs-typed" />
        </g>
        <rect className="hs-cursor" x="176" y="181" width="3.2" height="10" fill="var(--tomato)" />
      </g>

      <g className="hs-egg">
        <g className="hs-arm" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M186 206 C 180 208 174 209 166 210" />
          <path d="M166 210 l-6 -1 M166 210 l-2 5" />
        </g>
        <g className="hs-arm hs-arm--r" fill="none" stroke={INK} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M254 196 C 236 200 214 206 192 208" />
          <path d="M192 208 l-6 0 M192 208 l-2 5" />
        </g>
      </g>

      <g>
        <ellipse cx="328" cy="212" rx="44" ry="8" fill="var(--cream)" transform="translate(3 2)" />
        <ellipse cx="328" cy="212" rx="44" ry="8" fill="none" stroke={INK} strokeWidth="2.4" className="ink-wobble" />
        <ellipse cx="328" cy="212" rx="34" ry="5" fill="none" stroke={INK} strokeWidth="1.4" opacity="0.4" />
        <path d={SLICE} fill="var(--yolk)" transform="translate(3 2)" />
        <path d="M346 192 Q 356 200 354 212 L 348 211 Q 349 201 341 195 Z" fill="var(--peach)" transform="translate(3 2)" />
        <path d={SLICE} fill="none" stroke={INK} strokeWidth="2.6" strokeLinejoin="round" className="ink-wobble" />
        <path d="M346 192 Q 356 200 354 212" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <ellipse cx="324" cy="203" rx="5" ry="3.4" fill="var(--tomato)" transform="translate(1.5 1)" />
        <ellipse cx="338" cy="206" rx="4.5" ry="3" fill="var(--tomato)" transform="translate(1.5 1)" />
        <g fill="none" stroke={INK} strokeWidth="1.8">
          <ellipse cx="324" cy="203" rx="5" ry="3.4" />
          <ellipse cx="338" cy="206" rx="4.5" ry="3" />
        </g>
        <g fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" opacity="0.55">
          <path className="hs-steam" d="M316 186 c -6 -8 6 -12 0 -22" />
          <path className="hs-steam hs-steam--2" d="M330 182 c -6 -8 6 -12 0 -22" />
          <path className="hs-steam hs-steam--3" d="M344 188 c -6 -8 6 -12 0 -22" />
        </g>
      </g>
    </svg>
  );
}
