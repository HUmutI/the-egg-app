import Anthropic from "@anthropic-ai/sdk";
import { auth } from "@clerk/nextjs/server";
import { checkGate, hashIp, recordSpend, type Usage } from "@/lib/agent/budget";
import { loadCatalog } from "@/lib/agent/catalog";
import { AGENT_RULES, CLUB_FACTS } from "@/lib/agent/knowledge";
import { runTool, TOOLS } from "@/lib/agent/tools";

/**
 * Ask the egg: a question (with the last few turns) in, the answer streamed
 * back as plain text. Claude looks things up with the read-only tools in
 * lib/agent/tools.ts, a few steps at most. Every question is counted in
 * `ai_spend`, and the gate in lib/agent/budget.ts closes the agent when the
 * month's budget or the asker's daily questions run out.
 */

const MODEL = process.env.AGENT_MODEL ?? "claude-opus-5-5";
const MAX_STEPS = 4;
const MAX_TURNS = 10;
const MAX_QUESTION = 1000;
const HOLD_BACK = 280;

type Turn = { role: "user" | "assistant"; content: string };

function readTurns(body: unknown): Turn[] | null {
  const list = (body as { messages?: unknown } | null)?.messages;
  if (!Array.isArray(list) || list.length === 0) return null;
  const turns: Turn[] = [];
  for (const m of list.slice(-MAX_TURNS)) {
    const role = (m as { role?: unknown })?.role;
    const content = (m as { content?: unknown })?.content;
    if ((role !== "user" && role !== "assistant") || typeof content !== "string" || !content.trim()) return null;
    turns.push({ role, content: content.slice(0, role === "user" ? MAX_QUESTION : 4000) });
  }
  // a conversation the API accepts: starts with the asker, ends with a question
  while (turns.length && turns[0].role !== "user") turns.shift();
  if (turns.length === 0 || turns[turns.length - 1].role !== "user") return null;
  return turns;
}

const say = (status: number, error: string) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return say(503, "The egg isn't awake yet. Ask us at theeggclubb@gmail.com.");

  const turns = readTurns(await req.json().catch(() => null));
  if (!turns) return say(400, "Send a question.");

  const { userId } = await auth();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  const asker = { userId: userId ?? null, ipHash: hashIp(ip) };

  let catalog: string;
  try {
    const gate = await checkGate(asker);
    if (!gate.ok) return say(429, gate.reason);
    catalog = (await loadCatalog()).text;
  } catch {
    // no ledger, no answers: spend that can't be counted isn't spent
    return say(503, "The egg isn't awake yet. Ask us at theeggclubb@gmail.com.");
  }

  const client = new Anthropic();
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: "text", text: `${AGENT_RULES}\n\n${CLUB_FACTS}` },
    { type: "text", text: catalog, cache_control: { type: "ephemeral" } },
  ];
  const messages: Anthropic.Beta.BetaMessageParam[] = turns.map((t) => ({ role: t.role, content: t.content }));
  const usage: Usage = { model: MODEL, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const write = (s: string) => controller.enqueue(encoder.encode(s));
      let wrote = false;
      try {
        for (let step = 0; step < MAX_STEPS; step++) {
          const run = client.beta.messages.stream({
            model: MODEL,
            max_tokens: 2000,
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
            output_config: { effort: "low" },
            cache_control: { type: "ephemeral" },
            system,
            tools: TOOLS,
            messages,
          });
          // A step's opening words are held back: when the model goes on to call a tool they
          // were a note to itself ("need the sponsor: call list_events"), not part of the
          // answer. Past a note's length it is answering, and the text streams as it comes.
          let held = "";
          let streaming = false;
          run.on("text", (delta) => {
            if (!streaming) {
              held += delta;
              if (held.length <= HOLD_BACK) return;
              streaming = true;
              delta = held;
              held = "";
            }
            wrote = true;
            write(delta);
          });
          const message = await run.finalMessage();

          usage.model = message.model;
          usage.inputTokens += message.usage.input_tokens;
          usage.outputTokens += message.usage.output_tokens;
          usage.cacheReadTokens += message.usage.cache_read_input_tokens ?? 0;
          usage.cacheWriteTokens += message.usage.cache_creation_input_tokens ?? 0;

          if (message.stop_reason === "refusal") {
            write(wrote ? "\n\n" : "");
            write("I can't help with that one. Ask me about The Egg Club, its Sundays or its projects.");
            break;
          }
          const calls = message.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
          if (message.stop_reason !== "tool_use" || calls.length === 0) {
            // no lookup followed, so what was held is the answer
            if (held) write(held);
            break;
          }
          if (step === MAX_STEPS - 1) {
            write(wrote ? "\n\n" : "");
            write("That took more looking up than I can do in one go. Try asking a narrower question.");
            break;
          }

          messages.push({ role: "assistant", content: message.content });
          const results = await Promise.all(
            calls.map(async (c): Promise<Anthropic.Beta.BetaToolResultBlockParam> => {
              const r = await runTool(c.name, c.input);
              return { type: "tool_result", tool_use_id: c.id, content: r.content, is_error: r.isError };
            }),
          );
          messages.push({ role: "user", content: results });
          if (wrote) write("\n\n");
          wrote = false;
        }
      } catch (err) {
        const busy = err instanceof Anthropic.RateLimitError || err instanceof Anthropic.InternalServerError;
        write(wrote ? "\n\n" : "");
        write(busy ? "The egg is busy right now. Try again in a minute." : "Something went wrong on our side. Try again, or ask us at theeggclubb@gmail.com.");
      } finally {
        if (usage.inputTokens + usage.outputTokens > 0) await recordSpend(usage, asker).catch(() => {});
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
