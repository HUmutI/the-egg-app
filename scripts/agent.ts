import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

/**
 * Applies scripts/agent.sql to the database in DATABASE_URL, a statement
 * at a time. Everything in it is "if not exists", so a second run changes
 * nothing. Run it before the code that reads the new columns goes live.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (vercel env pull .env.local)");
  const sql = neon(url);
  const statements = readFileSync(new URL("./agent.sql", import.meta.url), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await sql.query(statement);
    const line = statement.split("\n").find((l) => l.trim() && !l.trim().startsWith("--")) ?? "";
    console.log("ok ", line.trim().slice(0, 70));
  }
  const cols = await sql.query(
    "select column_name from information_schema.columns where table_name = 'ai_spend' and column_name = 'usd'",
  );
  console.log(cols.length === 1 ? "\nThe agent ledger is in." : "\nSomething is off: ai_spend.usd is missing.");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
