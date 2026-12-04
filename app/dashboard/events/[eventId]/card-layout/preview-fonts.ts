import {
  Great_Vibes,
  Dancing_Script,
  Playfair_Display,
  Cormorant_Garamond,
  EB_Garamond,
} from "next/font/google";
import type { CardFontId } from "@/lib/card-layout";

/**
 * Browser-preview-only approximation of the same 5 fonts the real card
 * image renders with (lib/card-fonts.ts's bundled TTFs, used by
 * lib/card-image-render.tsx via Satori). next/font self-hosts these at
 * build time — no external Google Fonts request at runtime, and no
 * `no-page-custom-font` lint warning the way a plain <link> tag gets.
 */
const greatVibes = Great_Vibes({ weight: "400", subsets: ["latin"] });
const dancingScript = Dancing_Script({ weight: "700", subsets: ["latin"] });
const playfairDisplay = Playfair_Display({ weight: "700", subsets: ["latin"] });
const cormorantGaramond = Cormorant_Garamond({ weight: "600", subsets: ["latin"] });
const ebGaramond = EB_Garamond({ weight: "600", subsets: ["latin"] });

export const PREVIEW_FONT_FAMILY: Record<CardFontId, string> = {
  "great-vibes": greatVibes.style.fontFamily,
  "dancing-script": dancingScript.style.fontFamily,
  "playfair-display": playfairDisplay.style.fontFamily,
  "cormorant-garamond": cormorantGaramond.style.fontFamily,
  "eb-garamond": ebGaramond.style.fontFamily,
};
