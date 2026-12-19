import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, ideaMembers, ideaPhaseEnum, ideas, ideaVotes, users } from "@/db/schema";
import { composePitch, PITCH_PARTS, type PitchKey } from "@/lib/idea-pitch";
import type { TeamMember } from "@/lib/team";

/**
 * The morning round of a Sunday, which used to live in a shared doc and a
 * sheet: everyone drops an idea, the room votes, the top few become the
 * day's teams and people sit down at one.
 *
 *   NOT_STARTED → COLLECTING → VOTING → TEAMS → LOCKED
 *
 * An admin steps it forward from /admin. Everything that writes is here and
 * takes the user id as an argument; the server actions only add the sign-in
 * check and the revalidation.
 */
export type IdeaPhase = (typeof ideaPhaseEnum.enumValues)[number];
export type EventRow = typeof events.$inferSelect;

export const IDEA_LIMITS = {
  title: 90,
  /** Each of the three lines about the idea (lib/idea-pitch.ts). */
  line: 200,
  needs: 400,
  /** Ideas one person can put up for one Sunday. */
  perPerson: 2,
};

export interface IdeaView {
  id: string;
  title: string;
  pitch: string;
  needs: string | null;
  selected: boolean;
  hidden: boolean;
  createdAt: Date;
  author: { id: string; name: string; username: string | null; avatar: string | null };
  votes: number;
  votedByMe: boolean;
  /** The team sitting at this idea, its owner first. */
  members: TeamMember[];
}

export interface IdeaRound {
  /** In the order they went up. */
  ideas: IdeaView[];
  /** Votes the viewer has placed, and has left. */
  myVotes: number;
  votesLeft: number;
  /** The idea whose team the viewer is on, if any. */
  myIdeaId: string | null;
  myIdeaCount: number;
  /** The viewer as the sheet names them (the empty row is theirs), if signed in. */
  me: { name: string; avatar: string | null } | null;
  voterCount: number;
  voteCount: number;
}

export type Result = { ok: true } | { ok: false; reason: string };
const ok: Result = { ok: true };
const no = (reason: string): Result => ({ ok: false, reason });

/** Most votes first; on a draw, the idea that went up first. */
export function rankIdeas<T extends { votes: number; createdAt: Date }>(list: T[]): T[] {
  return list.slice().sort((a, b) => b.votes - a.votes || a.createdAt.getTime() - b.createdAt.getTime());
}

/**
 * The top `picks` of a ranked list, and the draw at the cut if there is one:
 * every idea level on votes with the last one through, when some of them are
 * through and some aren't. That is the call the hosts make by hand.
 */
export function pickTop<T extends { id: string; votes: number; createdAt: Date; hidden?: boolean }>(
  list: T[],
  picks: number,
): { picked: T[]; tie: T[] } {
  const ranked = rankIdeas(list.filter((i) => !i.hidden));
  const n = Math.max(0, Math.min(picks, ranked.length));
  const picked = ranked.slice(0, n);
  const last = picked[n - 1];
  const next = ranked[n];
  const tie = last && next && next.votes === last.votes ? ranked.filter((i) => i.votes === last.votes) : [];
  return { picked, tie };
}

