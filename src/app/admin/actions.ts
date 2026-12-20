"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  applicationModeEnum,
  applicationStatusEnum,
  eventApplications,
  events,
  pitchPhaseEnum,
  projects,
} from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { clearIdeaTimer } from "@/lib/idea-timer";

type PitchPhase = (typeof pitchPhaseEnum.enumValues)[number];

async function requireAdmin() {
  const { userId } = await auth.protect();
  if (!isAdmin(userId)) throw new Error("Admin only");
  return userId;
}

function revalidateAll() {
  revalidatePath("/admin");
  revalidatePath("/admin/events/[slug]", "page");
  revalidatePath("/");
  revalidatePath("/projects");
  revalidatePath("/projects/new");
  revalidatePath("/events/[slug]", "page");
}

/**
 * Application settings only. The pitch phase has its own buttons; writing it
 * here too let a stale admin tab quietly roll a live phase back.
 */
export async function updateEvent(formData: FormData) {
  await requireAdmin();

  const eventId = String(formData.get("eventId") ?? "");
  const applicationsOpen = formData.get("applicationsOpen") === "on";
  const applicationMode = String(
    formData.get("applicationMode") ?? "",
  ) as (typeof applicationModeEnum.enumValues)[number];

  if (!eventId || !applicationModeEnum.enumValues.includes(applicationMode)) return;

  await db.update(events).set({ applicationsOpen, applicationMode }).where(eq(events.id, eventId));

  revalidateAll();
}

/** The one-click phase buttons on the admin page. */
export async function setPitchPhase(formData: FormData) {
  await requireAdmin();

  const eventId = String(formData.get("eventId") ?? "");
  const pitchPhase = String(formData.get("pitchPhase") ?? "") as PitchPhase;
  if (!eventId || !pitchPhaseEnum.enumValues.includes(pitchPhase)) return;

  await db.update(events).set({ pitchPhase }).where(eq(events.id, eventId));
  // The submissions clock belongs to the phase it was started in.
  await clearIdeaTimer(eventId, "submit");
  revalidateAll();
}

export async function createEvent(formData: FormData) {
  await requireAdmin();

  const number = Number(formData.get("number"));
  const title = String(formData.get("title") ?? "").trim() || `The Egg — #${String(number).padStart(3, "0")}`;
  const date = String(formData.get("date") ?? ""); // yyyy-mm-dd, Istanbul
  const location = String(formData.get("location") ?? "").trim() || null;
  const tagline = String(formData.get("tagline") ?? "").trim() || null;
  if (!Number.isInteger(number) || number < 1 || !date) throw new Error("Number and date are required");

  const slug = `the-egg-${String(number).padStart(3, "0")}`;
  const startsAt = new Date(`${date}T10:30:00+03:00`);
  const endsAt = new Date(`${date}T18:30:00+03:00`);

  await db
    .insert(events)
    .values({
      slug,
      number,
      title,
      tagline,
      location,
      startsAt,
      endsAt,
      applicationMode: "OPEN",
      applicationsOpen: false,
      pitchPhase: "NOT_STARTED",
    })
    .onConflictDoNothing({ target: events.slug });

  revalidateAll();
}

export async function setApplicationStatus(formData: FormData) {
  await requireAdmin();

  const eventId = String(formData.get("eventId") ?? "");
  const applicantId = String(formData.get("applicantId") ?? "");
  const status = String(
    formData.get("status") ?? "",
  ) as (typeof applicationStatusEnum.enumValues)[number];

  if (!eventId || !applicantId || !applicationStatusEnum.enumValues.includes(status)) return;

  await db
    .update(eventApplications)
    .set({ status })
    .where(
      and(
        eq(eventApplications.eventId, eventId),
        eq(eventApplications.userId, applicantId),
      ),
    );

  revalidateAll();
}

/** Admin override: hide a project from the feed and the pitch list, or bring it back. */
export async function setProjectStatus(formData: FormData) {
  await requireAdmin();

  const projectId = String(formData.get("projectId") ?? "");
  const status = formData.get("status") === "DELISTED" ? "DELISTED" : "APPROVED";
  if (!projectId) return;

  await db.update(projects).set({ status }).where(eq(projects.id, projectId));
  revalidateAll();
}
