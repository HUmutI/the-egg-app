import Link from "next/link";
import type { ReactNode } from "react";
import { SignInButton } from "@clerk/nextjs";
import { saveIdea, voteIdea } from "@/app/events/[slug]/idea-actions";
import { deleteIdeaAction, setIdeaRoundPhase } from "@/app/admin/events/[slug]/actions";
import { TwoTapDelete } from "@/components/two-tap-delete";
import { HeartButton } from "@/components/heart-button";
import { IdeaRowForm } from "@/components/idea-row-form";
import { IDEA_ROW as ROW } from "@/lib/idea-sheet";
import { LiveRefresh } from "@/components/live-refresh";
import { Avatar } from "@/components/team-avatars";
import { IDEA_LIMITS, rankIdeas, type EventRow, type IdeaRound as Round, type IdeaView } from "@/lib/ideas";

const STEPS = [
  { key: "COLLECTING", label: "ideas", time: "from the door" },
  { key: "VOTING", label: "vote", time: "owners explain first" },
  { key: "LOCKED", label: "results", time: "then go build" },
] as const;

const EGG = "rounded-[50%_50%_50%_50%/60%_60%_40%_40%]";
const NOTE = "font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2";

export type IdeaSort = "order" | "likes";

/** The host's buttons on the public sheet: the round's phases, in order. */
const HOST_STEPS = [
  { phase: "COLLECTING", label: "open ideas" },
  { phase: "VOTING", label: "open voting" },
  { phase: "LOCKED", label: "close voting · results" },
] as const;

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function copy(event: EventRow, round: Round): { title: string; body: string } {
  switch (event.ideaPhase) {
    case "COLLECTING":
      return {
        title: "Ideas are open.",
        body: "Add a row: a title and what it is. No idea is fine too; most of the room joins someone else's.",
      };
    case "VOTING":
      return {
        title: "Voting is open.",
        body: `${plural(event.ideaVotesEach, "like")} each, one per idea, never your own. Spend them on what you'd want to build today.`,
      };
    case "TEAMS":
    case "LOCKED":
      return {
        title: "Voting is closed. Here's the order.",
        body: "Most liked first. Owners pitch, then find the one you want to build and sit down with them. Teams form in the room; the project gets submitted here before 17:30.",
      };
    default:
      return {
        title: "The idea round hasn't started.",
        body:
          round.ideas.length > 0
            ? "It opens when the doors do. Here's what is up so far."
            : "It opens when the doors do: ideas go up, the room likes its favourites, the top few become the day's teams.",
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

/** The "who" cell: the author's picture from their egg profile and their full name, wrapping at spaces. */
function Who({ name, avatar }: { name: string; avatar: string | null }) {
  return (
    <span className="flex min-w-0 items-start gap-1.5" title={name}>
      <Avatar m={{ name, avatar }} size={18} />
      <span className="min-w-0 break-words leading-[18px]">{name}</span>
    </span>
  );
}

/** The static cells of a row: who, the idea, the line, the needs. */
function Cells({ idea }: { idea: IdeaView }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 sm:contents">
      <span className={`order-2 min-w-0 ${NOTE} sm:order-none`}>
        <Who name={idea.author.name} avatar={idea.author.avatar} />
      </span>
      <span className="order-1 font-display text-[15px] font-medium leading-snug [overflow-wrap:anywhere] sm:order-none">
        {idea.title}
      </span>
      <span className="order-3 whitespace-pre-line text-[13.5px] leading-[1.4] text-ink-2 [overflow-wrap:anywhere] sm:order-none sm:text-ink">{idea.pitch}</span>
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

/** The last cell: the like count, and the button when there's one to press. */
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
  if (phase !== "VOTING" || mine) {
    return (
      <span className={`inline-flex items-center gap-1 font-mono text-sm tabular-nums ${idea.votedByMe ? "text-tomato" : ""}`}>
        <span aria-hidden="true">♥</span> {idea.votes}
        {mine && phase === "VOTING" && <span className={`ml-1 ${NOTE}`}>yours</span>}
      </span>
    );
  }
  if (!userId) return <SignIn className="btn btn--ghost btn--xs btn--tomato min-w-[64px]">♥ {idea.votes}</SignIn>;
  if (spent && !idea.votedByMe) {
    return (
      <span className="btn btn--ghost btn--xs is-off min-w-[64px]" title="Take a like back to move it here">
        ♥ {idea.votes}
      </span>
    );
  }
  return (
    <form action={voteIdea}>
      <input type="hidden" name="ideaId" value={idea.id} />
      <HeartButton count={idea.votes} liked={idea.votedByMe} />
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
  sort,
  admin = false,
}: {
  event: EventRow;
  round: Round;
  userId: string | null;
  sort?: IdeaSort;
  /** A host: gets the phase buttons right here, above the sheet. */
  admin?: boolean;
}) {
  const phase = event.ideaPhase;
  const closed = phase === "TEAMS" || phase === "LOCKED";
  const stepIndex = closed ? STEPS.length - 1 : STEPS.findIndex((s) => s.key === phase);
  const live = phase === "COLLECTING" || phase === "VOTING";
  const canAdd = phase === "COLLECTING" && !!userId && round.myIdeaCount < IDEA_LIMITS.perPerson;
  const voting = phase === "VOTING";
  const spent = round.votesLeft === 0;

  // Rows go up in order; once the likes are in they read by likes. While the
  // vote is on, either (the projector wants the ranking, a phone wants rows
  // that stay put).
  const byLikes = closed || (voting && sort === "likes");
  const rows = byLikes ? rankIdeas(round.ideas) : round.ideas;
  const head = copy(event, round);
  const tab = `/events/${event.slug}?tab=ideas`;

  const HEAD = "font-mono text-[11.5px] uppercase tracking-[0.14em] text-ink";
  const columns = (
    <li className={`${ROW} hidden border-b border-ink bg-butter !py-2.5 sm:grid`} aria-hidden="true">
      <span className={HEAD}>#</span>
      <span className={HEAD}>who</span>
      <span className={HEAD}>project</span>
      <span className={HEAD}>description</span>
      <span className={HEAD}>notes</span>
      <span className={`${HEAD} justify-self-end`}>{phase === "COLLECTING" || phase === "NOT_STARTED" ? "" : "likes"}</span>
    </li>
  );

  function row(idea: IdeaView, n: number) {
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
      <li key={idea.id} className={`${ROW} ${mine ? "bg-yolk/10" : ""}`}>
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
    <section className="mt-8">
      {live && <LiveRefresh every={voting ? 10000 : 15000} />}

      {admin && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-ink bg-butter px-3 py-2.5 sm:px-4">
          <span className={`${NOTE} mr-1`}>host</span>
          {HOST_STEPS.map((s) => {
            const now = event.ideaPhase === s.phase || (s.phase === "LOCKED" && closed);
            return (
              <form key={s.phase} action={setIdeaRoundPhase}>
                <input type="hidden" name="eventId" value={event.id} />
                <input type="hidden" name="ideaPhase" value={s.phase} />
                <button type="submit" disabled={now} className={`btn btn--xs ${now ? "" : "btn--ghost"}`}>
                  {s.label}
                </button>
              </form>
            );
          })}
          <Link href={`/admin/events/${event.slug}#ideas`} className="ml-auto font-mono text-[11px] text-ink-2 underline underline-offset-4">
            admin page →
          </Link>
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
              <p className="hidden truncate font-mono text-[10px] text-ink-3 sm:block">{s.time}</p>
            </li>
          );
        })}
      </ol>

      <div className="mt-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-xl">
          <h2 className="font-display text-[clamp(22px,2.6vw,28px)] font-medium leading-[1.1]">{head.title}</h2>
          <p className="mt-1.5 text-sm text-ink-2">{head.body}</p>
        </div>

        {voting && userId && (
          <p className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">
            <span className="flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: event.ideaVotesEach }, (_, i) => (
                <span key={i} className={`block h-4 w-3.5 border border-ink ${EGG} ${i < round.myVotes ? "bg-tomato" : "bg-cream"}`} />
              ))}
            </span>
            <span>{spent ? "all your likes are in" : `${plural(round.votesLeft, "like")} left`}</span>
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

      {voting && round.ideas.length > 1 && (
        <p className="mt-5 flex items-center gap-3 font-mono text-[11px] text-ink-2">
          <span className="uppercase tracking-[0.12em]">rows</span>
          <Link href={tab} scroll={false} className={`underline-offset-4 ${!byLikes ? "text-ink underline" : "hover:underline"}`}>
            in order
          </Link>
          <Link href={`${tab}&sort=likes`} scroll={false} className={`underline-offset-4 ${byLikes ? "text-ink underline" : "hover:underline"}`}>
            by likes
          </Link>
        </p>
      )}

      <div className={`${voting && round.ideas.length > 1 ? "mt-2" : "mt-5"} overflow-hidden rounded-xl border border-ink bg-cream`}>
        <ol className="divide-y divide-ink-3/70">
          {columns}

          {rows.map((idea, i) => row(idea, i + 1))}

          {canAdd && (
            <IdeaRowForm
              action={saveIdea}
              eventId={event.id}
              limits={IDEA_LIMITS}
              who={round.me ? <Who name={round.me.name} avatar={round.me.avatar} /> : "you"}
              number={null}
            />
          )}
          {phase === "COLLECTING" && userId && !canAdd && (
            <li className="px-4 py-3 text-center text-sm text-ink-2">That&rsquo;s plenty for one Sunday. Take one down to add another.</li>
          )}

          {round.ideas.length === 0 && !canAdd && (
            <li className="px-4 py-8 text-center text-sm text-ink-2">
              {phase === "COLLECTING"
                ? "No ideas yet. Half-baked is fine; the room will tell you if it's worth a Sunday."
                : phase === "VOTING"
                  ? "No ideas went up this round."
                  : "They go up on the day."}
            </li>
          )}
        </ol>

        <p className={`flex flex-wrap justify-between gap-x-4 border-t border-ink bg-butter px-3 py-2 sm:px-4 ${NOTE}`}>
          <span>{plural(round.ideas.length, "idea")}</span>
          {phase !== "COLLECTING" && phase !== "NOT_STARTED" && (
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
