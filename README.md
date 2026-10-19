# the-egg-app

The product side of [the-egg.club](https://the-egg.club) — live at
[app.the-egg.club](https://app.the-egg.club). This is where egg-club
builders submit projects, log the build, and vote on demo day.
`the-egg.club` is the marketing site (separate repo, `HUmutI/the-egg`);
this app is a separate Next.js deploy.

## Stack

- **Next.js 16** (App Router, Turbopack) + **React 19**
- **Clerk** — auth (`@clerk/nextjs` v7 / Core 3)
- **Neon Postgres** + **Drizzle ORM**
- **Vercel Blob** — stores AI-generated project thumbnails
- **Vercel AI Gateway** (`ai` SDK v7) — thumbnail prompt + image generation
- **GSAP** — entrance/scroll animations, carried over from the-egg.club's
  motion language (word-stagger headline reveals, card tilt-on-hover,
  scroll-triggered fades)
- Design tokens (palette, fonts, radii) are copy-pasted from
  `the-egg-club/src/styles/main.css` — keep them in sync by hand if the
  marketing site's palette changes.

## Local setup

```bash
npm install
vercel env pull .env.local --scope umuts-projects-631a4356   # pulls DATABASE_URL, Clerk keys, etc.
npm run dev
```

## Database

Schema lives in `src/db/schema.ts`. After changing it:

```bash
npm run db:push      # push schema changes directly (dev)
npm run db:generate  # generate a migration instead
npm run db:studio    # browse the DB
npm run db:seed      # seed "The Egg — #001"
```

## Admin

`/admin` lets an admin flip an event's `applicationsOpen` /
`applicationMode` / `pitchPhase`, and approve/reject pending event
applications. Gated by the `ADMIN_USER_IDS` env var — a comma-separated
list of Clerk user ids. A signed-in non-admin visiting `/admin` sees
their own id to copy in.

There's no project moderation queue — submissions publish immediately
(`status: APPROVED` on create). The launch lead can self-delist/relist
their own project from the project page as a safety valve.

## Known gaps / next steps

- **AI thumbnails need a card on file.** Vercel AI Gateway returns
  `customer_verification_required` until one is added:
  https://vercel.com/umuts-projects-631a4356/~/ai?modal=add-credit-card
  The pipeline (`src/lib/thumbnail.ts`) is otherwise code-complete and
  was confirmed reaching the Gateway correctly via OIDC.
- **Clerk is on a Development instance.** Shows a "Development mode"
  banner and the generic app title in Clerk's dashboard. Moving to a
  Production instance is a separate Clerk dashboard flow (domain DNS
  verification) — not required for the app to function, just for the
  polish.
- No `/me` profile page yet (Sundai has one: led/contributed projects,
  featured pins).
- No full project-moderation queue (see above) — intentional MVP
  simplification, not a bug.

## Deploy

Push to `main` — Vercel auto-deploys (`umuts-projects-631a4356/the-egg-app`,
domain `app.the-egg.club`). Always run `npm run build` locally first;
`vercel env pull` keeps `.env.local` current for that.
