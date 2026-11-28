import { ImageIcon } from "./icons";

/**
 * One slot in a theme's artwork gallery (theme-showcase.tsx). Renders
 * the real image when `src` is set; otherwise a placeholder matching
 * the rest of the site's "honest about missing artwork" placeholders
 * (theme-preview-card.tsx's photo frame, theme-gallery.tsx's card
 * header) rather than hiding the slot or faking content into it.
 */
export function ThemeArtTile({ src, alt }: { src: string | null; alt: string }) {
  if (src) {
    // Arbitrary future asset paths the user will drop into
    // public/themes/, not worth wiring through next/image's
    // remote-pattern config for.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className="aspect-square w-full rounded-lg border border-border object-cover transition-transform duration-200 hover:scale-[1.03] hover:shadow-lg"
      />
    );
  }

  return (
    <div
      aria-hidden
      className="animate-shimmer flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border text-muted transition-transform duration-200 hover:-translate-y-0.5"
    >
      <ImageIcon className="h-5 w-5" />
      <span className="text-[10px]">Coming soon</span>
    </div>
  );
}
