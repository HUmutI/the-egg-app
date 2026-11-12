import { auth, currentUser } from "@clerk/nextjs/server";
import { db } from "@/db";
import { users } from "@/db/schema";

/**
 * Mirror the signed-in Clerk user into `users`. The Clerk webhook does this
 * too, but it is one dashboard misconfiguration away from silently missing
 * people, and team pickers need everyone who has ever signed in to be here.
 * Cheap, idempotent, safe to call on every signed-in request.
 */
export async function ensureUser(): Promise<string | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  if (!user) return null;

  const realName = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  const name =
    realName ||
    user.username ||
    user.emailAddresses[0]?.emailAddress.split("@")[0] ||
    "egg";

  // The fallback only seeds a brand-new row; it never overwrites a name
  // someone already set in /me/edit.
  await db
    .insert(users)
    .values({ id: userId, name, username: user.username, avatarUrl: user.imageUrl })
    .onConflictDoUpdate({
      target: users.id,
      set: { ...(realName ? { name: realName } : {}), username: user.username, avatarUrl: user.imageUrl },
    });

  return userId;
}
