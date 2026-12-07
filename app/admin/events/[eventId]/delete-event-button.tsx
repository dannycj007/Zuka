"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";

/**
 * Deleting an event is permanent and cascades through every guest,
 * RSVP, check-in, and delivery record tied to it (see deleteEvent() in
 * ../actions.ts) — a plain confirm() dialog isn't enough friction for
 * something this destructive, so this asks the admin to type the exact
 * event name before the real delete button activates, same pattern as
 * GitHub's repo-deletion confirmation.
 */
export function DeleteEventButton({
  eventName,
  action,
}: {
  eventName: string;
  action: () => Promise<{ error?: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const matches = confirmText.trim() === eventName;

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  if (!open) {
    return (
      <Button type="button" variant="danger" size="sm" onClick={() => setOpen(true)}>
        Delete event
      </Button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      onClick={() => !pending && setOpen(false)}
    >
      <div
        className="w-full max-w-sm rounded-xl border border-border bg-surface p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-lg font-semibold text-foreground">Delete this event?</h2>
        <p className="mt-2 text-sm text-muted">
          This permanently deletes <span className="font-medium text-foreground">{eventName}</span>,
          every guest on its list, their RSVPs and check-in history, and its uploaded card image.
          This cannot be undone.
        </p>
        <label htmlFor="confirm-name" className="field-label mt-4 block">
          Type the event name to confirm
        </label>
        <input
          id="confirm-name"
          type="text"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={eventName}
          className="field-input"
          autoFocus
        />
        {error && (
          <p className="field-error mt-2" role="alert">
            {error}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={pending}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            disabled={!matches || pending}
            onClick={handleDelete}
          >
            {pending ? "Deleting…" : "Delete permanently"}
          </Button>
        </div>
      </div>
    </div>
  );
}
