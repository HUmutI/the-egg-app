import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { SignInButton } from "@clerk/nextjs";
import { saveIdea, voteIdea } from "@/app/events/[slug]/idea-actions";
import { deleteIdeaAction, setIdeaRoundPhase } from "@/app/admin/events/[slug]/actions";
import { TwoTapDelete } from "@/components/two-tap-delete";
import { ConfirmButton } from "@/components/confirm-button";
import { HeartButton } from "@/components/heart-button";
import { IdeaRowForm } from "@/components/idea-row-form";
import { PITCH_PARTS, parsePitch } from "@/lib/idea-pitch";
import { IDEA_ROW as ROW, PITCH_GRID, PITCH_LABEL } from "@/lib/idea-sheet";
import { LiveRefresh } from "@/components/live-refresh";
import { Avatar } from "@/components/team-avatars";
import { IdeaCountdown } from "@/components/idea-countdown";
import { IdeaHostClock } from "@/components/idea-host-clock";
import type { IdeaTimer } from "@/lib/idea-timer";
import { IDEA_LIMITS, rankIdeas, type EventRow, type IdeaRound as Round, type IdeaView } from "@/lib/ideas";

const STEPS = [
  { key: "COLLECTING", label: "ideas" },
  { key: "VOTING", label: "vote" },
  { key: "LOCKED", label: "results" },
] as const;

const NOTE = "font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2";

/** The host's buttons on the public sheet: the round's phases, in order. */
const HOST_STEPS = [
  { phase: "COLLECTING", label: "1 · open ideas" },
  { phase: "VOTING", label: "2 · open voting" },
  { phase: "LOCKED", label: "3 · close voting" },
] as const;

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** What the sheet says above itself. Plain spoken sentences, the way you'd tell a friend. */
function copy(event: EventRow, round: Round): { title: string; body: string } {
  switch (event.ideaPhase) {
    case "COLLECTING":
      return {
        title: "Ideas are open.",
        body: "Got an idea? Add it below in three short lines: what you'd build, why, and what you'd show at the demo today. If not, you can join someone else's.",
      };
    case "VOTING":
      return {
        title: "Voting is open.",
        body: `You have ${plural(event.ideaVotesEach, "like")}. Give them to the ideas you'd want to build today. You can't like your own.`,
      };
    case "TEAMS":
    case "LOCKED":
      return {
        title: "Voting is closed.",
        body: `Here are the top ${event.ideaPicks}, most liked first. Owners pitch first, then pick the one you want to build and join that team. Submit your project here before 17:30.`,
      };
    default:
      return {
        title: "The idea round hasn't started.",
        body:
          round.ideas.length > 0
            ? "It opens when we start in the morning. Here's what's in so far."
            : "It opens when we start in the morning. You add ideas, everyone votes, and the most liked ones get built today.",
      };
  }
}

function SignIn({ children, className = "btn btn--ghost btn--xs" }: { children: ReactNode; className?: string }) {
  return (
    <SignInButton mode="modal">
      <button type="button" className={className}>
        {children}
      </button>
    </SignInButton>
  );
}

/**
 * The "who" cell: the author's picture from their egg profile and their full
 * name in plain type, wrapping at spaces. The picture sits on the first line.
 */
function Who({ name, avatar }: { name: string; avatar: string | null }) {
  return (
    <span className="flex min-w-0 items-start gap-2" title={name}>
      <Avatar m={{ name, avatar }} size={20} />
      <span className="min-w-0 break-words text-[13px] leading-5 text-ink-2">{name}</span>
    </span>
  );
}

/**
 * The idea's own cell: its three lines, each under the same small label on
 * every row, so the room reads them side by side. An idea from a Sunday
 * before the lines is the free text it was written as.
 */
