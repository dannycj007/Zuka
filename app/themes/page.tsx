import { LandingNav } from "@/components/landing/nav";
import { ThemeShowcase } from "@/components/landing/theme-showcase";
import { Footer } from "@/components/landing/footer";
import { WhatsAppFloat } from "@/components/landing/whatsapp-float";
import { LinkButton } from "@/components/ui/button";
import { getThemeCatalog } from "@/lib/theme-catalog";

export const metadata = {
  title: "Our Work of Art | ZukaEvents",
  description: "Every card template ZukaEvents offers, in full.",
};

export default async function ThemesPage() {
  const galleryThemes = await getThemeCatalog();

  return (
    <main className="flex flex-1 flex-col">
      <LandingNav />

      <section className="mx-auto w-full max-w-6xl px-4 py-16 text-center sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-brand-orange-light">
          Our Work of Art
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Every template, in full
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-base text-muted">
          Hand-drawn pieces and illustrations for every template, with a
          full invite preview for each. Pricing is the same across every
          template.
        </p>

        <ThemeShowcase themes={galleryThemes} />

        <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <LinkButton href="/inquire">Sign up</LinkButton>
          <LinkButton href="/#pricing" variant="secondary">
            See pricing
          </LinkButton>
        </div>
      </section>

      <Footer />
      <WhatsAppFloat />
    </main>
  );
}
