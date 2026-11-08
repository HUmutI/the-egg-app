import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getCurrentEvent } from "@/lib/events";
import { listPeople } from "@/lib/people";
import { ensureUser } from "@/lib/users";
import { FormDraft } from "@/components/form-draft";
import { ImageShrink } from "@/components/image-shrink";
import { SiteHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { createProject } from "./actions";

const CLOSED_COPY: Record<string, string> = {
  NOT_STARTED: "Submissions open on the day, near the end of the event — once teams have something to show.",
  SUBMISSIONS_CLOSED: "Submissions for this round are closed.",
  VOTING: "Submissions are closed — pitch voting is open now.",
  RESULTS: "Submissions for this round are closed.",
};

export default async function NewProject() {
  const { userId } = await auth.protect();
  await ensureUser();

  const event = await getCurrentEvent();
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
            <Link href={`/events/${event.slug}`} className="btn btn--ghost mt-8">
              back to {event.title} →
            </Link>
          )}
        </main>
      </div>
    );
  }

  const people = (await listPeople()).filter((p) => p.id !== userId);

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          submit · {event.title}
        </p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          What did you build?
        </h1>
        <p className="mt-4 max-w-md text-ink-2">
          One submission per team. Whoever fills this in becomes the lead; teammates can also join from the project page afterwards.
        </p>

        <FormDraft formId="new-project" storageKey={`new-project:${event.id}`} />
        <ImageShrink formId="new-project" />
        <form id="new-project" action={createProject} className="mt-10 flex flex-col gap-6">
          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              project / team name
            </span>
            <input
              name="title"
              required
              maxLength={60}
              placeholder="Egg Tracker 3000"
              className="field"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              one-line pitch
            </span>
            <input
              name="preview"
              required
              maxLength={120}
              placeholder="What it does, in one breath."
              className="field"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              description <span className="normal-case tracking-normal">(optional)</span>
            </span>
            <textarea
              name="description"
              rows={5}
              placeholder="What it does, what broke, what you'd do with one more hour."
              className="field"
            />
          </label>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
                github <span className="normal-case tracking-normal">(optional)</span>
              </span>
              <input
                name="githubUrl"
                type="url"
                placeholder="https://github.com/…"
                className="field"
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
                demo / link <span className="normal-case tracking-normal">(optional)</span>
              </span>
              <input
                name="demoUrl"
                type="url"
                placeholder="https://…"
                className="field"
              />
              <span className="text-xs text-ink-2">
                If your project is live somewhere — a deployed app, a video, a Figma — drop the link here.
              </span>
            </label>
          </div>

          <p className="-mt-2 text-xs text-ink-2">
            Text here survives a refresh; pictures don&rsquo;t, you&rsquo;ll need to pick them again.
          </p>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              cover <span className="normal-case tracking-normal">(screenshot, photo — under 4MB)</span>
            </span>
            <input
              name="cover"
              type="file"
              accept="image/*"
              className="field file:mr-3 file:rounded-full file:border file:border-ink file:bg-cream file:px-3 file:py-1 file:font-mono file:text-xs"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              team photo <span className="normal-case tracking-normal">(optional, under 4MB)</span>
            </span>
            <input
              name="teamPhoto"
              type="file"
              accept="image/*"
              className="field file:mr-3 file:rounded-full file:border file:border-ink file:bg-cream file:px-3 file:py-1 file:font-mono file:text-xs"
            />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="font-mono text-xs uppercase tracking-wide text-ink-2">
              teammates <span className="normal-case tracking-normal">(you&rsquo;re in by default)</span>
            </legend>
            {people.length === 0 ? (
              <p className="text-sm text-ink-2">
                Nobody else has an account yet. Teammates can join from the project page once they sign up.
              </p>
            ) : (
              <div className="grid max-h-64 grid-cols-1 gap-1 overflow-y-auto rounded-2xl border border-ink-3 bg-cream p-3 sm:grid-cols-2">
                {people.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-butter">
                    <input type="checkbox" name="members" value={p.id} className="accent-ink" />
                    <span className="truncate">{p.name}</span>
                    {p.username && <span className="truncate font-mono text-[11px] text-ink-2">@{p.username}</span>}
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <SubmitButton className="btn mt-4 self-start" pending="uploading, hold on…">
            submit to {event.title} →
          </SubmitButton>
        </form>
      </main>
    </div>
  );
}
