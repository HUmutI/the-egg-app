"use client";

import { useActionState, useRef, useState, type FocusEvent, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import type { IdeaFormState } from "@/app/events/[slug]/idea-actions";
import { ConfirmButton } from "@/components/confirm-button";
import { takeDownIdea } from "@/app/events/[slug]/idea-actions";
import { PITCH_PARTS, pitchCells } from "@/lib/idea-pitch";
import { IDEA_ROW as ROW, PITCH_GRID, PITCH_LABEL } from "@/lib/idea-sheet";

export type RowLimits = { title: number; line: number; needs: number };

const CELL = "cell";
const NOTE = "font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2";

/**
 * A row of the idea sheet you can type into: the empty one at the bottom
 * (Enter, or "add", puts the idea up) or one of your own, which saves itself
 * when you click away, like a cell in a sheet. The idea itself is three short
 * labelled lines (lib/idea-pitch.ts), the same three on every row.
 */
export function IdeaRowForm({
  action,
  eventId,
  idea,
  limits,
  who,
  number,
  canDelete = true,
  trailing,
}: {
  action: (prev: IdeaFormState, formData: FormData) => Promise<IdeaFormState>;
  eventId: string;
  idea?: { id: string; title: string; pitch: string; needs: string | null };
  limits: RowLimits;
  who: ReactNode;
  number: number | null;
  /** Taking the row down is for the collecting phase only. */
  canDelete?: boolean;
  /** What sits in the last cell besides the status: the like count while the vote is on. */
  trailing?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formId = `idea-row-${idea?.id ?? "new"}`;
  const formRef = useRef<HTMLFormElement>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  const [dirty, setDirty] = useState(false);

  const start = { title: idea?.title ?? "", ...pitchCells(idea?.pitch), needs: idea?.needs ?? "" };
  // What's in the cells: the last thing sent (so a refused edit stays put), else the row as it is.
  const v = state && !(state.ok && !idea) ? state.values : start;
  // A new idea that went in: start the row over, empty.
  const generation = state?.ok && !idea ? state.at : 0;

  // Each save answers once (`at` moves): a refused edit stays unsaved, a good one is clean.
  const [seenAt, setSeenAt] = useState(0);
  if (state && state.at !== seenAt) {
    setSeenAt(state.at);
    setDirty(!state.ok);
  }

  // Leaving the row (focus lands outside it) saves an edited idea of yours.
  function onBlur(e: FocusEvent<HTMLLIElement>) {
    if (!idea || !dirty || pending) return;
    const next = e.relatedTarget as Node | null;
    if (next && rowRef.current?.contains(next)) return;
    formRef.current?.requestSubmit();
  }

  // A cell grows with what's typed, like a sheet's row; Enter sends, Shift+Enter breaks a line.
  function grow(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }
  const fit = (el: HTMLTextAreaElement | null) => grow(el);
  function grew(e: FormEvent<HTMLTextAreaElement>) {
    grow(e.currentTarget);
    setDirty(true);
  }
  function enterSubmits(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  const status = pending
    ? "saving…"
    : state?.error
      ? state.error
      : idea
        ? dirty
          ? "unsaved · enter or click away"
          : state?.ok
            ? "saved ✓"
            : ""
        : "";

  return (
    <li
      ref={rowRef}
      onBlur={onBlur}
      className={`${ROW} ${idea ? "bg-yolk/15" : "bg-butter/60"}`}
      aria-label={idea ? "your idea" : "a new idea"}
    >
      <form id={formId} ref={formRef} action={formAction} className="hidden">
        <input type="hidden" name="eventId" value={eventId} />
        {idea && <input type="hidden" name="ideaId" value={idea.id} />}
      </form>

      <span className="pt-1 font-mono text-xs text-ink-2 tabular-nums">{number ?? "+"}</span>

      <div key={generation} className="flex min-w-0 flex-col gap-1 sm:contents">
        <span className="order-2 min-w-0 sm:order-none sm:pt-1">{who}</span>
        <textarea
          form={formId}
          name="title"
          required
          rows={1}
          maxLength={limits.title}
          defaultValue={v.title}
          placeholder="project title"
          autoComplete="off"
          onInput={grew}
          onKeyDown={enterSubmits}
          ref={fit}
          className={`${CELL} order-1 font-display text-[15.5px] font-medium sm:order-none`}
          aria-label="project title"
        />
        <div className="order-3 flex min-w-0 flex-col sm:order-none">
          {PITCH_PARTS.map((p) => (
            <label key={p.key} className={PITCH_GRID}>
              <span className={`${PITCH_LABEL} pt-[9px]`}>{p.label}</span>
              <textarea
                form={formId}
                name={p.key}
                required
                rows={1}
                maxLength={limits.line}
                defaultValue={v[p.key]}
                placeholder={p.placeholder}
                autoComplete="off"
                onInput={grew}
                onKeyDown={enterSubmits}
                ref={fit}
                className={`${CELL} text-[14px]`}
              />
            </label>
          ))}
        </div>
        <textarea
          form={formId}
          name="needs"
          rows={1}
          maxLength={limits.needs}
          defaultValue={v.needs}
          placeholder="notes (optional)"
          autoComplete="off"
          onInput={grew}
          onKeyDown={enterSubmits}
          ref={fit}
          className={`${CELL} order-4 text-[14px] sm:order-none`}
          aria-label="notes"
        />
      </div>

      <div className="flex flex-col items-end gap-1.5 self-start sm:justify-self-end">
        {idea ? (
          <>
            {trailing}
            {canDelete && (
              <form action={takeDownIdea}>
                <input type="hidden" name="ideaId" value={idea.id} />
                <ConfirmButton className="btn btn--ghost btn--xs btn--tomato" question={`Take “${idea.title}” down?`}>
                  take down
                </ConfirmButton>
              </form>
            )}
            {status && (
              <span className={`text-right ${state?.error ? "font-mono text-[10px] text-tomato" : NOTE}`} role={state?.error ? "alert" : undefined}>
                {status}
              </span>
            )}
          </>
        ) : (
          <>
            <button type="submit" form={formId} disabled={pending} aria-busy={pending} className="btn btn--xs">
              {pending ? "adding…" : "add ↵"}
            </button>
            {state?.error && (
              <span role="alert" className="max-w-[160px] text-right font-mono text-[10px] text-tomato">
                {state.error}
              </span>
            )}
          </>
        )}
      </div>
    </li>
  );
}
