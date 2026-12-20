import { APPLY_URL } from "@/lib/apply";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { eventApplications, events, likes, projectEvents, projects } from "@/db/schema";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";
import { WordReveal } from "@/components/word-reveal";
import { EmptyState } from "@/components/empty-state";
import { ProjectCard, Chip } from "@/components/project-card";
import { HandEgg } from "@/components/hand-egg";
import { EggDiffusion } from "@/components/egg-diffusion";
import { EggRobot } from "@/components/egg-robot";
import { themeOf } from "@/lib/themes";
import { IdeaRound } from "@/components/idea-round";
import { countIdeas, loadIdeaRound } from "@/lib/ideas";
import { getIdeaTimer } from "@/lib/idea-timer";
import { IdeaCountdown } from "@/components/idea-countdown";
import { IdeaHostClock } from "@/components/idea-host-clock";
import { LiveRefresh } from "@/components/live-refresh";
import { TeamAvatars } from "@/components/team-avatars";
import { HeartButton } from "@/components/heart-button";
import { SignInButton } from "@clerk/nextjs";
import { getTeams } from "@/lib/team";
import { ensureUser } from "@/lib/users";
import { isAdmin } from "@/lib/admin";
import { applyToEvent, toggleLike } from "./actions";

export const revalidate = 30;

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(d);
}

const PHASES = [
  { key: "NOT_STARTED", label: "building", time: "all day" },
  { key: "SUBMISSIONS_OPEN", label: "submit", time: "before 17:30" },
  { key: "SUBMISSIONS_CLOSED", label: "pitches", time: "17:30" },
  { key: "VOTING", label: "voting", time: "after pitches" },
  { key: "RESULTS", label: "results", time: "by 18:30" },
] as const;

const PITCH_COPY: Record<string, { title: string; body: string }> = {
  NOT_STARTED: {
    title: "The pitch round hasn't started.",
    body: "It opens near the end of the day. Until then: build. Nobody's judging a thing yet.",
  },
  SUBMISSIONS_OPEN: {
    title: "Submissions are open.",
    body: "One per team: a name, one line, your repo, a screenshot. Get it in before you go up to pitch.",
  },
  SUBMISSIONS_CLOSED: {
    title: "Submissions are closed. Pitches first.",
    body: "Five minutes each: three to show it, two for questions. Everybody claps. Voting opens right after.",
  },
  VOTING: {
    title: "Voting is open.",
    body: "One heart per project, as many projects as you like — except your own. Vote for the thing you wish you'd built.",
  },
  RESULTS: {
    title: "Voting's closed — here's what won.",
    body: "Hearts, not scores. The order below is the room's.",
  },
};

const SUBMIT_LABEL: Record<string, string> = {
  NOT_STARTED: "submissions open on the day",
  SUBMISSIONS_OPEN: "submit your project →",
  SUBMISSIONS_CLOSED: "submissions closed",
  VOTING: "submit your project →",
  RESULTS: "submissions closed",
};

const IDEA_CTA: Record<string, string> = {
  COLLECTING: "put an idea up →",
  VOTING: "vote on the ideas →",
  TEAMS: "pick your team →",
  LOCKED: "today's teams →",
};

const DAY = [
  { time: "10:30", title: "Doors & ideas", body: "Coffee, hellos. Ideas go up here, owners explain theirs, the room votes and the top few become teams." },
  { time: "12:00", title: "Build", body: "Heads down. Build it, break it, build it again." },
  { time: "15:00", title: "Pizza", body: "Non-negotiable. The second, better idea shows up here." },
  { time: "17:30", title: "Hatch", body: "Hacking stops. Five minutes per team: three to show it, two for questions. Then the vote." },
  { time: "18:30", title: "Afterglow", body: "Lights out. Cold pizza, the metro home, a group chat all week." },
];