/** Everything the idea tab and the admin page show for one Sunday. */
export async function loadIdeaRound(
  event: Pick<EventRow, "id" | "ideaVotesEach">,
  userId: string | null | undefined,
  opts: { includeHidden?: boolean } = {},
): Promise<IdeaRound> {
  const rows = await db
    .select({
      idea: ideas,
      authorName: users.name,
      authorUsername: users.username,
      avatarUrl: users.avatarUrl,
      customAvatarUrl: users.customAvatarUrl,
    })
    .from(ideas)
    .innerJoin(users, eq(ideas.authorId, users.id))
    .where(eq(ideas.eventId, event.id))
    .orderBy(asc(ideas.createdAt));

  const visible = opts.includeHidden ? rows : rows.filter((r) => !r.idea.hidden);
  const ids = visible.map((r) => r.idea.id);
  // The vote cap and the counts only ever look at ideas that are still up.
  const live = new Set(rows.filter((r) => !r.idea.hidden).map((r) => r.idea.id));

  const [voteRows, memberRows, meRows] = await Promise.all([
    ids.length > 0
      ? db.select({ ideaId: ideaVotes.ideaId, userId: ideaVotes.userId }).from(ideaVotes).where(inArray(ideaVotes.ideaId, ids))
      : Promise.resolve([]),
    db
      .select({
        ideaId: ideaMembers.ideaId,
        joinedAt: ideaMembers.joinedAt,
        id: users.id,
        name: users.name,
        username: users.username,
        avatarUrl: users.avatarUrl,
        customAvatarUrl: users.customAvatarUrl,
      })
      .from(ideaMembers)
      .innerJoin(users, eq(ideaMembers.userId, users.id))
      .where(eq(ideaMembers.eventId, event.id))
      .orderBy(asc(ideaMembers.joinedAt)),
    userId
      ? db
          .select({ name: users.name, avatarUrl: users.avatarUrl, customAvatarUrl: users.customAvatarUrl })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1)
      : Promise.resolve([]),
  ]);
  const me = meRows[0] ? { name: meRows[0].name, avatar: meRows[0].customAvatarUrl ?? meRows[0].avatarUrl ?? null } : null;

  const votes = new Map<string, number>();
  const mine = new Set<string>();
  const voters = new Set<string>();
  let voteCount = 0;
  for (const v of voteRows) {
    votes.set(v.ideaId, (votes.get(v.ideaId) ?? 0) + 1);
    if (!live.has(v.ideaId)) continue;
    voteCount++;
    voters.add(v.userId);
    if (v.userId === userId) mine.add(v.ideaId);
  }

  const owner = new Map(rows.map((r) => [r.idea.id, r.idea.authorId]));
  const teams = new Map<string, TeamMember[]>();
  let myIdeaId: string | null = null;
  for (const m of memberRows) {
    if (m.id === userId) myIdeaId = m.ideaId;
    const list = teams.get(m.ideaId) ?? [];
    list.push({
      id: m.id,
      name: m.name,
      username: m.username,
      avatar: m.customAvatarUrl ?? m.avatarUrl ?? null,
      role: owner.get(m.ideaId) === m.id ? "LEAD" : "BUILDER",
    });
    teams.set(m.ideaId, list);
  }
  // Owner first, then whoever sat down first (the query's order).
  for (const list of teams.values()) list.sort((a, b) => (a.role === b.role ? 0 : a.role === "LEAD" ? -1 : 1));

  return {
    ideas: visible.map((r) => ({
      id: r.idea.id,
      title: r.idea.title,
      pitch: r.idea.pitch,
      needs: r.idea.needs,
      selected: r.idea.selected,
      hidden: r.idea.hidden,
      createdAt: r.idea.createdAt,
      author: {
        id: r.idea.authorId,
        name: r.authorName,
        username: r.authorUsername,
        avatar: r.customAvatarUrl ?? r.avatarUrl ?? null,
      },
      votes: votes.get(r.idea.id) ?? 0,
      votedByMe: mine.has(r.idea.id),
      members: teams.get(r.idea.id) ?? [],
    })),
    myVotes: mine.size,
    votesLeft: Math.max(0, event.ideaVotesEach - mine.size),
    myIdeaId,
    myIdeaCount: userId ? rows.filter((r) => r.idea.authorId === userId).length : 0,
    me,
    voterCount: voters.size,
    voteCount,
  };
}

/** How many ideas are up for a Sunday (the tab's little count). */
export async function countIdeas(eventId: string): Promise<number> {
  const rows = await db
    .select({ id: ideas.id })
    .from(ideas)
    .where(and(eq(ideas.eventId, eventId), eq(ideas.hidden, false)));
  return rows.length;
}

