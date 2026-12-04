import { createClient } from "@/lib/supabase/server";
import { requireEvent } from "@/lib/require-event";
import { updateEvent } from "../../actions";
import { EditEventForm } from "./edit-event-form";
import { EVENT_CARDS_BUCKET } from "@/lib/event-card-image";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";

export default async function EditEventPage({
  params,
}: PageProps<"/dashboard/events/[eventId]/edit">) {
  const { eventId } = await params;
  const supabase = await createClient();
  const event = await requireEvent(supabase, eventId);
  const { data: themes } = await supabase
    .from("themes")
    .select("id, name")
    .order("name", { ascending: true });

  let currentImageUrl: string | null = null;
  if (event.card_image_path) {
    const { data } = await supabase.storage
      .from(EVENT_CARDS_BUCKET)
      .createSignedUrl(event.card_image_path, 3600);
    currentImageUrl = data?.signedUrl ?? null;
  }

  return (
    <div className="mx-auto w-full max-w-lg">
      <PageHeader title="Edit event" description={event.name} />
      <Card className="mt-6 p-6">
        <EditEventForm
          event={event}
          themes={themes ?? []}
          currentImageUrl={currentImageUrl}
          cardLayoutHref={`/dashboard/events/${eventId}/card-layout`}
          action={updateEvent.bind(null, eventId)}
        />
      </Card>
    </div>
  );
}
