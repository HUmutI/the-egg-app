/**
 * A Sunday's theme, keyed by event slug: shown on the event page under the title.
 * (Kept in code for now; a column on events can replace it if every Sunday gets one.)
 */
export type EventTheme = {
  name: string;
  blurb: string;
  sponsor?: { name: string; url: string };
  /** which art sits beside it */
  art: "diffusion";
};

export const EVENT_THEMES: Record<string, EventTheme> = {
  "the-egg-003": {
    name: "generative media",
    blurb: "Images, video, sound, 3D, and whatever a model can help you make.",
    sponsor: { name: "Aitopia.ai", url: "https://aitopia.ai" },
    art: "diffusion",
  },
};
