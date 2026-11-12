import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";

export async function POST(req: NextRequest) {
  let evt;
  try {
    evt = await verifyWebhook(req);
  } catch (err) {
    console.error("Clerk webhook verification failed:", err);
    return new Response("Verification failed", { status: 400 });
  }

  if (evt.type === "user.created" || evt.type === "user.updated") {
    const { id, first_name, last_name, username, image_url } = evt.data;
    const realName = `${first_name ?? ""} ${last_name ?? ""}`.trim();

    // Never overwrite a name someone set in the app with a fallback.
    await db
      .insert(users)
      .values({ id, name: realName || username || "egg", username, avatarUrl: image_url })
      .onConflictDoUpdate({
        target: users.id,
        set: { ...(realName ? { name: realName } : {}), username, avatarUrl: image_url },
      });
  }

  if (evt.type === "user.deleted") {
    const { id } = evt.data;
    if (id) await db.delete(users).where(eq(users.id, id));
  }

  return new Response("OK", { status: 200 });
}
