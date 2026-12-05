import Image from "next/image";
import type { ReactNode } from "react";
import type { TeamMember } from "@/lib/team";

/** One person's egg-shaped picture, their initial when they have none. */
export function Avatar({ m, size }: { m: Pick<TeamMember, "name" | "avatar">; size: number }) {
  const cls =
    "shrink-0 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink bg-lav object-cover";
  if (m.avatar) {
    return (
      <Image src={m.avatar} alt={m.name} width={size} height={size} className={cls} style={{ width: size, height: size }} />
    );
  }
  return (
    <span
      className={`${cls} grid place-items-center font-display text-[11px] font-semibold text-lav-deep`}
      style={{ width: size, height: size }}
      aria-label={m.name}
    >
      {m.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Stacked avatars, lead first. Used on cards and in rankings. */
export function TeamAvatars({ members, size = 24, max = 5 }: { members: TeamMember[]; size?: number; max?: number }) {
  if (members.length === 0) return null;
  const shown = members.slice(0, max);
  const rest = members.length - shown.length;
  return (
    <span className="inline-flex items-center" title={members.map((m) => m.name).join(", ")}>
      {shown.map((m, i) => (
        <span key={m.id} className={i === 0 ? "" : "-ml-2"}>
          <Avatar m={m} size={size} />
        </span>
      ))}
      {rest > 0 && (
        <span className="ml-1.5 font-mono text-[11px] text-ink-2">+{rest}</span>
      )}
    </span>
  );
}

/** Full roster with names — the project page's team block. */
export function TeamList({ members, children }: { members: TeamMember[]; children?: (m: TeamMember) => ReactNode }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {members.map((m) => (
        <li
          key={m.id}
          className="flex items-center gap-2 rounded-full border border-ink-3 bg-cream py-1 pl-1 pr-3"
        >
          <Avatar m={m} size={28} />
          <span className="max-w-[60vw] text-sm [overflow-wrap:anywhere]">{m.name}</span>
          {m.role === "LEAD" && (
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">lead</span>
          )}
          {children?.(m)}
        </li>
      ))}
    </ul>
  );
}
