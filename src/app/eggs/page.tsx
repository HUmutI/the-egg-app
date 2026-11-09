import { SiteHeader } from "@/components/site-header";
import { EggGrowth } from "@/components/egg-growth";
import { STAGES } from "@/components/egg-stages";

export const metadata = { title: "The five eggs — The Egg Club" };

/** The growth ladder, one egg per stage. Public, mostly for showing people what they're working toward. */
export default function EggsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-[clamp(16px,4vw,56px)] py-12 sm:py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">the ladder</p>
        <h1 className="mt-3 font-display text-[clamp(32px,5vw,52px)] font-medium leading-[1.05]">
          Your egg grows one Sunday at a time.
        </h1>
        <p className="mt-4 max-w-xl text-ink-2">
          Ship at a Sunday and it moves a step. Five stages, no shortcuts.
        </p>
        <ol className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-5">
          {STAGES.map((s, i) => (
            <li key={s.label} className="flex flex-col items-center text-center">
              <EggGrowth hackCount={i} size={132} />
              <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.18em]">{s.label}</p>
              <p className="mt-1 text-xs text-ink-2">{s.caption}</p>
            </li>
          ))}
        </ol>
      </main>
    </div>
  );
}
