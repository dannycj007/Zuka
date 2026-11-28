"use server";

import { createClient } from "@/lib/supabase/server";
import { sendNotificationEmail } from "@/lib/email";

export type EnquiryFormState = {
  error?: string;
  submitted?: boolean;
};

// Same mailbox as SMTP_USER — notifications@elmntrx.co.tz both sends
// and receives these, so nothing here needs the main info@ inbox's
// password. Not a secret itself, same reasoning as the WhatsApp number
// hardcoded in inquire-form.tsx rather than an env var.
const NOTIFY_EMAIL = "notifications@elmntrx.co.tz";

/**
 * Public lead-capture form, not account creation — there's still no
 * self-service signup (decision 5.8). Inserts via the regular RLS-scoped
 * client (enquiries_insert_public, 0010_enquiries.sql) rather than the
 * admin client; this is a plain public INSERT, no token/event to
 * validate first, so there's no reason to bypass RLS for it.
 */
export async function submitEnquiry(
  _prevState: EnquiryFormState,
  formData: FormData,
): Promise<EnquiryFormState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const eventType = String(formData.get("event_type") ?? "").trim();
  const message = String(formData.get("message") ?? "").trim();

  if (!fullName) return { error: "Enter your name." };
  if (!phone) return { error: "Enter a phone number we can reach you on." };
  if (!message) return { error: "Tell us a bit about your event." };

  const supabase = await createClient();
  const { error } = await supabase.from("enquiries").insert({
    full_name: fullName,
    phone,
    email: email || null,
    event_type: eventType || null,
    message,
  });

  if (error) {
    return { error: "Something went wrong — please try again." };
  }

  // Best-effort: the enquiry is already safely stored above, so a
  // failed notification email shouldn't make this look like it failed
  // to the person who just submitted it — only log it server-side.
  const emailResult = await sendNotificationEmail({
    to: NOTIFY_EMAIL,
    subject: `New enquiry from ${fullName}`,
    text: [
      `Name: ${fullName}`,
      `Phone: ${phone}`,
      email ? `Email: ${email}` : null,
      eventType ? `Event type: ${eventType}` : null,
      "",
      message,
    ]
      .filter((line) => line !== null)
      .join("\n"),
  });
  if (!emailResult.ok) {
    console.error("Enquiry notification email failed:", emailResult.error);
  }

  return { submitted: true };
}
