import Link from "next/link";
import type { ReactNode } from "react";
import { SignInButton } from "@clerk/nextjs";
import { joinTeam, leaveTeam, saveIdea, takeDownIdea, voteIdea } from "@/app/events/[slug]/idea-actions";
import { EmptyState } from "@/components/empty-state";
import { HandEgg } from "@/components/hand-egg";
import { IdeaForm } from "@/components/idea-form";
import { LiveRefresh } from "@/components/live-refresh";
import { Chip } from "@/components/project-card";
import { SubmitButton } from "@/components/submit-button";
import { TeamList } from "@/components/team-avatars";
import { VoteButton } from "@/components/vote-button";
import { IDEA_LIMITS, rankIdeas, type EventRow, type IdeaRound as Round, type IdeaView } from "@/lib/ideas";

const STEPS = [
  { key: "COLLECTING", label: "ideas", time: "from the door" },
  { key: "VOTING", label: "vote", time: "owners explain first" },
  { key: "TEAMS", label: "teams", time: "take a seat" },
  { key: "LOCKED", label: "build", time: "until 17:30" },
] as const;

const EGG = "rounded-[50%_50%_50%_50%/60%_60%_40%_40%]";

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

function copy(event: EventRow, round: Round, through: number): { title: string; body: string } {
  switch (event.ideaPhase) {
    case "COLLECTING":
      return {
        title: "Ideas are open.",
        body: `Something you'd like to build today? Put it up: a name and a line, up to ${IDEA_LIMITS.perPerson} each. No idea is fine too; most of the room joins someone else's.`,
      };
    case "VOTING":
      return {
        title: "Voting is open.",
        body: `${plural(event.ideaVotesEach, "vote")} each, one per idea, never your own. Spend them on what you'd want to build today. The top ${event.ideaPicks} become the teams.`,
      };
    case "TEAMS":
      return {
        title: through === 1 ? "One idea is through. Take a seat." : `${through} ideas are through. Take a seat.`,
        body: "Sit down at the one you want to build. One team each, and you can move until the hosts lock it.",
      };
    case "LOCKED":
      return {
        title: "Teams are set. Go build.",
        body: "This is who's building what today. Submissions open here before the pitches at 17:30.",
      };
    default:
      return {
        title: "The idea round hasn't started.",
        body:
          round.ideas.length > 0
            ? "It opens when the doors do. Here's what is up so far."
            : "It opens when the doors do: ideas go up, the room votes, the top few become the day's teams.",
      };
  }
}

function Author({ idea, mine }: { idea: IdeaView; mine: boolean }) {
  return (
    <span className="font-mono text-[11px] text-ink-2">
      {mine ? "by you" : `by ${idea.author.name}`}
    </span>
  );
}

function IdeaText({ idea, mine, lead }: { idea: IdeaView; mine: boolean; lead?: ReactNode }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-display text-lg font-medium leading-tight">{idea.title}</span>
        <Author idea={idea} mine={mine} />
        {lead}
      </p>
      <p className="mt-1 text-sm text-ink-2">{idea.pitch}</p>
      {idea.needs && (
        <p className="mt-1.5 text-sm">
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">needs</span> {idea.needs}
        </p>
      )}
    </div>
  );
}

function SignIn({ children }: { children: ReactNode }) {
  return (
    <SignInButton mode="modal">
      <button type="button" className="btn btn--ghost btn--sm">
        {children}
      </button>
    </SignInButton>
  );
}

/**
 * The idea tab of a Sunday: what's up, the vote, and who sits where. One
 * component for every phase, since each is the same list read differently.
 */
