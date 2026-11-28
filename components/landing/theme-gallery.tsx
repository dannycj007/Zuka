"use client";

import { useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { ThemePreviewModal } from "./theme-preview-modal";
import { ImageIcon } from "./icons";
import type { GalleryTheme } from "@/lib/theme-catalog";

export type { GalleryTheme };

export function ThemeGallery({ themes }: { themes: GalleryTheme[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const active = openIndex !== null ? themes[openIndex] : null;

  return (
    <>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {themes.map((item, i) => (
          <Reveal key={item.name} delay={i * 60}>
            <button
              type="button"
              onClick={() => setOpenIndex(i)}
              className="w-full overflow-hidden rounded-xl border border-border bg-surface text-left shadow-none transition-all duration-200 hover:-translate-y-1 hover:border-border-strong hover:shadow-xl hover:shadow-black/30"
            >
              <div
                className="flex h-28 items-center justify-center"
                style={{ background: item.theme.colors.background }}
              >
                <div
                  className="flex flex-col items-center gap-1"
                  style={{ color: item.theme.colors.muted }}
                >
                  <ImageIcon className="h-5 w-5" />
                  <span className="text-[10px]">Your photo here</span>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-foreground">
                    {item.name}
                  </h3>
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: item.theme.colors.accent }}
                    aria-hidden
                  />
                </div>
                <p className="mt-1.5 text-xs text-muted">{item.description}</p>
                <p className="mt-2 text-xs font-medium text-brand-orange-light">
                  Tap to preview
                </p>
              </div>
            </button>
          </Reveal>
        ))}
      </div>

      <ThemePreviewModal theme={active} onClose={() => setOpenIndex(null)} />
    </>
  );
}
