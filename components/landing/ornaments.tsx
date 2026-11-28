/**
 * Small decorative elements for the theme preview, built the same
 * "no new dependency" way as icons.tsx — pure CSS/SVG, colored via the
 * theme's own --zuka-accent variable so they work across every palette
 * without per-theme special-casing.
 */

export function OrnamentDivider() {
  return (
    <div aria-hidden className="flex items-center gap-2">
      <span className="h-px flex-1 bg-[var(--zuka-accent)] opacity-40" />
      <span className="h-1.5 w-1.5 rotate-45 bg-[var(--zuka-accent)]" />
      <span className="h-px flex-1 bg-[var(--zuka-accent)] opacity-40" />
    </div>
  );
}

const CORNER_POSITION: Record<"tl" | "tr" | "bl" | "br", string> = {
  tl: "left-2 top-2 border-l-2 border-t-2 rounded-tl-[3px]",
  tr: "right-2 top-2 border-r-2 border-t-2 rounded-tr-[3px]",
  bl: "left-2 bottom-2 border-l-2 border-b-2 rounded-bl-[3px]",
  br: "right-2 bottom-2 border-r-2 border-b-2 rounded-br-[3px]",
};

export function CornerFrame() {
  return (
    <>
      {(Object.keys(CORNER_POSITION) as Array<keyof typeof CORNER_POSITION>).map((pos) => (
        <span
          key={pos}
          aria-hidden
          className={`pointer-events-none absolute h-5 w-5 border-[var(--zuka-accent)] opacity-70 ${CORNER_POSITION[pos]}`}
        />
      ))}
    </>
  );
}
