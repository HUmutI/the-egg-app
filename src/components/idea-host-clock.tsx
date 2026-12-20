import { setIdeaTimer } from "@/app/admin/events/[slug]/actions";
import type { ClockKind, IdeaTimer } from "@/lib/idea-timer";

const NOTE = "font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2";

function Change({ eventId, kind, change, children, solid = false }: { eventId: string; kind: ClockKind; change: string; children: string; solid?: boolean }) {
  return (
    <form action={setIdeaTimer}>
      <input type="hidden" name="eventId" value={eventId} />
      <input type="hidden" name="timer" value={change} />
      <input type="hidden" name="kind" value={kind} />
      <button type="submit" className={`btn btn--xs ${solid ? "" : "btn--ghost"}`}>
        {children}
      </button>
    </form>
  );
}

/**
 * The hosts' clock buttons, on the sheet and on the admin page: start one,
 * add to it, stop it. Only the time changes; ideas and likes stay as they are.
 */
export function IdeaHostClock({
  eventId,
  timer,
  kind = "idea",
  starts = [5, 10, 15],
}: {
  eventId: string;
  timer: IdeaTimer;
  kind?: ClockKind;
  starts?: number[];
}) {
  if (!timer.ready) {
    return <p className="text-xs text-ink-2">The clock needs a database update first. Run npm run db:idea-round.</p>;
  }
  const running = timer.msLeft !== null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`${NOTE} mr-1`}>clock</span>
      {starts.map((m) => (
        <Change key={m} eventId={eventId} kind={kind} change={`start:${m}`}>{`${m} min`}</Change>
      ))}
      {running && (
        <>
          <span className="mx-1 h-4 w-px bg-ink-3" aria-hidden="true" />
          <Change eventId={eventId} kind={kind} change="add:1">+1 min</Change>
          <Change eventId={eventId} kind={kind} change="add:5">+5 min</Change>
          <Change eventId={eventId} kind={kind} change="stop">stop</Change>
        </>
      )}
    </div>
  );
}
