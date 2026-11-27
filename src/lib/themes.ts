/**
 * A Sunday's theme: shown on the event page under the title. Set from the
 * admin page (columns on `events`); the entries below, keyed by event slug,
 * are the ones from before that, and still supply the art that sits beside.
 */
export type EventTheme = {
  name: string;
  blurb: string;
  sponsor?: { name: string; url: string };
  /** which art sits beside it; none draws a plain egg */
  art?: "diffusion";
};

export const EVENT_THEMES: Record<string, EventTheme> = {
  "the-egg-003": {
    name: "generative media",
    blurb: "Images, video, sound, 3D, and whatever a model can help you make.",
    sponsor: { name: "Aitopia.ai", url: "https://aitopia.ai" },
    art: "diffusion",
  },
};

/** The theme to show for a Sunday: what the admin page set, else the entry above. */
export function themeOf(event: {
  slug: string;
  themeName: string | null;
  themeBlurb: string | null;
  sponsorName: string | null;
  sponsorUrl: string | null;
}): EventTheme | undefined {
  const coded = EVENT_THEMES[event.slug];
  if (!event.themeName) return coded;
  return {
    name: event.themeName,
    blurb: event.themeBlurb ?? "",
    sponsor: event.sponsorName && event.sponsorUrl ? { name: event.sponsorName, url: event.sponsorUrl } : undefined,
    art: coded?.art,
  };
}
