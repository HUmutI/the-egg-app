"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { addIdea, deleteIdea, joinIdea, leaveIdea, toggleIdeaVote, updateIdea } from "@/lib/ideas";
import type { PitchParts } from "@/lib/idea-pitch";
import { ensureUser } from "@/lib/users";

/**
 * What a row of the idea sheet gets back after a save: whether it went in,
 * why not if it didn't, and what was sent (the row keeps showing it either
 * way). `at` changes on every save so a new-idea row knows to clear itself.
 */
export type IdeaFormState = {
  ok: boolean;
  error: string | null;
  values: { title: string; needs: string } & PitchParts;
  at: number;
} | null;

/** Signed in, and mirrored into `users` (the idea tables point at it). */
async function builder() {
  const { userId } = await auth.protect();
  await ensureUser();
  return userId;
}

function done() {
  revalidatePath("/events/[slug]", "page");
}

function typed(formData: FormData) {
  return {
    title: String(formData.get("title") ?? ""),
    what: String(formData.get("what") ?? ""),
    why: String(formData.get("why") ?? ""),
    today: String(formData.get("today") ?? ""),
    needs: String(formData.get("needs") ?? ""),
  };
}

/** Put an idea up, or (with `ideaId`) change one of your own. */
export async function saveIdea(_prev: IdeaFormState, formData: FormData): Promise<IdeaFormState> {
  const userId = await builder();
  const values = typed(formData);
  const ideaId = String(formData.get("ideaId") ?? "");
  const result = ideaId
    ? await updateIdea(ideaId, userId, values)
    : await addIdea(String(formData.get("eventId") ?? ""), userId, values);
  done();
  return { ok: result.ok, error: result.ok ? null : result.reason, values, at: Date.now() };
}

// The buttons below only ever show when the move is allowed, so a refusal
// means the round moved on under the page: the refresh shows where it is now.

export async function takeDownIdea(formData: FormData) {
  const userId = await builder();
  await deleteIdea(String(formData.get("ideaId") ?? ""), userId);
  done();
}

export async function voteIdea(formData: FormData) {
  const userId = await builder();
  await toggleIdeaVote(String(formData.get("ideaId") ?? ""), userId);
  done();
}

export async function joinTeam(formData: FormData) {
  const userId = await builder();
  await joinIdea(String(formData.get("ideaId") ?? ""), userId);
  done();
}

export async function leaveTeam(formData: FormData) {
  const userId = await builder();
  await leaveIdea(String(formData.get("eventId") ?? ""), userId);
  done();
}
