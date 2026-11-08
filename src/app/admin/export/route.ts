import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin";
import { loadSubmissionsByEvent } from "../data";

function cell(v: string | number | null | undefined) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV of every submission, optionally one Sunday: /admin/export?event=the-egg-001 */
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!isAdmin(userId)) return new Response("Admin only", { status: 403 });

  const only = req.nextUrl.searchParams.get("event");
  const groups = (await loadSubmissionsByEvent()).filter((g) => !only || g.event.slug === only);

  const lines = [
    ["event", "number", "project", "pitch", "lead", "team", "github", "demo", "hearts", "status", "submitted_at", "url"].join(","),
  ];
  for (const { event, submissions } of groups) {
    for (const s of submissions) {
      const lead = s.team.find((m) => m.role === "LEAD")?.name ?? "";
      lines.push(
        [
          event.title,
          event.number,
          s.title,
          s.preview,
          lead,
          s.team.map((m) => m.name).join("; "),
          s.githubUrl,
          s.demoUrl,
          s.hearts,
          s.status,
          s.createdAt.toISOString(),
          `https://app.the-egg.club/projects/${s.slug}`,
        ]
          .map(cell)
          .join(","),
      );
    }
  }

  const name = only ? `${only}-submissions.csv` : "the-egg-submissions.csv";
  return new Response("﻿" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}
