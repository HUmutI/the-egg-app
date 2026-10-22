import type { CSSProperties, ReactNode } from "react";

export interface EggShape {
  w?: number;
  h?: number;
  lean?: number;
  taper?: number;
  wobble?: number;
  cx?: number;
  cy?: number;
}

const rng = (seed: number) => {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

/** A hand-drawn egg in a 200×280 box: a closed Catmull-Rom curve through jittered points. */
export function handEggPath(seed: number, o: EggShape = {}) {
  const { w = 1, h = 1, lean = 0, taper = 0.14, wobble = 0.035, cx = 100, cy = 140 } = o;
  const r = rng(seed);
  const p1 = r() * 6;
  const p2 = r() * 6;
  const N = 16;
  const pts: [number, number][] = [];
  const a = (lean * Math.PI) / 180;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2 - Math.PI / 2;
    const s = Math.sin(t);
    const k =
      1 +
      wobble * (Math.sin(t * 2 + p1) * 0.6 + Math.sin(t * 3 + p2) * 0.4) +
      (r() - 0.5) * wobble * 0.5;
    let x = Math.cos(t) * 90 * w * (1 + taper * s) * k;
    let y = s * 120 * h * k;
    y += s > 0 ? s * 6 * h : 0;
    const rx = x * Math.cos(a) - y * Math.sin(a);
    const ry = x * Math.sin(a) + y * Math.cos(a);
    x = rx;
    y = ry;
    pts.push([cx + x, cy + y]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < N; i++) {
    const p0 = pts[(i - 1 + N) % N];
    const pa = pts[i];
    const pb = pts[(i + 1) % N];
    const p3 = pts[(i + 2) % N];
    const c1 = [pa[0] + (pb[0] - p0[0]) / 6, pa[1] + (pb[1] - p0[1]) / 6];
    const c2 = [pb[0] - (p3[0] - pa[0]) / 6, pb[1] - (p3[1] - pa[1]) / 6];
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${pb[0].toFixed(1)} ${pb[1].toFixed(1)}`;
  }
  return d + "Z";
}

export const EGG_FILLS = {
  lav: "var(--lav)",
  mint: "var(--mint)",
  peach: "var(--peach)",
  pink: "var(--pink)",
  sky: "var(--sky)",
  yolk: "var(--yolk)",
  butter: "var(--butter)",
  cream: "var(--cream)",
} as const;

export type EggFill = keyof typeof EGG_FILLS;

export const EGG_FILL_CYCLE: EggFill[] = ["lav", "mint", "peach", "sky", "pink"];

/**
 * Riso egg, same as the-egg-club: colour printed a few px off-register,
 * halftone shade on one side, wobbly outline with a gap where the pen lifted.
 * Dashed variant is the "this could be you" placeholder egg.
 */
export function HandEgg({
  seed = 7,
  fill = "lav",
  shape,
  size = 96,
  dashed = false,
  shade = true,
  stroke = 3.6,
  className,
  style,
  children,
  idle = false,
}: {
  seed?: number;
  fill?: EggFill;
  shape?: EggShape;
  size?: number;
  dashed?: boolean;
  shade?: boolean;
  stroke?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  idle?: boolean;
}) {
  const d = handEggPath(seed, shape);
  const id = `egg-${seed}-${fill}`;
  const gap = 0.18;

  return (
    <svg
      viewBox="-10 -4 220 290"
      width={size}
      height={size * (290 / 220)}
      className={className}
      style={style}
      aria-hidden="true"
    >
      <g className={idle ? "egg-idle" : undefined}>
        {dashed ? (
          <path
            d={d}
            fill="none"
            stroke="var(--ink-2)"
            strokeWidth={stroke * 0.8}
            strokeLinecap="round"
            strokeDasharray="3 12"
          />
        ) : (
          <>
            <clipPath id={id}>
              <path d={d} transform="translate(6 5)" />
            </clipPath>
            <path d={d} fill={EGG_FILLS[fill]} transform="translate(6 5)" />
            {shade && (
              <g clipPath={`url(#${id})`} opacity="0.26">
                <rect
                  x="-40"
                  y="-40"
                  width="300"
                  height="360"
                  fill="url(#egg-halftone)"
                  mask="url(#egg-shade)"
                />
              </g>
            )}
            <path
              d={d}
              fill="none"
              stroke="var(--ink)"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={100}
              strokeDasharray={`${100 - gap * 30} ${gap * 30}`}
              strokeDashoffset={(seed * 37) % 100}
              className="ink-wobble"
            />
          </>
        )}
        {children}
      </g>
    </svg>
  );
}

/** Two dots and a small mouth, placed inside a HandEgg. */
export function EggFace({ y = 150, mood = "neutral" }: { y?: number; mood?: "neutral" | "happy" | "sleepy" }) {
  return (
    <g>
      {mood === "sleepy" ? (
        <>
          <path d={`M78 ${y} q8 -5 16 0`} fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
          <path d={`M106 ${y} q8 -5 16 0`} fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="86" cy={y} r="3.2" fill="var(--ink)" />
          <circle cx="114" cy={y} r="3.2" fill="var(--ink)" />
        </>
      )}
      {mood === "happy" ? (
        <path d={`M92 ${y + 14} q8 9 16 0`} fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
      ) : (
        <path d={`M95 ${y + 14} q5 3 10 0`} fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
      )}
    </g>
  );
}
