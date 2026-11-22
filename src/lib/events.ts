import { asc, desc, gte } from "drizzle-orm";
import { db } from "@/db";
import { events } from "@/db/schema";

// A Sunday runs 10:30 to 18:30, with submissions and voting at the end, so an
// event stays "current" for a day after it starts to give them room.
const LIVE_FOR_MS = 24 * 60 * 60 * 1000;

/** Late teams can still submit while the room votes. */
export function submissionsOpen(phase: string | undefined | null) {
  return phase === "SUBMISSIONS_OPEN" || phase === "VOTING";
}

/**
 * The Sunday people should be looking at right now: today's if one is on,
 * otherwise the next one coming up, otherwise the most recent one.
 */
export async function getCurrentEvent() {
  const since = new Date(Date.now() - LIVE_FOR_MS);
  const upcoming = await db.query.events.findFirst({
    where: gte(events.startsAt, since),
    orderBy: asc(events.startsAt),
  });
  if (upcoming) return upcoming;
  return db.query.events.findFirst({ orderBy: desc(events.startsAt) });
}
