import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/profile";
import { formatTanzaniaDateTime } from "@/lib/tanzania-time";
import { parseThemeConfig } from "@/lib/theme";
import { EVENT_CARDS_BUCKET } from "@/lib/event-card-image";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { EventThumbnail } from "@/components/ui/event-thumbnail";

const STATUS_VARIANT: Record<string, BadgeVariant> = {
  draft: "default",
  live: "success",
  closed: "default",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const result = await getProfile(supabase);
  if (!result) redirect("/login");
  const { user, profile } = result;

  // Admin has no personal "my events" list — their home is /admin, which
  // sees every event. Only land here at all via requireAnyRole letting
  // them into this route tree for the guest/delivery pages.
  if (profile.role === "admin") {
    redirect("/admin");
  }

  const { data: assignments } = await supabase
    .from("event_assignments")
    .select("event_id")
    .eq("user_id", user.id)
    .eq("role", "customer");

  const eventIds = (assignments ?? []).map((a) => a.event_id);

  const { data: events } = eventIds.length
    ? await supabase
        .from("events")
        .select("id, name, starts_at, status, theme_id, card_image_path")
        .in("id", eventIds)
        .order("starts_at", { ascending: true })
    : { data: [] };

  // One lookup for every theme these events use (same batched-lookup
  // pattern as admin's org-name lookup on /admin), rather than one query
  // per card — visual polish only (decision 5.31), not the stats version
  // of this page, so this is the only extra data fetched.
  const themeIds = [...new Set((events ?? []).map((e) => e.theme_id).filter(Boolean))] as string[];
  const { data: themeRows } = themeIds.length
    ? await supabase.from("themes").select("id, config").in("id", themeIds)
    : { data: [] };
  const themeById = new Map((themeRows ?? []).map((t) => [t.id, parseThemeConfig(t.config)]));

  const cards = await Promise.all(
    (events ?? []).map(async (event) => {
      let imageUrl: string | null = null;
      if (event.card_image_path) {
        const { data } = await supabase.storage
          .from(EVENT_CARDS_BUCKET)
          .createSignedUrl(event.card_image_path, 3600);
        imageUrl = data?.signedUrl ?? null;
      }
      return {
        event,
        imageUrl,
        theme: event.theme_id ? themeById.get(event.theme_id) ?? parseThemeConfig(null) : parseThemeConfig(null),
      };
    }),
  );

  return (
    <div>
      <PageHeader eyebrow={profile.full_name ?? profile.email} title="Your events" />

      {cards.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center gap-2 px-6 py-16 text-center">
          <p className="font-display text-lg font-semibold">No events yet</p>
          <p className="text-sm text-muted">
            Your ZukaEvents admin will set up your event and give you
            access — nothing to do here until then.
          </p>
        </Card>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {cards.map(({ event, imageUrl, theme }) => (
            <li key={event.id}>
              <Link href={`/dashboard/events/${event.id}`}>
                <Card className="flex items-center gap-4 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-border-strong hover:shadow-lg hover:shadow-black/20">
                  <EventThumbnail imageUrl={imageUrl} theme={theme} eventName={event.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{event.name}</p>
                    <p className="mt-1 text-sm text-muted">
                      {formatTanzaniaDateTime(event.starts_at)}
                    </p>
                  </div>
                  <Badge variant={STATUS_VARIANT[event.status] ?? "default"}>
                    {event.status}
                  </Badge>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
