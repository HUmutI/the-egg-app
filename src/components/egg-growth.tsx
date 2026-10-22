"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";
import { STAGES, eggStage } from "./egg-stages";

const SHELL =
  "M100 4C150 4 196 92 196 162c0 58-42 94-96 94S4 220 4 162C4 92 50 4 100 4Z";
const EDGE =
  "0,128 22,112 40,132 62,108 84,134 104,110 126,136 146,112 166,132 186,114 200,124";
const TOP_CLIP =
  "-20,-20 220,-20 220,124 200,124 186,114 166,132 146,112 126,136 104,110 84,134 62,108 40,132 22,112 0,128 -20,128";
const BOT_CLIP =
  "-20,128 0,128 22,112 40,132 62,108 84,134 104,110 126,136 146,112 166,132 186,114 200,124 220,124 220,300 -20,300";
const CRACKS = [
  "M60 40l14 18-8 12 16 10",
  "M150 70l-12 16 10 10-14 14",
  "M40 170l20-6 4 14 18-4",
];

/**
 * Your egg grows with you — one stage per Sunday you've actually shipped at.
 * Draws itself in on mount: cracks stroke on, the top of the shell lifts off,
 * the chick pops up. Same egg, same crack line as the-egg-club's day walker.
 */
export function EggGrowth({
  hackCount,
  size = 150,
}: {
  hackCount: number;
  size?: number;
}) {
  const stage = eggStage(hackCount);
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
      tl.fromTo(
        ".egg-body",
        { y: -24, opacity: 0, rotate: -8, transformOrigin: "50% 90%" },
        { y: 0, opacity: 1, rotate: 0, duration: reduce ? 0 : 0.8, ease: "bounce.out" },
      );
      const cracks = el.querySelectorAll<SVGPathElement>(".crack-line");
      if (cracks.length) {
        tl.to(cracks, {
          strokeDashoffset: 0,
          duration: reduce ? 0 : 0.5,
          stagger: 0.18,
          ease: "power1.inOut",
        });
      }
      const edge = el.querySelector<SVGPolylineElement>(".crack-edge");
      if (edge) tl.to(edge, { strokeDashoffset: 0, duration: reduce ? 0 : 0.5 }, "<0.1");

      if (stage >= 3) {
        tl.to(
          ".shell-top",
          {
            x: 56,
            y: -96,
            rotate: 34,
            transformOrigin: "100px 130px",
            duration: reduce ? 0 : 0.7,
            ease: "back.out(1.4)",
          },
          "+=0.1",
        );
        tl.fromTo(
          ".chick",
          { y: 40, scale: 0.6, opacity: 0, transformOrigin: "100px 130px" },
          { y: -58, scale: 1, opacity: 1, duration: reduce ? 0 : 0.6, ease: "back.out(2)" },
          "<0.1",
        );
      }
      if (stage >= 4) {
        tl.fromTo(
          ".spark",
          { scale: 0, opacity: 0, transformOrigin: "center" },
          { scale: 1, opacity: 1, duration: reduce ? 0 : 0.4, stagger: 0.1, ease: "back.out(3)" },
          "-=0.2",
        );
        gsap.to(".rays", {
          rotate: 360,
          duration: 14,
          repeat: -1,
          ease: "none",
          transformOrigin: "100px 130px",
        });
      }
      if (!reduce) {
        tl.to(".egg-body", {
          rotate: 3,
          duration: 2.6,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          transformOrigin: "50% 90%",
        });
      }
    }, el);

    return () => ctx.revert();
  }, [stage]);

  const crackCount = stage === 1 ? 1 : stage === 2 ? 2 : stage === 3 ? 3 : 0;

  return (
    <svg
      ref={ref}
      viewBox="-40 -100 280 370"
      width={size}
      height={size * (370 / 280)}
      aria-label={`${STAGES[stage].label} egg — ${STAGES[stage].caption}`}
      role="img"
      className="overflow-visible"
    >
      <defs>
        <clipPath id="eg-top">
          <polygon points={TOP_CLIP} />
        </clipPath>
        <clipPath id="eg-bot">
          <polygon points={BOT_CLIP} />
        </clipPath>
        <clipPath id="eg-shape">
          <path d={SHELL} />
        </clipPath>
      </defs>

      <g className="egg-body">
        {stage >= 3 && (
          <g className="chick" opacity="0">
            {stage >= 4 && (
              <g className="rays" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round">
                {Array.from({ length: 12 }, (_, i) => (
                  <path key={i} d="M100 82 V68" transform={`rotate(${i * 30} 100 130)`} />
                ))}
              </g>
            )}
            <circle cx="100" cy="130" r="36" fill="var(--yolk)" stroke="var(--ink)" strokeWidth="3" />
            <circle cx="88" cy="124" r="3.2" fill="var(--ink)" />
            <circle cx="112" cy="124" r="3.2" fill="var(--ink)" />
            <path d="M93 140 q7 7 14 0" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}

        <g className="shell-bottom">
          <g clipPath={stage >= 3 ? "url(#eg-bot)" : undefined}>
            <path d={SHELL} fill={stage === 0 ? "var(--butter)" : "var(--cream)"} transform="translate(7 6)" />
            <g clipPath="url(#eg-shape)" opacity="0.24">
              <rect x="-10" y="-10" width="230" height="290" fill="url(#egg-halftone)" mask="url(#egg-shade)" />
            </g>
            <path
              d={SHELL}
              fill="none"
              stroke={stage === 0 ? "var(--ink-2)" : "var(--ink)"}
              strokeWidth="3.4"
              strokeLinejoin="round"
              className="ink-wobble"
            />
          </g>
          {stage >= 3 && (
            <polyline
              points={EDGE}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="3.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1}
              className="crack-edge"
            />
          )}
        </g>

        {stage >= 3 && (
          <g className="shell-top">
            <g clipPath="url(#eg-top)">
              <path d={SHELL} fill="var(--cream)" transform="translate(7 6)" />
              <g clipPath="url(#eg-shape)" opacity="0.24">
                <rect x="-10" y="-10" width="230" height="290" fill="url(#egg-halftone)" mask="url(#egg-shade)" />
              </g>
              <path d={SHELL} fill="none" stroke="var(--ink)" strokeWidth="3.4" strokeLinejoin="round" className="ink-wobble" />
            </g>
            <polyline
              points={EDGE}
              fill="none"
              stroke="var(--ink)"
              strokeWidth="3.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={1}
              className="crack-edge"
            />
          </g>
        )}

        {stage === 0 && (
          <g>
            <path d="M78 150 q8 -6 16 0" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
            <path d="M106 150 q8 -6 16 0" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
            <path d="M96 166 q4 3 8 0" fill="none" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
            <text x="150" y="60" fontFamily="var(--f-hand)" fontSize="26" fill="var(--ink-2)">z</text>
            <text x="166" y="40" fontFamily="var(--f-hand)" fontSize="34" fill="var(--ink-2)">z</text>
          </g>
        )}

        {stage >= 1 && stage <= 2 && (
          <g>
            <circle cx="86" cy="150" r="3.2" fill="var(--ink)" />
            <circle cx="114" cy="150" r="3.2" fill="var(--ink)" />
            <path d="M94 166 q6 6 12 0" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
          </g>
        )}

        {CRACKS.slice(0, crackCount).map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="var(--tomato)"
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1}
            className="crack-line"
          />
        ))}

        {stage >= 4 && (
          <g>
            <path className="spark" d="M-6 40 q2 12 12 14 q-10 2 -12 14 q-2 -12 -12 -14 q10 -2 12 -14 Z" fill="var(--tomato)" />
            <path className="spark" d="M204 90 q2 9 9 11 q-7 2 -9 11 q-2 -9 -9 -11 q7 -2 9 -11 Z" fill="var(--mint-deep)" />
            <path className="spark" d="M176 -20 q2 10 10 12 q-8 2 -10 12 q-2 -10 -10 -12 q8 -2 10 -12 Z" fill="var(--yolk-deep)" />
          </g>
        )}
      </g>
    </svg>
  );
}
