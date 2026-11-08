import { auth } from "@clerk/nextjs/server";
import { SiteHeader } from "@/components/site-header";
import { ensureUser } from "@/lib/users";
import { loadProfile } from "./data";
import { ProfileView } from "./profile-view";

export default async function MePage() {
  const { userId } = await auth.protect();
  await ensureUser();
  const data = await loadProfile(userId);

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <ProfileView data={data} />
    </div>
  );
}
