import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { getSubmissionEvent, submissionsOpen } from "@/lib/events";
import { parsePitch } from "@/lib/idea-pitch";
import { getMyIdeaTeam } from "@/lib/ideas";
import { listPeople } from "@/lib/people";
import { ensureUser } from "@/lib/users";
import { FormDraft } from "@/components/form-draft";
import { ActionForm } from "@/components/action-form";
import { ProjectFields } from "@/components/project-fields";
import { SiteHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { TeamPicker } from "@/components/team-picker";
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

  const event = await getSubmissionEvent();
  if (!submissionsOpen(event?.pitchPhase)) {
    return (
      <div className="flex min-h-screen flex-col bg-butter text-ink">
        <SiteHeader />
        <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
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

  // The team from the morning's idea round is where the form starts: its
  // name, and everyone sitting at it already ticked.
  const [everyone, ideaTeam] = await Promise.all([listPeople(), getMyIdeaTeam(event.id, userId)]);
  const people = everyone.filter((p) => p.id !== userId);
  // The idea's "what" line is the one-line pitch, near enough to start from.
  const ideaWhat = ideaTeam ? parsePitch(ideaTeam.pitch)?.what : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          submit · {event.title}
        </p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          What did you build?
        </h1>
        <p className="mt-4 max-w-md text-ink-2">
          One submission per team, and only the name and one line are needed to send it. Whoever fills this in becomes the lead.
          {ideaTeam && " Your idea and team from this morning are filled in below; change whatever moved since."}
        </p>

        <FormDraft formId="new-project" storageKey={`new-project:${event.id}`} />
        <ActionForm id="new-project" action={createProject} className="mt-10 flex flex-col gap-8">
          <ProjectFields
            start={{ title: ideaTeam?.title.slice(0, 60), preview: ideaWhat?.slice(0, 120) }}
            team={
              <fieldset className="flex flex-col gap-2">
                <legend className="font-mono text-xs uppercase tracking-wide text-ink-2">
                  teammates <span className="normal-case tracking-normal">(you&rsquo;re in by default)</span>
                </legend>
                {people.length === 0 ? (
                  <p className="text-sm text-ink-2">
                    Nobody else has an account yet. Teammates can join from the project page once they sign up.
                  </p>
                ) : (
                  <TeamPicker people={people} checked={ideaTeam?.memberIds} />
                )}
              </fieldset>
            }
          />

          <div className="flex flex-col gap-3 border-t border-ink pt-6">
            <SubmitButton className="btn self-start" pending="sending…">
              submit to {event.title} →
            </SubmitButton>
            <p className="text-xs text-ink-2">
              What you type survives a refresh; a picture needs picking again. Everything here can be changed afterwards.
            </p>
          </div>
        </ActionForm>
      </main>
    </div>
  );
}
