/**
 * Where the guest's name and QR code land on a real uploaded invitation
 * design (decision 5.29) — every design has its own artwork and its own
 * blank spot for a name, so this is configurable per event rather than
 * a fixed position, unlike decision 5.28's one-size layout.
 *
 * x/yPct are the CENTER point of each element, as a percentage of the
 * card's canonical render size (CARD_WIDTH x CARD_HEIGHT), so the same
 * layout scales correctly whether it's rendered at full size (the real
 * card image) or a smaller preview (the editor).
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export type CardFontId =
  | "great-vibes"
  | "dancing-script"
  | "playfair-display"
  | "cormorant-garamond"
  | "eb-garamond";

export const CARD_FONTS: { id: CardFontId; label: string; cssFamily: string }[] = [
  { id: "great-vibes", label: "Great Vibes (elegant script)", cssFamily: "'Great Vibes', cursive" },
  { id: "dancing-script", label: "Dancing Script (flowing script)", cssFamily: "'Dancing Script', cursive" },
  { id: "playfair-display", label: "Playfair Display (bold serif)", cssFamily: "'Playfair Display', serif" },
  { id: "cormorant-garamond", label: "Cormorant Garamond (classic serif)", cssFamily: "'Cormorant Garamond', serif" },
  { id: "eb-garamond", label: "EB Garamond (plain serif)", cssFamily: "'EB Garamond', serif" },
];

const CARD_FONT_IDS = CARD_FONTS.map((f) => f.id);

export type CardLayout = {
  name: {
    xPct: number;
    yPct: number;
    fontSize: number;
    font: CardFontId;
    color: string;
  };
  qr: {
    xPct: number;
    yPct: number;
    size: number;
  };
};

export const DEFAULT_CARD_LAYOUT: CardLayout = {
  name: { xPct: 50, yPct: 50, fontSize: 48, font: "playfair-display", color: "#2b2420" },
  qr: { xPct: 12, yPct: 88, size: 120 },
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{3,8}$/.test(value);
}

function clampPct(value: number): number {
  return Math.min(100, Math.max(0, value));
}

/** Defensively normalizes an arbitrary jsonb value into a complete
 * CardLayout, falling back field-by-field to the default — same pattern
 * as lib/theme.ts's parseThemeConfig, for the same reason: the card
 * image route must never break because of a malformed or partial
 * layout. */
export function parseCardLayout(raw: unknown): CardLayout {
  if (!raw || typeof raw !== "object") return DEFAULT_CARD_LAYOUT;

  const nameRaw = (raw as { name?: unknown }).name;
  const qrRaw = (raw as { qr?: unknown }).qr;
  const name = nameRaw && typeof nameRaw === "object" ? (nameRaw as Record<string, unknown>) : {};
  const qr = qrRaw && typeof qrRaw === "object" ? (qrRaw as Record<string, unknown>) : {};

  return {
    name: {
      xPct: isFiniteNumber(name.xPct) ? clampPct(name.xPct) : DEFAULT_CARD_LAYOUT.name.xPct,
      yPct: isFiniteNumber(name.yPct) ? clampPct(name.yPct) : DEFAULT_CARD_LAYOUT.name.yPct,
      fontSize: isFiniteNumber(name.fontSize)
        ? Math.min(140, Math.max(16, name.fontSize))
        : DEFAULT_CARD_LAYOUT.name.fontSize,
      font: CARD_FONT_IDS.includes(name.font as CardFontId)
        ? (name.font as CardFontId)
        : DEFAULT_CARD_LAYOUT.name.font,
      color: isHexColor(name.color) ? name.color : DEFAULT_CARD_LAYOUT.name.color,
    },
    qr: {
      xPct: isFiniteNumber(qr.xPct) ? clampPct(qr.xPct) : DEFAULT_CARD_LAYOUT.qr.xPct,
      yPct: isFiniteNumber(qr.yPct) ? clampPct(qr.yPct) : DEFAULT_CARD_LAYOUT.qr.yPct,
      size: isFiniteNumber(qr.size) ? Math.min(300, Math.max(60, qr.size)) : DEFAULT_CARD_LAYOUT.qr.size,
    },
  };
}
