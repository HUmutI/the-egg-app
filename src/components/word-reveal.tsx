"use client";

import { gsap } from "gsap";
import { useEffect, useRef } from "react";

/**
 * Splits text into word spans and stagger-reveals them, mirroring
 * the-egg-club's "tok" word-by-word treatment — just on load/mount
 * instead of pinned to scroll.
 */
export function WordReveal({
  children,
  className,
  delay = 0,
}: {
  children: string;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const words = el.querySelectorAll<HTMLElement>(".word");
    const ctx = gsap.context(() => {
      gsap.set(words, { opacity: 0, y: "0.4em", rotate: -2 });
      gsap.to(words, {
        opacity: 1,
        y: 0,
        rotate: 0,
        duration: 0.6,
        delay,
        ease: "power3.out",
        stagger: 0.06,
      });
    });

    return () => ctx.revert();
  }, [delay]);

  return (
    <span ref={ref} className={className}>
      {children.split(" ").map((w, i) => (
        <span
          key={i}
          className="word inline-block will-change-transform"
          style={{ transformOrigin: "bottom left" }}
        >
          {w}
          {i < children.split(" ").length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

/** A small scale+fade pop-in, timed to land after a preceding WordReveal. */
export function PopIn({
  children,
  className,
  delay = 0.4,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, scale: 0.7, rotate: -4 },
        {
          opacity: 1,
          scale: 1,
          rotate: 0,
          duration: 0.5,
          delay,
          ease: "back.out(2.2)",
        },
      );
    });
    return () => ctx.revert();
  }, [delay]);

  return (
    <span ref={ref} className={`inline-block ${className ?? ""}`}>
      {children}
    </span>
  );
}
