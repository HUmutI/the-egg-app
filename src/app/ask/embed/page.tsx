import type { Metadata } from "next";
import { AskChat } from "@/components/ask-chat";

export const metadata: Metadata = {
  title: "Ask the egg",
  robots: { index: false },
};

/**
 * The agent alone, for the frame on the-egg.club (its own launcher opens it).
 * Same bot, same budget and limits as /ask; links open in a new tab so the
 * frame never navigates away. Framing is allowed for the site only (next.config).
 */
export default function AskEmbed() {
  return (
    <div className="flex h-dvh flex-col bg-butter text-ink">
      <AskChat variant="panel" linksAway />
    </div>
  );
}
