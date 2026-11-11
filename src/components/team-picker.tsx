"use client";

import { useEffect, useRef, useState } from "react";
import type { Person } from "@/lib/people";

/**
 * Tick-boxes for teammates, with a filter on top so finding one name in a
 * room-sized list doesn't mean scrolling a tiny box on a phone. Checkboxes
 * stay uncontrolled and always in the DOM (filtered ones are only hidden),
 * so they all submit, and FormDraft can restore them.
 */
export function TeamPicker({
  people,
  checked,
  lead = "you",
}: {
  people: Person[];
  checked?: string[];
  /** Who's on the team without a tick: "you" on submit, the lead's name on edit. */
  lead?: string;
}) {
  const initial = new Set(checked ?? []);
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [count, setCount] = useState(initial.size);

  const recount = () => setCount(box.current?.querySelectorAll("input:checked").length ?? 0);
  // FormDraft restores ticks straight into the DOM after mount.
  useEffect(() => {
    const t = setTimeout(recount, 0);
    return () => clearTimeout(t);
  }, []);

  const needle = q.trim().toLocaleLowerCase("tr");
  const matches = (p: Person) =>
    !needle ||
    p.name.toLocaleLowerCase("tr").includes(needle) ||
    (p.username ?? "").toLocaleLowerCase("tr").includes(needle);
  const shown = people.filter(matches).length;

  return (
    <div className="flex flex-col gap-2">
      {people.length > 8 && (
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="find a name…"
          aria-label="filter people"
          className="field !py-2 text-sm"
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
        />
      )}
      <div
        ref={box}
        onChange={recount}
        className="grid max-h-72 grid-cols-1 gap-1 overflow-y-auto overscroll-contain rounded-2xl border border-ink-3 bg-cream p-2 sm:grid-cols-2 sm:p-3"
      >
        {people.map((p) => (
          <label
            key={p.id}
            className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-butter has-[:checked]:bg-yolk/30 ${
              matches(p) ? "" : "hidden"
            }`}
          >
            <input type="checkbox" name="members" value={p.id} defaultChecked={initial.has(p.id)} className="accent-ink" />
            <span className="truncate">{p.name}</span>
            {p.username && <span className="truncate font-mono text-[11px] text-ink-2">@{p.username}</span>}
          </label>
        ))}
        {shown === 0 && (
          <p className="px-2 py-2 text-sm text-ink-2 sm:col-span-2">
            Nobody called &ldquo;{q.trim()}&rdquo; yet. They can tap &ldquo;I&rsquo;m on this team&rdquo; once they sign up.
          </p>
        )}
      </div>
      <p className="font-mono text-[11px] text-ink-2" aria-live="polite">
        {count === 0 ? `just ${lead} so far` : `${lead} + ${count} teammate${count === 1 ? "" : "s"}`}
      </p>
    </div>
  );
}
