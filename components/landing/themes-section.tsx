import { Reveal } from "@/components/ui/reveal";
import { ThemeGallery } from "./theme-gallery";
import { LinkButton } from "@/components/ui/button";
import { getThemeCatalog } from "@/lib/theme-catalog";

export async function ThemesSection() {
  const galleryThemes = await getThemeCatalog();

  return (
    <section id="themes" className="border-y border-border bg-surface/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-orange-light">
            Themes
          </p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            A card template for every celebration
          </h2>
          <p className="mt-3 text-base text-muted">
            Pick the one that fits your event, then tap a card for a closer
            look. See pricing below.
          </p>
        </Reveal>

        <ThemeGallery themes={galleryThemes} />

        <div className="mt-10 flex justify-center">
          <LinkButton href="/themes" variant="secondary">
            Our Work of Art
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
