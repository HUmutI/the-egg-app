import { Fragment } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { ConfirmButton } from "@/components/confirm-button";
import { IdeaCountdown } from "@/components/idea-countdown";
import { IdeaHostClock } from "@/components/idea-host-clock";
import { NoticeForm } from "@/components/notice-form";
import { SiteHeader } from "@/components/site-header";
import { db } from "@/db";
import { applicationModeEnum, events, pitchPhaseEnum } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { APPLY_URL } from "@/lib/apply";
import { getIdeaTimer } from "@/lib/idea-timer";
import { loadIdeaRound, pickTop, rankIdeas } from "@/lib/ideas";
import { EVENT_THEMES } from "@/lib/themes";
import { setPitchPhase, updateEvent } from "../../actions";
import {
  deleteIdeaAction,
  saveEvent,
  saveIdeaSettings,
  setIdeaHiddenAction,
  setIdeaRoundPhase,
} from "./actions";

/** The round's three steps as the hosts press them. */
const IDEA_STEPS = [
  { phase: "COLLECTING", label: "1 · open ideas" },
  { phase: "VOTING", label: "2 · open voting" },
  { phase: "LOCKED", label: "3 · close voting" },
] as const;

/** Where the round is, the way you'd say it out loud. */
function ideaNow(phase: string, picks: number) {
  switch (phase) {
    case "COLLECTING":
      return "Ideas are open. People are adding theirs.";
    case "VOTING":
      return "Voting is open. People are liking ideas.";
    case "TEAMS":
    case "LOCKED":
      return `Voting is closed. The sheet shows the top ${picks}.`;
    default:
      return "Not started. Nothing is open yet.";
  }
}

const PITCH_PHASE_LABEL: Record<string, string> = {
  NOT_STARTED: "building",
  SUBMISSIONS_OPEN: "open submissions",
  SUBMISSIONS_CLOSED: "close submissions",
  VOTING: "open voting",
  RESULTS: "show results",
};

const label = "font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2";

