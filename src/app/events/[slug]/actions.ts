"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { events, eventApplications, likes, projects, users } from "@/db/schema";

export async function applyToEvent(formData: FormData) {
  const { userId } = await auth.protect();

  const eventSlug = String(formData.get("eventSlug") ?? "");
  const event = await db.query.events.findFirst({
    where: eq(events.slug, eventSlug),
  });
  if (!event || !event.applicationsOpen) return;

  const user = await currentUser();
  if (!user) return;

  await db
    .insert(users)
    .values({
      id: userId,
      name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "egg",
      username: user.username,
      avatarUrl: user.imageUrl,
    })
    .onConflictDoNothing({ target: users.id });

  await db
    .insert(eventApplications)
    .values({
      eventId: event.id,
      userId,
      status: event.applicationMode === "OPEN" ? "APPROVED" : "PENDING",
    })
    .onConflictDoNothing({
      target: [eventApplications.eventId, eventApplications.userId],
    });

  revalidatePath(`/events/${eventSlug}`);
}

export async function toggleLike(formData: FormData) {
  const { userId } = await auth.protect();

  const projectSlug = String(formData.get("projectSlug") ?? "");
  const eventSlug = String(formData.get("eventSlug") ?? "");
  if (!projectSlug) return;

  const project = await db.query.projects.findFirst({
    where: eq(projects.slug, projectSlug),
  });
  if (!project) return;

  const existing = await db.query.likes.findFirst({
    where: and(eq(likes.projectId, project.id), eq(likes.userId, userId)),
  });

  if (existing) {
    await db
      .delete(likes)
      .where(and(eq(likes.projectId, project.id), eq(likes.userId, userId)));
  } else {
    await db.insert(likes).values({ projectId: project.id, userId });
  }

  revalidatePath(`/events/${eventSlug}`);
}
