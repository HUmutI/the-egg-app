import { SiteHeader } from "@/components/site-header";

export function ComingSoon({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-[clamp(16px,4vw,56px)] py-20 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          {eyebrow}
        </p>
        <h1 className="mt-4 max-w-xl font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          {title}
        </h1>
        <p className="mt-4 max-w-md text-ink-2">{body}</p>
      </main>
      <footer className="px-[clamp(16px,4vw,56px)] py-8 text-center font-hand text-xl text-ink-2">
        hişt — being built right now.
      </footer>
    </div>
  );
}
