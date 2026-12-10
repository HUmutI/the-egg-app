import type Anthropic from "@anthropic-ai/sdk";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, likes, projectEvents, projectParticipants, projects, projectUpdates, users } from "@/db/schema";
import { APPLY_URL } from "@/lib/apply";
import { getCurrentEvent } from "@/lib/events";
import { loadIdeaRound } from "@/lib/ideas";
import { themeOf } from "@/lib/themes";

/**
 * The agent's tools: read-only, public data only (approved projects, events,
 * ideas that aren't hidden). Each runs one fixed query; the model never
 * writes SQL and nothing here writes. Results go back as JSON data.
 */

const ISTANBUL = "Europe/Istanbul";
const day = (d: Date) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: ISTANBUL, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
const time = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: ISTANBUL, hour: "2-digit", minute: "2-digit" }).format(d);
const nnn = (n: number) => `#${String(n).padStart(3, "0")}`;
const clip = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").trim();
  return t.length > max ? `${t.slice(0, max)}…` : t;
};

const PITCH_PHASE: Record<string, string> = {
  NOT_STARTED: "not started (the Sunday hasn't reached submissions yet)",
  SUBMISSIONS_OPEN: "submissions open",
  VOTING: "voting with hearts is open",
  RESULTS: "over: results are in",
};

