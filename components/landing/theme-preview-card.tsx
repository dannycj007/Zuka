import { ImageIcon } from "./icons";
import type { ThemeConfig } from "@/lib/theme";
import { themeCssVars } from "@/lib/theme";

/**
 * Presentational only — same visual language as the real invite page
 * (app/i/[token]/page.tsx) but with static demo content and no live
 * data: no Countdown, no working RsvpButtons, no real token. This is a
 * marketing preview, not a functional invite, so it deliberately never
 * calls Supabase or submits anything.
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
      className="w-full max-w-sm overflow-hidden rounded-2xl bg-[var(--zuka-bg)] text-[var(--zuka-fg)]"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex aspect-[16/9] items-center justify-center rounded-xl border-2 border-dashed border-[var(--zuka-muted)] bg-[var(--zuka-card)]">
          <div className="flex flex-col items-center gap-1 text-[var(--zuka-muted)]">
            <ImageIcon className="h-6 w-6" />
            <span className="text-xs">Your photo here</span>
          </div>
        </div>

        <header>
          <p className="text-xs opacity-70">Dear Amina Juma,</p>
          <h3 className="mt-1 text-lg font-semibold leading-snug">
            You&apos;re invited to Amina &amp; Baraka&apos;s Wedding
          </h3>
          <p className="mt-1 text-xs font-medium uppercase tracking-wide opacity-60">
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
  );
}
