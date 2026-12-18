# the-egg-app

The product side of [the-egg.club](https://the-egg.club) — live at
[app.the-egg.club](https://app.the-egg.club). This is where egg-club
builders pitch ideas and form teams in the morning, submit projects, log
the build, and vote on demo day.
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

The idea round and the editable event details came with a one-off script
instead (`scripts/idea-round.sql`): additive, safe to run twice, and it has
to run before the code that reads the new columns is deployed.

```bash
npm run db:idea-round
```

## The idea round

The morning of a Sunday, which used to run in a shared doc and a sheet:
everyone puts ideas up, the room votes, the top few become the day's teams
and people sit down at one. It lives on the event page's **ideas** tab and
is stepped by hand from the admin page, like the pitch phase:

| phase (`events.ideaPhase`) | what the room can do |
| --- | --- |
| `NOT_STARTED` | read; nothing is open |
| `COLLECTING` | put up to three ideas up, change or take down their own |
| `VOTING` | `ideaVotesEach` votes each (default 3), one per idea, never their own; counts stay hidden |
| `TEAMS` | the top `ideaPicks` (default 6) are through, with their votes; join one team, move, leave |
| `LOCKED` | teams are final; only an admin can move people |

Opening `TEAMS` for the first time picks the top ideas by votes (a draw goes
to the idea that went up first; the admin page flags a draw at the cut) and
seats each owner at their own. After that the picks stay as the hosts left
them: put one through or take one out by hand, or re-pick from the votes.
`events.teamCap` limits a team's size (empty: no limit). From the first idea
until submissions open, a bare `/events/<slug>` link lands on the ideas tab,
and the tab re-reads itself every 15 s while the round is moving. A team
carries into `/projects/new`: its name and its members are filled in.

The rules are in `src/lib/ideas.ts` (every function takes the user id, so
they can be run without a session); the tables are `ideas`, `idea_votes` and
`idea_members` (one row per person per Sunday, which is what makes it one
team each).

## Demo videos (Google Drive)

A project's demo video goes to the club's Google Drive, not to Vercel Blob (the Hobby plan's 1 GB fills in a Sunday or
two). The team adds it from the project's page after submitting ("edit"), so a slow upload never holds a submission.
The browser sends the file through `/api/video` in 4 MB chunks and a dropped connection resumes; the video plays in
Drive's own player. Limit: 300 MB (`src/lib/video.ts`).

Setup, once: follow the steps at the top of `scripts/drive-setup.ts`, run `npm run drive:setup`, and put the four
`GOOGLE_DRIVE_*` variables it prints on Vercel. Until they are set, videos keep going to Blob as before. Videos from
earlier Sundays stay on Blob and keep playing.

## Admin

`/admin` lets an admin flip an event's `applicationsOpen` /
`applicationMode` / `pitchPhase` / `ideaPhase`, and approve/reject pending
event applications. Each Sunday has its own page, `/admin/events/<slug>`:
its details (title, tagline, description, date and hours, location,
capacity), the Luma page its Apply buttons go to (`events.applyUrl`, also
sent to the-egg.club in `/api/next-event`; empty falls back to
`src/lib/apply.ts`), its theme and sponsor (empty falls back to
`src/lib/themes.ts`), the idea round (phase, votes each, ideas through, team
size, the ranked list with hide / put through / take out) and the teams
(seat or unseat anyone, and who took part but has no team yet). Gated by the `ADMIN_USER_IDS` env var — a comma-separated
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
