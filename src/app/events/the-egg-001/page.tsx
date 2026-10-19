import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function TheEgg001() {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          chapter one
        </p>
        <h1 className="mt-3 font-display text-[clamp(32px,6vw,56px)] font-medium leading-[1.05]">
          The Egg <span className="text-ink-2">—</span> #001
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ink-2">
          First Sunday. Bring a laptop, an idea, or just yourself. By the end
          of the day someone will have shipped something that didn&rsquo;t
          exist that morning.
        </p>

        <div className="mt-10 flex flex-wrap gap-3">
          <button
            disabled
            className="cursor-not-allowed rounded-full bg-ink px-6 py-3 font-mono text-sm text-cream opacity-60"
            title="Applications open soon"
          >
            apply — opens soon
          </button>
          <Link
            href="/projects/new"
            className="rounded-full border border-ink-3 px-6 py-3 font-mono text-sm transition-colors hover:border-ink-2 hover:bg-cream"
          >
            submit a project →
          </Link>
        </div>

        <nav className="mt-16 flex gap-6 border-b border-ink-3 font-mono text-sm">
          <span className="border-b-2 border-ink pb-3 font-medium">info</span>
          <span className="pb-3 text-ink-2">projects</span>
          <span className="pb-3 text-ink-2">pitch</span>
        </nav>

        <section className="mt-8 space-y-4 text-ink-2">
          <p>
            <strong className="text-ink">When.</strong> Sunday. Doors around
            noon, demos in the evening, pizza somewhere in between.
          </p>
          <p>
            <strong className="text-ink">Who.</strong> Builders — anyone who
            comes to make, not to watch.
          </p>
          <p>
            <strong className="text-ink">How it works.</strong> Submit a
            project, log the build as you go, show it off at the end of the
            day. Projects attached to this event are eligible for the pitch
            round once voting opens.
          </p>
        </section>
      </main>

      <footer className="px-[clamp(16px,4vw,56px)] py-8 text-center font-hand text-xl text-ink-2">
        hişt — projects &amp; pitch tabs land next.
      </footer>
    </div>
  );
}