function clean(v: unknown, max: number) {
  return String(v ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

export type IdeaInput = { title: unknown; needs?: unknown } & Record<PitchKey, unknown>;

type Fields = { title: string; pitch: string; needs: string | null };

/**
 * The row as it goes into the table, or why it can't. The three lines about
 * the idea are all asked for, and a line that runs over is sent back rather
 * than cut: the form stops at the limit, so only an older idea's long free
 * text gets here, and its owner should be the one to shorten it.
 */
function readInput(input: IdeaInput): { fields: Fields } | { reason: string } {
  const title = clean(input.title, IDEA_LIMITS.title);
  const parts = { what: "", why: "", today: "" };
  for (const p of PITCH_PARTS) parts[p.key] = clean(input[p.key], Infinity).replace(/\n+/g, " ");

  if (!title || PITCH_PARTS.some((p) => !parts[p.key])) {
    return { reason: "An idea needs a title and all three lines: what, why and today." };
  }
  if (PITCH_PARTS.some((p) => parts[p.key].length > IDEA_LIMITS.line)) {
    return { reason: `Keep each line under ${IDEA_LIMITS.line} characters.` };
  }
  return { fields: { title, pitch: composePitch(parts), needs: clean(input.needs, IDEA_LIMITS.needs) || null } };
}

async function eventOf(eventId: string) {
  return db.query.events.findFirst({ where: eq(events.id, eventId) });
}

async function ideaWithEvent(ideaId: string) {
  const [row] = await db
    .select({ idea: ideas, event: events })
    .from(ideas)
    .innerJoin(events, eq(ideas.eventId, events.id))
    .where(eq(ideas.id, ideaId))
    .limit(1);
  return row ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

/* ───────────────────────── builders ───────────────────────── */

export async function addIdea(eventId: string, userId: string, input: IdeaInput): Promise<Result> {
  if (!isUuid(eventId)) return no("No such Sunday.");
  const event = await eventOf(eventId);
  if (!event) return no("No such Sunday.");
  if (event.ideaPhase !== "COLLECTING") return no("Ideas aren't being collected right now.");

  const read = readInput(input);
  if ("reason" in read) return no(read.reason);
  const { fields } = read;

  const mine = await db
    .select({ id: ideas.id, title: ideas.title })
    .from(ideas)
    .where(and(eq(ideas.eventId, eventId), eq(ideas.authorId, userId)));
  // A second tap on a slow connection sends the same idea twice: once is enough.
  if (mine.some((i) => i.title === fields.title)) return ok;
  if (mine.length >= IDEA_LIMITS.perPerson) return no("That's plenty for one Sunday. Take one down to add another.");

  await db.insert(ideas).values({ eventId, authorId: userId, ...fields });
  return ok;
}

export async function updateIdea(ideaId: string, userId: string, input: IdeaInput): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  const row = await ideaWithEvent(ideaId);
  if (!row || row.idea.authorId !== userId) return no("That one isn't yours to change.");
  // Owners keep polishing their row while the room reads and likes it.
  if (row.event.ideaPhase !== "COLLECTING" && row.event.ideaPhase !== "VOTING") return no("Ideas are locked once voting closes.");

  const read = readInput(input);
  if ("reason" in read) return no(read.reason);
  const { fields } = read;

  await db.update(ideas).set(fields).where(eq(ideas.id, ideaId));
  return ok;
}

export async function deleteIdea(ideaId: string, userId: string): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  const row = await ideaWithEvent(ideaId);
  if (!row || row.idea.authorId !== userId) return no("That one isn't yours to take down.");
  if (row.event.ideaPhase !== "COLLECTING") return no("Ideas are locked once voting starts.");

  await db.delete(ideas).where(eq(ideas.id, ideaId));
  return ok;
}

/**
 * A vote on someone else's idea, or taking it back. Each person has
 * `ideaVotesEach` to spread, one per idea, never on their own.
 */
export async function toggleIdeaVote(ideaId: string, userId: string): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  const row = await ideaWithEvent(ideaId);
  if (!row || row.idea.hidden) return no("No such idea.");
  if (row.event.ideaPhase !== "VOTING") return no("Idea voting isn't open right now.");
  if (row.idea.authorId === userId) return no("You can't vote for your own idea.");

  const existing = await db.query.ideaVotes.findFirst({
    where: and(eq(ideaVotes.ideaId, ideaId), eq(ideaVotes.userId, userId)),
  });
  if (existing) {
    await db.delete(ideaVotes).where(and(eq(ideaVotes.ideaId, ideaId), eq(ideaVotes.userId, userId)));
    return ok;
  }

  // The cap is checked by the statement that writes the vote, and again after
  // it: two taps on two ideas at once can each see room under the cap (read
  // committed), so whichever finds the total over it takes its own vote back.
  const written = await db.execute(sql`
    insert into idea_votes (idea_id, user_id)
    select ${ideaId}::uuid, ${userId}::text
    where (
      select count(*) from idea_votes v
      join ideas i on i.id = v.idea_id
      where v.user_id = ${userId}::text and i.event_id = ${row.event.id}::uuid and i.hidden = false
    ) < ${row.event.ideaVotesEach}::int
    on conflict do nothing
    returning idea_id
  `);
  if (written.rows.length > 0) {
    const counted = await db.execute(sql`
      select count(*)::int as n from idea_votes v
      join ideas i on i.id = v.idea_id
      where v.user_id = ${userId}::text and i.event_id = ${row.event.id}::uuid and i.hidden = false
    `);
    const n = Number((counted.rows[0] as { n: number } | undefined)?.n ?? 0);
    if (n <= row.event.ideaVotesEach) return ok;
    await db.delete(ideaVotes).where(and(eq(ideaVotes.ideaId, ideaId), eq(ideaVotes.userId, userId)));
    return no("You've used all your votes. Take one back to move it.");
  }

  // Nothing written: either the same vote landed twice, or the votes are spent.
  const again = await db.query.ideaVotes.findFirst({
    where: and(eq(ideaVotes.ideaId, ideaId), eq(ideaVotes.userId, userId)),
  });
  return again ? ok : no("You've used all your votes. Take one back to move it.");
}

