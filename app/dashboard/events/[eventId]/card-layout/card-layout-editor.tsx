"use client";

import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  CARD_FONTS,
  CARD_WIDTH,
  CARD_HEIGHT,
  DEFAULT_CARD_LAYOUT,
  type CardLayout,
} from "@/lib/card-layout";
import { Button } from "@/components/ui/button";
import { PREVIEW_FONT_FAMILY } from "./preview-fonts";

const PREVIEW_WIDTH = 340;
const PREVIEW_HEIGHT = Math.round((PREVIEW_WIDTH / CARD_WIDTH) * CARD_HEIGHT);
const PREVIEW_SCALE = PREVIEW_WIDTH / CARD_WIDTH;

type DragTarget = "name" | "qr" | null;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function CardLayoutEditor({
  eventId,
  imageUrl,
  initialLayout,
  action,
}: {
  eventId: string;
  imageUrl: string;
  initialLayout: CardLayout;
  action: (layout: CardLayout) => Promise<{ error?: string }>;
}) {
  const [layout, setLayout] = useState<CardLayout>(initialLayout);
  const [dragging, setDragging] = useState<DragTarget>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const movePoint = useCallback(
    (key: Exclude<DragTarget, null>, clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const xPct = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
      const yPct = clamp(((clientY - rect.top) / rect.height) * 100, 0, 100);
      setLayout((prev) => ({ ...prev, [key]: { ...prev[key], xPct, yPct } }));
    },
    [],
  );

  const onPointerDown = (key: Exclude<DragTarget, null>) => (e: ReactPointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(key);
    movePoint(key, e.clientX, e.clientY);
  };

  const onPointerMove = (key: Exclude<DragTarget, null>) => (e: ReactPointerEvent) => {
    if (dragging !== key) return;
    movePoint(key, e.clientX, e.clientY);
  };

  const onPointerUp = () => setDragging(null);

  async function handlePreview() {
    setPreviewLoading(true);
    try {
      // Always the /dashboard path, even when this editor is rendered
      // under /admin (app/admin/events/[eventId]/card-layout/page.tsx
      // reuses this same component) — there's only one preview route,
      // not one per surface, and it authorizes by auth_owns_event()
      // (true for admins too), not by which prefix the request came
      // through, same reuse pattern as the updateEvent Server Action.
      const params = new URLSearchParams({ layout: JSON.stringify(layout) });
      const res = await fetch(`/dashboard/events/${eventId}/card-layout/preview?${params}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Preview failed to render.");
      const blob = await res.blob();
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    } catch {
      setError("Couldn't generate the real preview. Try again.");
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const result = await action(layout);
      if (result.error) {
        setError(result.error);
      } else {
        setSaved(true);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div
          ref={containerRef}
          className="relative mx-auto touch-none overflow-hidden rounded-xl border border-border select-none"
          style={{ width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt="Card background"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />

          <div
            onPointerDown={onPointerDown("name")}
            onPointerMove={onPointerMove("name")}
            onPointerUp={onPointerUp}
            className="absolute cursor-move whitespace-nowrap rounded px-1 ring-2 ring-transparent hover:ring-white/70"
            style={{
              left: `${layout.name.xPct}%`,
              top: `${layout.name.yPct}%`,
              transform: "translate(-50%, -50%)",
              fontFamily: PREVIEW_FONT_FAMILY[layout.name.font],
              fontSize: layout.name.fontSize * PREVIEW_SCALE,
              color: layout.name.color,
            }}
          >
            Guest Name
          </div>

          <div
            onPointerDown={onPointerDown("qr")}
            onPointerMove={onPointerMove("qr")}
            onPointerUp={onPointerUp}
            className="absolute flex cursor-move items-center justify-center rounded-md bg-white text-[10px] font-semibold text-black/60 ring-2 ring-transparent hover:ring-black/40"
            style={{
              left: `${layout.qr.xPct}%`,
              top: `${layout.qr.yPct}%`,
              width: layout.qr.size * PREVIEW_SCALE + 10,
              height: layout.qr.size * PREVIEW_SCALE + 10,
              transform: "translate(-50%, -50%)",
            }}
          >
            QR
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-muted">
          Drag the name or the QR box onto your design. Fonts above are an approximation, use
          &ldquo;Preview real render&rdquo; below for the exact result.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="font" className="field-label">
            Name font
          </label>
          <select
            id="font"
            className="field-input"
            value={layout.name.font}
            onChange={(e) =>
              setLayout((prev) => ({
                ...prev,
                name: { ...prev.name, font: e.target.value as CardLayout["name"]["font"] },
              }))
            }
          >
            {CARD_FONTS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="color" className="field-label">
            Name color
          </label>
          <input
            id="color"
            type="color"
            className="field-input h-10 p-1"
            value={layout.name.color}
            onChange={(e) =>
              setLayout((prev) => ({ ...prev, name: { ...prev.name, color: e.target.value } }))
            }
          />
        </div>

        <div>
          <label htmlFor="font-size" className="field-label">
            Name size ({layout.name.fontSize}px)
          </label>
          <input
            id="font-size"
            type="range"
            min={16}
            max={140}
            className="w-full"
            value={layout.name.fontSize}
            onChange={(e) =>
              setLayout((prev) => ({
                ...prev,
                name: { ...prev.name, fontSize: Number(e.target.value) },
              }))
            }
          />
        </div>

        <div>
          <label htmlFor="qr-size" className="field-label">
            QR size ({layout.qr.size}px)
          </label>
          <input
            id="qr-size"
            type="range"
            min={60}
            max={300}
            className="w-full"
            value={layout.qr.size}
            onChange={(e) =>
              setLayout((prev) => ({ ...prev, qr: { ...prev.qr, size: Number(e.target.value) } }))
            }
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={() => setLayout(DEFAULT_CARD_LAYOUT)}>
          Reset to default
        </Button>
        <Button type="button" variant="secondary" disabled={previewLoading} onClick={handlePreview}>
          {previewLoading ? "Rendering…" : "Preview real render"}
        </Button>
        <Button type="button" disabled={saving} onClick={handleSave}>
          {saving ? "Saving…" : "Save placement"}
        </Button>
      </div>

      {saved && <p className="text-sm text-success">Saved — guests will see this from now on.</p>}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      {previewUrl && (
        <div>
          <p className="field-label">Real render (what guests actually get)</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Real rendered card preview"
            className="mt-2 w-full max-w-xs rounded-lg border border-border"
          />
        </div>
      )}
    </div>
  );
}
