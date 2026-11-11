import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EGG_FILL_CYCLE, HandEgg } from "./hand-egg";

const PLACEHOLDER_BG: Record<string, string> = {
  lav: "bg-lav",
  mint: "bg-mint",
  peach: "bg-peach",
  sky: "bg-sky",
  pink: "bg-pink",
};

export function ProjectCard({
  project,
  index = 0,
  badge,
  meta,
  action,
}: {
  project: {
    slug: string;
    title: string;
    preview: string;
    thumbnailUrl: string | null;
  };
  index?: number;
  badge?: ReactNode;
  meta?: ReactNode;
  /** Interactive content (a vote button) rendered beside the card, outside its link. */
  action?: ReactNode;
}) {
  const fill = EGG_FILL_CYCLE[index % EGG_FILL_CYCLE.length];
  const eggFill = EGG_FILL_CYCLE[(index + 2) % EGG_FILL_CYCLE.length];

  return (
    <div className="relative">
    <Link
      href={`/projects/${project.slug}`}
      style={{ ["--tilt" as string]: index % 2 === 0 ? "-1.5deg" : "1.5deg" }}
      className="egg-card group relative block overflow-hidden rounded-[var(--radius-egg)] border border-ink-3 bg-cream"
    >
      {badge && <span className="absolute right-3 top-3 z-10">{badge}</span>}
      <div
        className={`relative aspect-[3/2] w-full overflow-hidden ${
          project.thumbnailUrl ? "bg-butter" : PLACEHOLDER_BG[fill]
        }`}
      >
        {project.thumbnailUrl ? (
          <Image
            src={project.thumbnailUrl}
            alt={project.title}
            width={600}
            height={400}
            className="h-full w-full object-cover transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.04]"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <HandEgg
              seed={11 + index * 7}
              fill={eggFill}
              size={64}
              shape={{ lean: index % 2 === 0 ? -5 : 6 }}
              className="egg-tilt"
            />
            <span className="hand absolute bottom-3 right-4 rotate-[-6deg] text-lg opacity-80">
              no cover yet
            </span>
          </div>
        )}
      </div>
      <div className="p-5">
        <h3 className="font-display text-lg font-medium leading-tight">{project.title}</h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">{project.preview}</p>
        {meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}
        {action && <div className="h-9" aria-hidden="true" />}
      </div>
    </Link>
    {action && <div className="absolute bottom-4 right-4">{action}</div>}
    </div>
  );
}

export function Chip({
  children,
  tone = "ink",
}: {
  children: ReactNode;
  tone?: "ink" | "ghost" | "mint" | "peach" | "yolk" | "tomato" | "lav";
}) {
  const tones: Record<string, string> = {
    ink: "bg-ink text-cream",
    ghost: "border border-ink-3 text-ink-2",
    mint: "bg-mint text-mint-deep",
    peach: "bg-peach text-peach-deep",
    yolk: "bg-yolk text-ink",
    tomato: "bg-tomato text-cream",
    lav: "bg-lav text-lav-deep",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
