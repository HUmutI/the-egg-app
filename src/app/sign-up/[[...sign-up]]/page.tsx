import { SignUp } from "@clerk/nextjs";
import { SiteHeader } from "@/components/site-header";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center gap-6 px-[clamp(16px,4vw,56px)] py-12">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-2">get in the carton</p>
        <SignUp />
      </main>
    </div>
  );
}
