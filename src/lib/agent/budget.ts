import { createHash } from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { aiSpend } from "@/db/schema";

/**
 * The agent's brakes. Every question is written to `ai_spend` with what it
 * cost, and nothing is asked of Claude while:
 *   - this month's spend has reached AI_BUDGET_USD (default $30), or
 *   - the asker has used today's questions (20 signed out, 60 signed in).
 * If the ledger can't be read (the table isn't there yet) the agent stays shut.
 */

/** $ per million tokens: input, output, cache read, 5-minute cache write. */
const PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};
// A model missing above is counted at Opus rates: the budget errs high, never low.
const FALLBACK_PRICE = PRICES["claude-opus-5-5"];

export interface Usage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export function costOf(u: Usage): number {
  const p = PRICES[u.model] ?? FALLBACK_PRICE;
  return (
    (u.inputTokens * p.input + u.outputTokens * p.output + u.cacheReadTokens * p.cacheRead + u.cacheWriteTokens * p.cacheWrite) /
    1_000_000
  );
}

export const LIMITS = {
  perDaySignedOut: 20,
  perDaySignedIn: 60,
};

export function monthlyBudget(): number {
  const n = Number(process.env.AI_BUDGET_USD ?? "30");
  return Number.isFinite(n) && n >= 0 ? n : 30;
}

/** The asker's address, never stored as is. */
export function hashIp(ip: string): string {
  const salt = process.env.AGENT_IP_SALT ?? "the-egg-club";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export type Gate = { ok: true } | { ok: false; reason: string };

export async function checkGate(asker: { userId: string | null; ipHash: string }): Promise<Gate> {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [[month], [mine]] = await Promise.all([
    db
      .select({ usd: sql<string>`coalesce(sum(${aiSpend.usd}), 0)` })
      .from(aiSpend)
      .where(gte(aiSpend.createdAt, monthStart)),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(aiSpend)
      .where(
        and(
          eq(aiSpend.route, "agent"),
          gte(aiSpend.createdAt, dayAgo),
          asker.userId ? eq(aiSpend.userId, asker.userId) : eq(aiSpend.ipHash, asker.ipHash),
        ),
      ),
  ]);

  if (Number(month?.usd ?? 0) >= monthlyBudget()) {
    return { ok: false, reason: "The egg has answered all it can this month. Ask us at theeggclubb@gmail.com." };
  }
  const cap = asker.userId ? LIMITS.perDaySignedIn : LIMITS.perDaySignedOut;
  if ((mine?.n ?? 0) >= cap) {
    return {
      ok: false,
      reason: asker.userId
        ? "That's today's questions. Come back tomorrow."
        : "That's today's questions. Sign in for more, or come back tomorrow.",
    };
  }
  return { ok: true };
}

export async function recordSpend(u: Usage, asker: { userId: string | null; ipHash: string }) {
  await db.insert(aiSpend).values({
    route: "agent",
    model: u.model,
    inputTokens: u.inputTokens,
    outputTokens: u.outputTokens,
    cacheReadTokens: u.cacheReadTokens,
    cacheWriteTokens: u.cacheWriteTokens,
    usd: costOf(u).toFixed(6),
    userId: asker.userId,
    ipHash: asker.userId ? null : asker.ipHash,
  });
}