export default async function EventPage({
  params,
  searchParams,
}: PageProps<"/events/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;

  const event = await db.query.events.findFirst({
    where: eq(events.slug, slug),
  });
  if (!event) notFound();
  const theme = themeOf(event);
  const applyUrl = event.applyUrl ?? APPLY_URL;

  // From the first idea until submissions open, a bare link to the Sunday
  // lands on the idea round: first the thing everyone came to do, then (once
  // teams are locked) who is building what. It must not change under someone
  // watching the page when the hosts lock the teams.
  const ideasLive = event.pitchPhase === "NOT_STARTED" && event.ideaPhase !== "NOT_STARTED";
  // Before the round starts there is nothing to do on the sheet yet, so a
  // Sunday that's still coming up opens on what it is and how to apply.
  const tab =
    sp.tab === "info" || sp.tab === "ideas" || sp.tab === "projects" || sp.tab === "pitch"
      ? sp.tab
      : ideasLive
        ? "ideas"
        : "info";
  
  const { userId } = await auth();
  if (userId) await ensureUser();

  const [ideaRound, ideaTimer] =
    tab === "ideas" ? await Promise.all([loadIdeaRound(event, userId), getIdeaTimer(event.id)]) : [null, null];
  const ideaCount = ideaRound ? ideaRound.ideas.length : await countIdeas(event.id);
  // The hosts' clock while projects go in: everyone sees it, hosts run it.
  const submitting = event.pitchPhase === "SUBMISSIONS_OPEN";
  const admin = isAdmin(userId);
  const submitTimer = tab === "projects" && submitting ? await getIdeaTimer(event.id, "submit") : null;

  const attached = await db
    .select({ project: projects })
    .from(projectEvents)
    .innerJoin(projects, eq(projectEvents.projectId, projects.id))
    .where(eq(projectEvents.eventId, event.id));

  const eventProjects = attached
    .map((r) => r.project)
    .filter((p) => p.status === "APPROVED")
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const projectIds = eventProjects.map((p) => p.id);
  const [allLikes, teams] = await Promise.all([
    projectIds.length > 0
      ? db.select().from(likes).where(inArray(likes.projectId, projectIds))
      : Promise.resolve([]),
    getTeams(projectIds),
  ]);

  const likeCounts = new Map<string, number>();
  const likedByMe = new Set<string>();
  for (const l of allLikes) {
    likeCounts.set(l.projectId, (likeCounts.get(l.projectId) ?? 0) + 1);
    if (l.userId === userId) likedByMe.add(l.projectId);
  }
  const myTeams = new Set<string>();
  if (userId) {
    for (const [pid, members] of teams) {
      if (members.some((m) => m.id === userId)) myTeams.add(pid);
    }
  }

  const myApplication = userId
    ? await db.query.eventApplications.findFirst({
        where: and(
          eq(eventApplications.eventId, event.id),
          eq(eventApplications.userId, userId),
        ),
      })
    : null;

  const applyLabel = myApplication
    ? myApplication.status === "APPROVED"
      ? "you're in ✓"
      : myApplication.status === "WAITLISTED"
        ? "waitlisted"
        : myApplication.status === "REJECTED"
          ? "application closed"
          : "application sent ✓"
    : !event.applicationsOpen
      ? "apply — opens soon"
      : event.applicationMode === "OPEN"
        ? "apply"
        : "apply for a spot";

  // A Sunday that's been and gone without a round (#001, #002) has no ideas
  // tab: "it opens when the doors do" would be wrong there.
  const noRound = event.ideaPhase === "NOT_STARTED" && ideaCount === 0 && event.pitchPhase !== "NOT_STARTED";
  const tabs = [
    { key: "info", label: "info" },
    ...(noRound ? [] : [{ key: "ideas", label: "ideas", count: ideaCount }]),
    { key: "projects", label: "projects", count: eventProjects.length },
    { key: "pitch", label: "pitch" },
  ];

  const phaseIndex = PHASES.findIndex((p) => p.key === event.pitchPhase);
  const pitch = PITCH_COPY[event.pitchPhase];
  const showRanking = event.pitchPhase === "VOTING" || event.pitchPhase === "RESULTS";
  const ranked = showRanking
    ? eventProjects.slice().sort((a, b) => (likeCounts.get(b.id) ?? 0) - (likeCounts.get(a.id) ?? 0))
    : eventProjects;

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />

      <main className={`mx-auto w-full flex-1 px-[clamp(16px,4vw,56px)] py-8 sm:py-10 ${tab === "ideas" ? "max-w-[1320px]" : "max-w-3xl"}`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="font-display text-[clamp(24px,3.4vw,32px)] font-medium leading-none">{event.title}</h1>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-ink-2">
              {formatDate(event.startsAt)}
              {theme ? ` · ${theme.name}` : ""}
            </p>
          </div>
          {/* While submissions are open the one thing to do on this page sits
              at the top, on every tab: the room has to find it in a hurry.
              Before the day, that one thing is applying for a seat (the info
              tab has its own button, beside the theme). */}
          {event.pitchPhase === "SUBMISSIONS_OPEN" || event.pitchPhase === "VOTING" ? (
            <Link href="/projects/new" className="btn sm:ml-auto">
              {SUBMIT_LABEL[event.pitchPhase]}
            </Link>
          ) : tab !== "info" &&
            event.pitchPhase === "NOT_STARTED" &&
            event.ideaPhase === "NOT_STARTED" &&
            event.applicationsOpen &&
            !myApplication ? (
            <a href={applyUrl} target="_blank" rel="noopener" className="btn sm:ml-auto">
              apply on luma ↗
            </a>
          ) : null}
        </div>

        <nav aria-label="event sections" className="mt-6 flex gap-6 border-b border-ink-3 font-sans text-sm font-medium">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/events/${slug}?tab=${t.key}`}
              aria-current={t.key === tab ? "page" : undefined}
              scroll={false}
              className={`tab flex items-center gap-1.5 ${t.key === tab ? "is-active" : ""}`}
            >
              {t.label}
              {t.count ? (
                <span className="rounded-full bg-ink px-1.5 py-px font-mono text-[10px] text-cream">
                  {t.count}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        {tab === "info" && (
        <>
        <Reveal>
          {event.tagline && (
            <p className="hand mt-8 text-3xl sm:text-4xl">
              <WordReveal>{event.tagline}</WordReveal>
            </p>
          )}
          {event.description && (
            <p className="mt-4 max-w-xl text-lg text-ink-2">{event.description}</p>
          )}
        </Reveal>

        {theme && (
          <section
            aria-label="this Sunday's theme"
            className="mt-8 grid grid-cols-1 items-center gap-8 sm:grid-cols-[1fr_minmax(0,340px)] sm:gap-10"
          >
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">this Sunday&apos;s theme</p>
              <p className="mt-2 font-display text-[clamp(32px,5.4vw,48px)] font-medium italic leading-[1.02]">
                {theme.name}
              </p>
              <p className="mt-4 max-w-md text-ink-2">{theme.blurb}</p>
              {theme.sponsor && (
                <p className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
                  sponsored by{" "}
                  <a
                    href={theme.sponsor.url}
                    target="_blank"
                    rel="noopener"
                    className="font-semibold normal-case tracking-normal text-ink underline decoration-yolk decoration-2 underline-offset-4 hover:decoration-ink"
                  >
                    {theme.sponsor.name}
                  </a>
                </p>
              )}
            </div>
            {theme.art === "diffusion" ? (
              <div className="flex justify-center sm:justify-end">
                <EggDiffusion />
              </div>
            ) : theme.art === "robot" ? (
              <div className="flex justify-center sm:justify-end">
                <EggRobot />
              </div>
            ) : (
              // a plain egg beside the words; on a phone it would only push the tabs down
              <div className="hidden justify-end sm:flex">
                <HandEgg seed={event.number * 7 + 3} fill="yolk" size={120} shape={{ lean: 6 }} idle />
              </div>
            )}
          </section>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-3">
          {ideasLive && (
            <Link href={`/events/${slug}?tab=ideas`} className={`btn ${event.ideaPhase === "LOCKED" ? "btn--ghost" : ""}`}>
              {IDEA_CTA[event.ideaPhase]}
            </Link>
          )}
          {ideasLive && event.ideaPhase !== "LOCKED" ? null : (event.pitchPhase === "SUBMISSIONS_OPEN" || event.pitchPhase === "VOTING") ? (
            <Link href="/projects/new" className="btn">
              {SUBMIT_LABEL[event.pitchPhase]}
            </Link>
          ) : (
            <span className="btn is-off">{SUBMIT_LABEL[event.pitchPhase]}</span>
          )}
          {!myApplication && event.pitchPhase === "NOT_STARTED" &&
            (event.applicationsOpen ? (
              <a href={applyUrl} target="_blank" rel="noopener" className="btn btn--ghost">
                apply on luma ↗
              </a>
            ) : (
              <span className="btn btn--ghost is-off">applications open soon</span>
            ))}
          {myApplication && (
            <form action={applyToEvent}>
              <input type="hidden" name="eventSlug" value={slug} />
              <button
                type="submit"
                disabled={!event.applicationsOpen || !!myApplication}
                className={`btn btn--ghost ${myApplication?.status === "APPROVED" ? "is-off !border-solid !border-mint-deep !text-mint-deep" : ""}`}
              >
                {applyLabel}
              </button>
            </form>
          )}
        </div>
        </>
        )}
        {tab === "info" && (
          <section className="mt-10 grid grid-cols-1 gap-12 md:grid-cols-[1fr_1.15fr]">
            <div className="space-y-7">
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">when</p>
                <p className="mt-1.5 text-ink-2">
                  Sunday. Doors at 10:30, pitches at 17:30, done by 18:30. Pizza somewhere in between.
                </p>
              </div>
              {event.location && (
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">where</p>
                  <p className="mt-1.5 text-ink-2">{event.location}</p>
                </div>
              )}
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">who</p>
                <p className="mt-1.5 text-ink-2">
                  Builders — anyone who comes to make, not to watch.
                  {event.capacity ? ` Room for ${event.capacity}.` : ""}
                </p>
              </div>
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">how it works</p>
                <p className="mt-1.5 text-ink-2">
                  Ideas go up in the morning and the room votes; the top few become teams. Build in one,
                  submit the project here before pitches, log the build as you go. After the pitches the
                  room votes with hearts.
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between border-t border-ink pt-3">
                <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">the day</p>
                <p className="font-display text-base italic text-ink-2">morning to evening, roughly</p>
              </div>
              <ol className="mt-4">
                {DAY.map((s, i) => (
                  <li
                    key={s.time}
                    className="group grid grid-cols-[52px_14px_1fr] items-baseline gap-x-3 border-b border-ink-3/60 py-3 last:border-b-0"
                  >
                    <time className="font-mono text-xs tabular-nums tracking-[0.08em] text-ink-2">{s.time}</time>
                    <span
                      className={`block h-3.5 w-3 self-center rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink transition-transform group-hover:scale-125 ${
                        i === 3 ? "bg-tomato" : i === 2 ? "bg-peach" : "bg-lav"
                      }`}
                    />
                    <div>
                      <h3 className="font-display text-lg font-medium italic leading-none">{s.title}</h3>
                      <p className="mt-1 text-sm text-ink-2">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {tab === "ideas" && ideaRound && (
          <IdeaRound
            event={event}
            round={ideaRound}
            userId={userId}
            admin={admin}
            timer={ideaTimer}
          />
        )}

        {tab === "projects" && (
          <section className="mt-10">
            {submitting && <LiveRefresh every={15000} />}
            {submitTimer && (submitTimer.msLeft !== null || admin) && (
              <div className="mb-10 flex flex-col items-center gap-5 rounded-[28px] border border-ink-3 px-6 py-8 text-center">
                {submitTimer.msLeft !== null ? (
                  <IdeaCountdown big msLeft={submitTimer.msLeft} label="submissions close in" phase="submissions" />
                ) : (
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-2">no clock running</p>
                )}
                {admin && <IdeaHostClock eventId={event.id} timer={submitTimer} kind="submit" starts={[5, 10]} />}
              </div>
            )}
            {eventProjects.length === 0 ? (
              (event.pitchPhase === "SUBMISSIONS_OPEN" || event.pitchPhase === "VOTING") ? (
                <EmptyState
                  note="be first"
                  title={<>Nothing&rsquo;s been submitted yet.</>}
                  body="The window is open. A name, one line about it, a repo, a screenshot — that's enough."
                  action={
                    <Link href="/projects/new" className="btn">
                      submit your project →
                    </Link>
                  }
                />
              ) : event.pitchPhase === "NOT_STARTED" ? (
                <EmptyState
                  note="this could be you"
                  title={<>Nothing&rsquo;s hatched yet.</>}
                  body={
                    <>
                      Projects show up here on the day, once teams have something to show.
                      Until then the carton&rsquo;s empty — <em className="font-display">on purpose.</em>
                    </>
                  }
                  action={
                    <>
                      <span className="btn is-off btn--sm">submissions open on the day</span>
                      <Link href="/projects" className="btn btn--ghost btn--sm">
                        see past projects
                      </Link>
                    </>
                  }
                />
              ) : (
                <EmptyState
                  note="quiet one"
                  tone="peach"
                  title="Nobody submitted this round."
                  body="It happens. The pizza was still good."
                />
              )
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {eventProjects.map((p, i) => (
                    <ProjectCard
                    key={p.id}
                    project={p}
                    index={i}
                    badge={myTeams.has(p.id) ? <Chip tone="yolk">your team</Chip> : undefined}
                    meta={
                      <>
                        <TeamAvatars members={teams.get(p.id) ?? []} />
                        <Chip tone="ghost">♥ {likeCounts.get(p.id) ?? 0}</Chip>
                      </>
                    }
                    action={
                      event.pitchPhase === "VOTING" ? (
                        myTeams.has(p.id) ? (
                          <Chip tone="yolk">your team</Chip>
                        ) : !userId ? (
                          <SignInButton mode="modal">
                            <button type="button" className="btn btn--ghost btn--sm btn--tomato min-w-[72px]">
                              ♥ {likeCounts.get(p.id) ?? 0}
                            </button>
                          </SignInButton>
                        ) : (
                          <form action={toggleLike}>
                            <input type="hidden" name="projectSlug" value={p.slug} />
                            <input type="hidden" name="eventSlug" value={slug} />
                            <HeartButton count={likeCounts.get(p.id) ?? 0} liked={likedByMe.has(p.id)} />
                          </form>
                        )
                      ) : undefined
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "pitch" && (
          <section className="mt-10">
            <ol className="grid grid-cols-5 gap-1 sm:gap-2" aria-label="pitch round phases">
              {PHASES.map((p, i) => {
                const done = i < phaseIndex;
                const now = i === phaseIndex;
                return (
                  <li key={p.key} className="min-w-0">
                    <div
                      className={`h-1.5 rounded-full ${
                        now ? "bg-yolk" : done ? "bg-ink" : "bg-ink-3/60"
                      }`}
                    />
                    <p
                      className={`mt-2 truncate font-mono text-[9px] uppercase tracking-[0.06em] sm:text-[10px] sm:tracking-[0.12em] ${
                        now ? "text-ink" : "text-ink-2"
                      }`}
                    >
                      {p.label}
                    </p>
                    <p className="hidden truncate font-mono text-[10px] text-ink-3 sm:block">{p.time}</p>
                  </li>
                );
              })}
            </ol>

            <div className="mt-8 flex items-start gap-5">
              <div className="hidden shrink-0 sm:block">
                <HandEgg
                  seed={41 + phaseIndex}
                  fill={phaseIndex >= 3 ? "yolk" : phaseIndex >= 1 ? "mint" : "lav"}
                  size={56}
                  shape={{ lean: -6 }}
                  idle
                />
              </div>
              <div>
                <h2 className="font-display text-[clamp(22px,2.6vw,30px)] font-medium leading-[1.1]">
                  {pitch.title}
                </h2>
                <p className="mt-2 max-w-md text-ink-2">{pitch.body}</p>
                {event.pitchPhase === "VOTING" && userId && (
                  <p className="mt-3 font-mono text-xs uppercase tracking-[0.15em] text-ink-2">
                    you&rsquo;ve given {likedByMe.size} heart{likedByMe.size === 1 ? "" : "s"}
                  </p>
                )}
                {event.pitchPhase === "VOTING" && !userId && (
                  <p className="mt-3 font-mono text-xs uppercase tracking-[0.15em] text-tomato">
                    sign in to vote — tap a heart to sign in
                  </p>
                )}
                {event.pitchPhase === "VOTING" && userId && (
                  <p className="mt-1 text-xs text-ink-2">Tap once per project. Tapping again takes the heart back.</p>
                )}
                {!showRanking && eventProjects.length > 0 && (
                  <p className="mt-3 font-mono text-xs uppercase tracking-[0.15em] text-ink-2">
                    {eventProjects.length} project{eventProjects.length === 1 ? "" : "s"} entered so far
                  </p>
                )}
              </div>
            </div>

            {(showRanking || event.pitchPhase === "SUBMISSIONS_CLOSED") &&
              (ranked.length === 0 ? (
                <div className="mt-8">
                  <EmptyState
                    compact
                    note="quiet one"
                    tone="peach"
                    title="Nothing made it to the pitch round."
                    body="No projects were submitted to this Sunday."
                  />
                </div>
              ) : (
                <ol className="mt-8 space-y-3">
                  {ranked.map((p, i) => {
                    const count = likeCounts.get(p.id) ?? 0;
                    const winner = event.pitchPhase === "RESULTS" && i === 0 && count > 0;
                    const mine = myTeams.has(p.id);
                    return (
                      <li
                        key={p.id}
                        className={`egg-card flex items-center gap-3 rounded-2xl border bg-cream px-4 py-4 sm:gap-4 sm:px-5 ${
                          winner ? "border-ink" : "border-ink-3"
                        }`}
                        style={{ ["--tilt" as string]: "0deg" }}
                      >
                        <span className="w-6 shrink-0 font-display text-2xl font-light italic text-pink-deep sm:w-8">
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <Link href={`/projects/${p.slug}`} className="font-display text-lg font-medium leading-tight [overflow-wrap:anywhere] hover:underline">
                            {p.title}
                          </Link>
                          {winner && <span className="hand ml-2 inline-block rotate-[-6deg] text-xl sm:hidden">winner!</span>}
                          <p className="mt-0.5 line-clamp-2 text-sm text-ink-2">{p.preview}</p>
                          <div className="mt-1.5">
                            <TeamAvatars members={teams.get(p.id) ?? []} size={20} />
                          </div>
                        </div>
                        {winner && <span className="hand hidden rotate-[-6deg] text-2xl sm:block">winner!</span>}
                        <div className="shrink-0">
                          {event.pitchPhase === "VOTING" ? (
                            mine ? (
                              <Chip tone="yolk">your team · ♥ {count}</Chip>
                            ) : !userId ? (
                              <SignInButton mode="modal">
                                <button type="button" className="btn btn--ghost btn--sm btn--tomato min-w-[72px]">
                                  ♥ {count}
                                </button>
                              </SignInButton>
                            ) : (
                              <form action={toggleLike}>
                                <input type="hidden" name="projectSlug" value={p.slug} />
                                <input type="hidden" name="eventSlug" value={slug} />
                                <HeartButton count={count} liked={likedByMe.has(p.id)} />
                              </form>
                            )
                          ) : event.pitchPhase === "SUBMISSIONS_CLOSED" ? (
                            <Chip tone="ghost">up {i + 1}{i === 0 ? "st" : i === 1 ? "nd" : i === 2 ? "rd" : "th"}</Chip>
                          ) : (
                            <Chip tone={winner ? "yolk" : "ghost"}>♥ {count}</Chip>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              ))}
          </section>
        )}
      </main>
    </div>
  );
}
