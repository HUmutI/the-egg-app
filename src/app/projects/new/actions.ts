"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { events, projectEvents, projectParticipants, projects, users } from "@/db/schema";
import { generateProjectThumbnail } from "@/lib/thumbnail";

function slugify(title: string) {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || "project"}-${suffix}`;
}

export async function createProject(formData: FormData) {
  const { userId } = await auth.protect();

  const event = await db.query.events.findFirst({
    where: eq(events.slug, "the-egg-001"),
  });
  if (!event || event.pitchPhase !== "SUBMISSIONS_OPEN") {
    throw new Error("Submissions aren't open yet — they open on the day, near the end of the event.");
  }

  const user = await currentUser();
  if (!user) throw new Error("No user");

  await db
    .insert(users)
    .values({
      id: userId,
      name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "egg",
      username: user.username,
      avatarUrl: user.imageUrl,
    })
    .onConflictDoNothing({ target: users.id });

  const title = String(formData.get("title") ?? "").trim();
  const preview = String(formData.get("preview") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const githubUrl = String(formData.get("githubUrl") ?? "").trim() || null;
  const demoUrl = String(formData.get("demoUrl") ?? "").trim() || null;

  if (!title || !preview) {
    throw new Error("Title and a short description are required");
  }

  const slug = slugify(title);

  const [project] = await db
    .insert(projects)
    .values({
      slug,
      title,
      preview,
      description: description || null,
      githubUrl,
      demoUrl,
      launchLeadId: userId,
      // The pitchPhase gate above is the moderation step — only open
      // during the submission window — so projects publish immediately.
      // The launch lead can self-delist from the project page if needed.
      status: "APPROVED",
    })
    .returning();

  await db.insert(projectParticipants).values({
    projectId: project.id,
    userId,
    role: "LEAD",
  });

  await db
    .insert(projectEvents)
    .values({ projectId: project.id, eventId: event.id });

  try {
    const { url, prompt } = await generateProjectThumbnail({
      title,
      preview,
      description,
    });
    await db
      .update(projects)
      .set({ thumbnailUrl: url, thumbnailPrompt: prompt })
      .where(eq(projects.id, project.id));
  } catch (err) {
    console.error("Thumbnail generation failed:", err);
  }

  redirect(`/projects/${slug}`);
}
