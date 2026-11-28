import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/profile";
import { formatTanzaniaDateTime } from "@/lib/tanzania-time";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";

export default async function AdminEnquiriesPage() {
  const supabase = await createClient();
  await requireRole(supabase, "admin");

  const { data: enquiries } = await supabase
    .from("enquiries")
    .select("id, full_name, phone, email, event_type, message, created_at")
    .order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader eyebrow="Admin" title="Enquiries" />

      {!enquiries || enquiries.length === 0 ? (
        <Card className="mt-8 flex flex-col items-center gap-2 px-6 py-16 text-center">
          <p className="font-display text-lg font-semibold">No enquiries yet</p>
          <p className="text-sm text-muted">
            Submissions from the public &quot;Sign up&quot; form on the
            website will show up here.
          </p>
        </Card>
      ) : (
        <div className="mt-6 space-y-4">
          {enquiries.map((enquiry) => (
            <Card key={enquiry.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-display text-base font-semibold text-foreground">
                    {enquiry.full_name}
                  </p>
                  <p className="text-sm text-muted-strong">
                    {enquiry.phone}
                    {enquiry.email ? ` · ${enquiry.email}` : ""}
                    {enquiry.event_type ? ` · ${enquiry.event_type}` : ""}
                  </p>
                </div>
                <p className="text-xs text-muted">
                  {formatTanzaniaDateTime(enquiry.created_at)}
                </p>
              </div>
              <p className="mt-3 text-sm text-foreground">{enquiry.message}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
