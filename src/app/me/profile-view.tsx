import { APPLY_URL } from "@/lib/apply";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EggGrowth } from "@/components/egg-growth";
import { STAGES, StageRail, eggStage } from "@/components/egg-stages";
import { EmptyState } from "@/components/empty-state";
import { EggFace, HandEgg } from "@/components/hand-egg";
import { ProjectCard, Chip } from "@/components/project-card";
import { Reveal } from "@/components/reveal";
import { WordReveal } from "@/components/word-reveal";
import type { ActivityItem, ProfileData } from "./data";

const NUDGE = [
  "Come to your first Egg and ship something. That's the first crack.",
  "One more Sunday and it starts hatching.",
  "One more Sunday and it's out.",
  "Hatched. One more Sunday and you're a veteran.",
  "Veteran. You know where the pizza is.",
];

const STATUS_TONE: Record<string, "mint" | "yolk" | "peach" | "ghost"> = {
  APPROVED: "mint",
  PENDING: "yolk",
  WAITLISTED: "peach",
  REJECTED: "ghost",
};
const STATUS_LABEL: Record<string, string> = {
  APPROVED: "you're in",
  PENDING: "pending",
  WAITLISTED: "waitlisted",
  REJECTED: "not this time",
};

const KIND_FILL: Record<ActivityItem["kind"], string> = {
  shipped: "bg-yolk",
  joined: "bg-mint",
  update: "bg-lav",
  heart: "bg-pink",
  hearted: "bg-peach",
  applied: "bg-sky",
};

function monthYear(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Europe/Istanbul" }).format(d);
}
function shortDate(d: Date) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" }).format(d);
}
function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return shortDate(d);
}
/** Calendar days from today to `d`, both read in Istanbul — so the morning of a Sunday is "today", not "in 1 day". */
function daysUntil(d: Date) {
  const day = (x: Date) =>
    Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(x));
  return Math.round((day(d) - day(new Date())) / 86400000);
}

function Stat({ n, label, note, hot }: { n: number | string; label: string; note?: string; hot?: boolean }) {
  return (
    <div className="relative min-w-0 border-b border-r border-ink-3/70 px-3 py-4 sm:px-5">
      <p className={`font-display text-[clamp(28px,3.4vw,40px)] font-medium leading-none ${hot ? "text-tomato" : ""}`}>
        {n}
      </p>
      <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.15em] text-ink-2">{label}</p>
      {note && <span className="hand absolute right-2 top-1.5 rotate-[8deg] text-base sm:right-3 sm:top-2 sm:text-lg">{note}</span>}
    </div>
  );
}

