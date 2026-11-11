import { auth } from "@clerk/nextjs/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";

const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Token endpoint for direct browser → Vercel Blob uploads, so covers and
 * team photos skip the 4.5MB server-action body cap entirely.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const { userId } = await auth();
        if (!userId) throw new Error("Sign in to upload.");
        if (!/^(covers|teams|avatars)\//.test(pathname)) throw new Error("Bad upload path.");
        return {
          allowedContentTypes: ["image/*"],
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
          tokenPayload: userId,
        };
      },
      onUploadCompleted: async () => {
        // The form carries the URL back to the server action; nothing to record here.
      },
    });
    return NextResponse.json(json);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
