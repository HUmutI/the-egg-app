import { auth } from "@clerk/nextjs/server";
import { SiteHeader } from "@/components/site-header";
import { loadProfile } from "./data";
import { ProfileView } from "./profile-view";

export default async function MePage() {
  const { userId } = await auth.protect();
  const data = await loadProfile(userId);

  return (
    <div className="flex min-h-screen flex-col bg-butter text-ink">
      <SiteHeader />
      <ProfileView data={data} />
    </div>
  );
}
