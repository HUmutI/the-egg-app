import { createServer } from "node:http";

/**
 * One-time setup for keeping demo videos in the club's Google Drive
 * (src/lib/drive.ts). Run it once, signed in to Google as the account whose
 * Drive the videos should land in:
 *
 *   1. console.cloud.google.com → a project → enable "Google Drive API".
 *   2. OAuth consent screen: user type External, then set the publishing
 *      status to "In production". (Left on "Testing", Google ends the sign-in
 *      after 7 days and uploads stop.) The only scope is drive.file, which
 *      needs no review.
 *   3. Credentials → Create credentials → OAuth client ID → type "Desktop app".
 *      Put its id and secret in .env.local as GOOGLE_DRIVE_CLIENT_ID and
 *      GOOGLE_DRIVE_CLIENT_SECRET.
 *   4. npm run drive:setup, open the link it prints, and allow it.
 *
 * It prints the four GOOGLE_DRIVE_* variables for Vercel (and .env.local).
 * It makes the folder itself: with the drive.file scope the app can only use
 * a folder it created, not one made by hand in Drive.
 */
const PORT = 53682;
const REDIRECT = `http://127.0.0.1:${PORT}`;
const SCOPE = "https://www.googleapis.com/auth/drive.file";

async function main() {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Set GOOGLE_DRIVE_CLIENT_ID and GOOGLE_DRIVE_CLIENT_SECRET in .env.local first (see the top of this file).");
  }

  const consent = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  consent.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECT,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
  }).toString();
  console.log(`\nOpen this, signed in as the account whose Drive the videos go to:\n\n${consent}\n\nWaiting for Google to send you back…`);

  const code = await new Promise<string>((resolve, reject) => {
    const server = createServer((req, res) => {
      const q = new URL(req.url ?? "/", REDIRECT).searchParams;
      const got = q.get("code");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(got ? "Done. You can close this tab and go back to the terminal." : `Google said no: ${q.get("error") ?? "no code"}`);
      server.close();
      if (got) resolve(got);
      else reject(new Error(`Google said no: ${q.get("error") ?? "no code"}`));
    });
    server.listen(PORT, "127.0.0.1");
  });

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: REDIRECT, grant_type: "authorization_code" }),
  });
  const token = (await tokenRes.json()) as { access_token?: string; refresh_token?: string; error_description?: string };
  if (!token.access_token || !token.refresh_token) {
    throw new Error(`No refresh token came back (${token.error_description ?? tokenRes.status}). Remove the app at myaccount.google.com/permissions and run this again.`);
  }

  let folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;
  if (!folderId) {
    const folderRes = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
      method: "POST",
      headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "The Egg — demo videos", mimeType: "application/vnd.google-apps.folder" }),
    });
    const folder = (await folderRes.json()) as { id?: string };
    if (!folder.id) throw new Error(`Couldn't make the folder in Drive (${folderRes.status}). Is the Google Drive API enabled for the project?`);
    folderId = folder.id;
    console.log(`\nMade the folder "The Egg — demo videos" in that Drive.`);
  }

  console.log(`\nAdd these to Vercel (Settings → Environment Variables) and to .env.local, then redeploy:\n
GOOGLE_DRIVE_CLIENT_ID=${clientId}
GOOGLE_DRIVE_CLIENT_SECRET=${clientSecret}
GOOGLE_DRIVE_REFRESH_TOKEN=${token.refresh_token}
GOOGLE_DRIVE_FOLDER_ID=${folderId}

The refresh token is a key to that folder: keep it out of chats and commits.`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(`\n${(err as Error).message}`);
    process.exit(1);
  },
);
