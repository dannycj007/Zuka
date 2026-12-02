import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInvite, type InviteData } from "@/lib/get-invite";
import { EVENT_CARDS_BUCKET } from "@/lib/event-card-image";

export type InvitePageData = InviteData & { cardImageUrl: string | null };

/**
 * page.tsx, generateMetadata, and opengraph-image.tsx all need the same
 * invite lookup for one request. react's cache() memoizes per-request so
 * that's one DB round trip, not three.
 *
 * The admin (service-role) client is only used here to sign a URL for
 * the exact storage path get_invite() already returned for THIS guest's
 * own event, after get_invite()'s own SECURITY DEFINER token check — a
 * guest never supplies the path themselves, so there's no way to use
 * this to read another event's image.
 */
export const loadInvite = cache(
  async (token: string): Promise<InvitePageData | null> => {
    const supabase = await createClient();
    const invite = await getInvite(supabase, token);
    if (!invite) return null;

    let cardImageUrl: string | null = null;
    if (invite.cardImagePath) {
      const admin = createAdminClient();
      const { data } = await admin.storage
        .from(EVENT_CARDS_BUCKET)
        .createSignedUrl(invite.cardImagePath, 3600);
      cardImageUrl = data?.signedUrl ?? null;
    }

    return { ...invite, cardImageUrl };
  },
);
