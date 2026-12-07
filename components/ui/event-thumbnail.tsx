import type { ThemeConfig } from "@/lib/theme";

/**
 * A small per-event visual for list rows (dashboard home, decision 5.31)
 * — the uploaded card photo when there's one, otherwise a theme-colored
 * initial rather than a generic gray box or a fabricated photo. No
 * ImageResponse rendering here (unlike app/i/[token]/card-image): this
 * is a cheap, un-personalized thumbnail shown for every event in a
 * list, rendering a full composited card per row would be wasteful for
 * something this small.
 */
export function EventThumbnail({
  imageUrl,
  theme,
  eventName,
}: {
  imageUrl: string | null;
  theme: ThemeConfig;
  eventName: string;
}) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt=""
        className="h-14 w-14 shrink-0 rounded-lg object-cover"
      />
    );
  }

  return (
    <div
      aria-hidden
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border"
      style={{
        background: theme.colors.background,
        borderColor: theme.colors.accent,
        color: theme.colors.accent,
      }}
    >
      <span className="font-display text-xl font-semibold">
        {eventName.trim().charAt(0).toUpperCase() || "?"}
      </span>
    </div>
  );
}
