import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { TeamAvatars } from "@/components/team-avatars";
import { db } from "@/db";
import { applicationModeEnum, eventApplications, pitchPhaseEnum, users } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { createEvent, setApplicationStatus, setPitchPhase, setProjectStatus, updateEvent } from "./actions";
import { loadSubmissionsByEvent } from "./data";

const PHASE_LABEL: Record<string, string> = {
  NOT_STARTED: "building",
  SUBMISSIONS_OPEN: "open submissions",
  SUBMISSIONS_CLOSED: "close submissions",
  VOTING: "open voting",
  RESULTS: "show results",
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

  const [groups, pendingApplications, userCount] = await Promise.all([
    loadSubmissionsByEvent(),
    db
      .select({ application: eventApplications, applicant: users })
      .from(eventApplications)
      .innerJoin(users, eq(eventApplications.userId, users.id))
      .where(eq(eventApplications.status, "PENDING")),
    db.select({ id: users.id }).from(users).then((r) => r.length),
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
            <a href="/admin/export" className="btn btn--ghost btn--xs">
              all submissions · csv
            </a>
          </div>
        </div>

        <section className="mt-10 space-y-6">
          {groups.map(({ event: e, submissions }) => (
            <div key={e.id} className="rounded-2xl border border-ink-3 bg-cream p-6">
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
                {submissions.length > 0 && (
                  <a href={`/admin/export?event=${e.slug}`} className="btn btn--ghost btn--xs">
                    csv
                  </a>
                )}
              </div>

              <div className="mt-5">
                <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">pitch phase</p>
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
                <form action={updateEvent} className="mt-3 flex flex-wrap items-center gap-4">
                  <input type="hidden" name="eventId" value={e.id} />
                  <input type="hidden" name="pitchPhase" value={e.pitchPhase} />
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
                    <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                      <span className="w-6 shrink-0 font-display text-lg italic text-pink-deep">{i + 1}</span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/projects/${s.slug}`} className="font-display font-medium hover:underline">
                          {s.title}
                        </Link>
                        {s.status !== "APPROVED" && (
                          <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.12em] text-tomato">
                            {s.status.toLowerCase()}
                          </span>
                        )}
                        <p className="truncate text-sm text-ink-2">{s.preview}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-ink-2">
                          <span className="inline-flex items-center gap-1.5">
                            <TeamAvatars members={s.team} size={18} />
                            {s.team.map((m) => m.name).join(", ") || "no team"}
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
                      <span className="font-mono text-sm">♥ {s.hearts}</span>
                      <form action={setProjectStatus}>
                        <input type="hidden" name="projectId" value={s.id} />
                        <input type="hidden" name="status" value={s.status === "DELISTED" ? "APPROVED" : "DELISTED"} />
                        <button type="submit" className="btn btn--ghost btn--xs">
                          {s.status === "DELISTED" ? "relist" : "hide"}
                        </button>
                      </form>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ))}
        </section>

        <section className="mt-16">
          <h2 className="font-display text-lg font-medium">next Sunday</h2>
          <form action={createEvent} className="mt-4 grid grid-cols-1 gap-4 rounded-2xl border border-dashed border-ink-3 bg-cream/60 p-6 sm:grid-cols-2">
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
            <div className="sm:col-span-2">
              <button type="submit" className="btn btn--sm">
                create event →
              </button>
              <span className="ml-3 font-mono text-[11px] text-ink-2">10:30 → 20:00 Istanbul, applications off, phase “building”</span>
            </div>
          </form>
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
                className="flex items-center justify-between rounded-xl border border-ink-3 bg-cream px-4 py-3"
              >
                <span>{applicant.name}</span>
                <div className="flex gap-2">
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