/** Sit down at a picked idea. Joining another one moves you: one team each. */
export async function joinIdea(ideaId: string, userId: string): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  const row = await ideaWithEvent(ideaId);
  if (!row || row.idea.hidden || !row.idea.selected) return no("That idea isn't one of today's teams.");
  if (row.event.ideaPhase !== "TEAMS") return no("Teams aren't forming right now.");

  if (row.event.teamCap != null) {
    const seated = await db
      .select({ userId: ideaMembers.userId })
      .from(ideaMembers)
      .where(eq(ideaMembers.ideaId, ideaId));
    if (seated.some((m) => m.userId === userId)) return ok;
    if (seated.length >= row.event.teamCap) return no("That team is full.");
  }

  await db
    .insert(ideaMembers)
    .values({ eventId: row.event.id, userId, ideaId })
    .onConflictDoUpdate({
      target: [ideaMembers.eventId, ideaMembers.userId],
      set: { ideaId, joinedAt: new Date() },
      // Tapping your own team again doesn't send you to the back of it.
      setWhere: sql`${ideaMembers.ideaId} <> ${ideaId}::uuid`,
    });
  return ok;
}

export async function leaveIdea(eventId: string, userId: string): Promise<Result> {
  if (!isUuid(eventId)) return no("No such Sunday.");
  const event = await eventOf(eventId);
  if (!event) return no("No such Sunday.");
  if (event.ideaPhase !== "TEAMS") return no("Teams are locked. Ask a host to move you.");

  await db.delete(ideaMembers).where(and(eq(ideaMembers.eventId, eventId), eq(ideaMembers.userId, userId)));
  return ok;
}

/** The team a person is on for a Sunday: what the submit form starts from. */
export async function getMyIdeaTeam(
  eventId: string,
  userId: string,
): Promise<{ title: string; pitch: string; memberIds: string[] } | null> {
  const [mine] = await db
    .select({ ideaId: ideaMembers.ideaId, title: ideas.title, pitch: ideas.pitch })
    .from(ideaMembers)
    .innerJoin(ideas, eq(ideaMembers.ideaId, ideas.id))
    .where(and(eq(ideaMembers.eventId, eventId), eq(ideaMembers.userId, userId)))
    .limit(1);
  if (!mine) return null;
  const mates = await db.select({ userId: ideaMembers.userId }).from(ideaMembers).where(eq(ideaMembers.ideaId, mine.ideaId));
  return { title: mine.title, pitch: mine.pitch, memberIds: mates.map((m) => m.userId).filter((id) => id !== userId) };
}

