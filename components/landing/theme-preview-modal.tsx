"use client";

import { useEffect } from "react";
import { ThemePreviewCard } from "./theme-preview-card";
import { CloseIcon } from "./icons";
import type { GalleryTheme } from "@/lib/theme-catalog";

/**
 * Shared between theme-gallery.tsx (the landing page's compact teaser)
 * and theme-showcase.tsx (the full /themes artwork gallery) so the
 * preview-modal behavior — Escape to close, click-outside to close —
 * lives in exactly one place.
 */
export function ThemePreviewModal({
  theme,
  onClose,
}: {
  theme: GalleryTheme | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!theme) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [theme, onClose]);

  if (!theme) return null;

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="animate-modal-pop relative max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close preview"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
        <ThemePreviewCard themeName={theme.name} theme={theme.theme} qrSvg={theme.qrSvg} />
      </div>
    </div>
  );
}
