import Image from "next/image";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { Reveal } from "@/components/reveal";
import { db } from "@/db";
import { projects } from "@/db/schema";

export const revalidate = 30;

export default async function ProjectsIndex() {
  const list = await db
    .select()
    .from(projects)
    .where(eq(projects.status, "APPROVED"))
    .orderBy(desc(projects.createdAt));

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-[clamp(16px,4vw,56px)] py-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">
          the feed
        </p>
        <h1 className="mt-3 font-display text-[clamp(28px,5vw,48px)] font-medium leading-[1.1]">
          Everything shipped so far.
        </h1>

        {list.length === 0 ? (
          <p className="mt-10 text-ink-2">
            Nothing here yet.{" "}
            <Link href="/projects/new" className="underline hover:text-ink">
              Be the first to submit one →
            </Link>
          </p>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p, i) => (
              <Reveal key={p.id} delay={(i % 3) * 0.1}>
                <Link
                  href={`/projects/${p.slug}`}
                  style={{ ["--tilt" as string]: i % 2 === 0 ? "-1.5deg" : "1.5deg" }}
                  className="egg-card block overflow-hidden rounded-2xl border border-ink-3 bg-cream"
                >
                  <div className="aspect-[3/2] w-full bg-lav">
                    {p.thumbnailUrl && (
                      <Image
                        src={p.thumbnailUrl}
                        alt={p.title}
                        width={400}
                        height={267}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="font-display text-lg font-medium">
                      {p.title}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm text-ink-2">
                      {p.preview}
                    </p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
