"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronIcon } from "@/components/icons";

export type NavLinkItem = { label: string; href: string };

const navLinkClass =
  "block rounded px-2 py-1.5 text-sm text-muted transition-colors hover:bg-card hover:text-foreground max-md:py-2.5";

/**
 * Nav menu that opens on hover/focus on desktop. Phones have no hover (and iOS never
 * focuses a tapped button), so below `md` a tap toggles it instead; every `open`
 * class is `max-md:` so the desktop behaviour is unchanged.
 */
export default function NavDropdown({ label, items }: { label: string; items: NavLinkItem[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Tap outside closes the menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // After picking a page, drop focus too so focus-within doesn't keep the menu up.
  const close = () => {
    setOpen(false);
    (document.activeElement as HTMLElement | null)?.blur();
  };

  return (
    <div ref={rootRef} className="group relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded px-2 py-1.5 text-sm text-foreground/80 transition-colors hover:text-foreground group-hover:text-foreground group-focus-within:text-foreground"
      >
        {label}
        <ChevronIcon
          className={`h-3.5 w-3.5 transition-transform duration-150 group-hover:rotate-180 group-focus-within:rotate-180 ${
            open ? "max-md:rotate-180" : "max-md:rotate-0"
          }`}
        />
      </button>
      {/* pt-1 keeps the menu reachable while the pointer travels down from the label */}
      <div
        className={`invisible absolute left-0 top-full z-10 pt-1 opacity-0 transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 ${
          open ? "max-md:visible max-md:opacity-100" : "max-md:invisible max-md:opacity-0"
        }`}
      >
        <div className="min-w-44 rounded-lg shadow-sm shadow-border bg-background/95 p-1 shadow-lg backdrop-blur-md">
          {items.map((it) => (
            <Link key={it.href} href={it.href} onClick={close} className={navLinkClass}>
              {it.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
