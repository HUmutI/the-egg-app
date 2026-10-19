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
} from "@/db/schema";
import { isAdmin } from "@/lib/admin";

export async function updateEvent(formData: FormData) {
  const { userId } = await auth.protect();
  if (!isAdmin(userId)) throw new Error("Admin only");

  const eventId = String(formData.get("eventId") ?? "");
  const applicationsOpen = formData.get("applicationsOpen") === "on";
  const applicationMode = String(
    formData.get("applicationMode") ?? "",
  ) as (typeof applicationModeEnum.enumValues)[number];
  const pitchPhase = String(
    formData.get("pitchPhase") ?? "",
  ) as (typeof pitchPhaseEnum.enumValues)[number];

  if (!eventId) return;

  await db
    .update(events)
    .set({ applicationsOpen, applicationMode, pitchPhase })
    .where(eq(events.id, eventId));

  revalidatePath("/admin");
  revalidatePath("/events/[slug]", "page");
}

export async function setApplicationStatus(formData: FormData) {
  const { userId } = await auth.protect();
  if (!isAdmin(userId)) throw new Error("Admin only");

  const eventId = String(formData.get("eventId") ?? "");
  const applicantId = String(formData.get("applicantId") ?? "");
  const status = String(
    formData.get("status") ?? "",
  ) as (typeof applicationStatusEnum.enumValues)[number];

  if (!eventId || !applicantId) return;

  await db
    .update(eventApplications)
    .set({ status })
    .where(
      and(
        eq(eventApplications.eventId, eventId),
        eq(eventApplications.userId, applicantId),
      ),
    );

  revalidatePath("/admin");
  revalidatePath("/events/[slug]", "page");
}