function Pitch({ pitch }: { pitch: string }) {
  const parts = parsePitch(pitch);
  const text = "text-[13.5px] leading-[1.4] text-ink-2 [overflow-wrap:anywhere] sm:text-ink";
  if (!parts) return <span className={`order-3 whitespace-pre-line sm:order-none ${text}`}>{pitch}</span>;
  return (
    <dl className={`order-3 gap-y-0.5 sm:order-none ${PITCH_GRID}`}>
      {PITCH_PARTS.map((p) => (
        <Fragment key={p.key}>
          <dt className={`${PITCH_LABEL} pt-[5px]`}>{p.label}</dt>
          <dd className={text}>{parts[p.key]}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** The static cells of a row: who, the project, the idea in its three lines, the notes. */
function Cells({ idea }: { idea: IdeaView }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 sm:contents">
      <span className="order-2 min-w-0 sm:order-none">
        <Who name={idea.author.name} avatar={idea.author.avatar} />
      </span>
      <span className="order-1 font-display text-[15px] font-medium leading-snug [overflow-wrap:anywhere] sm:order-none">
        {idea.title}
      </span>
      <Pitch pitch={idea.pitch} />
      <span className="order-4 whitespace-pre-line text-[13.5px] leading-[1.4] text-ink-2 [overflow-wrap:anywhere] sm:order-none">
        {idea.needs ? (
          <>
            <span className="sm:hidden">notes · </span>
            {idea.needs}
          </>
        ) : (
          <span className="hidden text-ink-3 sm:inline">—</span>
        )}
      </span>
    </div>
  );
}

/** A heart, filled (a like you still have) or outlined (one you've given). */
function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] ${filled ? "text-tomato" : "text-ink-3"}`} aria-hidden="true">
      <path
        d="M12 20.5s-7.5-4.55-9.2-9.3C1.7 8 3.6 4.5 7.1 4.5c2.1 0 3.6 1.2 4.9 2.9 1.3-1.7 2.8-2.9 4.9-2.9 3.5 0 5.4 3.5 4.3 6.7-1.7 4.75-9.2 9.3-9.2 9.3z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The last cell. While voting is on it holds only the button: no counts
 * anywhere, so nobody likes what's already winning. Once voting closes it
 * shows each idea's likes.
 */
function Likes({
  idea,
  mine,
  phase,
  userId,
  spent,
}: {
  idea: IdeaView;
  mine: boolean;
  phase: EventRow["ideaPhase"];
  userId: string | null;
  spent: boolean;
}) {
  if (phase === "COLLECTING" || phase === "NOT_STARTED") return null;
  if (phase !== "VOTING") {
    return (
      <span className={`inline-flex items-center gap-1 font-mono text-sm tabular-nums ${idea.votedByMe ? "text-tomato" : ""}`}>
        <span aria-hidden="true">♥</span> {idea.votes}
      </span>
    );
  }
  if (mine) return <span className={NOTE}>yours</span>;
  if (!userId) return <SignIn className="btn btn--ghost btn--xs btn--tomato min-w-[64px]">♥ like</SignIn>;
  if (spent && !idea.votedByMe) {
    return (
      <span className="btn btn--ghost btn--xs is-off min-w-[64px]" title="Take a like back to move it here">
        ♥ like
      </span>
    );
  }
  return (
    <form action={voteIdea}>
      <input type="hidden" name="ideaId" value={idea.id} />
      <HeartButton liked={idea.votedByMe} />
    </form>
  );
}

/**
 * The idea tab of a Sunday as one sheet: a row per idea, the room's likes in
 * the last column, most liked first once voting closes. The same
 * table in every phase, read differently.
 */
export function IdeaRound({
  event,
  round,
  userId,
  admin = false,
  timer = null,
}: {
  event: EventRow;
  round: Round;
  userId: string | null;
  /** A host: gets the phase buttons right here, above the sheet. */
  admin?: boolean;
  /** The round's clock, when the page read it. */
  timer?: IdeaTimer | null;
}) {
  const phase = event.ideaPhase;
  const closed = phase === "TEAMS" || phase === "LOCKED";
  const stepIndex = closed ? STEPS.length - 1 : STEPS.findIndex((s) => s.key === phase);
  const live = phase === "COLLECTING" || phase === "VOTING";
  const canAdd = phase === "COLLECTING" && !!userId && round.myIdeaCount < IDEA_LIMITS.perPerson;
  const voting = phase === "VOTING";
  const spent = round.votesLeft === 0;

  // Rows run in the order they went up until voting closes, then by likes.
  // Never ranked while the vote is on: the order would give the counts away.
  const byLikes = closed;
  // Each row keeps its number from the list everyone sees, so "number 12" is
  // the same idea on every phone.
  const rows = (byLikes ? rankIdeas(round.ideas) : round.ideas).map((idea, i) => ({ idea, n: i + 1 }));
  // While rows run in the order they went up, yours sit on top with the empty
  // row, so with sixty ideas up you never scroll to find them. A ranked list
  // stays as ranked.
  const pin = !byLikes && !!userId;
  const yours = pin ? rows.filter((r) => r.idea.author.id === userId) : [];
  const others = pin ? rows.filter((r) => r.idea.author.id !== userId) : rows;
  const fold = pin && others.length > 0 && (yours.length > 0 || phase === "COLLECTING");
  // Once voting closes the sheet is the result: the top ones by likes, then
  // the rest, quieter. Ties at the cut go to the idea that went up first.
  const top = closed ? others.slice(0, event.ideaPicks) : others;
  const rest = closed ? others.slice(event.ideaPicks) : [];
  const clock = live && timer?.msLeft != null ? timer.msLeft : null;
  const head = copy(event, round);

  const HEAD = "font-mono text-[11.5px] uppercase tracking-[0.14em] text-ink";
  const columns = (
    <li className={`${ROW} hidden border-b border-ink bg-butter !py-2.5 sm:grid`} aria-hidden="true">
      <span className={HEAD}>#</span>
      <span className={HEAD}>who</span>
      <span className={HEAD}>project</span>
      <span className={HEAD}>what · why · today</span>
      <span className={HEAD}>notes</span>
      <span className={`${HEAD} justify-self-end`}>{phase === "COLLECTING" || phase === "NOT_STARTED" ? "" : "likes"}</span>
    </li>
  );

  function row(idea: IdeaView, n: number, dim = false) {
    const mine = idea.author.id === userId;
    // Your own row stays a row you can type into until voting closes.
    if (mine && (phase === "COLLECTING" || voting)) {
      return (
        <IdeaRowForm
          key={idea.id}
          action={saveIdea}
          eventId={event.id}
          idea={idea}
          limits={IDEA_LIMITS}
          who={<Who name={idea.author.name} avatar={idea.author.avatar} />}
          number={n}
          canDelete={phase === "COLLECTING"}
          trailing={voting ? <Likes idea={idea} mine phase={phase} userId={userId} spent={spent} /> : undefined}
        />
      );
    }
    return (
      <li key={idea.id} className={`${ROW} ${mine ? "bg-yolk/10" : ""} ${dim ? "opacity-55" : ""}`}>
        <span className="pt-0.5 font-mono text-xs text-ink-2 tabular-nums">{n}</span>
        <Cells idea={idea} />
        <div className="flex flex-col items-end gap-1.5 self-start sm:justify-self-end">
          <Likes idea={idea} mine={mine} phase={phase} userId={userId} spent={spent} />
          {admin && (
            <form action={deleteIdeaAction}>
              <input type="hidden" name="ideaId" value={idea.id} />
              <TwoTapDelete />
            </form>
          )}
        </div>
      </li>
    );
  }

  return (
    // Room under the sheet, so its last row's buttons clear the "ask the egg" button in the corner.
    <section className="mt-8 pb-16">
      {live && <LiveRefresh every={voting ? 10000 : 15000} />}

      {admin && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-ink bg-butter px-3 py-2.5 sm:px-4">
          <span className={`${NOTE} mr-1`}>host</span>
          {HOST_STEPS.map((s) => {
            const now = event.ideaPhase === s.phase || (s.phase === "LOCKED" && closed);
            // The step that's on is plain solid, not a button: you can see where the round is at a glance.
            return now ? (
              <span key={s.phase} aria-current="step" className="btn btn--xs pointer-events-none">
                {s.label}
              </span>
            ) : (
              <form key={s.phase} action={setIdeaRoundPhase}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="ideaPhase" value={s.phase} />
                <button type="submit" className="btn btn--ghost btn--xs">
                  {s.label}
                </button>
              </form>
            );
          })}
          {event.ideaPhase !== "NOT_STARTED" && (
            <form action={setIdeaRoundPhase}>
              <input type="hidden" name="eventId" value={event.id} />
              <input type="hidden" name="ideaPhase" value="NOT_STARTED" />
              <ConfirmButton className="btn btn--ghost btn--xs" question="Close the round and go back to not started? Ideas and likes stay.">
                back to not started
              </ConfirmButton>
            </form>
          )}
          <Link href={`/admin/events/${event.slug}#ideas`} className="ml-auto font-mono text-[11px] text-ink-2 underline underline-offset-4">
            admin page →
          </Link>
          {live && timer && (
            <div className="basis-full border-t border-dashed border-ink-3 pt-2.5">
              <IdeaHostClock eventId={event.id} timer={timer} />
            </div>
          )}
        </div>
      )}

      <ol className="grid grid-cols-3 gap-1 sm:gap-2" aria-label="idea round phases">
        {STEPS.map((s, i) => {
          const done = i < stepIndex;
          const now = i === stepIndex;
          return (
            <li key={s.key} className="min-w-0">
              <div className={`h-1.5 rounded-full ${now ? "bg-yolk" : done ? "bg-ink" : "bg-ink-3/60"}`} />
              <p className={`mt-2 truncate font-mono text-[9px] uppercase tracking-[0.06em] sm:text-[10px] sm:tracking-[0.12em] ${now ? "text-ink" : "text-ink-2"}`}>
                {s.label}
              </p>
            </li>
          );
        })}
      </ol>

      <div className="mt-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-xl">
          <h2 className="font-display text-[clamp(22px,2.6vw,28px)] font-medium leading-[1.1]">{head.title}</h2>
          <p className="mt-1.5 text-sm text-ink-2">{head.body}</p>
        </div>

        <div className="flex flex-col items-start gap-3 sm:items-end">
          {clock !== null && (
            <IdeaCountdown msLeft={clock} label={voting ? "voting closes in" : "ideas close in"} phase={voting ? "voting" : "ideas"} />
          )}
          {/* Your likes: a filled heart for each one you still have, an outline for each you've given. */}
          {voting && userId && (
            <p className="flex items-center gap-2.5">
              <span className="flex items-center gap-0.5">
                {Array.from({ length: event.ideaVotesEach }, (_, i) => (
                  <Heart key={i} filled={i < round.votesLeft} />
                ))}
              </span>
              <span className="text-sm font-medium text-ink">
                {spent ? `All ${event.ideaVotesEach} likes given` : `${round.votesLeft} of ${event.ideaVotesEach} likes left`}
              </span>
            </p>
          )}
          {voting && !userId && <SignIn className="btn btn--xs">sign in to like</SignIn>}
          {phase === "COLLECTING" && !userId && <SignIn className="btn btn--xs">sign in to add an idea</SignIn>}
          {closed && (
            <Link href={`/events/${event.slug}?tab=pitch`} className="btn btn--ghost btn--xs">
              the pitch round →
            </Link>
          )}
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-xl border border-ink bg-cream">
        <ol className="divide-y divide-ink-3/70">
          {columns}

          {yours.map((r) => row(r.idea, r.n))}

          {canAdd && (
            <IdeaRowForm
              action={saveIdea}
              eventId={event.id}
              limits={IDEA_LIMITS}
              who={<Who name={round.me?.name ?? "you"} avatar={round.me?.avatar ?? null} />}
              number={null}
            />
          )}
          {phase === "COLLECTING" && userId && !canAdd && (
            <li className="px-4 py-3 text-center text-sm text-ink-2">That&rsquo;s plenty for one Sunday. Take one down to add another.</li>
          )}

          {fold && (
            <li className={`${ROW} bg-butter !py-2`}>
              <span className={`${NOTE} col-span-full`}>everyone else · {others.length}</span>
            </li>
          )}
          {top.map((r) => row(r.idea, r.n))}

          {rest.length > 0 && (
            <li className={`${ROW} bg-butter !py-2`}>
              <span className={`${NOTE} col-span-full`}>the rest · {rest.length}</span>
            </li>
          )}
          {rest.map((r) => row(r.idea, r.n, true))}

          {round.ideas.length === 0 && !canAdd && (
            <li className="px-4 py-8 text-center text-sm text-ink-2">
              {phase === "COLLECTING"
                ? "No ideas yet. Half-baked ones are welcome too."
                : phase === "VOTING"
                  ? "No ideas went up this round."
                  : "They go up on the day."}
            </li>
          )}
        </ol>

        <p className={`flex flex-wrap justify-between gap-x-4 border-t border-ink bg-butter px-3 py-2 sm:px-4 ${NOTE}`}>
          <span>{plural(round.ideas.length, "idea")}</span>
          {voting && <span>{plural(round.voterCount, "person", "people")} voted so far</span>}
          {closed && (
            <span>
              {plural(round.voteCount, "like")} from {plural(round.voterCount, "person", "people")}
            </span>
          )}
          {phase === "COLLECTING" && userId && round.myIdeaCount > 0 && <span>{plural(round.myIdeaCount, "idea")} yours</span>}
        </p>
      </div>

    </section>
  );
}
