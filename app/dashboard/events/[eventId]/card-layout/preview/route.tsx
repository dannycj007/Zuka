import { createClient } from "@/lib/supabase/server";
import { EVENT_CARDS_BUCKET } from "@/lib/event-card-image";
import { generateQrDataUrl } from "@/lib/qr";
import { parseCardLayout } from "@/lib/card-layout";
import { renderCardImage } from "@/lib/card-image-render";

/**
 * Authenticated "see the real render" preview for the card-layout editor
 * (decision 5.29) — takes an as-yet-UNSAVED layout from the query string
 * so the organiser can confirm exactly how a change will look before
 * committing it, using the same renderCardImage() the real guest-facing
 * app/i/[token]/card-image route uses, so there's no drift between what
 * this shows and what a guest actually gets.
 *
 * No `requireEvent()` here (that calls next/navigation's notFound(),
 * which only works in page/layout rendering, not a Route Handler) — the
 * RLS-scoped client simply returns no row for an event this caller
 * doesn't have auth_owns_event() on, same effect via a plain 404.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ eventId: string }> },
) {
  const { eventId } = await params;
  const supabase = await createClient();

  const { data: event } = await supabase
    .from("events")
    .select("card_image_path")
    .eq("id", eventId)
    .maybeSingle();

  if (!event || !event.card_image_path) {
    return new Response("Not found", { status: 404 });
  }

  const { data: signed } = await supabase.storage
    .from(EVENT_CARDS_BUCKET)
    .createSignedUrl(event.card_image_path, 300);
  if (!signed?.signedUrl) {
    return new Response("Not found", { status: 404 });
  }

  const layoutParam = new URL(request.url).searchParams.get("layout");
  let layout;
  try {
    layout = parseCardLayout(layoutParam ? JSON.parse(layoutParam) : null);
  } catch {
    layout = parseCardLayout(null);
  }

  const qrDataUrl = await generateQrDataUrl("https://zuka.elmntrx.co.tz/i/preview");

  return renderCardImage({
    imageUrl: signed.signedUrl,
    guestName: "Guest Name",
    qrDataUrl,
    layout,
  });
}
