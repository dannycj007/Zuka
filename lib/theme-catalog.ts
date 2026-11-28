import { generateQrSvg } from "@/lib/qr";
import type { ThemeConfig } from "@/lib/theme";

export type GalleryTheme = {
  name: string;
  description: string;
  theme: ThemeConfig;
  qrSvg: string;
  images: string[];
};

/**
 * How many placeholder artwork tiles the showcase shows for a theme
 * with no real images yet. To add real artwork for a theme later: drop
 * the files in public/themes/<theme-slug>/ and list their paths (e.g.
 * "/themes/classic/1.jpg") in that theme's `images` array below —
 * nothing else needs to change, components/landing/theme-art-tile.tsx
 * renders whatever's there and falls back to a placeholder slot for
 * whatever's missing.
 */
export const PLACEHOLDER_IMAGE_SLOTS = 4;

/**
 * Mirrors the 8 fixed themes seeded by
 * supabase/migrations/0003_public_invite_access.sql and
 * 0011_more_themes.sql (decision 5.6: a fixed catalog, no designer in
 * v1 — still true with a bigger catalog). Kept as static marketing
 * copy rather than querying the `themes` table: the public landing
 * page and /themes are both unauthenticated, and
 * `themes_select_authenticated` (0002_rls.sql) only grants SELECT to
 * signed-in users, so a live query here would need its own RLS change
 * for what's otherwise just display copy. If the real theme palette
 * ever changes, update both places.
 *
 * Shared by components/landing/themes-section.tsx (the landing page's
 * teaser) and app/themes/page.tsx (the full gallery) so the data lives
 * in exactly one place.
 */
const THEMES: { name: string; description: string; theme: ThemeConfig; images?: string[] }[] = [
  {
    name: "Classic",
    description: "Warm cream and gold, timeless for any occasion.",
    theme: {
      colors: {
        background: "#FBF8F3",
        foreground: "#2B2420",
        card: "#FFFFFF",
        cardForeground: "#2B2420",
        accent: "#A67C1F",
        accentForeground: "#FFFFFF",
        muted: "#7A6F63",
      },
    },
  },
  {
    name: "Garden",
    description: "Fresh greens, built for an outdoor celebration.",
    theme: {
      colors: {
        background: "#F1F7EF",
        foreground: "#1F2E22",
        card: "#FFFFFF",
        cardForeground: "#1F2E22",
        accent: "#3F7A4E",
        accentForeground: "#FFFFFF",
        muted: "#5C6B5E",
      },
    },
  },
  {
    name: "Royal",
    description: "Deep navy and gold, formal and elegant.",
    theme: {
      colors: {
        background: "#0E1F3C",
        foreground: "#F3EEDD",
        card: "#16294A",
        cardForeground: "#F3EEDD",
        accent: "#D4AF37",
        accentForeground: "#16294A",
        muted: "#A9B4C9",
      },
    },
  },
  {
    name: "Sunset",
    description: "Warm orange tones for a lively gathering.",
    theme: {
      colors: {
        background: "#FFF2E6",
        foreground: "#4A2412",
        card: "#FFFFFF",
        cardForeground: "#4A2412",
        accent: "#E0632B",
        accentForeground: "#FFFFFF",
        muted: "#8C6250",
      },
    },
  },
  {
    name: "Waves",
    description: "Cool teal shades, calm and coastal.",
    theme: {
      colors: {
        background: "#E9F6F6",
        foreground: "#0C3636",
        card: "#FFFFFF",
        cardForeground: "#0C3636",
        accent: "#12897F",
        accentForeground: "#FFFFFF",
        muted: "#4C7574",
      },
    },
  },
  {
    name: "Blush",
    description: "Soft rose tones, romantic and gentle.",
    theme: {
      colors: {
        background: "#FDF2F4",
        foreground: "#4A1F28",
        card: "#FFFFFF",
        cardForeground: "#4A1F28",
        accent: "#D4698A",
        accentForeground: "#FFFFFF",
        muted: "#8C6670",
      },
    },
  },
  {
    name: "Midnight",
    description: "Dark and refined, for a formal affair.",
    theme: {
      colors: {
        background: "#121212",
        foreground: "#F0F0F0",
        card: "#1E1E1E",
        cardForeground: "#F0F0F0",
        accent: "#B08D57",
        accentForeground: "#121212",
        muted: "#A8A8A8",
      },
    },
  },
  {
    name: "Savanna",
    description: "Warm terracotta and sand, earthy and bold.",
    theme: {
      colors: {
        background: "#FBF3E7",
        foreground: "#3E2A1A",
        card: "#FFFFFF",
        cardForeground: "#3E2A1A",
        accent: "#C76B2A",
        accentForeground: "#FFFFFF",
        muted: "#8A6F58",
      },
    },
  },
];

export async function getThemeCatalog(): Promise<GalleryTheme[]> {
  return Promise.all(
    THEMES.map(async (item) => ({
      name: item.name,
      description: item.description,
      theme: item.theme,
      images: item.images ?? [],
      qrSvg: await generateQrSvg(`https://zuka-kappa.vercel.app/themes/${item.name.toLowerCase()}`),
    })),
  );
}
