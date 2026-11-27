import { and, countDistinct, desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import {
  eventApplications,
  events,
  likes,
  projectEvents,
  projectParticipants,
  projectTags,
  projectUpdates,
  projects,
  tags,
  users,
} from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { getCurrentEvent } from "@/lib/events";

export type ActivityKind = "shipped" | "joined" | "update" | "heart" | "hearted" | "applied";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  at: Date;
  title: string;
  body?: string | null;
  href: string;
}

export interface ProfileProject {
  id: string;
  slug: string;
  title: string;
  preview: string;
  thumbnailUrl: string | null;
  status: string;
  role: "led" | "joined";
  likes: number;
  createdAt: Date;
}

export interface ProfileData {
  me: {
    name: string;
    username: string | null;
    bio: string | null;
    linkedinUrl: string | null;
    avatar: string | null;
    createdAt: Date | null;
  };
  projects: ProfileProject[];
  applications: Array<{
    status: string;
    appliedAt: Date;
    event: { slug: string; title: string; number: number; startsAt: Date };
  }>;
  sundays: Array<{ slug: string; title: string; number: number; startsAt: Date }>;
  hackCount: number;
  streak: number;
  stats: {
    led: number;
    joined: number;
    heartsReceived: number;
    heartsGiven: number;
    updates: number;
  };
  tags: Array<{ name: string; kind: string; count: number }>;
  activity: ActivityItem[];
  rank: { outshipped: number; total: number } | null;
  nextEvent: {
    slug: string;
    title: string;
    number: number;
    startsAt: Date;
    location: string | null;
    applicationsOpen: boolean;
    applyUrl: string | null;
    pitchPhase: string;
    myStatus: string | null;
    shipped: boolean;
  } | null;
}

