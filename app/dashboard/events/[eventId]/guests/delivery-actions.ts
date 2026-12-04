"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { nextAttemptNumber, recordDeliveryEvent, loadGuestForSend } from "@/lib/delivery/delivery-log";
import { HudumaSmsProvider } from "@/lib/delivery/hudumasms";
import { WhatsAppProvider } from "@/lib/delivery/whatsapp";
import type { DeliveryChannelName, SendMessageResult } from "@/lib/delivery/provider";
import { getInviteSmsText } from "@/lib/i18n";
import { getSiteUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_CARDS_BUCKET } from "@/lib/event-card-image";

/** The approved event_invite WhatsApp template requires an Image header
 * on every send (see DECISIONS.md, 5.26/5.27) — this generates a
 * short-lived signed URL for Meta to fetch once at send time, from the
 * same private bucket app/i/[token]/data.ts signs for the guest invite
 * page, via the service-role client since this already runs after
 * sendInvite's own ownership check, same posture as delivery-log.ts. */
async function cardImageHeaderUrl(cardImagePath: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data } = await admin.storage.from(EVENT_CARDS_BUCKET).createSignedUrl(cardImagePath, 300);
  return data?.signedUrl ?? null;
}

async function verifyGuestOwnership(eventId: string, guestId: string): Promise<boolean> {
  // Authenticated, RLS-scoped client — this is the ownership check, done
  // BEFORE anything touches the service-role client below.
  const supabase = await createClient();
  const { data } = await supabase
    .from("guests")
    .select("id")
    .eq("id", guestId)
    .eq("event_id", eventId)
    .maybeSingle();
  return Boolean(data);
}

/**
 * Builds the invite message and sends it directly and synchronously (see
 * DECISIONS.md, "5.1 revised again" — no queue, no pg_cron) via whichever
 * channel the organiser picked. Every attempt (success or failure) is
 * logged as a delivery_events row, which is the source of truth the
 * status page reads. A failed send is left as-is for the organiser to
 * retry manually — no automatic retry, and no automatic WhatsApp->SMS
 * fallback (decision 5.2's 2026-09-29 addition) — that would need
 * delivery-status webhooks this app doesn't process yet.
 */
async function sendNow(guestId: string, eventId: string, channel: DeliveryChannelName): Promise<void> {
  const context = await loadGuestForSend(guestId);
  if (!context) {
    throw new Error("Guest not found.");
  }

  const siteUrl = await getSiteUrl();
  const inviteUrl = `${siteUrl}/i/${context.inviteToken}`;

  const attemptNumber = await nextAttemptNumber(guestId);

  let result: SendMessageResult;

  if (channel === "whatsapp") {
    if (!context.cardImagePath) {
      // No API call at all — the approved template requires a header
      // image unconditionally, so this would fail on Meta's side anyway
      // (decision 5.27: require an image rather than a generic fallback).
      result = {
        ok: false,
        errorCode: "missing_card_image",
        errorMessage:
          "This event has no invitation card image yet. Upload one on the event's edit page before sending WhatsApp invites.",
      };
    } else {
      const headerImageUrl = await cardImageHeaderUrl(context.cardImagePath);
      result = !headerImageUrl
        ? {
            ok: false,
            errorCode: "card_image_unavailable",
            errorMessage: "Couldn't generate a link for this event's card image. Try again shortly.",
          }
        : await new WhatsAppProvider().send({
            to: context.phoneE164,
            text: "",
            templateParams: [context.fullName, context.eventName, inviteUrl],
            language: context.language,
            headerImageUrl,
          });
    }
  } else {
    result = await new HudumaSmsProvider().send({
      to: context.phoneE164,
      text: getInviteSmsText(context.language, context.fullName, context.eventName, inviteUrl),
    });
  }

  await recordDeliveryEvent({
    guestId,
    eventId,
    channel,
    provider: channel === "whatsapp" ? "whatsapp" : "hudumasms",
    status: result.ok ? "sent" : "failed",
    attemptNumber,
    providerMessageId: result.ok ? result.providerMessageId : null,
    errorCode: result.ok ? null : result.errorCode,
    errorMessage: result.ok ? null : result.errorMessage,
  });
}

export async function sendInvite(
  eventId: string,
  guestId: string,
  channel: DeliveryChannelName = "sms",
): Promise<void> {
  const owned = await verifyGuestOwnership(eventId, guestId);
  if (!owned) {
    throw new Error("Guest not found.");
  }

  await sendNow(guestId, eventId, channel);

  revalidatePath(`/dashboard/events/${eventId}/guests`);
  revalidatePath(`/dashboard/events/${eventId}/deliveries`);
}

/**
 * Sends both channels for one guest, logged as two separate
 * delivery_events rows (one per channel) — same as clicking "SMS" then
 * "WhatsApp" individually, just one click. Each call still writes its own
 * success/failure independently, so one channel failing never stops the
 * other from being attempted.
 */
export async function sendInviteBoth(eventId: string, guestId: string): Promise<void> {
  const owned = await verifyGuestOwnership(eventId, guestId);
  if (!owned) {
    throw new Error("Guest not found.");
  }

  await sendNow(guestId, eventId, "sms");
  await sendNow(guestId, eventId, "whatsapp");

  revalidatePath(`/dashboard/events/${eventId}/guests`);
  revalidatePath(`/dashboard/events/${eventId}/deliveries`);
}

/**
 * Sends to every guest who hasn't had a successful send attempt yet
 * (never sent, or last attempt failed) — not a blanket resend to
 * everyone, so it's safe to click again without re-messaging guests
 * who already received their invite. SMS only for now — bulk WhatsApp
 * send is left for a follow-up since it needs its own confirmation UX
 * (WhatsApp sends cost money per conversation once Business Verification
 * is done, unlike SMS's already-established per-message billing).
 */
export async function sendAllPending(eventId: string): Promise<{ count: number }> {
  const supabase = await createClient();
  const { data: guests } = await supabase
    .from("guests")
    .select("id")
    .eq("event_id", eventId)
    .or("latest_delivery_status.is.null,latest_delivery_status.eq.failed");

  const pending = guests ?? [];
  for (const guest of pending) {
    await sendNow(guest.id, eventId, "sms");
  }

  revalidatePath(`/dashboard/events/${eventId}/guests`);
  revalidatePath(`/dashboard/events/${eventId}/deliveries`);
  return { count: pending.length };
}
