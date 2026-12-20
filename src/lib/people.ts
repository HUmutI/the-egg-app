import { clerkClient } from "@clerk/nextjs/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { foldName } from "@/lib/fold-name";

export interface Person {
  id: string;
  name: string;
  username: string | null;
}

/**
 * Everyone who has an account, for team pickers. Pulls the full user list
 * from Clerk (so nobody is missing because a webhook didn't fire) and
 * mirrors it into `users`, then returns the merged list sorted by name.
 * Falls back to the database alone if Clerk is unreachable.
 */
export async function listPeople(): Promise<Person[]> {
  try {
    const client = await clerkClient();
    const page = await client.users.getUserList({ limit: 500, orderBy: "-created_at" });
    const rows = page.data.map((u) => ({
      id: u.id,
      name:
        `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() ||
        u.username ||
        u.emailAddresses[0]?.emailAddress.split("@")[0] ||
        "egg",
      username: u.username,
      avatarUrl: u.imageUrl,
    }));
    if (rows.length > 0) {
      // Fill in anyone missing; existing rows keep their (possibly edited) data.
      await db.insert(users).values(rows).onConflictDoNothing({ target: users.id });
    }
  } catch (err) {
    console.error("Clerk user list failed, using database only:", err);
  }

  const all = await db
    .select({ id: users.id, name: users.name, username: users.username })
    .from(users)
    .orderBy(asc(users.name));
  // Sorted as read, so a name typed with look-alike letters sits where it looks like it should.
  return all.sort((a, b) => foldName(a.name).localeCompare(foldName(b.name), "tr"));
}