export async function loadProfile(userId: string): Promise<ProfileData> {
  const [me, led, contributed, applications, nextEvent, allEvents] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    db
      .select()
      .from(projects)
      .where(eq(projects.launchLeadId, userId))
      .orderBy(desc(projects.createdAt)),
    db
      .select({ project: projects })
      .from(projectParticipants)
      .innerJoin(projects, eq(projectParticipants.projectId, projects.id))
      .where(and(eq(projectParticipants.userId, userId), ne(projects.launchLeadId, userId))),
    db
      .select({ application: eventApplications, event: events })
      .from(eventApplications)
      .innerJoin(events, eq(eventApplications.eventId, events.id))
      .where(eq(eventApplications.userId, userId))
      .orderBy(desc(events.startsAt)),
    getCurrentEvent(),
    db
      .select({ id: events.id, slug: events.slug, title: events.title, number: events.number, startsAt: events.startsAt })
      .from(events)
      .orderBy(desc(events.number)),
  ]);

  const myProjectsRaw = [
    ...led.map((p) => ({ ...p, role: "led" as const })),
    ...contributed.map((r) => ({ ...r.project, role: "joined" as const })),
  ];
  const myProjectIds = myProjectsRaw.map((p) => p.id);
  const hasProjects = myProjectIds.length > 0;

  const [eventLinks, likesReceived, likesGiven, myUpdates, tagRows, rankRows] = await Promise.all([
    hasProjects
      ? db
          .select({ projectId: projectEvents.projectId, eventId: projectEvents.eventId })
          .from(projectEvents)
          .where(inArray(projectEvents.projectId, myProjectIds))
      : Promise.resolve([]),
    hasProjects
      ? db
          .select({ projectId: likes.projectId, userId: likes.userId, createdAt: likes.createdAt, name: users.name })
          .from(likes)
          .innerJoin(users, eq(likes.userId, users.id))
          .where(inArray(likes.projectId, myProjectIds))
          .orderBy(desc(likes.createdAt))
      : Promise.resolve([]),
    db
      .select({ createdAt: likes.createdAt, slug: projects.slug, title: projects.title })
      .from(likes)
      .innerJoin(projects, eq(likes.projectId, projects.id))
      .where(eq(likes.userId, userId))
      .orderBy(desc(likes.createdAt)),
    db
      .select({ id: projectUpdates.id, body: projectUpdates.body, createdAt: projectUpdates.createdAt, slug: projects.slug, title: projects.title })
      .from(projectUpdates)
      .innerJoin(projects, eq(projectUpdates.projectId, projects.id))
      .where(eq(projectUpdates.authorId, userId))
      .orderBy(desc(projectUpdates.createdAt)),
    hasProjects
      ? db
          .select({ name: tags.name, kind: tags.kind })
          .from(projectTags)
          .innerJoin(tags, eq(projectTags.tagId, tags.id))
          .where(inArray(projectTags.projectId, myProjectIds))
      : Promise.resolve([]),
    db
      .select({ userId: projectParticipants.userId, n: countDistinct(projectEvents.eventId) })
      .from(projectParticipants)
      .innerJoin(projectEvents, eq(projectParticipants.projectId, projectEvents.projectId))
      .groupBy(projectParticipants.userId),
  ]);

  const likeCountByProject = new Map<string, number>();
  for (const l of likesReceived) {
    likeCountByProject.set(l.projectId, (likeCountByProject.get(l.projectId) ?? 0) + 1);
  }
  const projectById = new Map(myProjectsRaw.map((p) => [p.id, p]));

  const myProjects: ProfileProject[] = myProjectsRaw
    .map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      preview: p.preview,
      thumbnailUrl: p.thumbnailUrl,
      status: p.status,
      role: p.role,
      likes: likeCountByProject.get(p.id) ?? 0,
      createdAt: p.createdAt,
    }))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const eventById = new Map(allEvents.map((e) => [e.id, e]));
  const shippedEventIds = new Set(eventLinks.map((e) => e.eventId));
  // Organizers host every Sunday that has happened; that counts as being
  // there, so the egg grows for them too.
  if (isAdmin(userId)) {
    for (const e of allEvents) {
      if (e.startsAt.getTime() <= Date.now()) shippedEventIds.add(e.id);
    }
  }
  const sundays = allEvents
    .filter((e) => shippedEventIds.has(e.id))
    .map(({ slug, title, number, startsAt }) => ({ slug, title, number, startsAt }));
  const hackCount = sundays.length;

  const now = Date.now();
  const pastEvents = allEvents.filter((e) => e.startsAt.getTime() <= now);
  let streak = 0;
  for (const e of pastEvents) {
    if (shippedEventIds.has(e.id)) streak += 1;
    else break;
  }

  const tagCounts = new Map<string, { name: string; kind: string; count: number }>();
  for (const t of tagRows) {
    const cur = tagCounts.get(t.name) ?? { name: t.name, kind: t.kind, count: 0 };
    cur.count += 1;
    tagCounts.set(t.name, cur);
  }
  const topTags = [...tagCounts.values()].sort((a, b) => b.count - a.count).slice(0, 6);

  const total = rankRows.length;
  const outshipped = rankRows.filter((r) => r.userId !== userId && r.n < hackCount).length;
  const rank = hackCount > 0 && total > 1 ? { outshipped, total } : null;

  const activity: ActivityItem[] = [];
  for (const p of myProjectsRaw) {
    const ev = eventLinks.find((l) => l.projectId === p.id);
    const evName = ev ? eventById.get(ev.eventId)?.title : null;
    activity.push({
      id: `p-${p.id}`,
      kind: p.role === "led" ? "shipped" : "joined",
      at: p.createdAt,
      title: p.role === "led" ? `Submitted ${p.title}` : `Joined ${p.title}`,
      body: evName ? `at ${evName}` : null,
      href: `/projects/${p.slug}`,
    });
  }
  for (const u of myUpdates) {
    activity.push({
      id: `u-${u.id}`,
      kind: "update",
      at: u.createdAt,
      title: `Logged on ${u.title}`,
      body: u.body,
      href: `/projects/${u.slug}`,
    });
  }
  for (const l of likesReceived) {
    const p = projectById.get(l.projectId);
    if (!p || l.userId === userId) continue;
    activity.push({
      id: `h-${l.projectId}-${l.userId}`,
      kind: "heart",
      at: l.createdAt,
      title: `${l.name} hearted ${p.title}`,
      href: `/projects/${p.slug}`,
    });
  }
  for (const l of likesGiven) {
    activity.push({
      id: `g-${l.slug}`,
      kind: "hearted",
      at: l.createdAt,
      title: `You hearted ${l.title}`,
      href: `/projects/${l.slug}`,
    });
  }
  for (const { application, event } of applications) {
    activity.push({
      id: `a-${event.id}`,
      kind: "applied",
      at: application.appliedAt,
      title: `Applied to ${event.title}`,
      body: application.status.toLowerCase(),
      href: `/events/${event.slug}`,
    });
  }
  activity.sort((a, b) => b.at.getTime() - a.at.getTime());

  const myNext = nextEvent
    ? applications.find((a) => a.event.id === nextEvent.id)?.application.status ?? null
    : null;

  return {
    me: {
      name: me?.name ?? "builder",
      username: me?.username ?? null,
      bio: me?.bio ?? null,
      linkedinUrl: me?.linkedinUrl ?? null,
      avatar: me?.customAvatarUrl ?? me?.avatarUrl ?? null,
      createdAt: me?.createdAt ?? null,
    },
    projects: myProjects,
    applications: applications.map(({ application, event }) => ({
      status: application.status,
      appliedAt: application.appliedAt,
      event: { slug: event.slug, title: event.title, number: event.number, startsAt: event.startsAt },
    })),
    sundays,
    hackCount,
    streak,
    stats: {
      led: led.length,
      joined: contributed.length,
      heartsReceived: likesReceived.filter((l) => l.userId !== userId).length,
      heartsGiven: likesGiven.length,
      updates: myUpdates.length,
    },
    tags: topTags,
    activity: activity.slice(0, 12),
    rank,
    nextEvent: nextEvent
      ? {
          slug: nextEvent.slug,
          title: nextEvent.title,
          number: nextEvent.number,
          startsAt: nextEvent.startsAt,
          location: nextEvent.location,
          applicationsOpen: nextEvent.applicationsOpen,
          applyUrl: nextEvent.applyUrl,
          pitchPhase: nextEvent.pitchPhase,
          myStatus: myNext,
          shipped: shippedEventIds.has(nextEvent.id),
        }
      : null,
  };
}
