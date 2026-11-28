"use client";

import { useEffect, useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { ThemePreviewCard } from "./theme-preview-card";
import { ImageIcon, CloseIcon } from "./icons";
import type { ThemeConfig } from "@/lib/theme";

export type GalleryTheme = {
  name: string;
  description: string;
  theme: ThemeConfig;
  qrSvg: string;
};

export function ThemeGallery({ themes }: { themes: GalleryTheme[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const active = openIndex !== null ? themes[openIndex] : null;

  useEffect(() => {
    if (active === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenIndex(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active]);

  return (
    <>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {themes.map((item, i) => (
          <Reveal key={item.name} delay={i * 60}>
            <button
              type="button"
              onClick={() => setOpenIndex(i)}
              className="w-full overflow-hidden rounded-xl border border-border bg-surface text-left transition-colors hover:border-border-strong"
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

      {active && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setOpenIndex(null)}
        >
          <div className="relative max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setOpenIndex(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white transition-colors hover:bg-black/60"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
            <ThemePreviewCard themeName={active.name} theme={active.theme} qrSvg={active.qrSvg} />
          </div>
        </div>
      )}
    </>
  );
}