/** A date as the form's inputs want it, on Istanbul's clock. */
function istanbulParts(d: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export default async function AdminEventPage({ params }: PageProps<"/admin/events/[slug]">) {
  const { slug } = await params;
  const { userId } = await auth.protect();
  if (!isAdmin(userId)) redirect("/admin");

  const event = await db.query.events.findFirst({ where: eq(events.slug, slug) });
  if (!event) notFound();

  const [round, timer] = await Promise.all([loadIdeaRound(event, null, { includeHidden: true }), getIdeaTimer(event.id)]);

  const starts = istanbulParts(event.startsAt);
  const ends = event.endsAt ? istanbulParts(event.endsAt) : { date: starts.date, time: "18:30" };
  const codedTheme = EVENT_THEMES[event.slug];

  const ranked = rankIdeas(round.ideas.filter((i) => !i.hidden));
  const hidden = round.ideas.filter((i) => i.hidden);
  const { tie } = pickTop(round.ideas, event.ideaPicks);
  const live = event.ideaPhase === "COLLECTING" || event.ideaPhase === "VOTING";
  const number = String(event.number).padStart(3, "0");

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
              <Link href="/admin" className="underline">
                admin
              </Link>{" "}
              / Nº {number}
            </p>
            <h1 className="mt-3 font-display text-3xl font-medium">{event.title}</h1>
          </div>
          <Link href={`/events/${event.slug}`} className="btn btn--ghost btn--xs">
            public page →
          </Link>
        </div>

        <nav aria-label="on this page" className="mt-6 flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs text-ink-2">
          <a href="#details" className="underline">
            details
          </a>
          <a href="#ideas" className="underline">
            idea round
          </a>
          <a href="#pitch" className="underline">
            pitch round
          </a>
        </nav>

        {/* ───────── details ───────── */}
        <section id="details" className="mt-10 rounded-2xl border border-ink-3 bg-cream p-4 sm:p-6">
          <h2 className="font-display text-xl font-medium">Details</h2>
          <p className="mt-1 text-sm text-ink-2">
            What the event page, the home page and the-egg.club say about this Sunday.
          </p>
          <NoticeForm action={saveEvent} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input type="hidden" name="eventId" value={event.id} />
            <label className="flex flex-col gap-1.5">
              <span className={label}>title</span>
              <input name="title" required maxLength={80} defaultValue={event.title} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>tagline</span>
              <input name="tagline" maxLength={120} defaultValue={event.tagline ?? ""} className="field" />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={label}>description</span>
              <textarea name="description" rows={3} maxLength={1000} defaultValue={event.description ?? ""} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>date</span>
              <input name="date" type="date" required defaultValue={starts.date} className="field" />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className={label}>doors</span>
                <input name="doors" type="time" required defaultValue={starts.time} className="field" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={label}>lights out</span>
                <input name="close" type="time" required defaultValue={ends.time} className="field" />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className={label}>location</span>
              <input name="location" maxLength={120} defaultValue={event.location ?? ""} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>capacity</span>
              <input name="capacity" type="number" min={1} defaultValue={event.capacity ?? ""} placeholder="no limit" className="field" />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className={label}>luma page for this Sunday</span>
              <input name="applyUrl" inputMode="url" maxLength={300} defaultValue={event.applyUrl ?? ""} placeholder={APPLY_URL} className="field" />
              <span className="text-xs text-ink-2">
                Where this Sunday&rsquo;s Apply buttons go. Empty uses {APPLY_URL.replace("https://", "")}.
              </span>
            </label>

            <div className="mt-2 border-t border-ink-3/70 pt-4 sm:col-span-2">
              <p className={label}>theme (optional)</p>
              {codedTheme && !event.themeName && (
                <p className="mt-1 text-xs text-ink-2">
                  Showing the one from the code: &ldquo;{codedTheme.name}&rdquo;. Anything set here replaces it.
                </p>
              )}
            </div>
            <label className="flex flex-col gap-1.5">
              <span className={label}>theme</span>
              <input name="themeName" maxLength={60} defaultValue={event.themeName ?? ""} placeholder="generative media" className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>one line about it</span>
              <input name="themeBlurb" maxLength={240} defaultValue={event.themeBlurb ?? ""} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>sponsor</span>
              <input name="sponsorName" maxLength={60} defaultValue={event.sponsorName ?? ""} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>sponsor&rsquo;s link</span>
              <input name="sponsorUrl" inputMode="url" maxLength={300} defaultValue={event.sponsorUrl ?? ""} className="field" />
            </label>
          </NoticeForm>

          <form action={updateEvent} className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-ink-3/70 pt-5">
            <input type="hidden" name="eventId" value={event.id} />
            <span className={label}>applications</span>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="applicationsOpen" defaultChecked={event.applicationsOpen} />
              open
            </label>
            <label className="flex items-center gap-2 text-sm">
              mode
              <select
                name="applicationMode"
                defaultValue={event.applicationMode}
                className="rounded-lg border border-ink-3 bg-butter px-2 py-1 font-mono text-xs"
              >
                {applicationModeEnum.enumValues.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn btn--ghost btn--xs">
              save
            </button>
          </form>
        </section>

        {/* ───────── idea round ───────── */}
        <section id="ideas" className="mt-8 rounded-2xl border border-ink-3 bg-cream p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-medium">Idea round</h2>
            <Link href={`/events/${event.slug}?tab=ideas`} className="btn btn--ghost btn--xs">
              what the room sees →
            </Link>
          </div>

          {/* Where the round is, in one line, with the clock when one runs. */}
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4 rounded-xl bg-butter px-4 py-3.5">
            <div className="min-w-0">
              <p className={label}>now</p>
              <p className="mt-1 font-display text-lg font-medium leading-snug">{ideaNow(event.ideaPhase, event.ideaPicks)}</p>
              <p className="mt-1 font-mono text-xs text-ink-2">
                {plural(ranked.length, "idea")} · {plural(round.voteCount, "like")} from {plural(round.voterCount, "person", "people")}
              </p>
            </div>
            {live && timer.msLeft !== null && (
              <IdeaCountdown
                msLeft={timer.msLeft}
                label={event.ideaPhase === "VOTING" ? "voting closes in" : "ideas close in"}
                phase={event.ideaPhase === "VOTING" ? "voting" : "ideas"}
              />
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {IDEA_STEPS.map((s) => {
              const now = event.ideaPhase === s.phase || (s.phase === "LOCKED" && event.ideaPhase === "TEAMS");
              // The step that's on is plain solid, not a button: you can see where the round is at a glance.
              return now ? (
                <span key={s.phase} aria-current="step" className="btn btn--xs pointer-events-none">
                  {s.label}
                </span>
              ) : (
                <form key={s.phase} action={setIdeaRoundPhase}>
                  <input type="hidden" name="eventId" value={event.id} />
                  <input type="hidden" name="ideaPhase" value={s.phase} />
                  <button type="submit" className="btn btn--ghost btn--xs">
                    {s.label}
                  </button>
                </form>
              );
            })}
            {event.ideaPhase !== "NOT_STARTED" && (
              <form action={setIdeaRoundPhase} className="ml-auto">
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="ideaPhase" value="NOT_STARTED" />
                <ConfirmButton className="font-mono text-[11px] text-ink-2 underline underline-offset-4" question="Close the round and go back to not started? Ideas and likes stay.">
                  back to not started
                </ConfirmButton>
              </form>
            )}
          </div>
          {live && (
            <div className="mt-3">
              <IdeaHostClock eventId={event.id} timer={timer} />
            </div>
          )}
          <p className="mt-3 text-xs text-ink-2">
            These buttons only move the round and the clock. Ideas and likes that are in always stay. The clock never closes anything by itself.
          </p>

          <NoticeForm action={saveIdeaSettings} className="mt-6 grid grid-cols-2 gap-3 border-t border-ink-3/70 pt-5 sm:gap-4 [&>label]:col-span-1">
            <input type="hidden" name="eventId" value={event.id} />
            <label className="flex flex-col gap-1.5">
              <span className={label}>likes each</span>
              <input name="votesEach" type="number" min={1} max={20} required defaultValue={event.ideaVotesEach} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>top ideas shown</span>
              <input name="picks" type="number" min={1} max={30} required defaultValue={event.ideaPicks} className="field" />
            </label>
            <input type="hidden" name="teamCap" value="" />
            <div className="col-span-2 -mb-1 text-xs text-ink-2">
              Changing these never removes an idea or a like. Lowering likes mid-vote keeps the ones already given.
            </div>
          </NoticeForm>

          {tie.length > 0 && (
            <p className="mt-6 rounded-xl border border-tomato bg-butter px-4 py-3 text-sm">
              <b>Tie at number {event.ideaPicks}.</b> {tie.map((i) => `“${i.title}”`).join(", ")} all have{" "}
              {plural(tie[0].votes, "like")}. The one that went up first makes the top {event.ideaPicks}. To show them all, raise
              &ldquo;top ideas shown&rdquo;.
            </p>
          )}

          {ranked.length === 0 ? (
            <p className="mt-6 text-sm text-ink-2">No ideas yet.</p>
          ) : (
            <>
              <ol className="mt-6 divide-y divide-ink-3/70 border-y border-ink-3/70">
                {ranked.map((idea, i) => (
                  <Fragment key={idea.id}>
                    {i === event.ideaPicks && (
                      <li className={`py-2 ${label}`}>below the top {event.ideaPicks}</li>
                    )}
                    <li
                      className={`grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5 sm:gap-x-4 ${i >= event.ideaPicks ? "opacity-60" : ""}`}
                    >
                      <span className="font-mono text-sm tabular-nums text-ink-2">{i + 1}</span>
                      <div className="min-w-0">
                        <p className="truncate font-display font-medium">{idea.title}</p>
                        <p className="truncate text-xs text-ink-2">{idea.author.name}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="whitespace-nowrap font-mono text-sm tabular-nums">♥ {idea.votes}</span>
                        <form action={setIdeaHiddenAction}>
                          <input type="hidden" name="ideaId" value={idea.id} />
                          <input type="hidden" name="hidden" value="1" />
                          <button type="submit" className="btn btn--ghost btn--xs">
                            hide
                          </button>
                        </form>
                      </div>
                    </li>
                  </Fragment>
                ))}
              </ol>
              <p className="mt-2 text-xs text-ink-2">Hide takes an idea off the sheet. Its likes are kept and come back with it.</p>
            </>
          )}

          {hidden.length > 0 && (
            <details className="mt-5">
              <summary className={`cursor-pointer ${label}`}>hidden ({hidden.length})</summary>
              <ul className="mt-3 divide-y divide-ink-3/70 border-y border-ink-3/70">
                {hidden.map((idea) => (
                  <li key={idea.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-display font-medium">{idea.title}</p>
                      <p className="font-mono text-[11px] text-ink-2">
                        {idea.author.name} · {plural(idea.votes, "like")}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <form action={setIdeaHiddenAction}>
                        <input type="hidden" name="ideaId" value={idea.id} />
                        <input type="hidden" name="hidden" value="0" />
                        <button type="submit" className="btn btn--ghost btn--xs">
                          bring back
                        </button>
                      </form>
                      <form action={deleteIdeaAction}>
                        <input type="hidden" name="ideaId" value={idea.id} />
                        <ConfirmButton question={`Delete “${idea.title}” and its likes for good?`}>delete</ConfirmButton>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        {/* ───────── pitch round ───────── */}
        <section id="pitch" className="mt-8 rounded-2xl border border-ink-3 bg-cream p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="font-display text-xl font-medium">Pitch round</h2>
            <Link href={`/events/${event.slug}?tab=pitch`} className="btn btn--ghost btn--xs">
              what the room sees →
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {pitchPhaseEnum.enumValues.map((v) => (
              <form key={v} action={setPitchPhase}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="pitchPhase" value={v} />
                <button
                  type="submit"
                  className={`btn btn--xs ${event.pitchPhase === v ? "" : "btn--ghost"}`}
                  disabled={event.pitchPhase === v}
                >
                  {PITCH_PHASE_LABEL[v]}
                </button>
              </form>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-2">
            Submissions, hearts and hiding a project are on the{" "}
            <Link href="/admin" className="underline">
              admin page
            </Link>
            .
          </p>
        </section>
      </main>
    </div>
  );
}