/* ───────────────────────── hosts ───────────────────────── */

/**
 * Mark the top `ideaPicks` as through, by the votes as they stand, and seat
 * each owner at their own idea (someone with two through sits at the higher
 * one). Teams of ideas that are no longer through are let go.
 */
export async function pickTopIdeas(eventId: string): Promise<Result> {
  if (!isUuid(eventId)) return no("No such Sunday.");
  const event = await eventOf(eventId);
  if (!event) return no("No such Sunday.");

  const round = await loadIdeaRound(event, null);
  const { picked } = pickTop(round.ideas, event.ideaPicks);
  const pickedIds = picked.map((i) => i.id);

  await db.update(ideas).set({ selected: false }).where(eq(ideas.eventId, eventId));
  if (pickedIds.length > 0) {
    await db.update(ideas).set({ selected: true }).where(inArray(ideas.id, pickedIds));
  }
  await dropTeamsOfUnpicked(eventId);
  // In rank order, one at a time: an owner already seated stays where they are.
  for (const idea of picked) await seatOwner(eventId, idea.id, idea.author.id);
  return ok;
}

async function seatOwner(eventId: string, ideaId: string, authorId: string) {
  await db.insert(ideaMembers).values({ eventId, userId: authorId, ideaId }).onConflictDoNothing();
}

async function dropTeamsOfUnpicked(eventId: string) {
  const out = await db
    .select({ id: ideas.id })
    .from(ideas)
    .where(and(eq(ideas.eventId, eventId), eq(ideas.selected, false)));
  if (out.length === 0) return;
  await db.delete(ideaMembers).where(
    inArray(
      ideaMembers.ideaId,
      out.map((i) => i.id),
    ),
  );
}

/**
 * Step the round. Closing the vote picks the top ideas by the likes as they
 * stand, every time: a round that was closed early and reopened is picked
 * again, not left on the first count. Moving between the closed phases keeps
 * the picks.
 */
export async function setIdeaPhase(eventId: string, phase: IdeaPhase): Promise<Result> {
  if (!isUuid(eventId) || !ideaPhaseEnum.enumValues.includes(phase)) return no("No such phase.");
  const event = await eventOf(eventId);
  if (!event) return no("No such Sunday.");

  if (phase === "TEAMS" || phase === "LOCKED") {
    const through = await db
      .select({ id: ideas.id })
      .from(ideas)
      .where(and(eq(ideas.eventId, eventId), eq(ideas.selected, true)))
      .limit(1);
    if (event.ideaPhase === "VOTING" || through.length === 0) await pickTopIdeas(eventId);
  }
  await db.update(events).set({ ideaPhase: phase }).where(eq(events.id, eventId));
  return ok;
}

/** Put one idea through, or take it out, whatever the votes said. */
export async function setIdeaSelected(ideaId: string, selected: boolean): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  const row = await ideaWithEvent(ideaId);
  if (!row) return no("No such idea.");
  if (selected && row.idea.hidden) return no("Hidden ideas can't go through. Bring it back first.");

  await db.update(ideas).set({ selected }).where(eq(ideas.id, ideaId));
  if (selected) await seatOwner(row.event.id, ideaId, row.idea.authorId);
  else await db.delete(ideaMembers).where(eq(ideaMembers.ideaId, ideaId));
  return ok;
}

/** Out of the list and the count (and back). A hidden idea can't be a team. */
export async function setIdeaHidden(ideaId: string, hidden: boolean): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  const row = await ideaWithEvent(ideaId);
  if (!row) return no("No such idea.");

  if (hidden) {
    await db.update(ideas).set({ hidden: true, selected: false }).where(eq(ideas.id, ideaId));
    await db.delete(ideaMembers).where(eq(ideaMembers.ideaId, ideaId));
  } else {
    await db.update(ideas).set({ hidden: false }).where(eq(ideas.id, ideaId));
  }
  return ok;
}

