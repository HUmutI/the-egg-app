import Image from "next/image";
import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { SiteHeader } from "@/components/site-header";
import { updateProfile } from "./actions";

export default async function EditProfile() {
  const { userId } = await auth.protect();

  const me = await db.query.users.findFirst({ where: eq(users.id, userId) });
  const avatar = me?.customAvatarUrl ?? me?.avatarUrl;

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          edit
        </p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          Tune your egg.
        </h1>

        <form action={updateProfile} className="mt-10 flex flex-col gap-6">
          <label className="flex flex-col gap-3">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              profile picture
            </span>
            <div className="flex items-center gap-4">
              {avatar && (
                <Image
                  src={avatar}
                  alt=""
                  width={64}
                  height={64}
                  className="h-16 w-16 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] border border-ink-3 object-cover"
                />
              )}
              <input
                name="avatar"
                type="file"
                accept="image/*"
                className="text-sm text-ink-2 file:mr-4 file:rounded-full file:border file:border-ink-3 file:bg-cream file:px-4 file:py-2 file:font-sans file:text-xs file:font-semibold file:text-ink"
              />
            </div>
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              bio
            </span>
            <textarea
              name="bio"
              rows={4}
              maxLength={280}
              defaultValue={me?.bio ?? ""}
              placeholder="What are you into? What are you building?"
              className="field"
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="font-mono text-xs uppercase tracking-wide text-ink-2">
              linkedin
            </span>
            <input
              name="linkedinUrl"
              type="url"
              defaultValue={me?.linkedinUrl ?? ""}
              placeholder="https://linkedin.com/in/…"
              className="field"
            />
          </label>

          <div className="mt-4 flex items-center gap-4">
            <button type="submit" className="btn">
              save
            </button>
            <Link href="/me" className="btn btn--ghost">
              cancel
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
