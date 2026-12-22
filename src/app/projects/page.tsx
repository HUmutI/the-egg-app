import Image from "next/image";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { SignInButton } from "@clerk/nextjs";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { likes } from "@/db/schema";
import { HeartButton } from "@/components/heart-button";
import { toggleLike } from "@/app/events/[slug]/actions";
import { SiteHeader } from "@/components/site-header";
import { EmptyState } from "@/components/empty-state";
import { Chip } from "@/components/project-card";
import { HandEgg, EGG_FILL_CYCLE } from "@/components/hand-egg";
import { TeamAvatars } from "@/components/team-avatars";
import { getSubmissionEvent, submissionsOpen as canSubmit } from "@/lib/events";
import { themeOf } from "@/lib/themes";
import { loadSubmissionsByEvent, type EventRow, type Submission } from "@/lib/submissions";
import type React from "react";

export const revalidate = 30;

function sundayDate(d: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Istanbul",
  }).format(d);
}

function Heart({
  s,
  eventSlug,
  voting,
  userId,
  liked,
  mine,
}: {
  s: Submission;
  eventSlug: string;
  voting: boolean;
  userId: string | null;
  liked: boolean;
  mine: boolean;
}) {
  const tone = s.hearts > 0 ? "yolk" : "ghost";
  if (!voting) return <Chip tone={tone}>♥ {s.hearts}</Chip>;
  if (mine) return <Chip tone="yolk">your team · ♥ {s.hearts}</Chip>;
  if (!userId)
    return (
      <SignInButton mode="modal">
        <button type="button" className="btn btn--ghost btn--sm btn--tomato min-w-[72px]">
          ♥ {s.hearts}
        </button>
      </SignInButton>
    );
  return (
    <form action={toggleLike}>
      <input type="hidden" name="projectSlug" value={s.slug} />
      <input type="hidden" name="eventSlug" value={eventSlug} />
      <HeartButton count={s.hearts} liked={liked} />
    </form>
  );
}

