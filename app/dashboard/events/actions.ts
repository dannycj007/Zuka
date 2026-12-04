"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseTanzaniaLocalDateTime } from "@/lib/tanzania-time";
import {
  readEventFields,
  validateEventFields,
  resolveLocationField,
} from "@/lib/event-form-fields";
import {
  EVENT_CARDS_BUCKET,
  cardImagePath,
  validateCardImageFile,
} from "@/lib/event-card-image";
import { parseCardLayout, type CardLayout } from "@/lib/card-layout";
import type { Database, EventStatus } from "@/lib/types/database";

export type EventFormState = {
  error?: string;
};

/**
 * Event creation is admin-only now (see app/admin/events/actions.ts and
 * DECISIONS.md's 2026-10-10 "Platform roles" entry) — events RLS blocks
 * a customer insert outright. This file keeps only updateEvent: the
 * assigned customer (or admin) can still edit an event's own details
 * after it's created, which both /dashboard and /admin's edit pages use.
 */
export async function updateEvent(
  eventId: string,
  _prevState: EventFormState,
  formData: FormData,
): Promise<EventFormState> {
  const fields = readEventFields(formData);
  const fieldError = validateEventFields(fields);
  if (fieldError) return { error: fieldError };

  const startsAt = parseTanzaniaLocalDateTime(fields.startsAtLocal);
  if (!startsAt) return { error: "That date and time isn't valid." };

  const status = String(formData.get("status") ?? "draft") as EventStatus;
  if (!["draft", "live", "closed"].includes(status)) {
    return { error: "Choose a valid status." };
  }

  const location = await resolveLocationField(fields.locationLink);
  if (location.provided && location.lat === null) {
    return {
      error:
        'Couldn\'t read a location from that. Paste a full Google Maps link (or just "lat,lng"), or leave it blank to keep the current one.',
    };
  }

  const supabase = await createClient();

  const updateData: Database["public"]["Tables"]["events"]["Update"] = {
    name: fields.name,
    event_type: fields.eventType,
    starts_at: startsAt.toISOString(),
    venue_name: fields.venueName || null,
    venue_address: fields.venueAddress || null,
    language: fields.language,
    theme_id: fields.themeId,
    status,
  };
  // Left blank on edit: don't touch venue_lat/lng, so saving other
  // changes never silently clears a location someone already set.
  if (location.provided) {
    updateData.venue_lat = location.lat;
    updateData.venue_lng = location.lng;
  }

  // Card image: an actual file upload replaces it, the checkbox clears
  // it, and doing neither leaves whatever's already on the event alone
  // (same "don't touch unless the form actually says so" pattern as
  // venue_lat/lng above).
  //
  // Wrapped in try/catch so a storage-layer failure surfaces as a normal
  // form error instead of an uncaught exception, which Next.js otherwise
  // turns into an opaque "A server error occurred" page with no detail
  // visible to the person using the form.
  const cardImageFile = formData.get("card_image");
  const removeCardImage = formData.get("remove_card_image") === "on";
  const path = cardImagePath(eventId);

  try {
    if (cardImageFile instanceof File && cardImageFile.size > 0) {
      const fileError = validateCardImageFile(cardImageFile);
      if (fileError) return { error: fileError };

      const { error: uploadError } = await supabase.storage
        .from(EVENT_CARDS_BUCKET)
        .upload(path, cardImageFile, { upsert: true, contentType: cardImageFile.type });
      if (uploadError) {
        return { error: `Couldn't upload that image: ${uploadError.message}` };
      }
      updateData.card_image_path = path;
    } else if (removeCardImage) {
      await supabase.storage.from(EVENT_CARDS_BUCKET).remove([path]);
      updateData.card_image_path = null;
    }
  } catch (err) {
    return {
      error: `Image upload failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  const { error } = await supabase.from("events").update(updateData).eq("id", eventId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/dashboard/events/${eventId}`);
  redirect(`/dashboard/events/${eventId}`);
}

/**
 * Saves the card-layout editor's drag-and-drop result (decision 5.29).
 * parseCardLayout() does double duty here as both normalizer and
 * validator — it already clamps every field to a sane range and falls
 * back field-by-field on anything malformed, so there's no separate
 * validation step before the write.
 */
export async function updateCardLayout(
  eventId: string,
  layout: CardLayout,
): Promise<{ error?: string }> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("events")
    .update({ card_layout: parseCardLayout(layout) })
    .eq("id", eventId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/dashboard/events/${eventId}/card-layout`);
  revalidatePath(`/dashboard/events/${eventId}/edit`);
  return {};
}
