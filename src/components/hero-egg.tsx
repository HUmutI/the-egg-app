"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";

/** The favicon egg, dropped in with a little bounce, then idling with a slow wobble. */
export function HeroEgg() {
  const ref = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const el = ref.current;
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

  return (
    <img
      ref={ref}
      src="/favicon.svg"
      alt=""
      width={56}
      height={56}
      className="mx-auto mb-4"
    />
  );
}
