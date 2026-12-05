import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

/**
 * Applies scripts/idea-round.sql to the database in DATABASE_URL, a statement
 * at a time. Everything in it is "if not exists", so a second run changes
 * nothing. Run it before the code that reads the new columns goes live.
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set (vercel env pull .env.local)");
  const sql = neon(url);
  const statements = readFileSync(new URL("./idea-round.sql", import.meta.url), "utf8")
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await sql.query(statement);
    const line = statement.split("\n").find((l) => l.trim() && !l.trim().startsWith("--")) ?? "";
    console.log("ok ", line.trim().slice(0, 70));
  }
  const cols = await sql.query(
    "select column_name from information_schema.columns where table_name = 'events' and column_name in ('idea_phase', 'idea_ends_at')",
  );
  console.log(cols.length === 2 ? "\nThe idea round and its clock are in." : "\nSomething is off: events.idea_phase or events.idea_ends_at is missing.");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
