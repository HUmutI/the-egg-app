"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";

const CRACKS = [
  "M70 24 L92 64 L68 92 L96 126",
  "M136 46 L114 74 L134 96 L108 128",
  "M46 112 L64 140 L44 162 L62 184",
];

/**
 * The favicon egg, dropped in with a little bounce, then idling with a slow
 * wobble. Hover it and it slowly cracks — let go before it hatches.
 */
export function HeroEgg() {
  const svgRef = useRef<SVGSVGElement>(null);
  const crackRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { y: -40, opacity: 0, rotate: -20, scale: 0.6 },
        {
          y: 0,
          opacity: 1,
          rotate: 0,
          scale: 1,
          duration: 0.9,
          ease: "bounce.out",
          onComplete: () => {
            gsap.to(el, {
              rotate: 6,
              duration: 2.4,
              ease: "sine.inOut",
              repeat: -1,
              yoyo: true,
            });
          },
        },
      );
    });

    return () => ctx.revert();
  }, []);

  const crack = () => {
    gsap.to(crackRefs.current, {
      strokeDashoffset: 0,
      duration: 1.8,
      ease: "power2.out",
      stagger: 0.3,
      overwrite: true,
    });
  };

  const mend = () => {
    gsap.to(crackRefs.current, {
      strokeDashoffset: 1,
      duration: 0.7,
      ease: "power1.in",
      stagger: 0.08,
      overwrite: true,
    });
  };

  return (
    <svg
      ref={svgRef}
      viewBox="-8 -8 216 276"
      width={56}
      height={56}
      className="mx-auto mb-4 cursor-pointer"
      onMouseEnter={crack}
      onMouseLeave={mend}
      onTouchStart={crack}
      onTouchEnd={mend}
    >
      <path
        d="M100 4C150 4 196 92 196 162c0 58-42 94-96 94S4 220 4 162C4 92 50 4 100 4Z"
        fill="#fdf3d7"
        stroke="#2a1b2e"
        strokeWidth={14}
      />
      <circle cx={100} cy={168} r={50} fill="#ffc531" stroke="#2a1b2e" strokeWidth={12} />
      {CRACKS.map((d, i) => (
        <path
          key={d}
          ref={(node) => {
            crackRefs.current[i] = node;
          }}
          d={d}
          pathLength={1}
          fill="none"
          stroke="#2a1b2e"
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={1}
          strokeDashoffset={1}
        />
      ))}
    </svg>
  );
}
