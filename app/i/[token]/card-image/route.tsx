import { loadInvite } from "../data";
import { generateQrDataUrl } from "@/lib/qr";
import { getSiteUrl } from "@/lib/site-url";
import { parseCardLayout } from "@/lib/card-layout";
import { renderCardImage } from "@/lib/card-image-render";

/**
 * One personalized card image per guest: their uploaded event's card
 * photo, with the guest's name and their check-in QR baked directly
 * into the pixels (not an HTML overlay), positioned per that event's
 * CardLayout (decision 5.29 — configured via the drag-and-drop editor
 * at /dashboard/events/[eventId]/card-layout, since a real uploaded
 * invitation design has its own artwork and its own specific spot for a
 * name, not a one-size-fits-all placement). Requested as an actual
 * image by:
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
  const layout = parseCardLayout(invite.cardLayout);

  return renderCardImage({
    imageUrl: invite.cardImageUrl,
    guestName: invite.fullName,
    qrDataUrl,
    layout,
  });
}
