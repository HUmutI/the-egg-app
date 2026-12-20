-- The idea round and the editable event details (see src/db/schema.ts).
-- Additive only, and safe to run twice: new columns on `events` (all nullable
-- or defaulted), one enum, three tables. Nothing existing is changed or read
-- differently, so the code that is live before this runs keeps working after.
--
--   npm run db:idea-round      (reads DATABASE_URL from .env.local)

DO $$ BEGIN
  CREATE TYPE "public"."idea_phase" AS ENUM('NOT_STARTED', 'COLLECTING', 'VOTING', 'TEAMS', 'LOCKED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "apply_url" text,
  ADD COLUMN IF NOT EXISTS "theme_name" text,
  ADD COLUMN IF NOT EXISTS "theme_blurb" text,
  ADD COLUMN IF NOT EXISTS "sponsor_name" text,
  ADD COLUMN IF NOT EXISTS "sponsor_url" text,
  ADD COLUMN IF NOT EXISTS "idea_phase" "idea_phase" DEFAULT 'NOT_STARTED' NOT NULL,
  ADD COLUMN IF NOT EXISTS "idea_votes_each" integer DEFAULT 3 NOT NULL,
  ADD COLUMN IF NOT EXISTS "idea_picks" integer DEFAULT 6 NOT NULL,
  ADD COLUMN IF NOT EXISTS "team_cap" integer;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ideas" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_id" uuid NOT NULL,
  "author_id" text NOT NULL,
  "title" text NOT NULL,
  "pitch" text NOT NULL,
  "needs" text,
  "selected" boolean DEFAULT false NOT NULL,
  "hidden" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "ideas_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action,
  CONSTRAINT "ideas_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "idea_votes" (
  "idea_id" uuid NOT NULL,
  "user_id" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "idea_votes_idea_id_user_id_pk" PRIMARY KEY("idea_id","user_id"),
  CONSTRAINT "idea_votes_idea_id_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."ideas"("id") ON DELETE cascade ON UPDATE no action,
  CONSTRAINT "idea_votes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "idea_members" (
  "event_id" uuid NOT NULL,
  "user_id" text NOT NULL,
  "idea_id" uuid NOT NULL,
  "joined_at" timestamp DEFAULT now() NOT NULL,
  CONSTRAINT "idea_members_event_id_user_id_pk" PRIMARY KEY("event_id","user_id"),
  CONSTRAINT "idea_members_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action,
  CONSTRAINT "idea_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action,
  CONSTRAINT "idea_members_idea_id_ideas_id_fk" FOREIGN KEY ("idea_id") REFERENCES "public"."ideas"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ideas_event_idx" ON "ideas" USING btree ("event_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idea_members_idea_idx" ON "idea_members" USING btree ("idea_id");
--> statement-breakpoint
-- The idea round's clock (lib/idea-timer.ts): when the phase that's on is meant to end.
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "idea_ends_at" timestamptz;
--> statement-breakpoint
-- The hosts' clock while projects are being submitted (lib/idea-timer.ts, kind "submit").
ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "submit_ends_at" timestamptz;