function Section({ title, aside, children }: { title: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-ink pt-3">
        <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">{title}</h2>
        {aside && <p className="font-display text-base italic text-ink-2">{aside}</p>}
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function ProfileView({ data }: { data: ProfileData }) {
  const { me, projects, applications, hackCount, streak, stats, tags, activity, rank, nextEvent, sundays } = data;
  const stage = eggStage(hackCount);
  const firstName = me.name.split(" ")[0] || "builder";

  // Email sign-ups arrive named after their inbox ("bilbeyzeynep01").
  const handleOnly = !/\s/.test(me.name.trim());

  const checklist = [
    { done: !handleOnly, label: "add your full name", href: "/me/edit" },
    { done: !!me.bio, label: "write a bio", href: "/me/edit" },
    { done: !!me.linkedinUrl, label: "add your LinkedIn", href: "/me/edit" },
    { done: nextEvent ? !!nextEvent.myStatus : true, label: nextEvent ? `apply to ${nextEvent.title}` : "", href: nextEvent ? `/events/${nextEvent.slug}` : "/" },
    { done: projects.length > 0, label: "submit a project", href: nextEvent ? `/events/${nextEvent.slug}` : "/projects" },
    { done: hackCount > 0, label: "ship at a Sunday", href: nextEvent ? `/events/${nextEvent.slug}` : "/" },
  ].filter((c) => c.label);
  const doneCount = checklist.filter((c) => c.done).length;
  const incomplete = doneCount < checklist.length;

  const nextStatus = nextEvent
    ? nextEvent.shipped
      ? { chip: <Chip tone="yolk">shipped ✓</Chip>, cta: null }
      : nextEvent.myStatus
        ? { chip: <Chip tone={STATUS_TONE[nextEvent.myStatus]}>{STATUS_LABEL[nextEvent.myStatus]}</Chip>, cta: null }
        : nextEvent.applicationsOpen
          ? {
              chip: null,
              cta: (
                <a href={nextEvent.applyUrl ?? APPLY_URL} target="_blank" rel="noopener" className="btn btn--sm">
                  apply on luma ↗
                </a>
              ),
            }
          : { chip: <Chip tone="ghost">applications open soon</Chip>, cta: null }
    : null;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
      <Reveal>
        <div className="relative overflow-hidden rounded-[var(--radius-egg)] border border-ink-3 bg-cream">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto]">
            <div className="p-5 sm:p-8">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">your egg</p>
              <div className="mt-5 flex flex-col items-start gap-4 min-[420px]:flex-row min-[420px]:gap-5">
                <div className="relative shrink-0">
                  {me.avatar ? (
                    <Image
                      src={me.avatar}
                      alt=""
                      width={112}
                      height={112}
                      className="h-24 w-24 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border-2 border-ink object-cover sm:h-28 sm:w-28"
                    />
                  ) : (
                    <HandEgg seed={3} fill="lav" size={96} shape={{ lean: -4 }}>
                      <EggFace mood="happy" />
                    </HandEgg>
                  )}
                  {stage >= 4 && (
                    <span className="hand absolute -right-3 -top-2 rotate-[12deg] text-xl">veteran</span>
                  )}
                </div>
                <div className="min-w-0 max-w-full">
                  <h1 className="font-display text-[clamp(28px,4vw,40px)] font-medium leading-[1.02]">
                    <WordReveal>{me.name}</WordReveal>
                  </h1>
                  {handleOnly && (
                    <Link
                      href="/me/edit"
                      className="mt-2 inline-block max-w-full break-words rounded-full border border-ink bg-yolk px-3 py-1 font-mono text-xs"
                    >
                      teams show you as &ldquo;{me.name}&rdquo; — add your real name →
                    </Link>
                  )}
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-ink-2">
                    {me.username && <span>@{me.username}</span>}
                    {me.createdAt && (
                      <span className="inline-flex items-center gap-1.5">
                        <span className="inline-block h-3 w-2.5 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink bg-yolk" />
                        laid {monthYear(me.createdAt)}
                      </span>
                    )}
                  </p>
                  {me.bio ? (
                    <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink">{me.bio}</p>
                  ) : (
                    <p className="mt-4 max-w-md font-display text-lg italic text-ink-2">
                      No bio yet.{" "}
                      <Link href="/me/edit" className="text-ink underline decoration-tomato decoration-2 underline-offset-4">
                        Say what you&rsquo;re into →
                      </Link>
                    </p>
                  )}
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <Link href="/me/edit" className="btn btn--ghost btn--xs">
                      <svg viewBox="0 0 20 20" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path d="M13.5 3.5l3 3L6 17H3v-3L13.5 3.5Z" strokeLinejoin="round" />
                      </svg>
                      edit
                    </Link>
                    {me.linkedinUrl && (
                      <a href={me.linkedinUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--xs">
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                          <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z" />
                        </svg>
                        linkedin
                      </a>
                    )}
                    {sundays.length > 0 && (
                      <span className="font-mono text-[11px] text-ink-2">
                        last shipped: {sundays[0].title}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="relative flex flex-col items-center justify-center gap-3 border-t border-dashed border-ink-3 bg-butter/70 px-8 py-6 md:w-[260px] md:border-l md:border-t-0">
              <EggGrowth hackCount={hackCount} size={132} />
              <p className="-mt-3 text-center font-mono text-[11px] uppercase tracking-[0.18em]">
                {STAGES[stage].label}
                <span className="block text-[10px] normal-case tracking-[0.08em] text-ink-2">{STAGES[stage].caption}</span>
              </p>
              <StageRail hackCount={hackCount} />
              <p className="max-w-[220px] text-center text-xs leading-relaxed text-ink-2">{NUDGE[stage]}</p>
              {stage === 0 && (
                <span className="hand absolute right-5 top-4 rotate-[10deg] text-2xl">fresh!</span>
              )}
            </div>
          </div>
        </div>
      </Reveal>

      {nextEvent && (
        <Reveal delay={0.1}>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-ink-3 bg-cream px-5 py-4">
            <HandEgg seed={nextEvent.number + 17} fill={nextEvent.myStatus === "APPROVED" || nextEvent.shipped ? "yolk" : "sky"} size={36} shape={{ lean: -8 }} idle />
            <div className="min-w-[200px] flex-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-2">
                {daysUntil(nextEvent.startsAt) > 0
                  ? `next sunday · in ${daysUntil(nextEvent.startsAt)} day${daysUntil(nextEvent.startsAt) === 1 ? "" : "s"}`
                  : daysUntil(nextEvent.startsAt) === 0
                    ? "today · it's happening"
                    : "most recent sunday"}
              </p>
              <Link href={`/events/${nextEvent.slug}`} className="font-display text-lg font-medium leading-tight hover:underline">
                {nextEvent.title}
              </Link>
              <p className="font-mono text-[11px] text-ink-2">
                {shortDate(nextEvent.startsAt)}
                {nextEvent.location && ` · ${nextEvent.location}`}
              </p>
            </div>
            <div className="flex items-center gap-2 sm:ml-auto">
              {nextStatus?.chip}
              {nextStatus?.cta}
            </div>
          </div>
        </Reveal>
      )}

      <Section
        title="the numbers"
        aside={
          rank
            ? `you've shipped at more Sundays than ${Math.round((rank.outshipped / Math.max(1, rank.total - 1)) * 100)}% of the carton`
            : hackCount === 0
              ? "all zeros is where everyone starts"
              : undefined
        }
      >
        <div className="grid grid-cols-3 border-l border-t border-ink-3/70 sm:grid-cols-6">
          <Stat n={hackCount} label="sundays shipped" note={hackCount > 0 ? "nice" : undefined} />
          <Stat n={streak} label="streak" hot={streak >= 2} note={streak >= 3 ? "on fire" : undefined} />
          <Stat n={stats.led + stats.joined} label="projects" />
          <Stat n={stats.heartsReceived} label="hearts got" />
          <Stat n={stats.heartsGiven} label="hearts given" />
          <Stat n={stats.updates} label="devlog posts" />
        </div>
        {tags.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="mr-1 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-2">toolbox</span>
            {tags.map((t) => (
              <Chip key={t.name} tone={t.kind === "TECH" ? "lav" : "peach"}>
                {t.name}
                {t.count > 1 ? ` ×${t.count}` : ""}
              </Chip>
            ))}
          </div>
        )}
      </Section>

      {incomplete && (
        <Section title="finish your egg" aside={`${doneCount} of ${checklist.length} done`}>
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link
                  href={c.href}
                  aria-disabled={c.done}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors ${
                    c.done
                      ? "pointer-events-none border-ink-3/50 text-ink-2 line-through decoration-tomato decoration-2"
                      : "border-ink-3 bg-cream hover:border-ink"
                  }`}
                >
                  <span
                    className={`block h-4 w-3.5 shrink-0 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink ${
                      c.done ? "bg-mint" : "bg-cream"
                    }`}
                  />
                  {c.label}
                  {!c.done && <span className="ml-auto font-mono text-xs text-ink-2">→</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="lately" aside={activity.length > 0 ? "your last few moves" : undefined}>
        {activity.length === 0 ? (
          <EmptyState
            compact
            note="soon"
            tone="sky"
            seed={9}
            title={<>Your timeline starts on your first Sunday, {firstName}.</>}
            body="Submissions, devlog posts, hearts you give and get — it all lands here."
            action={
              nextEvent && (
                <Link href={`/events/${nextEvent.slug}`} className="btn btn--ghost btn--sm">
                  {nextEvent.title} →
                </Link>
              )
            }
          />
        ) : (
          <ol className="space-y-4 border-l border-dashed border-ink-3 pl-6">
            {activity.map((a) => (
              <li key={a.id} className="relative">
                <span
                  className={`absolute -left-[31px] top-1 block h-3.5 w-3 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink ${KIND_FILL[a.kind]}`}
                />
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <Link href={a.href} className="min-w-0 font-medium [overflow-wrap:anywhere] hover:underline">
                    {a.title}
                  </Link>
                  <span className="font-mono text-[11px] text-ink-2">{timeAgo(a.at)}</span>
                </div>
                {a.body && (
                  <p className={`mt-0.5 line-clamp-2 text-sm text-ink-2 ${a.kind === "update" ? "font-display italic" : ""}`}>
                    {a.kind === "update" ? `“${a.body}”` : a.body}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title="your projects" aside={projects.length > 0 ? `${projects.length} so far` : undefined}>
        {projects.length === 0 ? (
          <EmptyState
            note="this could be you"
            seed={5}
            title="Nothing in the carton yet."
            body={
              (nextEvent?.pitchPhase === "SUBMISSIONS_OPEN" || nextEvent?.pitchPhase === "VOTING")
                ? "Submissions are open right now. A title and one line is enough to start."
                : "Submissions open on the day, near the end. Show up, build, then put it here."
            }
            action={
              (nextEvent?.pitchPhase === "SUBMISSIONS_OPEN" || nextEvent?.pitchPhase === "VOTING") ? (
                <Link href="/projects/new" className="btn">
                  submit a project →
                </Link>
              ) : (
                <Link href="/projects" className="btn btn--ghost btn--sm">
                  see what others shipped
                </Link>
              )
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {projects.map((p, i) => (
                <ProjectCard
                key={p.id}
                project={p}
                index={i}
                badge={<Chip tone={p.role === "led" ? "ink" : "mint"}>{p.role}</Chip>}
                meta={
                  <>
                    <Chip tone="ghost">♥ {p.likes}</Chip>
                    {p.status !== "APPROVED" && <Chip tone="peach">{p.status.toLowerCase()}</Chip>}
                  </>
                }
              />
            ))}
          </div>
        )}
      </Section>

      <Section title="your sundays" aside={applications.length > 0 ? `${applications.length} applied` : undefined}>
        {applications.length === 0 ? (
          <EmptyState
            compact
            note="save a seat"
            tone="mint"
            seed={13}
            title={<>You haven&rsquo;t applied to a Sunday yet.</>}
            body={
              nextEvent
                ? nextEvent.applicationsOpen
                  ? `${nextEvent.title} is taking applications on Luma. We read every one.`
                  : `${nextEvent.title} is next. Applications open soon.`
                : "No Sunday is scheduled yet."
            }
            action={
              nextEvent?.applicationsOpen && (
                <a href={nextEvent.applyUrl ?? APPLY_URL} target="_blank" rel="noopener" className="btn btn--sm">
                  apply on luma ↗
                </a>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-ink-3/70 rounded-2xl border border-ink-3 bg-cream">
            {applications.map(({ status, appliedAt, event }) => (
              <li key={event.slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5">
                <span className="font-mono text-xs text-ink-2">Nº {String(event.number).padStart(3, "0")}</span>
                <Link href={`/events/${event.slug}`} className="font-display text-lg font-medium leading-tight hover:underline">
                  {event.title}
                </Link>
                <span className="font-mono text-[11px] text-ink-2">{shortDate(event.startsAt)}</span>
                <span className="ml-auto flex items-center gap-2">
                  {sundays.some((s) => s.slug === event.slug) && <Chip tone="yolk">shipped</Chip>}
                  <Chip tone={STATUS_TONE[status] ?? "ghost"}>{STATUS_LABEL[status] ?? status.toLowerCase()}</Chip>
                  <span className="hidden font-mono text-[10px] text-ink-3 sm:inline">applied {timeAgo(appliedAt)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </main>
  );
}
