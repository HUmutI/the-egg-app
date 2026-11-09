import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { eventApplications, events, likes, projectEvents, projectParticipants, projects, users } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { eggStage, STAGES } from "@/components/egg-stages";

export interface RosterRow {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  joinedAt: Date;
  admin: boolean;
  sundays: number;
  stage: number;
  stageLabel: string;
  projects: Array<{ slug: string; title: string; role: "LEAD" | "BUILDER" }>;
  heartsGiven: number;
  heartsReceived: number;
  applications: Array<{ eventNumber: number; status: string }>;
}

/** Everyone with an account, with their egg stage and what they did — the admin's roster. */
export async function loadRoster(): Promise<{ rows: RosterRow[]; stageCounts: number[] }> {
  const now = Date.now();
  const [people, allEvents, parts, likeRows, apps] = await Promise.all([
    db.select().from(users).orderBy(asc(users.name)),
    db.select({ id: events.id, number: events.number, startsAt: events.startsAt }).from(events),
    db
      .select({
        userId: projectParticipants.userId,
        role: projectParticipants.role,
        projectId: projects.id,
        slug: projects.slug,
        title: projects.title,
        status: projects.status,
        eventId: projectEvents.eventId,
      })
      .from(projectParticipants)
      .innerJoin(projects, eq(projectParticipants.projectId, projects.id))
      .leftJoin(projectEvents, eq(projectEvents.projectId, projects.id)),
    db.select({ userId: likes.userId, projectId: likes.projectId }).from(likes),
    db
      .select({ userId: eventApplications.userId, status: eventApplications.status, eventId: eventApplications.eventId })
      .from(eventApplications),
  ]);

  const pastEventIds = allEvents.filter((e) => e.startsAt.getTime() <= now).map((e) => e.id);
  const eventNumber = new Map(allEvents.map((e) => [e.id, e.number]));

  const projectMembers = new Map<string, Set<string>>();
  for (const p of parts) {
    const set = projectMembers.get(p.projectId) ?? new Set<string>();
    set.add(p.userId);
    projectMembers.set(p.projectId, set);
  }

  const rows: RosterRow[] = people.map((u) => {
    const mine = parts.filter((p) => p.userId === u.id);
    const eventIds = new Set(mine.map((p) => p.eventId).filter((x): x is string => !!x));
    const admin = isAdmin(u.id);
    if (admin) for (const id of pastEventIds) eventIds.add(id);
    const sundays = eventIds.size;
    const stage = eggStage(sundays);

    const seen = new Set<string>();
    const myProjects = mine
      .filter((p) => (seen.has(p.projectId) ? false : (seen.add(p.projectId), true)))
      .map((p) => ({ slug: p.slug, title: p.title, role: p.role }));
    const myProjectIds = new Set(mine.map((p) => p.projectId));

    return {
      id: u.id,
      name: u.name,
      username: u.username,
      avatar: u.customAvatarUrl ?? u.avatarUrl ?? null,
      joinedAt: u.createdAt,
      admin,
      sundays,
      stage,
      stageLabel: STAGES[stage].label,
      projects: myProjects,
      heartsGiven: likeRows.filter((l) => l.userId === u.id).length,
      heartsReceived: likeRows.filter((l) => myProjectIds.has(l.projectId) && l.userId !== u.id).length,
      applications: apps
        .filter((a) => a.userId === u.id)
        .map((a) => ({ eventNumber: eventNumber.get(a.eventId) ?? 0, status: a.status })),
    };
  });

  rows.sort((a, b) => b.sundays - a.sundays || b.heartsReceived - a.heartsReceived || a.name.localeCompare(b.name, "tr"));

  const stageCounts = STAGES.map((_, i) => rows.filter((r) => r.stage === i).length);
  return { rows, stageCounts };
}
