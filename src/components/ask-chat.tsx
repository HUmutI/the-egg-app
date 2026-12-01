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
function inline(text: string, key: string, away: boolean): ReactNode[] {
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
          <a key={`${key}-${i++}`} href={href} target={away || !href.startsWith("https://app.the-egg.club") ? "_blank" : undefined} rel="noopener nofollow" className="underline decoration-yolk decoration-2 underline-offset-2 hover:text-tomato">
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

/** `away`: every link opens a new tab (inside the frame on the-egg.club, where the frame mustn't navigate). */
function Answer({ text, away }: { text: string; away: boolean }) {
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
      list.push(<li key={`li-${n}`}>{inline(item[1], `li-${n}`, away)}</li>);
      return;
    }
    flush();
    if (line.trim()) blocks.push(<p key={`p-${n}`}>{inline(line.replace(/^#+\s*/, ""), `p-${n}`, away)}</p>);
  });
  flush();
  return <div className="space-y-2 leading-relaxed">{blocks}</div>;
}

/**
 * The conversation. `page` sits in the /ask page's flow; `panel` fills a fixed box
 * (the launcher's pop-up, or the frame on the-egg.club) and scrolls inside it.
 */
export function AskChat({ variant = "page", linksAway = false }: { variant?: "page" | "panel"; linksAway?: boolean }) {
  const panel = variant === "panel";
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (turns.length === 0) return;
    // in a panel only the panel scrolls; on the page the page does
    if (panel && box.current) box.current.scrollTop = box.current.scrollHeight;
    else end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [turns, panel]);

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
    <div className={panel ? "flex h-full min-h-0 flex-col" : "mt-8 flex flex-1 flex-col"}>
      <div ref={box} className={panel ? "min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4" : ""}>
      {turns.length === 0 ? (
        <div className={panel ? "space-y-3" : "flex flex-wrap gap-2"}>
          {panel && (
            <p className="text-ink-2">
              Ask about the next Sunday, how to get a seat, or what people have built. Türkçe de olur.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" onClick={() => ask(s)} className="btn btn--ghost btn--sm text-left">
              {s}
            </button>
          ))}
          </div>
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
                {t.content ? <Answer text={t.content} away={linksAway} /> : <span className="font-mono text-sm text-ink-2">looking it up…</span>}
              </div>
            ),
          )}
          <div ref={end} />
        </div>
      )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(draft);
        }}
        className={`flex gap-2 rounded-full border-2 border-ink bg-cream p-1.5 ${panel ? "mx-3 mb-2 shrink-0" : "sticky bottom-4 mt-8 shadow-[4px_5px_0_var(--ink)]"}`}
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
      <p className={`text-center font-mono text-[11px] text-ink-2 ${panel ? "mb-2 shrink-0 px-3" : "mt-3"}`}>
        Answers come from the club&apos;s own pages and projects, and can be wrong. Questions are counted, not stored.
      </p>
    </div>
  );
}
