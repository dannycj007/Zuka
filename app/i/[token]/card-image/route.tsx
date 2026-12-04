import { loadInvite } from "../data";
import { generateQrDataUrl } from "@/lib/qr";
import { getSiteUrl } from "@/lib/site-url";
import { parseCardLayout } from "@/lib/card-layout";
import { parseThemeConfig } from "@/lib/theme";
import { renderCardImage, renderThemedCardImage } from "@/lib/card-image-render";

/**
 * One personalized card image per guest, requested as an actual image by:
 *   - the invite page's hero (app/i/[token]/page.tsx), as an <img> src
 *   - the WhatsApp send (delivery-actions.ts), as the template's
 *     required Image header (decision 5.27) — Meta fetches this URL
 *     directly, so the guest's name/QR need to be IN the image, an HTML
 *     overlay (as the web page alone could get away with) wouldn't
 *     reach WhatsApp at all.
 *
 * Two renders, chosen by whether the event has an uploaded card photo:
 *   - has one: the photo with the guest's name and QR baked in,
 *     positioned per that event's CardLayout (decision 5.29's
 *     drag-and-drop editor — a real uploaded design has its own artwork
 *     and its own specific spot for a name, not one-size-fits-all).
 *   - doesn't: a decorative, theme-colored card (decision 5.30) — every
 *     event gets a real personalized card this way, not just ones with
 *     a custom upload, which is also why WhatsApp sending no longer
 *     needs to be blocked for events without a photo (delivery-actions.ts
 *     used to do exactly that).
 *
 * Only 404s when the token itself doesn't resolve to a real invite at
 * all — there's always *some* image to render for a real one.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const invite = await loadInvite(token);

  if (!invite) {
    return new Response("Not found", { status: 404 });
  }

  const siteUrl = await getSiteUrl();
  const qrDataUrl = await generateQrDataUrl(`${siteUrl}/i/${token}`);

  if (invite.cardImageUrl) {
    return renderCardImage({
      imageUrl: invite.cardImageUrl,
      guestName: invite.fullName,
      qrDataUrl,
      layout: parseCardLayout(invite.cardLayout),
    });
  }

  return renderThemedCardImage({
    theme: parseThemeConfig(invite.themeConfig),
    eventName: invite.eventName,
    guestName: invite.fullName,
    qrDataUrl,
  });
}
