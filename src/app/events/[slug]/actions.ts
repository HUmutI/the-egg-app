"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { events, eventApplications, likes, projectEvents, projectParticipants, projects } from "@/db/schema";
import { ensureUser } from "@/lib/users";

export async function applyToEvent(formData: FormData) {
  const eventSlug = String(formData.get("eventSlug") ?? "");
  const event = await db.query.events.findFirst({
    where: eq(events.slug, eventSlug),
  });
  if (!event || !event.applicationsOpen) return;

  const userId = await ensureUser();
  if (!userId) return;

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

/**
 * One heart per person per project, only while the event is in VOTING, and
 * never for your own team. Clicking again takes the heart back.
 */
export async function toggleLike(formData: FormData) {
  const { userId } = await auth.protect();

  const projectSlug = String(formData.get("projectSlug") ?? "");
  const eventSlug = String(formData.get("eventSlug") ?? "");
  if (!projectSlug || !eventSlug) return;

  const [project, event] = await Promise.all([
    db.query.projects.findFirst({ where: eq(projects.slug, projectSlug) }),
    db.query.events.findFirst({ where: eq(events.slug, eventSlug) }),
  ]);
  if (!project || !event || project.status !== "APPROVED") return;
  if (event.pitchPhase !== "VOTING") throw new Error("Voting isn't open right now.");

  const [attached, member] = await Promise.all([
    db.query.projectEvents.findFirst({
      where: and(eq(projectEvents.projectId, project.id), eq(projectEvents.eventId, event.id)),
    }),
    db.query.projectParticipants.findFirst({
      where: and(eq(projectParticipants.projectId, project.id), eq(projectParticipants.userId, userId)),
    }),
  ]);
  if (!attached) return;
  if (member) throw new Error("Nice try — you can't heart your own project.");

  await ensureUser();

  const existing = await db.query.likes.findFirst({
    where: and(eq(likes.projectId, project.id), eq(likes.userId, userId)),
  });

  if (existing) {
    await db
      .delete(likes)
      .where(and(eq(likes.projectId, project.id), eq(likes.userId, userId)));
  } else {
    // A double tap that races past the button lock lands here twice; the
    // primary key keeps it to one heart either way.
    await db.insert(likes).values({ projectId: project.id, userId }).onConflictDoNothing();
  }

  revalidatePath(`/events/${eventSlug}`);
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectSlug}`);
}