export function IdeaRound({
  event,
  round,
  userId,
}: {
  event: EventRow;
  round: Round;
  userId: string | null;
}) {
  const phase = event.ideaPhase;
  const stepIndex = STEPS.findIndex((s) => s.key === phase);
  const seated = phase === "TEAMS" || phase === "LOCKED";
  const ranked = rankIdeas(round.ideas);
  const through = ranked.filter((i) => i.selected);
  const out = ranked.filter((i) => !i.selected);
  const head = copy(event, round, through.length);
  const live = phase === "COLLECTING" || phase === "VOTING" || phase === "TEAMS";
  const canAdd = phase === "COLLECTING" && round.myIdeaCount < IDEA_LIMITS.perPerson;

  return (
    <section className="mt-10">
      {live && <LiveRefresh />}

      <ol className="grid grid-cols-4 gap-1 sm:gap-2" aria-label="idea round phases">
        {STEPS.map((s, i) => {
          const done = i < stepIndex;
          const now = i === stepIndex;
          return (
            <li key={s.key} className="min-w-0">
              <div className={`h-1.5 rounded-full ${now ? "bg-yolk" : done ? "bg-ink" : "bg-ink-3/60"}`} />
              <p
                className={`mt-2 truncate font-mono text-[9px] uppercase tracking-[0.06em] sm:text-[10px] sm:tracking-[0.12em] ${
                  now ? "text-ink" : "text-ink-2"
                }`}
              >
                {s.label}
              </p>
              <p className="hidden truncate font-mono text-[10px] text-ink-3 sm:block">{s.time}</p>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 flex items-start gap-5">
        <div className="hidden shrink-0 sm:block">
          <HandEgg
            seed={57 + Math.max(stepIndex, 0)}
            fill={stepIndex >= 2 ? "yolk" : stepIndex >= 0 ? "mint" : "lav"}
            size={56}
            shape={{ lean: 5 }}
            idle
          />
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-[clamp(22px,2.6vw,30px)] font-medium leading-[1.1]">{head.title}</h2>
          <p className="mt-2 max-w-md text-ink-2">{head.body}</p>

          {phase === "VOTING" && userId && (
            <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs uppercase tracking-[0.15em] text-ink-2">
              <span className="flex items-center gap-1.5" aria-hidden="true">
                {Array.from({ length: event.ideaVotesEach }, (_, i) => (
                  <span
                    key={i}
                    className={`block h-4 w-3.5 border border-ink ${EGG} ${i < round.myVotes ? "bg-tomato" : "bg-cream"}`}
                  />
                ))}
              </span>
              <span>
                {round.votesLeft === 0
                  ? "all your votes are in"
                  : `${plural(round.votesLeft, "vote")} left of ${event.ideaVotesEach}`}
              </span>
            </p>
          )}
          {phase === "VOTING" && !userId && (
            <p className="mt-3 font-mono text-xs uppercase tracking-[0.15em] text-tomato">sign in to vote</p>
          )}
          {phase === "COLLECTING" && round.ideas.length > 0 && (
            <p className="mt-3 font-mono text-xs uppercase tracking-[0.15em] text-ink-2">
              {plural(round.ideas.length, "idea")} up so far
            </p>
          )}
          {phase === "LOCKED" && (
            <p className="mt-4">
              <Link href={`/events/${event.slug}?tab=pitch`} className="btn btn--ghost btn--sm">
                the pitch round →
              </Link>
            </p>
          )}
        </div>
      </div>

      {phase === "COLLECTING" &&
        (userId ? (
          canAdd ? (
            <details
              className="mt-8 rounded-2xl border border-ink-3 bg-cream p-4 sm:p-5"
              open={round.myIdeaCount === 0}
            >
              <summary className="cursor-pointer font-display text-lg font-medium">
                {round.myIdeaCount === 0 ? "Put an idea up" : "Put another one up"}
              </summary>
              <div className="mt-4">
                <IdeaForm action={saveIdea} eventId={event.id} limits={IDEA_LIMITS} submitLabel="put it up →" />
              </div>
            </details>
          ) : (
            <p className="mt-8 rounded-2xl border border-dashed border-ink-3 bg-cream/60 px-4 py-3 text-sm text-ink-2">
              That&rsquo;s your {IDEA_LIMITS.perPerson}. Take one down to put another up.
            </p>
          )
        ) : (
          <div className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-ink-3 bg-cream/60 px-4 py-4">
            <SignIn>sign in to put an idea up</SignIn>
            <span className="text-sm text-ink-2">Reading is open to everyone.</span>
          </div>
        ))}

      {/* collecting, voting, or before it starts: one list, in the order the ideas went up */}
      {!seated &&
        (round.ideas.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              compact
              note={phase === "COLLECTING" ? "be first" : null}
              title={phase === "VOTING" ? "Nothing to vote on." : "No ideas yet."}
              body={
                phase === "COLLECTING"
                  ? "Half-baked is fine. The room will tell you if it's worth a Sunday."
                  : phase === "VOTING"
                    ? "No ideas went up this round."
                    : "They go up on the day."
              }
            />
          </div>
        ) : (
          <ol className="mt-8 space-y-3">
            {round.ideas.map((idea) => {
              const mine = idea.author.id === userId;
              return (
                <li key={idea.id} className="rounded-2xl border border-ink-3 bg-cream px-4 py-4 sm:px-5">
                  <div className="flex items-start gap-3 sm:gap-4">
                    <IdeaText idea={idea} mine={mine} />
                    {phase === "VOTING" && (
                      <div className="shrink-0">
                        {mine ? (
                          <Chip tone="yolk">yours</Chip>
                        ) : !userId ? (
                          <SignIn>vote</SignIn>
                        ) : (
                          <form action={voteIdea}>
                            <input type="hidden" name="ideaId" value={idea.id} />
                            <VoteButton voted={idea.votedByMe} spent={round.votesLeft === 0} />
                          </form>
                        )}
                      </div>
                    )}
                  </div>
                  {phase === "COLLECTING" && mine && (
                    <details className="mt-3 border-t border-ink-3/60 pt-3">
                      <summary className="cursor-pointer font-mono text-[11px] uppercase tracking-[0.15em] text-ink-2">
                        change it
                      </summary>
                      <div className="mt-4">
                        <IdeaForm action={saveIdea} eventId={event.id} idea={idea} limits={IDEA_LIMITS} submitLabel="save" />
                        <form action={takeDownIdea} className="mt-3">
                          <input type="hidden" name="ideaId" value={idea.id} />
                          <SubmitButton className="btn btn--ghost btn--xs btn--tomato" pending="taking it down…">
                            take it down
                          </SubmitButton>
                        </form>
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ol>
        ))}

      {/* teams: the ideas that are through, by votes, each with who's sitting at it */}
      {seated &&
        (through.length === 0 ? (
          <div className="mt-8">
            <EmptyState compact note={null} tone="peach" title="No idea went through." body="The hosts haven't picked any yet." />
          </div>
        ) : (
          <ol className="mt-8 space-y-4">
            {through.map((idea, i) => {
              const mine = idea.author.id === userId;
              const here = round.myIdeaId === idea.id;
              const full = event.teamCap != null && idea.members.length >= event.teamCap;
              return (
                <li
                  key={idea.id}
                  className={`rounded-2xl border bg-cream px-4 py-4 sm:px-5 ${here ? "border-ink" : "border-ink-3"}`}
                >
                  <div className="flex items-start gap-3 sm:gap-4">
                    <span className="w-6 shrink-0 font-display text-2xl font-light italic text-pink-deep sm:w-8">{i + 1}</span>
                    <IdeaText idea={idea} mine={mine} />
                    <div className="shrink-0">
                      <Chip tone="ghost">{plural(idea.votes, "vote")}</Chip>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-3 border-t border-ink-3/60 pt-4 sm:ml-12">
                    {idea.members.length > 0 ? (
                      <TeamList members={idea.members} />
                    ) : (
                      <span className="text-sm text-ink-2">Nobody here yet.</span>
                    )}
                    <span className="font-mono text-[11px] text-ink-2">
                      {event.teamCap != null ? `${idea.members.length} of ${event.teamCap}` : plural(idea.members.length, "builder")}
                    </span>
                    <span className="ml-auto flex items-center gap-2">
                      {here && <Chip tone="yolk">your team</Chip>}
                      {phase === "TEAMS" &&
                        (here ? (
                          <form action={leaveTeam}>
                            <input type="hidden" name="eventId" value={event.id} />
                            <SubmitButton className="btn btn--ghost btn--xs" pending="…">
                              leave
                            </SubmitButton>
                          </form>
                        ) : full ? (
                          <span className="btn btn--ghost btn--sm is-off">full</span>
                        ) : !userId ? (
                          <SignIn>join</SignIn>
                        ) : (
                          <form action={joinTeam}>
                            <input type="hidden" name="ideaId" value={idea.id} />
                            <SubmitButton className={`btn btn--sm ${round.myIdeaId ? "btn--ghost" : ""}`} pending="…">
                              {round.myIdeaId ? "move here" : "join →"}
                            </SubmitButton>
                          </form>
                        ))}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        ))}

      {seated && phase === "TEAMS" && userId && !round.myIdeaId && through.length > 0 && (
        <p className="mt-4 font-mono text-xs uppercase tracking-[0.15em] text-tomato">you&rsquo;re not on a team yet</p>
      )}

      {seated && out.length > 0 && (
        <details className="mt-10">
          <summary className="cursor-pointer font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
            not this Sunday ({out.length})
          </summary>
          <ul className="mt-4 divide-y divide-ink-3/60 border-y border-ink-3/60">
            {out.map((idea) => (
              <li key={idea.id} className="flex items-start gap-3 py-3">
                <IdeaText idea={idea} mine={idea.author.id === userId} />
                <span className="shrink-0 font-mono text-xs text-ink-2">{plural(idea.votes, "vote")}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
