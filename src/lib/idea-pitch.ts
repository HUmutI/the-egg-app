/**
 * What an idea says about itself, as three short lines everyone fills in the
 * same way, so the room can read sixty of them side by side before it votes:
 * what you'd build, why, and what you'd have to show at the demo.
 *
 * They are kept in `ideas.pitch` as three labelled lines of plain text
 * ("What: …", "Why: …", "Today: …"), so nothing in the database changes and
 * the text still reads on its own wherever it turns up (the agent, a query).
 * Ideas from Sundays before this are free text: `parsePitch` gives null for
 * those and the sheet shows them as they were written.
 */
export const PITCH_PARTS = [
  { key: "what", label: "what", tag: "What: ", placeholder: "what you'd build, in one sentence" },
  { key: "why", label: "why", tag: "Why: ", placeholder: "the problem it solves, and for whom" },
  { key: "today", label: "today", tag: "Today: ", placeholder: "what you'd show at the demo today" },
] as const;

export type PitchKey = (typeof PITCH_PARTS)[number]["key"];
export type PitchParts = Record<PitchKey, string>;

/** Each part is one line: a line break inside one would read as the next part. */
export function composePitch(parts: PitchParts): string {
  return PITCH_PARTS.map((p) => p.tag + parts[p.key].replace(/\s*\n\s*/g, " ").trim()).join("\n");
}

export function parsePitch(pitch: string): PitchParts | null {
  const lines = pitch.split("\n");
  if (lines.length !== PITCH_PARTS.length) return null;
  const parts = {} as PitchParts;
  for (const [i, p] of PITCH_PARTS.entries()) {
    if (!lines[i].startsWith(p.tag)) return null;
    parts[p.key] = lines[i].slice(p.tag.length);
  }
  return parts;
}

/** What the three cells start from: the parts, or an older idea's text in the first one. */
export function pitchCells(pitch: string | undefined): PitchParts {
  if (!pitch) return { what: "", why: "", today: "" };
  return parsePitch(pitch) ?? { what: pitch, why: "", today: "" };
}