// Sorted by name and never rebuilt per request, so the tools part of the prompt caches.
export const TOOLS: Anthropic.Beta.BetaTool[] = [
  {
    name: "get_current_event",
    description:
      "Today's date, and the Sunday people should look at now (today's if one is on, else the next, else the latest): number, date and hours, place, theme and sponsor, whether applications are open and the Luma link to apply, the submissions/voting phase and the idea round phase. Call it for any question about dates, the next Sunday, applying or what's happening now.",
    input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
    strict: true,
  },
  {
    name: "get_project",
    description:
      "Full public details of one approved project by its slug from the catalog: description, its own links (GitHub, demo, blog), the team, tags, which Sunday, hearts and the latest build log entries.",
    input_schema: {
      type: "object",
      properties: { slug: { type: "string", description: "The project's slug, exactly as in the catalog." } },
      required: ["slug"],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    name: "list_events",
    description:
      "Every Sunday so far and coming: number, title, date, place, tagline, theme, sponsor and how many approved projects it has. Call it for any question about a past Sunday.",
    input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
    strict: true,
  },
  {
    name: "list_ideas",
    description:
      "The morning idea round of the current Sunday: its phase and the ideas up (title, pitch, notes, the owner's name). A pitch is three labelled lines: what they'd build, why, and what they'd show at the demo today. Once voting has closed the likes come too, most liked first; while it's open they stay hidden. Teams form in the room after the owners pitch, not in the app.",
    input_schema: { type: "object", properties: {}, required: [], additionalProperties: false },
    strict: true,
  },
];

async function getCurrentEventTool() {
  const event = await getCurrentEvent();
  const now = new Date();
  if (!event) return { today: day(now), event: null };
  const theme = themeOf(event);
  return {
    today: day(now),
    event: {
      number: nnn(event.number),
      title: event.title,
      tagline: event.tagline,
      date: day(event.startsAt),
      hours: `${time(event.startsAt)}–${event.endsAt ? time(event.endsAt) : "18:30"}`,
      isPast: event.startsAt.getTime() + 24 * 60 * 60 * 1000 < now.getTime(),
      place: event.location ?? "Ankara (venue to be announced)",
      theme: theme ? { name: theme.name, blurb: theme.blurb, sponsor: theme.sponsor?.name ?? null } : null,
      applicationsOpen: event.applicationsOpen,
      applyUrl: event.applyUrl ?? APPLY_URL,
      submissions: PITCH_PHASE[event.pitchPhase] ?? event.pitchPhase,
      ideaRound: event.ideaPhase,
      page: `https://app.the-egg.club/events/${event.slug}`,
    },
  };
}

async function listEventsTool() {
  const rows = await db.select().from(events).orderBy(asc(events.startsAt));
  const counts = await db
    .select({ eventId: projectEvents.eventId, n: sql<number>`count(*)::int` })
    .from(projectEvents)
    .innerJoin(projects, eq(projectEvents.projectId, projects.id))
    .where(eq(projects.status, "APPROVED"))
    .groupBy(projectEvents.eventId);
  const n = new Map(counts.map((c) => [c.eventId, c.n]));
  return rows.map((e) => {
    const theme = themeOf(e);
    return {
      number: nnn(e.number),
      title: e.title,
      date: day(e.startsAt),
      place: e.location,
      tagline: e.tagline,
      theme: theme?.name ?? null,
      sponsor: theme?.sponsor?.name ?? null,
      projects: n.get(e.id) ?? 0,
      page: `https://app.the-egg.club/events/${e.slug}`,
    };
  });
}

async function getProjectTool(slug: string) {
  const p = await db.query.projects.findFirst({ where: and(eq(projects.slug, slug), eq(projects.status, "APPROVED")) });
  if (!p) return { error: "No approved project with that slug. Use a slug from the catalog." };

  const [team, sundays, [hearts], updates] = await Promise.all([
    db
      .select({ name: users.name, role: projectParticipants.role })
      .from(projectParticipants)
      .innerJoin(users, eq(projectParticipants.userId, users.id))
      .where(eq(projectParticipants.projectId, p.id)),
    db
      .select({ number: events.number })
      .from(projectEvents)
      .innerJoin(events, eq(projectEvents.eventId, events.id))
      .where(eq(projectEvents.projectId, p.id)),
    db.select({ n: sql<number>`count(*)::int` }).from(likes).where(eq(likes.projectId, p.id)),
    db
      .select({ body: projectUpdates.body, at: projectUpdates.createdAt })
      .from(projectUpdates)
      .where(eq(projectUpdates.projectId, p.id))
      .orderBy(desc(projectUpdates.createdAt))
      .limit(3),
  ]);

  const http = (u: string | null) => (u && /^https?:\/\//i.test(u) ? u : null);
  return {
    title: p.title,
    page: `https://app.the-egg.club/projects/${p.slug}`,
    oneLiner: p.preview,
    description: clip(p.description, 2000),
    sundays: sundays.map((s) => nnn(s.number)),
    team: team.map((t) => (t.role === "LEAD" ? `${t.name} (lead)` : t.name)),
    hearts: hearts?.n ?? 0,
    links: { github: http(p.githubUrl), demo: http(p.demoUrl), blog: http(p.blogUrl) },
    hasDemoVideo: !!p.demoVideoUrl,
    buildLog: updates.map((u) => ({ date: day(u.at), entry: clip(u.body, 400) })),
  };
}

async function listIdeasTool() {
  const event = await getCurrentEvent();
  if (!event) return { error: "No Sunday found." };
  const base = { sunday: nnn(event.number), phase: event.ideaPhase, page: `https://app.the-egg.club/events/${event.slug}?tab=ideas` };
  if (event.ideaPhase === "NOT_STARTED") return { ...base, note: "The idea round hasn't started; it opens when the doors do.", ideas: [] };

  const round = await loadIdeaRound(event, null);
  // Likes show once voting has closed, most liked first; while it's open nobody sees them, the
  // agent included, so nobody likes what's already winning. Teams form in the room, not here.
  const likesShown = event.ideaPhase === "TEAMS" || event.ideaPhase === "LOCKED";
  const ideas = likesShown ? round.ideas.slice().sort((a, b) => b.votes - a.votes) : round.ideas;
  return {
    ...base,
    likesEach: event.ideaVotesEach,
    note:
      event.ideaPhase === "COLLECTING"
        ? "Ideas are being collected; anyone signed in can add a row on the ideas tab."
        : event.ideaPhase === "VOTING"
          ? `Voting is open: ${event.ideaVotesEach} likes each, never your own, on the ideas tab. The counts stay hidden until it closes.`
          : "Voting is closed; the owners of the most liked ideas pitch and teams form in the room.",
    ideas: ideas.map((i) => ({
      title: i.title,
      pitch: i.pitch,
      notes: i.needs,
      owner: i.author.name,
      ...(likesShown ? { likes: i.votes } : {}),
    })),
  };
}

/** Run one tool call; anything unexpected comes back as an error result, not a throw. */
export async function runTool(name: string, input: unknown): Promise<{ content: string; isError: boolean }> {
  try {
    let out: unknown;
    if (name === "get_current_event") out = await getCurrentEventTool();
    else if (name === "list_events") out = await listEventsTool();
    else if (name === "list_ideas") out = await listIdeasTool();
    else if (name === "get_project") {
      const slug = (input as { slug?: unknown } | null)?.slug;
      if (typeof slug !== "string" || slug.length > 120) return { content: "slug must be a string from the catalog", isError: true };
      out = await getProjectTool(slug);
    } else return { content: `unknown tool ${name}`, isError: true };
    return { content: JSON.stringify(out), isError: false };
  } catch {
    return { content: "That lookup failed. Answer from what you have, or say you couldn't check.", isError: true };
  }
}
