"use client";

import { useActionState } from "react";
import type { IdeaFormState } from "@/app/events/[slug]/idea-actions";

/**
 * The idea form, for a new idea or one of your own. Says why when it's
 * refused (three each, round moved on) and keeps what was typed.
 */
export function IdeaForm({
  action,
  eventId,
  idea,
  limits,
  submitLabel,
}: {
  action: (prev: IdeaFormState, formData: FormData) => Promise<IdeaFormState>;
  eventId: string;
  idea?: { id: string; title: string; pitch: string; needs: string | null };
  limits: { title: number; pitch: number; needs: number };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const v = state?.values ?? { title: idea?.title ?? "", pitch: idea?.pitch ?? "", needs: idea?.needs ?? "" };

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="eventId" value={eventId} />
      {idea && <input type="hidden" name="ideaId" value={idea.id} />}
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">the idea, in a few words</span>
        <input
          name="title"
          required
          maxLength={limits.title}
          defaultValue={v.title}
          placeholder="A metro map that knows where the seats are"
          className="field"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">what you&rsquo;d build today</span>
        <textarea
          name="pitch"
          required
          rows={2}
          maxLength={limits.pitch}
          defaultValue={v.pitch}
          placeholder="One or two sentences. What exists by 17:30 that didn't this morning?"
          className="field"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">
          who you need <span className="normal-case tracking-normal">(optional)</span>
        </span>
        <input
          name="needs"
          maxLength={limits.needs}
          defaultValue={v.needs}
          placeholder="a designer, someone who has touched an ESP32"
          className="field"
        />
      </label>
      {state?.error && (
        <p role="alert" className="font-mono text-xs text-tomato">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} aria-busy={pending} className="btn btn--sm self-start">
        {pending ? "sending…" : submitLabel}
      </button>
    </form>
  );
}
