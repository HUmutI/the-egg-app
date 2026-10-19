import { gateway, generateImage, generateText } from "ai";
import { put } from "@vercel/blob";

/**
 * The Egg's house art style — a warm, hand-illustrated counterpart to
 * Sundai's pixel-art thumbnails. One LLM pass turns a raw project
 * description into a tightly art-directed image prompt so every
 * thumbnail reads as "the same artist painted this," then an image
 * model renders it. The prompt is stored alongside the image for
 * regeneration and audit.
 */
const ART_DIRECTION = `
You write image-generation prompts for "The Egg" — a Sunday maker club.
House style, non-negotiable in every prompt you write:
- Warm gouache / soft-paper illustration, not photorealistic, not pixel art.
- Palette restricted to: buttercream, egg-yolk yellow, soft lavender, sage
  mint, peach, dusty pink, and dark plum-ink for line work and shadow.
- Compose a single visual metaphor for what the project does — never a
  literal screenshot or UI mockup.
- Soft morning light, a little grain, slightly wobbly hand-drawn linework.
- 3:2 landscape, centered subject, generous negative space near the edges.
Write ONE paragraph, 60-90 words, as the literal prompt to send to the
image model. No preamble, no markdown, no quotes around it.
`.trim();

export async function generateProjectThumbnail({
  title,
  preview,
  description,
}: {
  title: string;
  preview: string;
  description?: string | null;
}): Promise<{ url: string; prompt: string }> {
  const { text: prompt } = await generateText({
    model: gateway("anthropic/claude-haiku-4.5"),
    system: ART_DIRECTION,
    prompt: `Project: ${title}\nPitch: ${preview}\n${description ? `Details: ${description}` : ""}`,
  });

  const { image } = await generateImage({
    model: gateway.imageModel("google/gemini-2.5-flash-image"),
    prompt,
    aspectRatio: "3:2",
  });

  const blob = await put(
    `projects/${Date.now()}-thumbnail.${image.mediaType.split("/")[1] ?? "png"}`,
    Buffer.from(image.uint8Array),
    { access: "public", contentType: image.mediaType, addRandomSuffix: true },
  );

  return { url: blob.url, prompt };
}
