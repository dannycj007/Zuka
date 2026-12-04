import { ImageResponse } from "next/og";
import { CARD_WIDTH, CARD_HEIGHT, type CardLayout } from "./card-layout";
import { loadCardFont } from "./card-fonts";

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
