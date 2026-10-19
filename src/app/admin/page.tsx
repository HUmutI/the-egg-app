import { auth } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { db } from "@/db";
import {
  applicationModeEnum,
  eventApplications,
  events,
  pitchPhaseEnum,
  projects,
  users,
} from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { setApplicationStatus, updateEvent } from "./actions";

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

  const [allEvents, allProjects, pendingApplications] = await Promise.all([
    db.select().from(events).orderBy(desc(events.startsAt)),
    db.select().from(projects).orderBy(desc(projects.createdAt)),
    db
      .select({ application: eventApplications, applicant: users })
      .from(eventApplications)
      .innerJoin(users, eq(eventApplications.userId, users.id))
      .where(eq(eventApplications.status, "PENDING")),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          admin
        </p>
        <h1 className="mt-3 font-display text-3xl font-medium">
          Run the room.
        </h1>

        <section className="mt-10 space-y-6">
          {allEvents.map((e) => (
            <form
              key={e.id}
              action={updateEvent}
              className="rounded-2xl border border-ink-3 bg-cream p-6"
            >
              <input type="hidden" name="eventId" value={e.id} />
              <h2 className="font-display text-lg font-medium">{e.title}</h2>

              <label className="mt-4 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="applicationsOpen"
                  defaultChecked={e.applicationsOpen}
                />
                applications open
              </label>

              <label className="mt-3 flex items-center gap-2 text-sm">
                application mode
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

              <label className="mt-3 flex items-center gap-2 text-sm">
                pitch phase
                <select
                  name="pitchPhase"
                  defaultValue={e.pitchPhase}
                  className="rounded-lg border border-ink-3 bg-butter px-2 py-1 font-mono text-xs"
                >
                  {pitchPhaseEnum.enumValues.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="submit"
                className="mt-4 rounded-full bg-ink px-5 py-2 font-mono text-xs text-cream transition-transform hover:scale-[1.03]"
              >
                save
              </button>
            </form>
          ))}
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
                    <button
                      type="submit"
                      className="rounded-full bg-ink px-3 py-1.5 font-mono text-xs text-cream"
                    >
                      approve
                    </button>
                  </form>
                  <form action={setApplicationStatus}>
                    <input type="hidden" name="eventId" value={application.eventId} />
                    <input type="hidden" name="applicantId" value={application.userId} />
                    <input type="hidden" name="status" value="REJECTED" />
                    <button
                      type="submit"
                      className="rounded-full border border-ink-3 px-3 py-1.5 font-mono text-xs text-ink-2"
                    >
                      reject
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16">
          <h2 className="font-display text-lg font-medium">
            projects ({allProjects.length})
          </h2>
          <ul className="mt-4 divide-y divide-ink-3">
            {allProjects.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-3">
                <span>{p.title}</span>
                <span className="font-mono text-xs text-ink-2">{p.status}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
