import { db } from "./index";
import { events } from "./schema";

async function main() {
  await db
    .insert(events)
    .values({
      slug: "the-egg-001",
      number: 1,
      title: "The Egg — #001",
      tagline: "First Sunday.",
      description:
        "Bring a laptop, an idea, or just yourself. By the end of the day someone will have shipped something that didn't exist that morning.",
      location: "ODTÜ, Ankara",
      startsAt: new Date("2026-11-08T12:00:00+03:00"), // first upcoming Sunday — adjust if wrong
      applicationMode: "REQUIRES_APPROVAL",
      applicationsOpen: false,
      pitchPhase: "NOT_STARTED",
    })
    .onConflictDoNothing({ target: events.slug });

  console.log("Seeded: The Egg — #001");
}

main().then(() => process.exit(0));