export async function removeIdea(ideaId: string): Promise<Result> {
  if (!isUuid(ideaId)) return no("No such idea.");
  await db.delete(ideas).where(eq(ideas.id, ideaId));
  return ok;
}

/** Move someone to a team, or off every team (`ideaId` null). No cap, any phase. */
export async function assignMember(eventId: string, userId: string, ideaId: string | null): Promise<Result> {
  if (!isUuid(eventId) || !userId) return no("No such Sunday.");
  if (ideaId === null) {
    await db.delete(ideaMembers).where(and(eq(ideaMembers.eventId, eventId), eq(ideaMembers.userId, userId)));
    return ok;
  }
  if (!isUuid(ideaId)) return no("No such idea.");
  const [idea, person] = await Promise.all([
    db.query.ideas.findFirst({ where: and(eq(ideas.id, ideaId), eq(ideas.eventId, eventId)) }),
    db.query.users.findFirst({ where: eq(users.id, userId) }),
  ]);
  if (!idea || !idea.selected || idea.hidden) return no("That idea isn't one of today's teams.");
  if (!person) return no("No such person.");

  await db
    .insert(ideaMembers)
    .values({ eventId, userId, ideaId })
    .onConflictDoUpdate({ target: [ideaMembers.eventId, ideaMembers.userId], set: { ideaId, joinedAt: new Date() } });
  return ok;
}

function wholeNumber(v: unknown, min: number, max: number): number | null {
  const n = Number(String(v ?? "").trim());
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** Votes each, how many go through, and the most people on a team (empty: no limit). */
export async function updateIdeaSettings(
  eventId: string,
  input: { votesEach: unknown; picks: unknown; teamCap: unknown },
): Promise<Result> {
  if (!isUuid(eventId)) return no("No such Sunday.");
  const votesEach = wholeNumber(input.votesEach, 1, 20);
  const picks = wholeNumber(input.picks, 1, 30);
  const capText = String(input.teamCap ?? "").trim();
  const teamCap = capText === "" ? null : wholeNumber(capText, 1, 50);
  if (votesEach === null || picks === null || (capText !== "" && teamCap === null)) {
    return no("Votes, picks and team size are whole numbers.");
  }
  const event = await eventOf(eventId);
  await db.update(events).set({ ideaVotesEach: votesEach, ideaPicks: picks, teamCap }).where(eq(events.id, eventId));
  // Once the vote is closed the picks are the top `picks`: a new number is a new cut.
  if (event && event.ideaPicks !== picks && (event.ideaPhase === "LOCKED" || event.ideaPhase === "TEAMS")) {
    await pickTopIdeas(eventId);
  }
  return ok;
}

/**
 * People who took part in the round (posted, voted) but aren't at a team
 * yet: the list a host reads out before the build starts.
 */
export async function listUnseated(eventId: string): Promise<Array<{ id: string; name: string; username: string | null }>> {
  const [authors, voters, seated] = await Promise.all([
    db.select({ id: ideas.authorId }).from(ideas).where(and(eq(ideas.eventId, eventId), eq(ideas.hidden, false))),
    db
      .select({ id: ideaVotes.userId })
      .from(ideaVotes)
      .innerJoin(ideas, eq(ideaVotes.ideaId, ideas.id))
      .where(eq(ideas.eventId, eventId)),
    db.select({ id: ideaMembers.userId }).from(ideaMembers).where(eq(ideaMembers.eventId, eventId)),
  ]);
  const taken = new Set(seated.map((s) => s.id));
  const ids = [...new Set([...authors, ...voters].map((r) => r.id))].filter((id) => !taken.has(id));
  if (ids.length === 0) return [];
  const people = await db
    .select({ id: users.id, name: users.name, username: users.username })
    .from(users)
    .where(inArray(users.id, ids));
  return people.sort((a, b) => a.name.localeCompare(b.name, "tr"));
}
