import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { AskChat } from "@/components/ask-chat";

export const metadata: Metadata = {
  title: "Ask the egg · The Egg Club",
  description: "Questions about The Egg Club: the next Sunday, how to apply, and what people have built.",
};

export default function AskPage() {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-[clamp(16px,4vw,56px)] py-10 sm:py-14">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">ask the egg</p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,44px)] font-medium leading-[1.1]">
          What do you want to know?
        </h1>
        <p className="mt-3 max-w-md text-ink-2">
          The next Sunday, how to get a seat, or what people have built so far. Türkçe de sorabilirsin.
        </p>
        <AskChat />
      </main>
    </div>
  );
}
