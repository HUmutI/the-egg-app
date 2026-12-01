"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Turn = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "When is the next Sunday, and how do I apply?",
  "What architecture-related projects were built here?",
  "Hangi projelerde donanım kullanıldı?",
  "What should I bring, and do I need a team?",
];

// Links the answer may make clickable; anything else shows as plain text.
const LINK_HOSTS = ["app.the-egg.club", "the-egg.club", "luma.com", "lu.ma", "github.com", "instagram.com"];

function safeHref(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^www\./, "");
    return LINK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** **bold** and [text](url) inside one line, as React nodes (never raw HTML). */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      const href = safeHref(m[2]);
      out.push(
        href ? (
          <a key={`${key}-${i++}`} href={href} target={href.includes("app.the-egg.club") ? undefined : "_blank"} rel="noopener nofollow" className="underline decoration-yolk decoration-2 underline-offset-2 hover:text-tomato">
            {m[1]}
          </a>
        ) : (
          m[1]
        ),
      );
    } else {
      out.push(<strong key={`${key}-${i++}`}>{m[3]}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Answer({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`ul-${blocks.length}`} className="ml-5 list-disc space-y-1">{list}</ul>);
    list = [];
  };
  text.split("\n").forEach((raw, n) => {
    const line = raw.trimEnd();
    const item = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (item) {
      list.push(<li key={`li-${n}`}>{inline(item[1], `li-${n}`)}</li>);
      return;
    }
    flush();
    if (line.trim()) blocks.push(<p key={`p-${n}`}>{inline(line.replace(/^#+\s*/, ""), `p-${n}`)}</p>);
  });
  flush();
  return <div className="space-y-2 leading-relaxed">{blocks}</div>;
}

export function AskChat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [turns]);

  async function ask(question: string) {
    const q = question.trim().slice(0, 1000);
    if (!q || busy) return;
    const history: Turn[] = [...turns, { role: "user", content: q }];
    setTurns([...history, { role: "assistant", content: "" }]);
    setDraft("");
    setBusy(true);

    const show = (content: string) =>
      setTurns((t) => [...t.slice(0, -1), { role: "assistant", content }]);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.filter((t) => t.content.trim()) }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        show(data?.error ?? "Something went wrong. Try again in a minute.");
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        show(text);
      }
      if (!text.trim()) show("I couldn't come up with an answer. Try asking another way.");
    } catch {
      show("The connection dropped. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-1 flex-col">
      {turns.length === 0 ? (
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => ask(s)} className="btn btn--ghost btn--sm text-left">
              {s}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-5" aria-live="polite">
          {turns.map((t, i) =>
            t.role === "user" ? (
              <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-4 py-2.5 text-cream">
                {t.content}
              </div>
            ) : (
              <div key={i} className="max-w-[92%] rounded-2xl rounded-bl-sm border-2 border-ink bg-cream px-4 py-3 shadow-[4px_5px_0_var(--ink)]">
                {t.content ? <Answer text={t.content} /> : <span className="font-mono text-sm text-ink-2">looking it up…</span>}
              </div>
            ),
          )}
          <div ref={end} />
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
        className="sticky bottom-4 mt-8 flex gap-2 rounded-full border-2 border-ink bg-cream p-1.5 shadow-[4px_5px_0_var(--ink)]"
      >
        <label htmlFor="ask-input" className="sr-only">
          Your question
        </label>
        <input
          id="ask-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={1000}
          placeholder="Ask about the club, a Sunday or a project…"
          className="min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-ink-2"
          autoComplete="off"
        />
        <button type="submit" disabled={busy || !draft.trim()} className="btn btn--sm">
          {busy ? "…" : "ask"}
        </button>
      </form>
      <p className="mt-3 text-center font-mono text-[11px] text-ink-2">
        Answers come from the club&apos;s own pages and projects, and can be wrong. Questions are counted, not stored.
      </p>
    </div>
  );
}
