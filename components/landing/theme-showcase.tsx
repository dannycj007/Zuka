"use client";

import { useState } from "react";
import { Reveal } from "@/components/ui/reveal";
import { Button } from "@/components/ui/button";
import { ThemeArtTile } from "./theme-art-tile";
import { ThemePreviewModal } from "./theme-preview-modal";
import { PLACEHOLDER_IMAGE_SLOTS, type GalleryTheme } from "@/lib/theme-catalog";

/**
 * The full /themes ("Our Work of Art") page's per-theme section: name,
 * description, a gallery of artwork tiles (real hand-drawn pieces and
 * illustrations once the user supplies them, placeholder slots until
 * then — see lib/theme-catalog.ts), and a button into the same
 * full-invite preview modal the landing page's compact teaser uses.
 */
export function ThemeShowcase({ themes }: { themes: GalleryTheme[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const active = openIndex !== null ? themes[openIndex] : null;

  return (
    <>
      <div className="mt-12 space-y-14">
        {themes.map((item, i) => {
          const slots = Math.max(item.images.length, PLACEHOLDER_IMAGE_SLOTS);
          const tiles = Array.from({ length: slots }, (_, idx) => item.images[idx] ?? null);

          return (
            <Reveal key={item.name} delay={i * 40}>
              <div className="flex flex-col gap-6 text-left sm:flex-row sm:items-start">
                <div className="sm:w-56 sm:shrink-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ background: item.theme.colors.accent }}
                      aria-hidden
                    />
                    <h3 className="font-display text-xl font-semibold text-foreground">
                      {item.name}
                    </h3>
                  </div>
                  <p className="mt-2 text-sm text-muted">{item.description}</p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-4"
                    onClick={() => setOpenIndex(i)}
                  >
                    Preview full invite
                  </Button>
                </div>

                <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                  {tiles.map((src, idx) => (
                    <ThemeArtTile key={idx} src={src} alt={`${item.name} theme artwork`} />
                  ))}
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>

      <ThemePreviewModal theme={active} onClose={() => setOpenIndex(null)} />
    </>
  );
}
