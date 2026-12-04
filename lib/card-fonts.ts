import { readFile } from "node:fs/promises";
import path from "node:path";
import { CARD_FONTS, type CardFontId } from "./card-layout";

/**
 * Font files for the card image's name text (decision 5.29). Bundled in
 * the repo under assets/fonts/ rather than fetched from Google Fonts at
 * render time — this runs on every card-image request (every guest, every
 * page load), and a dependency on an external font CDN being up and fast
 * isn't worth it for 5 small, static files. Not under public/: nothing
 * needs to request these over HTTP, they're only ever read from disk
 * here, server-side, for Satori (next/og's renderer) to embed.
 */
const FONT_FILES: Record<CardFontId, string> = {
  "great-vibes": "great-vibes.ttf",
  "dancing-script": "dancing-script.ttf",
  "playfair-display": "playfair-display.ttf",
  "cormorant-garamond": "cormorant-garamond.ttf",
  "eb-garamond": "eb-garamond.ttf",
};

export async function loadCardFont(fontId: CardFontId) {
  const fileName = FONT_FILES[fontId];
  const data = await readFile(path.join(process.cwd(), "assets", "fonts", fileName));
  const family = CARD_FONTS.find((f) => f.id === fontId)?.cssFamily.split(",")[0].replace(/'/g, "") ?? fontId;

  return {
    name: family,
    data,
    style: "normal" as const,
    weight: 400 as const,
  };
}
