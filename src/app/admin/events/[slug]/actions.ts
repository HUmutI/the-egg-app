"use server";

import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { events } from "@/db/schema";
import { isAdmin } from "@/lib/admin";
import { changeIdeaTimer, clearIdeaTimer, clockKind } from "@/lib/idea-timer";
import {
  assignMember,
  pickTopIdeas,
  removeIdea,
  setIdeaHidden,
  setIdeaPhase,
  setIdeaSelected,
  updateIdeaSettings,
  type IdeaPhase,
} from "@/lib/ideas";

/** What a saved form says back: nothing yet, saved, or why not. */
export type Notice = { ok: true } | { ok: false; error: string } | null;

async function requireAdmin() {
  const { userId } = await auth.protect();
  if (!isAdmin(userId)) throw new Error("Admin only");
  return userId;
}

function revalidateAll() {
  revalidatePath("/admin");
  revalidatePath("/admin/events/[slug]", "page");
  revalidatePath("/");
  revalidatePath("/me");
  revalidatePath("/projects");
  revalidatePath("/projects/new");
  revalidatePath("/events/[slug]", "page");
}

const text = (formData: FormData, name: string, max: number) =>
  String(formData.get(name) ?? "")
    .trim()
    .slice(0, max);

/** An http(s) link, nothing, or `false` for something that isn't a link. */
function link(formData: FormData, name: string): string | null | false {
  const s = text(formData, name, 300);
  if (!s) return null;
  const url = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(url);
    return u.protocol.startsWith("http") && u.hostname.includes(".") ? url : false;
  } catch {
    return false;
  }
}

/**
 * Everything about a Sunday that's read on the site: its words, when and
 * where, the Luma page its Apply buttons go to, and the theme block. The
 * phases have their own buttons, so a stale tab can't roll one back.
 */
export async function saveEvent(_prev: Notice, formData: FormData): Promise<Notice> {
  await requireAdmin();

  const eventId = text(formData, "eventId", 40);
  const title = text(formData, "title", 80);
  const date = text(formData, "date", 10); // yyyy-mm-dd, Istanbul
  const doors = text(formData, "doors", 5) || "10:30";
  const close = text(formData, "close", 5) || "18:30";
  const capacityText = text(formData, "capacity", 6);

  if (!eventId || !title) return { ok: false, error: "A Sunday needs a title." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(doors) || !/^\d{2}:\d{2}$/.test(close)) {
    return { ok: false, error: "The date and the two times are needed." };
  }
  // Istanbul is UTC+3 all year.
  const startsAt = new Date(`${date}T${doors}:00+03:00`);
  const endsAt = new Date(`${date}T${close}:00+03:00`);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { ok: false, error: "That date doesn't exist." };
  }
  if (endsAt <= startsAt) return { ok: false, error: "Lights out has to come after doors." };

  const capacity = capacityText === "" ? null : Number(capacityText);
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1)) {
    return { ok: false, error: "Capacity is a whole number, or empty." };
  }

  const applyUrl = link(formData, "applyUrl");
  const sponsorUrl = link(formData, "sponsorUrl");
  if (applyUrl === false) return { ok: false, error: "The Luma link doesn't look like a link." };
  if (sponsorUrl === false) return { ok: false, error: "The sponsor's link doesn't look like a link." };

  const themeName = text(formData, "themeName", 60) || null;
  const sponsorName = text(formData, "sponsorName", 60) || null;
  if (sponsorName && !sponsorUrl) return { ok: false, error: "A sponsor needs a link." };

  const saved = await db
    .update(events)
    .set({
      title,
      tagline: text(formData, "tagline", 120) || null,
      description: text(formData, "description", 1000) || null,
      location: text(formData, "location", 120) || null,
      startsAt,
      endsAt,
      capacity,
      applyUrl,
      themeName,
      themeBlurb: text(formData, "themeBlurb", 240) || null,
      sponsorName,
      sponsorUrl,
    })
    .where(eq(events.id, eventId))
    .returning({ id: events.id });
  if (saved.length === 0) return { ok: false, error: "That Sunday is gone." };

  revalidateAll();
  return { ok: true };
}

/** The idea round's one-click phase buttons. A new phase starts without a clock; ideas and likes stay. */
export async function setIdeaRoundPhase(formData: FormData) {
  await requireAdmin();
  const eventId = String(formData.get("eventId") ?? "");
  const result = await setIdeaPhase(eventId, String(formData.get("ideaPhase") ?? "") as IdeaPhase);
  if (result.ok) await clearIdeaTimer(eventId);
  revalidateAll();
}

/** A host clock (the idea round's, or the submissions one): start, add to, or stop. Touches nothing but the time. */
export async function setIdeaTimer(formData: FormData) {
  await requireAdmin();
  await changeIdeaTimer(
    String(formData.get("eventId") ?? ""),
    String(formData.get("timer") ?? ""),
    clockKind(formData.get("kind")),
  );
  revalidateAll();
}

export async function saveIdeaSettings(_prev: Notice, formData: FormData): Promise<Notice> {
  await requireAdmin();
  const result = await updateIdeaSettings(String(formData.get("eventId") ?? ""), {
    votesEach: formData.get("votesEach"),
    picks: formData.get("picks"),
    teamCap: formData.get("teamCap"),
  });
  revalidateAll();
  return result.ok ? { ok: true } : { ok: false, error: result.reason };
}

/** Throw the current picks away and take the top ideas by the votes as they stand. */
export async function repickIdeas(formData: FormData) {
  await requireAdmin();
  await pickTopIdeas(String(formData.get("eventId") ?? ""));
  revalidateAll();
}

export async function setIdeaThrough(formData: FormData) {
  await requireAdmin();
  await setIdeaSelected(String(formData.get("ideaId") ?? ""), formData.get("selected") === "1");
  revalidateAll();
}

export async function setIdeaHiddenAction(formData: FormData) {
  await requireAdmin();
  await setIdeaHidden(String(formData.get("ideaId") ?? ""), formData.get("hidden") === "1");
  revalidateAll();
}

export async function deleteIdeaAction(formData: FormData) {
  await requireAdmin();
  await removeIdea(String(formData.get("ideaId") ?? ""));
  revalidateAll();
}

/** Put a person at a team, or (no `ideaId`) take them off theirs. */
export async function seatPerson(formData: FormData) {
  await requireAdmin();
  const ideaId = String(formData.get("ideaId") ?? "");
  await assignMember(String(formData.get("eventId") ?? ""), String(formData.get("userId") ?? ""), ideaId || null);
  revalidateAll();
}
