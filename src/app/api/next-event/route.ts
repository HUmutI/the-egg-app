import { getCurrentEvent } from "@/lib/events";

// Read by the-egg.club's landing page to show the next Sunday's date.
// Public, read-only data, so any origin may fetch it.
export const revalidate = 60;

export async function GET() {
  const event = await getCurrentEvent();

  return Response.json(
    event
      ? {
          slug: event.slug,
          number: event.number,
          title: event.title,
          location: event.location,
          startsAt: event.startsAt.toISOString(),
          applicationsOpen: event.applicationsOpen,
          // This Sunday's Luma page, when the admin page has one for it.
          applyUrl: event.applyUrl,
          url: `https://app.the-egg.club/events/${event.slug}`,
        }
      : null,
    { headers: { "Access-Control-Allow-Origin": "*" } },
  );
}
