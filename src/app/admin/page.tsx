import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { TeamAvatars } from "@/components/team-avatars";
import { db } from "@/db";
import { applicationModeEnum, eventApplications, ideaPhaseEnum, pitchPhaseEnum, users } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { createEvent, setApplicationStatus, setPitchPhase, setProjectStatus, updateEvent } from "./actions";
import { setIdeaRoundPhase } from "./events/[slug]/actions";
import { loadSubmissionsByEvent } from "@/lib/submissions";
import { loadRoster } from "@/lib/roster";
import { STAGES } from "@/components/egg-stages";
import { EggGrowth } from "@/components/egg-growth";
import Image from "next/image";

const PHASE_LABEL: Record<string, string> = {
  NOT_STARTED: "building",
  SUBMISSIONS_OPEN: "open submissions",
  SUBMISSIONS_CLOSED: "close submissions",
  VOTING: "open voting",
  RESULTS: "show results",
};

const IDEA_PHASE_LABEL: Record<string, string> = {
  NOT_STARTED: "not started",
  COLLECTING: "open ideas",
  VOTING: "open voting",
  TEAMS: "pick & form teams",
  LOCKED: "lock teams",
};

function istanbul(d: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Istanbul",
  }).format(d);
}

export default async function AdminPage() {
  const { userId } = await auth.protect();

  if (!isAdmin(userId)) {
    return (
      <div className="flex min-h-screen flex-col bg-butter text-ink">
        <SiteHeader />
        <main className="flex flex-1 flex-col items-center justify-center px-[clamp(16px,4vw,56px)] py-20 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
            not admin
          </p>
          <h1 className="mt-4 font-display text-2xl font-medium">
            Not your kitchen.
          </h1>
          <p className="mt-4 max-w-sm text-ink-2">
            To make yourself admin, add this id to{" "}
            <code className="rounded bg-cream px-1.5 py-0.5 font-mono text-sm">
              ADMIN_USER_IDS
            </code>{" "}
            in Vercel project env vars:
          </p>
          <code className="mt-3 rounded-lg bg-cream px-3 py-2 font-mono text-xs">
            {userId}
          </code>
        </main>
      </div>
    );
  }

  const [groups, pendingApplications, userCount, roster] = await Promise.all([
    loadSubmissionsByEvent(),
    db
      .select({ application: eventApplications, applicant: users })
      .from(eventApplications)
      .innerJoin(users, eq(eventApplications.userId, users.id))
      .where(eq(eventApplications.status, "PENDING")),
    db.select({ id: users.id }).from(users).then((r) => r.length),
    loadRoster(),
  ]);

  const nextNumber = (groups[0]?.event.number ?? 0) + 1;

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">admin</p>
            <h1 className="mt-3 font-display text-3xl font-medium">Run the room.</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-ink-2">{userCount} people signed in so far</span>
            <Link href="/projects" className="btn btn--ghost btn--xs">
              public archive →
            </Link>
          </div>
        </div>

        <section className="mt-10 space-y-6">
          {groups.map(({ event: e, submissions }) => (
            <div key={e.id} className="rounded-2xl border border-ink-3 bg-cream p-4 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-medium">
                    <Link href={`/events/${e.slug}`} className="hover:underline">
                      {e.title}
                    </Link>
                  </h2>
                  <p className="mt-1 font-mono text-xs text-ink-2">
                    {istanbul(e.startsAt)} · {e.location ?? "no location"} · {submissions.length} submission
                    {submissions.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/admin/events/${e.slug}`} className="btn btn--xs">
                    edit · ideas · teams →
                  </Link>
                  <Link href={`/events/${e.slug}?tab=projects`} className="btn btn--ghost btn--xs">
                    view →
                  </Link>
                </div>
              </div>

              <div className="mt-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">idea round (morning)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {ideaPhaseEnum.enumValues.map((v) => (
                    <form key={v} action={setIdeaRoundPhase}>
                      <input type="hidden" name="eventId" value={e.id} />
                      <input type="hidden" name="ideaPhase" value={v} />
                      <button
                        type="submit"
                        className={`btn btn--xs ${e.ideaPhase === v ? "" : "btn--ghost"}`}
                        disabled={e.ideaPhase === v}
                      >
                        {IDEA_PHASE_LABEL[v]}
                      </button>
                    </form>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">pitch phase (evening)</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {pitchPhaseEnum.enumValues.map((v) => (
                    <form key={v} action={setPitchPhase}>
                      <input type="hidden" name="eventId" value={e.id} />
                      <input type="hidden" name="pitchPhase" value={v} />
                      <button
                        type="submit"
                        className={`btn btn--xs ${e.pitchPhase === v ? "" : "btn--ghost"}`}
                        disabled={e.pitchPhase === v}
                      >
                        {PHASE_LABEL[v]}
                      </button>
                    </form>
                  ))}
                </div>
              </div>

              <details className="mt-5">
                <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">
                  applications settings
                </summary>
                <form action={updateEvent} className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
                  <input type="hidden" name="eventId" value={e.id} />
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="applicationsOpen" defaultChecked={e.applicationsOpen} />
                    applications open
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    mode
                    <select
                      name="applicationMode"
                      defaultValue={e.applicationMode}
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
              </details>

              {submissions.length > 0 && (
                <ol className="mt-6 divide-y divide-ink-3/70 border-t border-ink-3/70">
                  {submissions.map((s, i) => (
                    <li key={s.id} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-start gap-x-3 py-3 sm:grid-cols-[24px_minmax(0,1fr)_auto] sm:gap-x-4">
                      <span className="font-display text-lg italic leading-snug text-pink-deep">{i + 1}</span>
                      <div className="min-w-0">
                        <Link href={`/projects/${s.slug}`} className="font-display font-medium hover:underline">
                          {s.title}
                        </Link>
                        {s.status !== "APPROVED" && (
                          <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.12em] text-tomato">
                            {s.status.toLowerCase()}
                          </span>
                        )}
                        <p className="line-clamp-2 text-sm text-ink-2">{s.preview}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-ink-2">
                          <span className="inline-flex min-w-0 items-start gap-1.5">
                            <span className="shrink-0">
                              <TeamAvatars members={s.team} size={18} />
                            </span>
                            <span className="min-w-0 [overflow-wrap:anywhere]">
                              {s.team.map((m) => m.name).join(", ") || "no team"}
                            </span>
                          </span>
                          {s.githubUrl && (
                            <a href={s.githubUrl} target="_blank" rel="noreferrer" className="underline">
                              github
                            </a>
                          )}
                          {s.demoUrl && (
                            <a href={s.demoUrl} target="_blank" rel="noreferrer" className="underline">
                              demo
                            </a>
                          )}
                          <span>{istanbul(s.createdAt)}</span>
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="whitespace-nowrap font-mono text-sm">♥ {s.hearts}</span>
                        <form action={setProjectStatus}>
                          <input type="hidden" name="projectId" value={s.id} />
                          <input type="hidden" name="status" value={s.status === "DELISTED" ? "APPROVED" : "DELISTED"} />
                          <button type="submit" className="btn btn--ghost btn--xs">
                            {s.status === "DELISTED" ? "relist" : "hide"}
                          </button>
                        </form>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </section>

        <section className="mt-16">
          <h2 className="font-display text-lg font-medium">next Sunday</h2>
          <form action={createEvent} className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-dashed border-ink-3 bg-cream/60 p-4 sm:grid-cols-2 sm:p-6">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">number</span>
              <input name="number" type="number" min={1} required defaultValue={nextNumber} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">date (sunday)</span>
              <input name="date" type="date" required className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">title</span>
              <input name="title" placeholder={`The Egg — #${String(nextNumber).padStart(3, "0")}`} className="field" />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">location</span>
              <input name="location" defaultValue={groups[0]?.event.location ?? ""} className="field" />
            </label>
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">tagline</span>
              <input name="tagline" placeholder="Second Sunday." className="field" />
            </label>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-2">
              <button type="submit" className="btn btn--sm">
                create event →
              </button>
              <span className="font-mono text-[11px] text-ink-2">10:30 → 18:30 Istanbul, applications off, phase “building”. The rest (Luma link, theme, times) is on its edit page.</span>
            </div>
          </form>
        </section>

        <section className="mt-16">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-lg font-medium">the carton ({roster.rows.length} people)</h2>
            <ul className="flex flex-wrap gap-2">
              {STAGES.map((st, i) => (
                <li key={st.label} className="rounded-full border border-ink-3 bg-cream px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">
                  {st.label} <b className="text-ink">{roster.stageCounts[i]}</b>
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-4 divide-y divide-ink-3/70 rounded-2xl border border-ink-3 bg-cream">
            {roster.rows.map((r) => (
              <li key={r.id} className="flex items-start gap-x-3 px-3 py-3 sm:items-center sm:gap-x-4 sm:px-4">
                <div className="flex w-10 shrink-0 justify-center sm:w-12">
                  <EggGrowth hackCount={r.sundays} size={40} />
                </div>
                {r.avatar ? (
                  <Image src={r.avatar} alt="" width={32} height={32} className="hidden h-8 w-8 shrink-0 sm:block rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink object-cover" />
                ) : (
                  <span className="hidden h-8 w-8 shrink-0 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink bg-lav sm:block" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 font-display font-medium [overflow-wrap:anywhere]">{r.name}</span>
                    {r.username && <span className="font-mono text-[11px] text-ink-2">@{r.username}</span>}
                    {r.admin && <span className="rounded-full bg-ink px-1.5 py-px font-mono text-[9px] uppercase tracking-[0.12em] text-cream">admin</span>}
                    <span className="rounded-full bg-butter px-2 py-px font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">
                      {r.stageLabel} · {r.sundays} sunday{r.sundays === 1 ? "" : "s"}
                    </span>
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-ink-2">
                    {r.projects.length === 0 ? (
                      <span>no project yet</span>
                    ) : (
                      r.projects.map((p) => (
                        <Link key={p.slug} href={`/projects/${p.slug}`} className="underline [overflow-wrap:anywhere]">
                          {p.title}
                          {p.role === "LEAD" ? " (lead)" : ""}
                        </Link>
                      ))
                    )}
                    <span>♥ {r.heartsReceived} got · {r.heartsGiven} gave</span>
                    {r.applications.map((a) => (
                      <span key={`${a.eventNumber}-${a.status}`}>
                        #{String(a.eventNumber).padStart(3, "0")} {a.status.toLowerCase()}
                      </span>
                    ))}
                    <span>joined {istanbul(r.joinedAt)}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-lg font-medium">
            pending applications ({pendingApplications.length})
          </h2>
          <ul className="mt-4 space-y-2">
            {pendingApplications.length === 0 && (
              <li className="text-ink-2">None waiting.</li>
            )}
            {pendingApplications.map(({ application, applicant }) => (
              <li
                key={`${application.eventId}-${application.userId}`}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-ink-3 bg-cream px-4 py-3"
              >
                <span className="min-w-0 [overflow-wrap:anywhere]">{applicant.name}</span>
                <div className="flex shrink-0 gap-2">
                  <form action={setApplicationStatus}>
                    <input type="hidden" name="eventId" value={application.eventId} />
                    <input type="hidden" name="applicantId" value={application.userId} />
                    <input type="hidden" name="status" value="APPROVED" />
                    <button type="submit" className="btn btn--xs">
                      approve
                    </button>
                  </form>
                  <form action={setApplicationStatus}>
                    <input type="hidden" name="eventId" value={application.eventId} />
                    <input type="hidden" name="applicantId" value={application.userId} />
                    <input type="hidden" name="status" value="REJECTED" />
                    <button type="submit" className="btn btn--ghost btn--xs">
                      reject
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
