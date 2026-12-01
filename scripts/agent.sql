-- The ask-the-egg agent's spend ledger (see src/lib/agent/budget.ts).
-- Additive only, and safe to run twice: one new table and two indexes.
-- Until it exists, /api/agent refuses every question (it can't count spend).
--
--   npm run db:agent      (reads DATABASE_URL from .env.local)

CREATE TABLE IF NOT EXISTS "ai_spend" (
  "id" bigserial PRIMARY KEY,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "route" text NOT NULL,
  "model" text NOT NULL,
  "input_tokens" integer DEFAULT 0 NOT NULL,
  "output_tokens" integer DEFAULT 0 NOT NULL,
  "cache_read_tokens" integer DEFAULT 0 NOT NULL,
  "cache_write_tokens" integer DEFAULT 0 NOT NULL,
  "usd" numeric(12, 6) DEFAULT 0 NOT NULL,
  "user_id" text,
  "ip_hash" text
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_spend_created_idx" ON "ai_spend" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_spend_ip_idx" ON "ai_spend" USING btree ("ip_hash", "created_at");
