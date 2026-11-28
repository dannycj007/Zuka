import { ImageIcon } from "./icons";
import { OrnamentDivider, CornerFrame } from "./ornaments";
import type { ThemeConfig } from "@/lib/theme";
import { themeCssVars } from "@/lib/theme";

/**
 * Presentational only — same visual language as the real invite page
 * (app/i/[token]/page.tsx) but with static demo content and no live
 * data: no Countdown, no working RsvpButtons, no real token. This is a
 * marketing preview, not a functional invite, so it deliberately never
 * calls Supabase or submits anything.
 *
 * The outer frame, corner marks, arched photo slot, and dividers are
 * deliberately CSS-only "formal invitation" framing rather than
 * hand-drawn floral SVG art — see DECISIONS.md, 2026-11-28: real
 * photography/illustration needs real licensed assets this project
 * doesn't have, so this is the honest ceiling without them.
 */
export function ThemePreviewCard({
  themeName,
  theme,
  qrSvg,
}: {
  themeName: string;
  theme: ThemeConfig;
  qrSvg: string;
}) {
  return (
    <div
      style={themeCssVars(theme)}
      className="w-full max-w-sm rounded-2xl bg-[var(--zuka-bg)] p-1.5 text-[var(--zuka-fg)]"
    >
      <div className="relative overflow-hidden rounded-xl border border-[var(--zuka-accent)]/60">
        <CornerFrame />

        <div className="flex flex-col gap-5 p-6">
          <div
            className="relative mx-auto aspect-[4/5] w-2/3 overflow-hidden border-2 border-[var(--zuka-accent)] bg-[var(--zuka-card)]"
            style={{ borderTopLeftRadius: "9999px", borderTopRightRadius: "9999px" }}
          >
            <div className="flex h-full flex-col items-center justify-center gap-1 text-[var(--zuka-muted)]">
              <ImageIcon className="h-6 w-6" />
              <span className="text-xs">Your photo here</span>
            </div>
          </div>

          <header className="text-center">
            <p className="text-xs opacity-70">Dear Amina Juma,</p>
            <h3 className="mt-1 font-display text-xl font-semibold leading-snug">
              You&apos;re invited to
              <br />
              Amina &amp; Baraka&apos;s Wedding
            </h3>
            <div className="mt-3">
              <OrnamentDivider />
            </div>
            <p className="mt-3 text-xs font-medium uppercase tracking-wide opacity-60">
              {themeName} theme
            </p>
          </header>

          <section className="rounded-xl bg-[var(--zuka-card)] p-4 text-[var(--zuka-card-fg)] shadow-sm">
            <h4 className="text-xs font-semibold uppercase tracking-wide opacity-70">
              Event details
            </h4>
            <dl className="mt-2 space-y-2 text-xs">
              <div>
                <dt className="opacity-60">When</dt>
                <dd className="font-medium">14 Dec 2026, 16:00</dd>
              </div>
              <div>
                <dt className="opacity-60">Where</dt>
                <dd className="font-medium">Ledger Plaza Garden, Dar es Salaam</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl bg-[var(--zuka-card)] p-4 text-[var(--zuka-card-fg)] shadow-sm">
            <p className="text-xs font-medium">Will you attend?</p>
            <div className="mt-2 flex gap-2">
              {["Yes", "Maybe", "No"].map((label) => (
                <span
                  key={label}
                  className="rounded-md border border-[var(--zuka-muted)] px-2.5 py-1 text-xs"
                >
                  {label}
                </span>
              ))}
            </div>
          </section>

          <div className="px-6">
            <OrnamentDivider />
          </div>

          <section className="flex flex-col items-center rounded-xl bg-[var(--zuka-card)] p-4 text-center text-[var(--zuka-card-fg)] shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
              Entry pass
            </p>
            <div
              className="mt-2 w-28 rounded-lg bg-white p-2"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
