import { sql } from "drizzle-orm";
import { db } from "@/db";
import { isUuid, type Result } from "@/lib/ideas";

/**
 * The idea round's clock: when the phase that's on (ideas or voting) is meant
 * to end. Hosts start it, add to it or stop it; the sheet counts down to it.
 *
 * It only shows time. It never closes a phase, and nothing here reads or
 * writes an idea or a like: the hosts close the phase with its button.
 *
 * It lives in `events.idea_ends_at` (scripts/idea-round.sql) and is read and
 * written here in plain SQL, not through the `events` table in schema.ts, on
 * purpose: every drizzle query on `events` names its columns, so a column in
 * the schema that the database doesn't have yet takes every event page down
 * if the code goes live before `npm run db:idea-round`. This way, until the
 * column is there, the clock is simply missing. Move it into schema.ts once
 * the column exists everywhere.
 */
export interface IdeaTimer {
  /** Milliseconds to the end, by the database's clock (negative once it's passed); null when no clock is set. */
  msLeft: number | null;
  /** False until the column exists. */
  ready: boolean;
}

const NOT_READY = "The clock needs a database update first. Run npm run db:idea-round.";

/**
 * Which clock: the idea round's (`idea_ends_at`) or the one the hosts run
 * while projects are being submitted (`submit_ends_at`). Same rules for both.
 */
export type ClockKind = "idea" | "submit";
const COLUMN: Record<ClockKind, ReturnType<typeof sql.raw>> = {
  idea: sql.raw('"idea_ends_at"'),
  submit: sql.raw('"submit_ends_at"'),
};
export function clockKind(v: unknown): ClockKind {
  return v === "submit" ? "submit" : "idea";
}

export async function getIdeaTimer(eventId: string, kind: ClockKind = "idea"): Promise<IdeaTimer> {
  const col = COLUMN[kind];
  if (!isUuid(eventId)) return { msLeft: null, ready: false };
  try {
    const r = await db.execute(sql`
      select (extract(epoch from (${col} - now())) * 1000)::float8 as ms_left
      from events where id = ${eventId}::uuid
    `);
    const v = (r.rows[0] as { ms_left: number | string | null } | undefined)?.ms_left;
    return { msLeft: v == null ? null : Number(v), ready: true };
  } catch {
    return { msLeft: null, ready: false };
  }
}

/** `start:10` sets ten minutes from now, `add:1` adds a minute (from now if the time is already up), `stop` clears it. */
export async function changeIdeaTimer(eventId: string, change: string, kind: ClockKind = "idea"): Promise<Result> {
  const col = COLUMN[kind];
  if (!isUuid(eventId)) return { ok: false, reason: "No such Sunday." };
  const [op, arg] = change.split(":");
  const minutes = Number(arg);
  try {
    if (op === "stop") {
      await db.execute(sql`update events set ${col} = null where id = ${eventId}::uuid`);
    } else if (op === "start" && Number.isInteger(minutes) && minutes >= 1 && minutes <= 120) {
      await db.execute(sql`
        update events set ${col} = now() + make_interval(mins => ${minutes}::int)
        where id = ${eventId}::uuid
      `);
    } else if (op === "add" && Number.isInteger(minutes) && minutes >= 1 && minutes <= 60) {
      await db.execute(sql`
        update events set ${col} = greatest(coalesce(${col}, now()), now()) + make_interval(mins => ${minutes}::int)
        where id = ${eventId}::uuid
      `);
    } else {
      return { ok: false, reason: "No such clock change." };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: NOT_READY };
  }
}

/** A new phase starts without a clock. Quietly does nothing before the column exists. */
export async function clearIdeaTimer(eventId: string, kind: ClockKind = "idea"): Promise<void> {
  const col = COLUMN[kind];
  if (!isUuid(eventId)) return;
  try {
    await db.execute(sql`update events set ${col} = null where id = ${eventId}::uuid`);
  } catch {
    // No column yet: there's no clock to clear.
  }
}
