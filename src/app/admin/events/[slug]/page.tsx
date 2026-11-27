import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { asc, eq } from "drizzle-orm";
import { ConfirmButton } from "@/components/confirm-button";
import { NoticeForm } from "@/components/notice-form";
import { SiteHeader } from "@/components/site-header";
import { db } from "@/db";
import { applicationModeEnum, events, ideaPhaseEnum, pitchPhaseEnum, users } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { APPLY_URL } from "@/lib/apply";
import { listUnseated, loadIdeaRound, pickTop, rankIdeas } from "@/lib/ideas";
import { EVENT_THEMES } from "@/lib/themes";
import { setPitchPhase, updateEvent } from "../../actions";
import {
  deleteIdeaAction,
  repickIdeas,
  saveEvent,
  saveIdeaSettings,
  seatPerson,
  setIdeaHiddenAction,
  setIdeaRoundPhase,
  setIdeaThrough,
} from "./actions";

const IDEA_PHASE_LABEL: Record<string, string> = {
  NOT_STARTED: "not started",
  COLLECTING: "open ideas",
  VOTING: "open voting",
  TEAMS: "pick & form teams",
  LOCKED: "lock teams",
};

const IDEA_PHASE_NOTE: Record<string, string> = {
  NOT_STARTED: "Nothing is open. The ideas tab says the round opens with the doors.",
  COLLECTING: "Anyone signed in can put up to three ideas up, and change or take down their own.",
  VOTING: "Ideas are frozen. Everyone votes; the counts stay off the public page until teams open.",
  TEAMS: "The picks below are public, with their votes. People sit down at one team each and can still move.",
  LOCKED: "Teams are final on the public page. You can still move people from here.",
};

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

  const [round, unseated, people] = await Promise.all([
    loadIdeaRound(event, null, { includeHidden: true }),
    listUnseated(event.id),
    db.select({ id: users.id, name: users.name, username: users.username }).from(users).orderBy(asc(users.name)),
  ]);

  const starts = istanbulParts(event.startsAt);
  const ends = event.endsAt ? istanbulParts(event.endsAt) : { date: starts.date, time: "18:30" };
  const codedTheme = EVENT_THEMES[event.slug];

  const ranked = rankIdeas(round.ideas.filter((i) => !i.hidden));
  const hidden = round.ideas.filter((i) => i.hidden);
  const through = ranked.filter((i) => i.selected);
  const { tie } = pickTop(round.ideas, event.ideaPicks);
  const seatedCount = through.reduce((n, i) => n + i.members.length, 0);
  const picked = through.length > 0;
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
          <a href="#teams" className="underline">
            teams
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
          <p className="mt-1 font-mono text-xs text-ink-2">
            {plural(ranked.length, "idea")} · {plural(round.voteCount, "vote")} from {plural(round.voterCount, "person", "people")} ·{" "}
            {seatedCount} on a team
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            {ideaPhaseEnum.enumValues.map((v) => (
              <form key={v} action={setIdeaRoundPhase}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="ideaPhase" value={v} />
                <button
                  type="submit"
                  className={`btn btn--xs ${event.ideaPhase === v ? "" : "btn--ghost"}`}
                  disabled={event.ideaPhase === v}
                >
                  {IDEA_PHASE_LABEL[v]}
                </button>
              </form>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-2">{IDEA_PHASE_NOTE[event.ideaPhase]}</p>
          {!picked && (event.ideaPhase === "COLLECTING" || event.ideaPhase === "VOTING") && (
            <p className="mt-1 text-sm text-ink-2">
              &ldquo;{IDEA_PHASE_LABEL.TEAMS}&rdquo; takes the top {event.ideaPicks} by votes and seats each owner at their own.
            </p>
          )}

          <NoticeForm action={saveIdeaSettings} className="mt-6 grid grid-cols-3 gap-3 border-t border-ink-3/70 pt-5 sm:gap-4">
            <input type="hidden" name="eventId" value={event.id} />
            <label className="flex flex-col gap-1.5">
              <span className={label}>votes each</span>
              <input name="votesEach" type="number" min={1} max={20} required defaultValue={event.ideaVotesEach} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>ideas through</span>
              <input name="picks" type="number" min={1} max={30} required defaultValue={event.ideaPicks} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className={label}>team size, max</span>
              <input name="teamCap" type="number" min={1} max={50} defaultValue={event.teamCap ?? ""} placeholder="no limit" className="field" />
            </label>
            <div className="col-span-3 -mb-1 text-xs text-ink-2">
              Lowering &ldquo;votes each&rdquo; mid-vote doesn&rsquo;t take back votes already placed.
            </div>
          </NoticeForm>

          {tie.length > 0 && event.ideaPhase !== "LOCKED" && (
            <p className="mt-6 rounded-xl border border-tomato bg-butter px-4 py-3 text-sm">
              <b>Draw at the cut.</b> {tie.map((i) => `“${i.title}”`).join(", ")} all have {plural(tie[0].votes, "vote")},
              and only some of them fit in the top {event.ideaPicks}. The earlier idea goes through unless you change
              &ldquo;ideas through&rdquo; or put one through by hand.
            </p>
          )}

          {ranked.length === 0 ? (
            <p className="mt-6 text-sm text-ink-2">No ideas yet.</p>
          ) : (
            <ol className="mt-6 divide-y divide-ink-3/70 border-y border-ink-3/70">
              {ranked.map((idea, i) => (
                <li key={idea.id} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-x-3 py-3 sm:grid-cols-[24px_minmax(0,1fr)_auto] sm:gap-x-4">
                  <span className="font-display text-lg italic leading-snug text-pink-deep">{i + 1}</span>
                  <div className="min-w-0">
                    <p>
                      <span className="font-display font-medium">{idea.title}</span>
                      {idea.selected && (
                        <span className="ml-2 rounded-full bg-yolk px-2 py-px font-mono text-[10px] uppercase tracking-[0.12em]">
                          through
                        </span>
                      )}
                      {!idea.selected && i < event.ideaPicks && !picked && (
                        <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">in the top {event.ideaPicks}</span>
                      )}
                    </p>
                    <p className="text-sm text-ink-2">{idea.pitch}</p>
                    <p className="mt-1 font-mono text-[11px] text-ink-2">
                      {idea.author.name}
                      {idea.needs ? ` · needs ${idea.needs}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="whitespace-nowrap font-mono text-sm">{plural(idea.votes, "vote")}</span>
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <form action={setIdeaThrough}>
                        <input type="hidden" name="ideaId" value={idea.id} />
                        <input type="hidden" name="selected" value={idea.selected ? "0" : "1"} />
                        {idea.selected ? (
                          <ConfirmButton
                            className="btn btn--ghost btn--xs"
                            question={
                              idea.members.length > 0
                                ? `Take “${idea.title}” out? The ${plural(idea.members.length, "person", "people")} on its team will be without one.`
                                : `Take “${idea.title}” out of today's teams?`
                            }
                          >
                            take out
                          </ConfirmButton>
                        ) : (
                          <button type="submit" className="btn btn--ghost btn--xs">
                            put through
                          </button>
                        )}
                      </form>
                      <form action={setIdeaHiddenAction}>
                        <input type="hidden" name="ideaId" value={idea.id} />
                        <input type="hidden" name="hidden" value="1" />
                        <button type="submit" className="btn btn--ghost btn--xs">
                          hide
                        </button>
                      </form>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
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
                        {idea.author.name} · {plural(idea.votes, "vote")}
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
                        <ConfirmButton question={`Delete “${idea.title}” and its votes for good?`}>delete</ConfirmButton>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {picked && (
            <form action={repickIdeas} className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink-3/70 pt-5">
              <input type="hidden" name="eventId" value={event.id} />
              <ConfirmButton
                className="btn btn--ghost btn--xs"
                question={`Replace today's picks with the top ${event.ideaPicks} by votes? Teams of ideas that drop out are let go.`}
              >
                re-pick the top {event.ideaPicks} from the votes
              </ConfirmButton>
              <span className="text-xs text-ink-2">Undoes anything put through or taken out by hand.</span>
            </form>
          )}
        </section>

        {/* ───────── teams ───────── */}
        <section id="teams" className="mt-8 rounded-2xl border border-ink-3 bg-cream p-4 sm:p-6">
          <h2 className="font-display text-xl font-medium">Teams</h2>
          {!picked ? (
            <p className="mt-2 text-sm text-ink-2">No idea is through yet. Teams show up here once the picks are made.</p>
          ) : (
            <>
              <ul className="mt-4 space-y-4">
                {through.map((idea) => (
                  <li key={idea.id} className="rounded-xl border border-ink-3/70 bg-butter/60 px-4 py-3">
                    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="font-display font-medium">{idea.title}</span>
                      <span className="font-mono text-[11px] text-ink-2">
                        {event.teamCap != null ? `${idea.members.length} of ${event.teamCap}` : plural(idea.members.length, "builder")}
                      </span>
                    </p>
                    {idea.members.length === 0 ? (
                      <p className="mt-2 text-sm text-tomato">
                        Nobody is sitting here, not even {idea.author.name}, whose idea it is.
                      </p>
                    ) : (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {idea.members.map((m) => (
                          <li key={m.id} className="flex items-center gap-1.5 rounded-full border border-ink-3 bg-cream py-1 pl-3 pr-1 text-sm">
                            <span>{m.name}</span>
                            {m.role === "LEAD" && <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">owner</span>}
                            <form action={seatPerson}>
                              <input type="hidden" name="eventId" value={event.id} />
                              <input type="hidden" name="userId" value={m.id} />
                              <button
                                type="submit"
                                aria-label={`take ${m.name} off this team`}
                                className="grid h-6 w-6 place-items-center rounded-full text-ink-2 hover:bg-ink hover:text-cream"
                              >
                                ×
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>

              <form action={seatPerson} className="mt-5 flex flex-wrap items-end gap-3 border-t border-ink-3/70 pt-5">
                <input type="hidden" name="eventId" value={event.id} />
                <label className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className={label}>seat someone</span>
                  <select name="userId" required defaultValue="" className="field !py-2 text-sm">
                    <option value="" disabled>
                      pick a person…
                    </option>
                    {people.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.username ? ` (@${p.username})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className={label}>at</span>
                  <select name="ideaId" required defaultValue="" className="field !py-2 text-sm">
                    <option value="" disabled>
                      pick a team…
                    </option>
                    {through.map((idea) => (
                      <option key={idea.id} value={idea.id}>
                        {idea.title}
                      </option>
                    ))}
                  </select>
                </label>
                <button type="submit" className="btn btn--sm">
                  seat
                </button>
              </form>
              <p className="mt-2 text-xs text-ink-2">Moves them if they&rsquo;re already somewhere. No size limit from here, and it works after the lock.</p>

              {unseated.length > 0 && (
                <div className="mt-5 border-t border-ink-3/70 pt-5">
                  <p className={label}>took part, no team yet ({unseated.length})</p>
                  <p className="mt-2 text-sm">{unseated.map((p) => p.name).join(", ")}</p>
                </div>
              )}
            </>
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
