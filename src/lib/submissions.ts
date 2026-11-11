import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { events, likes, projectEvents, projects } from "@/db/schema";
import { getTeams, type TeamMember } from "@/lib/team";

export interface Submission {
  id: string;
  slug: string;
  title: string;
  preview: string;
  description: string | null;
  githubUrl: string | null;
  demoUrl: string | null;
  thumbnailUrl: string | null;
  teamPhotoUrl: string | null;
  demoVideoUrl: string | null;
  status: string;
  createdAt: Date;
  hearts: number;
  team: TeamMember[];
}

export type EventRow = typeof events.$inferSelect;

/**
 * Every Sunday with everything submitted to it, newest Sunday first, most
 * hearts first within it (then submission order). Pass `publicOnly` to drop
 * delisted projects for the public archive.
 */
export async function loadSubmissionsByEvent(
  opts: { publicOnly?: boolean } = {},
): Promise<Array<{ event: EventRow; submissions: Submission[] }>> {
  const allEvents = await db.select().from(events).orderBy(desc(events.startsAt));
  if (allEvents.length === 0) return [];

  const rows = await db
    .select({ eventId: projectEvents.eventId, project: projects })
    .from(projectEvents)
    .innerJoin(projects, eq(projectEvents.projectId, projects.id))
    .where(inArray(projectEvents.eventId, allEvents.map((e) => e.id)));

  const visible = opts.publicOnly ? rows.filter((r) => r.project.status === "APPROVED") : rows;
  const projectIds = visible.map((r) => r.project.id);
  const [teams, likeRows] = await Promise.all([
    getTeams(projectIds),
    projectIds.length > 0
      ? db.select({ projectId: likes.projectId }).from(likes).where(inArray(likes.projectId, projectIds))
      : Promise.resolve([]),
  ]);
  const hearts = new Map<string, number>();
  for (const l of likeRows) hearts.set(l.projectId, (hearts.get(l.projectId) ?? 0) + 1);

  return allEvents.map((event) => ({
    event,
    submissions: visible
      .filter((r) => r.eventId === event.id)
      .map(({ project: p }) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        preview: p.preview,
        description: p.description,
        githubUrl: p.githubUrl,
        demoUrl: p.demoUrl,
        thumbnailUrl: p.thumbnailUrl,
        teamPhotoUrl: p.teamPhotoUrl,
        demoVideoUrl: p.demoVideoUrl,
        status: p.status,
        createdAt: p.createdAt,
        hearts: hearts.get(p.id) ?? 0,
        team: teams.get(p.id) ?? [],
      }))
      .sort((a, b) => b.hearts - a.hearts || a.createdAt.getTime() - b.createdAt.getTime()),
  }));
}
