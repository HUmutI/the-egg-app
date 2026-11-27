"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { addIdea, deleteIdea, joinIdea, leaveIdea, toggleIdeaVote, updateIdea } from "@/lib/ideas";
import { ensureUser } from "@/lib/users";

/** What an idea form gets back: the reason it didn't go through, and what was typed. */
export type IdeaFormState = {
  error: string;
  values: { title: string; pitch: string; needs: string };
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
    pitch: String(formData.get("pitch") ?? ""),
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
  return result.ok ? null : { error: result.reason, values };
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
