/** Shared between the edit-event server action and the public invite page
 * — the bucket name and validation rules for a customer's uploaded
 * invite-card image (see supabase/migrations/0012_event_card_image.sql). */

export const EVENT_CARDS_BUCKET = "event-cards";

export const ALLOWED_CARD_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const MAX_CARD_IMAGE_BYTES = 5 * 1024 * 1024;

/** No extension — always exactly one object per event, overwritten on
 * each new upload, so a customer switching from .jpg to .png never
 * leaves a stale file behind under a different key. */
export function cardImagePath(eventId: string): string {
  return `${eventId}/card`;
}

export function validateCardImageFile(file: File): string | null {
  if (!ALLOWED_CARD_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_CARD_IMAGE_TYPES)[number])) {
    return "Image must be a JPEG, PNG, or WebP file.";
  }
  if (file.size > MAX_CARD_IMAGE_BYTES) {
    return "Image must be 5MB or smaller.";
  }
  return null;
}
