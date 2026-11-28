"use server";

import { createClient } from "@/lib/supabase/server";

export type EnquiryFormState = {
  error?: string;
  submitted?: boolean;
};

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

  return { submitted: true };
}
