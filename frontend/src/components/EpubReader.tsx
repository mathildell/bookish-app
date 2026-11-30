"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Book, Rendition, NavItem } from "epubjs";
import { CancelIcon, ChevronIcon, SearchIcon } from "@/components/icons";

type SearchHit = { cfi: string; excerpt: string; chapter: string };

/** Where the reader left off, per book, in this browser only. */
const positionKey = (bookId: number) => `bookish:reader:${bookId}`;
const FONT_KEY = "bookish:reader:font";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private window or blocked storage: the reader still works, it just forgets */
  }
}

/** Flatten the table of contents so it fits one <select>, keeping depth for indenting. */
function flattenToc(items: NavItem[], depth = 0): { href: string; label: string; depth: number }[] {
  return items.flatMap((item) => [
    { href: item.href, label: item.label.trim(), depth },
    ...flattenToc(item.subitems ?? [], depth + 1),
  ]);
}

/**
 * EPUB reader in a modal over the page. The file comes from the download
 * endpoint and is rendered with epub.js (paginated); search walks every chapter
 * and jumps to a hit with it highlighted.
 */
export default function EpubReader({
  bookId,
  title,
  onClose,
}: {
  bookId: number;
  title: string;
  onClose: () => void;
}) {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const bookRef = useRef<Book | null>(null);
  const renditionRef = useRef<Rendition | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [toc, setToc] = useState<{ href: string; label: string; depth: number }[]>([]);
  const [chapter, setChapter] = useState("");
  const [page, setPage] = useState<{ current: number; total: number } | null>(null);
  const [fontSize, setFontSize] = useState(() => Number(readStorage(FONT_KEY)) || 100);

  // ── search state ─────────────────────────────────────────────────
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState<{ done: number; total: number } | null>(null);
  const [searchedFor, setSearchedFor] = useState("");
  const [activeHit, setActiveHit] = useState<string | null>(null);
  const searchRun = useRef(0); // bumped to cancel a search in progress
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Chapter titles by spine href, for labelling search hits and the footer.
  const chapterLabel = useCallback(
    (href: string) => {
      const base = href.split("#")[0];
      return toc.find((t) => t.href.split("#")[0].endsWith(base) || base.endsWith(t.href.split("#")[0]))?.label ?? "";
    },
    [toc]
  );
  const chapterLabelRef = useRef(chapterLabel);
  chapterLabelRef.current = chapterLabel;

  // ── open the book ────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    const el = viewerRef.current;
    if (!el) return;

    (async () => {
      try {
        const res = await fetch(`/api/books/${bookId}/download/EPUB`);
        if (!res.ok) throw new Error(`Could not load the EPUB (${res.status})`);
        const data = await res.arrayBuffer();
        if (cancelled) return;

        // epub.js touches window on import, so it loads only in the browser.
        const ePub = (await import("epubjs")).default;
        const book = ePub(data);
        bookRef.current = book;

        const rendition = book.renderTo(el, {
          width: "100%",
          height: "100%",
          flow: "paginated",
          spread: "auto",
          allowScriptedContent: false,
        });
        renditionRef.current = rendition;

        const css = getComputedStyle(document.documentElement);
        rendition.themes.default({
          body: {
            color: css.getPropertyValue("--foreground").trim() || "#515152",
            "font-family": "Georgia, 'Iowan Old Style', serif",
            "line-height": "1.6",
          },
          "a, a:visited": { color: "inherit" },
          "::selection": { background: css.getPropertyValue("--accent").trim() || "#ecf150" },
        });
        rendition.themes.fontSize(`${fontSize}%`);

        rendition.on("relocated", (loc: { start: { cfi: string; href: string; displayed: { page: number; total: number } } }) => {
          writeStorage(positionKey(bookId), loc.start.cfi);
          setChapter(chapterLabelRef.current(loc.start.href));
          setPage({ current: loc.start.displayed.page, total: loc.start.displayed.total });
        });
        // Keys pressed while the book's iframe has focus never reach the page.
        rendition.on("keyup", (e: KeyboardEvent) => onKeyRef.current(e));

        const nav = await book.loaded.navigation;
        if (cancelled) return;
        setToc(flattenToc(nav.toc));

        await rendition.display(readStorage(positionKey(bookId)) ?? undefined);
        if (!cancelled) setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not open this book");
        setStatus("error");
      }
    })();

    return () => {
      cancelled = true;
      searchRun.current += 1;
      bookRef.current?.destroy();
      bookRef.current = null;
      renditionRef.current = null;
    };
    // fontSize is applied by its own effect; reopening the book for it would lose the place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  // epub.js only re-lays out on window resize, but the viewer also changes width
  // when the search panel opens or closes. Without this the columns keep the old
  // width and pages spill past the container.
  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;
    let frame = 0;
    let last = "";
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const size = `${Math.round(width)}x${Math.round(height)}`;
      if (size === last || width === 0 || height === 0) return;
      last = size;
      cancelAnimationFrame(frame);
      // One resize per frame; epub.js re-displays the current location after it.
      frame = requestAnimationFrame(() => renditionRef.current?.resize(Math.floor(width), Math.floor(height)));
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    renditionRef.current?.themes.fontSize(`${fontSize}%`);
    writeStorage(FONT_KEY, String(fontSize));
  }, [fontSize]);

  // ── navigation & keys ────────────────────────────────────────────
  const prev = useCallback(() => renditionRef.current?.prev(), []);
  const next = useCallback(() => renditionRef.current?.next(), []);

  const onKeyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  onKeyRef.current = (e: KeyboardEvent) => {
    const typing = (e.target as HTMLElement | null)?.tagName === "INPUT";
    if (e.key === "Escape") {
      if (searchOpen) setSearchOpen(false);
      else onClose();
    } else if (!typing && e.key === "ArrowLeft") prev();
    else if (!typing && e.key === "ArrowRight") next();
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
      e.preventDefault();
      setSearchOpen(true);
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKeyRef.current(e);
    window.addEventListener("keydown", handler);
    // The page behind must not scroll while the reader is open.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handler);
      document.body.style.overflow = overflow;
    };
  }, []);

  // ── search ───────────────────────────────────────────────────────
  const runSearch = async (e: FormEvent) => {
    e.preventDefault();
    const book = bookRef.current;
    const q = query.trim();
    if (!book || !q) return;

    const run = ++searchRun.current;
    // spineItems isn't in epub.js's types, but it is the list `spine.each` walks.
    const sections = (book.spine as unknown as { spineItems: SpineSection[] }).spineItems;
    setHits([]);
    setSearchedFor(q);
    setSearching({ done: 0, total: sections.length });

    for (let i = 0; i < sections.length; i++) {
      if (run !== searchRun.current) return;
      const section = sections[i];
      try {
        await section.load(book.load.bind(book));
        const found = section.find(q);
        section.unload();
        if (run !== searchRun.current) return;
        if (found.length) {
          const label = chapterLabelRef.current(section.href);
          setHits((h) => [...h, ...found.map((f) => ({ cfi: f.cfi, excerpt: f.excerpt, chapter: label }))]);
        }
      } catch {
        /* a broken chapter shouldn't stop the rest of the search */
      }
      setSearching({ done: i + 1, total: sections.length });
    }
    setSearching(null);
  };

  const goToHit = (hit: SearchHit) => {
    const rendition = renditionRef.current;
    if (!rendition) return;
    if (activeHit) rendition.annotations.remove(activeHit, "highlight");
    rendition.display(hit.cfi);
    rendition.annotations.highlight(hit.cfi, {}, undefined, "bookish-hit", {
      fill: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#ecf150",
      "fill-opacity": "0.6",
    });
    setActiveHit(hit.cfi);
    // On phones the panel covers the page, so get it out of the way.
    if (window.matchMedia("(max-width: 767px)").matches) setSearchOpen(false);
  };

  const BTN =
    "flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-xs text-muted transition-colors hover:bg-card hover:text-foreground cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed";

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm max-md:p-0"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={`Reading ${title}`}
    >
      <div className="flex h-full max-h-[56rem] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-background shadow-2xl max-md:max-h-none max-md:rounded-none">
        {/* Header */}
        <header className="flex items-center gap-2 border-b border-border px-3 py-2">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</p>

          {toc.length > 0 && (
            <select
              aria-label="Chapters"
              value=""
              onChange={(e) => e.target.value && renditionRef.current?.display(e.target.value)}
              className="max-w-48 rounded-md bg-card px-2 py-1.5 text-xs shadow-sm shadow-border focus:outline-none focus:ring-2 focus:ring-accent max-md:max-w-28"
            >
              <option value="">Chapters…</option>
              {toc.map((t, i) => (
                <option key={`${t.href}-${i}`} value={t.href}>
                  {"  ".repeat(t.depth)}
                  {t.label}
                </option>
              ))}
            </select>
          )}

          <button type="button" className={BTN} title="Smaller text" onClick={() => setFontSize((f) => Math.max(70, f - 10))}>
            A−
          </button>
          <button type="button" className={BTN} title="Larger text" onClick={() => setFontSize((f) => Math.min(200, f + 10))}>
            A+
          </button>
          <button
            type="button"
            className={`${BTN} ${searchOpen ? "bg-card text-foreground" : ""}`}
            title="Search in book (Ctrl+F)"
            onClick={() => {
              setSearchOpen((o) => !o);
              setTimeout(() => searchInputRef.current?.focus(), 0);
            }}
          >
            <SearchIcon />
          </button>
          <button type="button" className={BTN} title="Close (Esc)" onClick={onClose}>
            <CancelIcon />
          </button>
        </header>

        <div className="relative flex min-h-0 flex-1">
          {/* Book */}
          <div className="relative flex min-w-0 flex-1 items-stretch">
            <button type="button" onClick={prev} className={`${BTN} h-auto rounded-none px-3 max-md:px-1`} title="Previous page (←)">
              <ChevronIcon className="h-5 w-5 rotate-90" />
            </button>
            <div ref={viewerRef} className="min-w-0 flex-1 bg-card py-4" />
            <button type="button" onClick={next} className={`${BTN} h-auto rounded-none px-3 max-md:px-1`} title="Next page (→)">
              <ChevronIcon className="h-5 w-5 -rotate-90" />
            </button>

            {status !== "ready" && (
              <div className="absolute inset-0 flex items-center justify-center bg-background text-sm text-muted">
                {status === "loading" ? "Opening book…" : error}
              </div>
            )}
          </div>

          {/* Search panel */}
          {searchOpen && (
            <aside className="flex w-80 flex-col border-l border-border bg-background max-md:absolute max-md:inset-0 max-md:w-full max-md:border-0">
              <form onSubmit={runSearch} className="flex gap-1 p-3">
                <input
                  ref={searchInputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search this book…"
                  className="min-w-0 flex-1 rounded-md bg-card px-2 py-1.5 text-sm shadow-sm shadow-border placeholder-muted focus:outline-none focus:ring-2 focus:ring-accent"
                />
                <button type="submit" disabled={!query.trim() || status !== "ready"} className={`${BTN} bg-card shadow-sm shadow-border`}>
                  Find
                </button>
              </form>

              <p className="px-3 pb-2 text-xs text-muted">
                {searching
                  ? `Searching… ${searching.done}/${searching.total} chapters · ${hits.length} found`
                  : searchedFor
                    ? `${hits.length} result${hits.length === 1 ? "" : "s"} for “${searchedFor}”`
                    : "Press Enter to search every chapter."}
              </p>

              <ol className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-3">
                {hits.map((hit, i) => (
                  <li key={`${hit.cfi}-${i}`}>
                    <button
                      type="button"
                      onClick={() => goToHit(hit)}
                      className={`w-full rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-card cursor-pointer ${
                        activeHit === hit.cfi ? "bg-accent/30" : ""
                      }`}
                    >
                      {hit.chapter && <span className="mb-0.5 block truncate text-[10px] uppercase text-muted">{hit.chapter}</span>}
                      <Excerpt text={hit.excerpt} needle={searchedFor} />
                    </button>
                  </li>
                ))}
              </ol>
            </aside>
          )}
        </div>

        {/* Footer */}
        <footer className="flex items-center justify-between gap-2 border-t border-border px-3 py-1.5 text-xs text-muted">
          <span className="truncate">{chapter}</span>
          {page && page.total > 0 && (
            <span className="tabular-nums">
              Page {page.current} of {page.total} in chapter
            </span>
          )}
        </footer>
      </div>
    </div>
  );
}

/** The minimum of an epub.js Section that search needs (its types get find() wrong). */
type SpineSection = {
  href: string;
  load: (request: unknown) => Promise<unknown>;
  find: (query: string) => { cfi: string; excerpt: string }[];
  unload: () => void;
};

/** A hit's surrounding text with the match in bold. */
function Excerpt({ text, needle }: { text: string; needle: string }) {
  const at = text.toLowerCase().indexOf(needle.toLowerCase());
  if (!needle || at < 0) return <span>{text}</span>;
  return (
    <span>
      {text.slice(0, at)}
      <mark className="bg-accent/70 font-semibold text-inherit">{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </span>
  );
}
