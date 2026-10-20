"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { put } from "@vercel/blob";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { users } from "@/db/schema";

export async function updateProfile(formData: FormData) {
  const { userId } = await auth.protect();

  const user = await currentUser();
  if (!user) throw new Error("No user");

  const bio = String(formData.get("bio") ?? "").trim().slice(0, 280) || null;
  const linkedinUrl = String(formData.get("linkedinUrl") ?? "").trim() || null;

  let customAvatarUrl: string | undefined;
  const avatar = formData.get("avatar");
  if (avatar instanceof File && avatar.size > 0) {
    if (!avatar.type.startsWith("image/")) {
      throw new Error("Avatar must be an image");
    }
    if (avatar.size > 5 * 1024 * 1024) {
      throw new Error("Avatar must be under 5MB");
    }
    const ext = avatar.type.split("/")[1] ?? "png";
    const blob = await put(`avatars/${userId}-${Date.now()}.${ext}`, avatar, {
      access: "public",
      contentType: avatar.type,
      addRandomSuffix: true,
    });
    customAvatarUrl = blob.url;
  }

  await db
    .insert(users)
    .values({
      id: userId,
      name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "egg",
      username: user.username,
      avatarUrl: user.imageUrl,
      bio,
      linkedinUrl,
      customAvatarUrl,
    })
    .onConflictDoUpdate({
      target: users.id,
      set: {
        bio,
        linkedinUrl,
        ...(customAvatarUrl ? { customAvatarUrl } : {}),
      },
    });

  redirect("/me");
}
