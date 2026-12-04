import { ImageResponse } from "next/og";
import { loadInvite } from "../data";
import { generateQrDataUrl } from "@/lib/qr";
import { getSiteUrl } from "@/lib/site-url";
import { getDictionary } from "@/lib/i18n";

const WIDTH = 1080;
const HEIGHT = 1350;

/**
 * One personalized card image per guest: their uploaded event's card
 * photo, with the guest's name, the event name, and their check-in QR
 * baked directly into the pixels (not an HTML overlay) — this file is
 * requested as an actual image by:
 *   - the invite page's hero (app/i/[token]/page.tsx), as an <img> src
 *   - the WhatsApp send (delivery-actions.ts), as the template's
 *     required Image header (decision 5.27) — Meta fetches this URL
 *     directly, so the guest's name/QR need to be IN the image, an HTML
 *     overlay (as the web page alone could get away with) wouldn't
 *     reach WhatsApp at all.
 *
 * 404s when the event has no uploaded card image — callers fall back to
 * their own plain-text/no-image behavior in that case rather than
 * rendering a broken image.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const invite = await loadInvite(token);

  if (!invite || !invite.cardImageUrl) {
    return new Response("Not found", { status: 404 });
  }

  const siteUrl = await getSiteUrl();
  const qrDataUrl = await generateQrDataUrl(`${siteUrl}/i/${token}`);
  const dict = getDictionary(invite.language);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative" }}>
        {/* These <img> tags are Satori/ImageResponse JSX, rendered server-side
            into a PNG, not browser HTML — next/image and alt text don't apply. */}
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img
          src={invite.cardImageUrl}
          width={WIDTH}
          height={HEIGHT}
          style={{ position: "absolute", inset: 0, objectFit: "cover" }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            background:
              "linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.2) 45%, rgba(0,0,0,0) 65%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 56,
            right: 56,
            bottom: 248,
            display: "flex",
            flexDirection: "column",
            color: "#ffffff",
          }}
        >
          <div style={{ display: "flex", fontSize: 32, opacity: 0.9 }}>{dict.greeting(invite.fullName)}</div>
          <div
            style={{
              display: "flex",
              fontSize: 50,
              fontWeight: 700,
              marginTop: 10,
              lineHeight: 1.15,
            }}
          >
            {dict.invitedTo(invite.eventName)}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 56,
            bottom: 56,
            display: "flex",
            background: "#ffffff",
            borderRadius: 16,
            padding: 14,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={qrDataUrl} width={150} height={150} />
        </div>
      </div>
    ),
    { width: WIDTH, height: HEIGHT },
  );
}
