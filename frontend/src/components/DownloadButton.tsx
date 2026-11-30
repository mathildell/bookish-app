"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One "Download" chip for a book. With a single format it downloads straight
 * away; with several, a click opens a small menu to pick one first.
 */
export default function DownloadButton({
  bookId,
  formats,
  className,
}: {
  bookId: number;
  formats: string[];
  /** Look of the chip, shared with the page's other link chips. */
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Click outside or Escape closes the menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (formats.length === 0) return null;

  const href = (fmt: string) => `/api/books/${bookId}/download/${encodeURIComponent(fmt)}`;

  if (formats.length === 1) {
    return (
      <a href={href(formats[0])} download title={`Download the ${formats[0]} file`} className={className}>
        Download ↓
      </a>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        title="Choose a format to download"
        className={`${className} cursor-pointer`}
      >
        Download ↓
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-full z-10 mt-1 min-w-32 rounded-lg bg-background/95 p-1 shadow-lg shadow-border backdrop-blur-md"
        >
          {formats.map((fmt) => (
            <a
              key={fmt}
              role="menuitem"
              href={href(fmt)}
              download
              onClick={() => setOpen(false)}
              className="block rounded px-2 py-1.5 text-xs text-muted transition-colors hover:bg-card hover:text-foreground"
            >
              {fmt}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
