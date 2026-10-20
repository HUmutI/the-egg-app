import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";
import { SiteHeader } from "@/components/site-header";
import { createProject } from "./actions";

const CLOSED_COPY: Record<string, string> = {
  NOT_STARTED: "Submissions open on the day, near the end of the event — once teams have something to show.",
  SUBMISSIONS_CLOSED: "Submissions for this round are closed.",
  VOTING: "Submissions are closed — pitch voting is open now.",
  RESULTS: "Submissions for this round are closed.",
};

export default async function NewProject() {
  await auth.protect();

  const event = await db.query.events.findFirst({
    where: eq(events.slug, "the-egg-001"),
  });
  const submissionsOpen = event?.pitchPhase === "SUBMISSIONS_OPEN";

  if (!submissionsOpen) {
    return (
      <div className="flex min-h-screen flex-col bg-butter text-ink">
        <SiteHeader />
        <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
            submit
          </p>
          <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
            Not open yet.
          </h1>
          <p className="mt-6 max-w-md text-ink-2">
            {event ? CLOSED_COPY[event.pitchPhase] : "No event is set up yet."}
          </p>
          {event && (
            <Link
              href={`/events/${event.slug}`}
              className="mt-8 inline-block rounded-full border border-ink-3 px-6 py-3 font-mono text-sm transition-colors hover:border-ink-2 hover:bg-cream"
            >
              back to {event.title} →
            </Link>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          submit
        </p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          What are you building?
        </h1>

        <form action={createProject} className="mt-10 flex flex-col gap-6">
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              title
            </span>
            <input
              name="title"
              required
              maxLength={60}
              placeholder="Egg Tracker 3000"
              className="rounded-xl border border-ink-3 bg-cream px-4 py-3 outline-none focus:border-ink-2"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              one-line pitch
            </span>
            <input
              name="preview"
              required
              maxLength={100}
              placeholder="What it does, in one breath."
              className="rounded-xl border border-ink-3 bg-cream px-4 py-3 outline-none focus:border-ink-2"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              description
            </span>
            <textarea
              name="description"
              rows={5}
              placeholder="The full story. Markdown's fine."
              className="rounded-xl border border-ink-3 bg-cream px-4 py-3 outline-none focus:border-ink-2"
            />
          </label>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
                github
              </span>
              <input
                name="githubUrl"
                type="url"
                placeholder="https://github.com/…"
                className="rounded-xl border border-ink-3 bg-cream px-4 py-3 outline-none focus:border-ink-2"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
                demo
              </span>
              <input
                name="demoUrl"
                type="url"
                placeholder="https://…"
                className="rounded-xl border border-ink-3 bg-cream px-4 py-3 outline-none focus:border-ink-2"
              />
            </label>
          </div>

          <button
            type="submit"
            className="mt-4 self-start rounded-full bg-ink px-6 py-3 font-mono text-sm text-cream transition-transform hover:scale-[1.03]"
          >
            submit to The Egg — #001
          </button>
        </form>
      </main>
    </div>
  );
}
