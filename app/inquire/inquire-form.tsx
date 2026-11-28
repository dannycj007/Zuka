"use client";

import { useActionState } from "react";
import { submitEnquiry, type EnquiryFormState } from "./actions";
import { Button } from "@/components/ui/button";

const initialState: EnquiryFormState = {};

const WHATSAPP_LINK = "https://wa.me/255709282900";
const CONTACT_EMAIL = "notifications@elmntrx.co.tz";

export function InquireForm() {
  const [state, formAction, pending] = useActionState(submitEnquiry, initialState);

  if (state.submitted) {
    return (
      <div className="text-center">
        <p className="font-display text-lg font-semibold">Thanks, got it!</p>
        <p className="mt-2 text-sm text-muted">
          We&apos;ll be in touch soon about your event. In a hurry? Reach us
          directly on WhatsApp or by email.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer">
            <Button type="button" variant="secondary">
              Message us on WhatsApp
            </Button>
          </a>
          <a href={`mailto:${CONTACT_EMAIL}`}>
            <Button type="button" variant="secondary">
              Email us
            </Button>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div>
      <form action={formAction} className="space-y-4">
        <div>
          <label htmlFor="full_name" className="field-label">
            Your name
          </label>
          <input id="full_name" name="full_name" type="text" required className="field-input" />
        </div>

        <div>
          <label htmlFor="phone" className="field-label">
            Phone number
          </label>
          <input
            id="phone"
            name="phone"
            type="text"
            required
            placeholder="0712 345 678"
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="email" className="field-label">
            Email (optional)
          </label>
          <input id="email" name="email" type="email" className="field-input" />
        </div>

        <div>
          <label htmlFor="event_type" className="field-label">
            What kind of event? (optional)
          </label>
          <input
            id="event_type"
            name="event_type"
            type="text"
            placeholder="e.g. Wedding, Birthday, Corporate event"
            className="field-input"
          />
        </div>

        <div>
          <label htmlFor="message" className="field-label">
            Tell us what you need
          </label>
          <textarea
            id="message"
            name="message"
            rows={4}
            required
            placeholder="Guest count, date, and what you're looking for"
            className="field-textarea"
          />
        </div>

        {state.error && (
          <p className="field-error" role="alert">
            {state.error}
          </p>
        )}

        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Sending…" : "Send enquiry"}
        </Button>
      </form>

      <div className="mt-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-xs text-muted">or</span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <a href={WHATSAPP_LINK} target="_blank" rel="noopener noreferrer" className="mt-6 block">
        <Button type="button" variant="secondary" className="w-full">
          Message us on WhatsApp instead
        </Button>
      </a>

      <a href={`mailto:${CONTACT_EMAIL}`} className="mt-3 block">
        <Button type="button" variant="secondary" className="w-full">
          Or email us at {CONTACT_EMAIL}
        </Button>
      </a>
    </div>
  );
}
