import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireEvent } from "@/lib/require-event";
import { updateCardLayout } from "@/app/dashboard/events/actions";
import { CardLayoutEditor } from "@/app/dashboard/events/[eventId]/card-layout/card-layout-editor";
import { EVENT_CARDS_BUCKET } from "@/lib/event-card-image";
import { parseCardLayout } from "@/lib/card-layout";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";

export default async function AdminCardLayoutPage({
  params,
}: PageProps<"/admin/events/[eventId]/card-layout">) {
  const { eventId } = await params;
  const supabase = await createClient();
  const event = await requireEvent(supabase, eventId);

  if (!event.card_image_path) {
    notFound();
  }

  const { data: signed } = await supabase.storage
    .from(EVENT_CARDS_BUCKET)
    .createSignedUrl(event.card_image_path, 3600);

  if (!signed?.signedUrl) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-lg">
      <PageHeader title="Name & QR placement" description={event.name} />
      <p className="mt-2 text-sm text-muted">
        Drag the name and QR code onto the right spot for your uploaded design, then{" "}
        <Link href={`/admin/events/${eventId}/edit`} className="underline">
          back to edit event
        </Link>
        .
      </p>
      <Card className="mt-6 p-6">
        <CardLayoutEditor
          eventId={eventId}
          imageUrl={signed.signedUrl}
          initialLayout={parseCardLayout(event.card_layout)}
          action={updateCardLayout.bind(null, eventId)}
        />
      </Card>
    </div>
  );
}
