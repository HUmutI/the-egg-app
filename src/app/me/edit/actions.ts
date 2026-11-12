"use server";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";

/** Only URLs our own Blob store issued; anything else is dropped. */
function blobUrl(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim();
  return /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(s) ? s : null;
}

/** An http(s) link or nothing; a bare "linkedin.com/in/x" gets https:// in front. */
function cleanUrl(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim().slice(0, 300);
  if (!s) return null;
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    return new URL(url).protocol.startsWith("http") ? url : null;
  } catch {
    return null;
  }
}

export async function updateProfile(formData: FormData) {
  const { userId } = await auth.protect();

  const user = await currentUser();
  if (!user) throw new Error("No user");

  // The name everyone sees on teams and cards. Written back to Clerk too, so
  // the next sign-in / webhook sync keeps it instead of reverting to an email handle.
  const clean = (v: FormDataEntryValue | null) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const firstName = clean(formData.get("firstName"));
  const lastName = clean(formData.get("lastName"));
  const fullName = `${firstName} ${lastName}`.trim();
  if (fullName && (firstName !== (user.firstName ?? "") || lastName !== (user.lastName ?? ""))) {
    try {
      const clerk = await clerkClient();
      await clerk.users.updateUser(userId, { firstName, lastName });
    } catch (err) {
      console.error("clerk name update failed", err);
    }
  }

  const bio = String(formData.get("bio") ?? "").trim().slice(0, 280) || null;
  const linkedinUrl = cleanUrl(formData.get("linkedinUrl"));
  // Uploaded straight from the browser (see BlobField), so a big phone photo
  // never hits the server-action body limit.
  const customAvatarUrl = blobUrl(formData.get("avatarUrl")) ?? undefined;

  await db
    .insert(users)
    .values({
      id: userId,
      name: fullName || `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.username || "egg",
      username: user.username,
      avatarUrl: user.imageUrl,
      bio,
      linkedinUrl,
      customAvatarUrl,
    })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        ...(fullName ? { name: fullName } : {}),
        bio,
        linkedinUrl,
        ...(customAvatarUrl ? { customAvatarUrl } : {}),
      },
    });

  redirect("/me");
}
