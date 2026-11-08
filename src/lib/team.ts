import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { projectParticipants, users } from "@/db/schema";

export interface TeamMember {
  id: string;
  name: string;
  username: string | null;
  avatar: string | null;
  role: "LEAD" | "BUILDER";
}

/** Members of each project, lead first. */
export async function getTeams(projectIds: string[]): Promise<Map<string, TeamMember[]>> {
  const teams = new Map<string, TeamMember[]>();
  if (projectIds.length === 0) return teams;

  const rows = await db
    .select({
      projectId: projectParticipants.projectId,
      role: projectParticipants.role,
      id: users.id,
      name: users.name,
      username: users.username,
      avatarUrl: users.avatarUrl,
      customAvatarUrl: users.customAvatarUrl,
    })
    .from(projectParticipants)
    .innerJoin(users, eq(projectParticipants.userId, users.id))
    .where(inArray(projectParticipants.projectId, projectIds));

  for (const r of rows) {
    const list = teams.get(r.projectId) ?? [];
    list.push({
      id: r.id,
      name: r.name,
      username: r.username,
      avatar: r.customAvatarUrl ?? r.avatarUrl ?? null,
      role: r.role,
    });
    teams.set(r.projectId, list);
  }
  for (const list of teams.values()) {
    list.sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name) : a.role === "LEAD" ? -1 : 1));
  }
  return teams;
}

export async function getTeam(projectId: string): Promise<TeamMember[]> {
  return (await getTeams([projectId])).get(projectId) ?? [];
}
