import { ImageResponse } from "next/og";
import { CARD_WIDTH, CARD_HEIGHT, type CardLayout } from "./card-layout";
import { loadCardFont } from "./card-fonts";
import type { ThemeConfig } from "./theme";

/**
 * Composites one event's uploaded card photo with a guest's name and a
 * QR code, positioned per that event's CardLayout (decision 5.29).
 * Shared by two callers:
 *   - app/i/[token]/card-image (the real thing a guest/WhatsApp sees —
 *     the guest's real name, the saved layout)
 *   - app/dashboard/events/[eventId]/card-layout/preview (the editor's
 *     "see the real render" button — a placeholder name, an
 *     as-yet-unsaved layout from the query string)
 * so the two never drift out of sync on how a layout actually renders.
 */
export async function renderCardImage({
  imageUrl,
  guestName,
  qrDataUrl,
  layout,
}: {
  imageUrl: string;
  guestName: string;
  qrDataUrl: string;
  layout: CardLayout;
}): Promise<ImageResponse> {
  const font = await loadCardFont(layout.name.font);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative" }}>
        {/* Satori/ImageResponse JSX rendered server-side into a PNG, not
            browser HTML — next/image and alt text don't apply here. */}
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img
          src={imageUrl}
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          style={{ position: "absolute", inset: 0, objectFit: "cover" }}
        />
        <div
          style={{
            position: "absolute",
            left: `${layout.name.xPct}%`,
            top: `${layout.name.yPct}%`,
            transform: "translate(-50%, -50%)",
            display: "flex",
            whiteSpace: "nowrap",
            fontFamily: font.name,
            fontSize: layout.name.fontSize,
            color: layout.name.color,
          }}
        >
          {guestName}
        </div>
        <div
          style={{
            position: "absolute",
            left: `${layout.qr.xPct}%`,
            top: `${layout.qr.yPct}%`,
            transform: "translate(-50%, -50%)",
            display: "flex",
            background: "#ffffff",
            borderRadius: 14,
            padding: 10,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={qrDataUrl} width={layout.qr.size} height={layout.qr.size} />
        </div>
      </div>
    ),
    { width: CARD_WIDTH, height: CARD_HEIGHT, fonts: [font] },
  );
}

const CORNER_INSET = 48;
const CORNER_SIZE = 72;
const CORNER_THICKNESS = 3;

/**
 * Default card for an event with no uploaded photo — a decorative,
 * theme-colored card (corner frame + ornament divider, the same visual
 * language as the marketing site's theme-preview-card.tsx and
 * ornaments.tsx, ported to Satori-compatible inline styles since those
 * components use Tailwind classes and CSS custom properties, neither of
 * which Satori resolves) rather than the old plain-text header. Every
 * event gets a real, personalized card image this way — not just ones
 * with a custom upload — which also means WhatsApp sending no longer
 * needs to be blocked for events without one (see delivery-actions.ts).
 */
export async function renderThemedCardImage({
  theme,
  eventName,
  guestName,
  qrDataUrl,
}: {
  theme: ThemeConfig;
  eventName: string;
  guestName: string;
  qrDataUrl: string;
}): Promise<ImageResponse> {
  const [eventFont, nameFont] = await Promise.all([
    loadCardFont("playfair-display"),
    loadCardFont("eb-garamond"),
  ]);
  const accent = theme.colors.accent;

  const corner = (vertical: "top" | "bottom", horizontal: "left" | "right") => (
    <div
      key={`${vertical}-${horizontal}`}
      style={{
        position: "absolute",
        [vertical]: CORNER_INSET,
        [horizontal]: CORNER_INSET,
        width: CORNER_SIZE,
        height: CORNER_SIZE,
        display: "flex",
        [`border${vertical === "top" ? "Top" : "Bottom"}`]: `${CORNER_THICKNESS}px solid ${accent}`,
        [`border${horizontal === "left" ? "Left" : "Right"}`]: `${CORNER_THICKNESS}px solid ${accent}`,
      }}
    />
  );

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: theme.colors.background,
        }}
      >
        {corner("top", "left")}
        {corner("top", "right")}
        {corner("bottom", "left")}
        {corner("bottom", "right")}

        <div
          style={{
            position: "absolute",
            left: 110,
            right: 110,
            top: 0,
            bottom: 230,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              fontFamily: eventFont.name,
              fontSize: 62,
              lineHeight: 1.25,
              color: theme.colors.foreground,
            }}
          >
            {eventName}
          </div>

          <div style={{ display: "flex", alignItems: "center", marginTop: 34, width: 240 }}>
            <div style={{ display: "flex", flex: 1, height: 1, background: accent, opacity: 0.5 }} />
            <div
              style={{
                display: "flex",
                width: 9,
                height: 9,
                margin: "0 12px",
                background: accent,
                transform: "rotate(45deg)",
              }}
            />
            <div style={{ display: "flex", flex: 1, height: 1, background: accent, opacity: 0.5 }} />
          </div>

          <div
            style={{
              display: "flex",
              marginTop: 34,
              fontFamily: nameFont.name,
              fontSize: 42,
              color: theme.colors.muted,
            }}
          >
            {guestName}
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 96,
            transform: "translateX(-50%)",
            display: "flex",
            background: "#ffffff",
            borderRadius: 14,
            padding: 12,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={qrDataUrl} width={140} height={140} />
        </div>
      </div>
    ),
    { width: CARD_WIDTH, height: CARD_HEIGHT, fonts: [eventFont, nameFont] },
  );
}
