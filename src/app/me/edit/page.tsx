import Link from "next/link";
import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { BlobField } from "@/components/blob-field";
import { SiteHeader } from "@/components/site-header";
import { SubmitButton } from "@/components/submit-button";
import { updateProfile } from "./actions";

export default async function EditProfile() {
  const { userId } = await auth.protect();

  const [me, clerkUser] = await Promise.all([
    db.query.users.findFirst({ where: eq(users.id, userId) }),
    currentUser(),
  ]);
  const avatar = me?.customAvatarUrl ?? me?.avatarUrl;

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          edit
        </p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          Tune your egg.
        </h1>

        <form action={updateProfile} className="mt-10 flex flex-col gap-6">
          <BlobField
            name="avatarUrl"
            folder="avatars"
            label={avatar ? "replace profile picture" : "profile picture"}
            hint="square works best"
            current={avatar}
          />

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-mono text-xs uppercase tracking-wide text-ink-2">
              your name <span className="normal-case tracking-normal">(how teammates see you on projects)</span>
            </legend>
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
              <input
                name="firstName"
                required
                maxLength={60}
                autoComplete="given-name"
                defaultValue={clerkUser?.firstName ?? ""}
                placeholder="first name"
                aria-label="first name"
                className="field min-w-0"
              />
              <input
                name="lastName"
                required
                maxLength={60}
                autoComplete="family-name"
                defaultValue={clerkUser?.lastName ?? ""}
                placeholder="last name"
                aria-label="last name"
                className="field min-w-0"
              />
            </div>
          </fieldset>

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
              type="text"
              inputMode="url"
              autoComplete="url"
              defaultValue={me?.linkedinUrl ?? ""}
              placeholder="https://linkedin.com/in/…"
              className="field"
            />
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <SubmitButton className="btn" pending="saving…">
              save
            </SubmitButton>
            <Link href="/me" className="btn btn--ghost">
              cancel
            </Link>
          </div>
        </form>
      </main>
    </div>
  );
}
