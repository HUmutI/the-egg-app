import type { ReactNode } from "react";
import { BlobField } from "@/components/blob-field";
import { VideoField } from "@/components/video-field";

const LABEL = "font-mono text-xs uppercase tracking-wide text-ink-2";
const OPTIONAL = <span className="normal-case tracking-normal">(optional)</span>;

function Section({ title, note, id, children }: { title: string; note?: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-6 border-t border-ink pt-6">
      <div>
        <h2 className="font-display text-xl font-medium">{title}</h2>
        {note && <p className="mt-1 text-sm text-ink-2">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * The fields of a project, the same on the submit form and the edit form, in
 * three parts: what it is, what there is to see, who made it. Only the name
 * and the one-line pitch are asked for; the rest can come later from "edit".
 *
 * The demo video is on the edit form only. On the day it would hold a
 * submission until a big file had finished uploading over the room's Wi-Fi;
 * now the project goes in first and the video follows from its page.
 */
export function ProjectFields({
  project,
  start,
  video = false,
  team,
}: {
  /** The project as saved, on the edit form. */
  project?: {
    title: string;
    preview: string;
    description: string | null;
    githubUrl: string | null;
    demoUrl: string | null;
    thumbnailUrl: string | null;
    teamPhotoUrl: string | null;
    demoVideoUrl: string | null;
  };
  /** What a new project starts from: the morning's idea, if there was one. */
  start?: { title?: string; preview?: string };
  video?: boolean;
  /** The teammates part: a picker, or a line saying who changes the team. */
  team: ReactNode;
}) {
  return (
    <>
      <Section title="The project">
        <label className="flex flex-col gap-2">
          <span className={LABEL}>project / team name</span>
          <input
            name="title"
            required
            maxLength={60}
            defaultValue={project?.title ?? start?.title}
            placeholder="Egg Tracker 3000"
            className="field"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className={LABEL}>one-line pitch</span>
          <input
            name="preview"
            required
            maxLength={120}
            defaultValue={project?.preview ?? start?.preview}
            placeholder="What it does, in one breath."
            className="field"
          />
        </label>

        <label className="flex flex-col gap-2">
          <span className={LABEL}>description {OPTIONAL}</span>
          <textarea
            name="description"
            rows={5}
            maxLength={5000}
            defaultValue={project?.description ?? ""}
            placeholder="What it does, what broke, what you'd do with one more hour."
            className="field"
          />
        </label>
      </Section>

      <Section
        id="demo"
        title="Show it"
        note={
          video
            ? undefined
            : "The demo video goes on the project's page once this is in, so a slow upload never holds your submission."
        }
      >
        <BlobField
          name="coverUrl"
          folder="covers"
          label={project?.thumbnailUrl ? "replace cover" : "cover"}
          hint="optional · a screenshot or a photo"
          current={project?.thumbnailUrl}
        />

        {video && (
          <VideoField
            name="demoVideoUrl"
            label={project?.demoVideoUrl ? "replace demo video" : "demo video"}
            hint="optional · the thing working, one minute max"
            current={project?.demoVideoUrl}
          />
        )}

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className={LABEL}>github {OPTIONAL}</span>
            <input name="githubUrl" defaultValue={project?.githubUrl ?? ""} placeholder="github.com/…" className="field" />
          </label>
          <label className="flex flex-col gap-2">
            <span className={LABEL}>live link {OPTIONAL}</span>
            <input name="demoUrl" defaultValue={project?.demoUrl ?? ""} placeholder="a deployed app, a Figma…" className="field" />
          </label>
        </div>
      </Section>

      <Section title="The team">
        {team}
        <BlobField
          name="teamPhotoUrl"
          folder="teams"
          label={project?.teamPhotoUrl ? "replace team photo" : "team photo"}
          hint="optional"
          current={project?.teamPhotoUrl}
        />
      </Section>
    </>
  );
}