function SubmissionRow({
  s,
  index,
  showRank,
  crowned,
  heart,
}: {
  s: Submission;
  index: number;
  showRank: boolean;
  /** The room's favourite of a finished Sunday. */
  crowned?: boolean;
  heart: React.ReactNode;
}) {
  const fill = EGG_FILL_CYCLE[index % EGG_FILL_CYCLE.length];
  const photo = s.thumbnailUrl ?? s.teamPhotoUrl;
  return (
    <li
      className={`egg-card group relative grid cursor-pointer grid-cols-[88px_minmax(0,1fr)] gap-3 rounded-[var(--radius-egg)] border bg-cream p-4 ${crowned ? "border-ink" : "border-ink-3"} sm:grid-cols-[160px_minmax(0,1fr)] sm:gap-6 sm:p-5`}
      style={{ ["--tilt" as string]: index % 2 === 0 ? "-0.6deg" : "0.6deg" }}
    >
      {crowned && (
        <span className="hand pointer-events-none absolute -top-3 left-3 z-10 rotate-[-5deg] rounded-full bg-butter px-2 text-xl sm:-top-4 sm:text-2xl">
          the room&rsquo;s favourite
        </span>
      )}
      <Link href={`/projects/${s.slug}`} className="relative block aspect-[3/2] overflow-hidden rounded-xl border border-ink-3 bg-butter">
        {photo ? (
          <Image src={photo} alt={s.title} width={320} height={214} className="h-full w-full object-cover" />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <HandEgg seed={11 + index * 7} fill={fill} size={40} shape={{ lean: index % 2 === 0 ? -5 : 6 }} />
          </div>
        )}
        {s.teamPhotoUrl && s.thumbnailUrl && (
          <Image
            src={s.teamPhotoUrl}
            alt={`${s.title} team`}
            width={64}
            height={64}
            className="absolute bottom-1.5 right-1.5 h-10 w-10 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink object-cover sm:h-12 sm:w-12"
          />
        )}
      </Link>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {showRank && (
            <span className="font-display text-xl font-light italic leading-none text-pink-deep">{index + 1}</span>
          )}
          {/* Stretched over the whole card: anywhere on it opens the project. */}
          <Link href={`/projects/${s.slug}`} className="min-w-0 font-display text-lg font-medium leading-tight [overflow-wrap:anywhere] group-hover:underline after:absolute after:inset-0 after:rounded-[var(--radius-egg)] after:content-[''] sm:text-xl">
            {s.title}
          </Link>
          <span className="relative z-10 ml-auto">{heart}</span>
        </div>
        <p className="mt-1.5 text-sm text-ink-2 [overflow-wrap:anywhere] sm:text-[15px]">{s.preview}</p>
        <div className="mt-3 flex min-w-0 items-start gap-2">
          <span className="shrink-0 pt-px">
            <TeamAvatars members={s.team} size={22} max={4} />
          </span>
          <span className="min-w-0 flex-1 text-xs leading-5 text-ink-2 [overflow-wrap:anywhere]">
            {s.team.map((m) => m.name).join(", ")}
          </span>
        </div>
        <div className="relative z-10 mt-3 flex w-fit max-w-full flex-wrap gap-2">
          {s.demoVideoUrl && (
            <Link href={`/projects/${s.slug}`} className="btn btn--xs">
              ▶ watch demo
            </Link>
          )}
          {s.githubUrl && (
            <a href={s.githubUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--xs">
              github →
            </a>
          )}
          {s.demoUrl && (
            <a href={s.demoUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--xs">
              demo →
            </a>
          )}
          <Link href={`/projects/${s.slug}`} className="btn btn--ghost btn--xs">
            details
          </Link>
        </div>
      </div>
    </li>
  );
}

/** " x e2vc" after a Sunday's title: the company it was run with. */
function SponsorTag({ name }: { name: React.ReactNode }) {
  return (
    <span className="whitespace-nowrap">
      {" "}
      <span className="font-light italic text-ink-2">x</span> {name}
    </span>
  );
}

function SundayCard({
  event,
  submissions,
  index,
}: {
  event: EventRow;
  submissions: Submission[];
  index: number;
}) {
  const hearts = submissions.reduce((n, s) => n + s.hearts, 0);
  const top = event.pitchPhase === "RESULTS" && submissions[0]?.hearts > 0 ? submissions[0] : null;
  const photos = submissions.map((s) => s.thumbnailUrl ?? s.teamPhotoUrl).filter((u): u is string => !!u).slice(0, 4);
  const fill = EGG_FILL_CYCLE[index % EGG_FILL_CYCLE.length];
  const sponsor = themeOf(event)?.sponsor;
  return (
    <li
      className="egg-card group relative flex flex-col gap-4 rounded-[var(--radius-egg)] border border-ink bg-cream p-5 sm:p-6"
      style={{ ["--tilt" as string]: index % 2 === 0 ? "-0.6deg" : "0.6deg" }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Chip tone="ghost">Nº {String(event.number).padStart(3, "0")}</Chip>
        {event.pitchPhase === "VOTING" && <Chip tone="tomato">voting now</Chip>}
        {event.pitchPhase === "SUBMISSIONS_OPEN" && <Chip tone="mint">submissions open</Chip>}
        {event.pitchPhase === "RESULTS" && <Chip tone="yolk">results</Chip>}
      </div>
      <div>
        {/* Stretched over the whole card: anywhere on it opens that Sunday. */}
        <Link
          href={`/projects?sunday=${event.slug}`}
          className="font-display text-2xl font-medium leading-tight group-hover:underline after:absolute after:inset-0 after:rounded-[var(--radius-egg)] after:content-[''] sm:text-3xl"
        >
          {event.title}
          {sponsor && <SponsorTag name={sponsor.name} />}
        </Link>
        <p className="mt-2 font-mono text-xs uppercase tracking-[0.15em] text-ink-2">
          {sundayDate(event.startsAt)} · {submissions.length} project{submissions.length === 1 ? "" : "s"}
          {hearts > 0 && <> · ♥ {hearts}</>}
        </p>
      </div>
      <div className="flex items-center">
        {photos.length > 0 ? (
          photos.map((u, i) => (
            <Image
              key={u}
              src={u}
              alt=""
              width={160}
              height={107}
              className="aspect-[3/2] w-[24%] rounded-lg border border-ink-3 bg-butter object-cover shadow-sm [&:not(:first-child)]:-ml-[4%]"
              style={{ rotate: `${i % 2 === 0 ? -2 : 2}deg` }}
            />
          ))
        ) : (
          <HandEgg seed={21 + index * 5} fill={fill} size={44} shape={{ lean: -4 }} />
        )}
      </div>
      {top && (
        <p className="text-sm text-ink-2">
          <span className="hand mr-1 text-lg text-pink-deep">the room&rsquo;s favourite:</span>
          <span className="font-medium text-ink">{top.title}</span> · ♥ {top.hearts}
        </p>
      )}
      <span className="mt-auto font-mono text-xs uppercase tracking-[0.15em] text-ink">see the projects →</span>
    </li>
  );
}

export default async function ProjectsIndex({ searchParams }: PageProps<"/projects">) {
  const sp = await searchParams;
  const pick = typeof sp.sunday === "string" ? sp.sunday : null;
  const [groups, current, { userId }] = await Promise.all([
    loadSubmissionsByEvent({ publicOnly: true }),
    getSubmissionEvent(),
    auth(),
  ]);

  const total = groups.reduce((n, g) => n + g.submissions.length, 0);
  const submissionsOpen = canSubmit(current?.pitchPhase);
  // The Sundays worth opening: any with projects, and today's while it takes them.
  const sundays = groups.filter((g) => g.submissions.length > 0 || (g.event.id === current?.id && submissionsOpen));
  const selected = pick ? (sundays.find((g) => g.event.slug === pick) ?? null) : null;

  const ids = selected ? selected.submissions.map((s) => s.id) : [];
  const myLikes = new Set<string>();
  if (userId && ids.length > 0) {
    const mine = await db
      .select({ projectId: likes.projectId })
      .from(likes)
      .where(and(eq(likes.userId, userId), inArray(likes.projectId, ids)));
    for (const l of mine) myLikes.add(l.projectId);
  }

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">submissions</p>
            <h1 className="mt-3 font-display text-[clamp(32px,5vw,52px)] font-medium leading-[1.05]">
              Everything shipped so far.
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {total > 0 && (
              <p className="font-display text-lg italic text-ink-2">
                {total} project{total === 1 ? "" : "s"}, and counting
              </p>
            )}
            {submissionsOpen && (
              <Link href="/projects/new" className="btn btn--sm">
                submit yours →
              </Link>
            )}
            {current?.pitchPhase === "VOTING" && (
              <span className="rounded-full bg-tomato px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-cream">
                voting open — tap the hearts
              </span>
            )}
          </div>
        </div>

        {sundays.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              note="this could be you"
              title={<>Nobody&rsquo;s shipped yet. The carton&rsquo;s empty.</>}
              body={
                submissionsOpen
                  ? "Submissions are open right now. Be the first egg in."
                  : current
                    ? `The first projects land on the day — ${current.title}. Until then, nothing to see, which is kind of the point.`
                    : "The first Sunday hasn't been scheduled yet."
              }
              action={
                submissionsOpen ? (
                  <Link href="/projects/new" className="btn">
                    submit a project →
                  </Link>
                ) : current ? (
                  <Link href={`/events/${current.slug}`} className="btn btn--ghost">
                    {current.title} →
                  </Link>
                ) : null
              }
            />
          </div>
        ) : !selected ? (
          <section className="mt-12 border-t border-ink pt-4">
            <p className="font-display text-lg italic text-ink-2">Pick a Sunday.</p>
            <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
              {sundays.map((g, i) => (
                <SundayCard key={g.event.id} event={g.event} submissions={g.submissions} index={i} />
              ))}
            </ul>
          </section>
        ) : (
          <SundayProjects
            event={selected.event}
            submissions={selected.submissions}
            others={sundays.map((g) => g.event)}
            userId={userId ?? null}
            myLikes={myLikes}
          />
        )}
      </main>
    </div>
  );
}

function SundayProjects({
  event,
  submissions,
  others,
  userId,
  myLikes,
}: {
  event: EventRow;
  submissions: Submission[];
  others: EventRow[];
  userId: string | null;
  myLikes: Set<string>;
}) {
  const ranked = event.pitchPhase === "VOTING" || event.pitchPhase === "RESULTS";
  const sponsor = themeOf(event)?.sponsor;
  return (
    <section className="mt-12">
      <nav aria-label="Sundays" className="flex flex-wrap items-center gap-2">
        <Link href="/projects" className="btn btn--ghost btn--xs">
          ← every Sunday
        </Link>
        {others.map((e) => (
          <Link
            key={e.id}
            href={`/projects?sunday=${e.slug}`}
            aria-current={e.id === event.id ? "page" : undefined}
            className={`rounded-full border px-3 py-1 font-mono text-xs uppercase tracking-[0.12em] ${
              e.id === event.id ? "border-ink bg-ink text-cream" : "border-ink-3 text-ink-2 hover:border-ink hover:text-ink"
            }`}
          >
            Nº {String(e.number).padStart(3, "0")}
          </Link>
        ))}
      </nav>
      <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3 border-t border-ink pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-display text-2xl font-medium">
            <Link href={`/events/${event.slug}`} className="hover:underline">
              {event.title}
            </Link>
            {sponsor && (
              <SponsorTag
                name={
                  <a href={sponsor.url} target="_blank" rel="noreferrer" className="hover:underline">
                    {sponsor.name}
                  </a>
                }
              />
            )}
          </h2>
          {event.pitchPhase === "VOTING" && <Chip tone="tomato">voting now</Chip>}
          {event.pitchPhase === "SUBMISSIONS_OPEN" && <Chip tone="mint">submissions open</Chip>}
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.15em] text-ink-2">
          {sundayDate(event.startsAt)} · {submissions.length} project{submissions.length === 1 ? "" : "s"}
        </p>
      </div>
      {submissions.length === 0 ? (
        <p className="mt-6 font-display text-lg italic text-ink-2">Nothing submitted yet for this Sunday.</p>
      ) : (
        <ol className="mt-6 space-y-4">
          {submissions.map((s, i) => (
            <SubmissionRow
              key={s.id}
              s={s}
              index={i}
              showRank={ranked}
              crowned={event.pitchPhase === "RESULTS" && i === 0 && s.hearts > 0}
              heart={
                <Heart
                  s={s}
                  eventSlug={event.slug}
                  voting={event.pitchPhase === "VOTING"}
                  userId={userId}
                  liked={myLikes.has(s.id)}
                  mine={!!userId && s.team.some((m) => m.id === userId)}
                />
              }
            />
          ))}
        </ol>
      )}
    </section>
  );
}
