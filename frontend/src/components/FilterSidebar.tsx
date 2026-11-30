"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createList,
  deleteList,
  fetchFilterMetadata,
  fetchLists,
  fetchSavedSearches,
  renameList,
  saveSavedSearchLayout,
  type SavedSearch,
} from "@/lib/api";
import type { FacetValue } from "@/types/book";
import ListSection, { LIST_ICON, type ListSectionItem } from "@/components/ListSection";
import { ChatIcon, ChevronIcon, EyeIcon, EyeOffIcon } from "@/components/icons";

export type SortOption = "date_added_desc" | "date_added_asc" | "date_read_desc" | "date_read_asc";
export type Filters = {
  query: string;
  status: string | null;
  indexed: boolean | null;
  sort: SortOption;
  listId: number | null; // active saved-list filter
  savedSearch: string | null; // active Calibre saved search, by name
  facets: Record<string, string[]>; // picked values per facet column
};

/** The facet columns, in sidebar order, keyed as the API names them. */
const FACETS: { key: string; label: string; format?: (v: string) => string }[] = [
  { key: "genres", label: "Genre", format: (v) => v.split(".").join(" › ") },
  { key: "time_period", label: "Time period" },
  { key: "tropes", label: "Tropes & Aesthetics" },
  { key: "characters", label: "Characters" },
  { key: "sex_themes", label: "Identity" },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "date_added_desc", label: "Date added (newest first)" },
  { value: "date_added_asc", label: "Date added (oldest first)" },
  { value: "date_read_desc", label: "Date read (newest first)" },
  { value: "date_read_asc", label: "Date read (oldest first)" },
];

export default function FilterSidebar({
  filters,
  setFilters,
}: {
  filters: Filters;
  setFilters: (fn: (prev: Filters) => Filters) => void;
}) {
  // ── filter metadata ──────────────────────────────────────────────
  const { data } = useQuery({
    queryKey: ["filterMetadata"],
    queryFn: fetchFilterMetadata,
  });

  const STATUS_LABELS: Record<string, string> = {
    dnf: "Did not finish",
    read: "Read",
    to_read: "TBR",
    "to-read": "TBR",
  };

  const statuses = [null, ...(data?.statuses ?? []).filter(
    (s: string) => s !== "wont-read" && s !== "won't-read"
  )];

  const statusLabel = (s: string): string => {
    const mapped = STATUS_LABELS[s] ?? STATUS_LABELS[s.replace(/-/g, "_")] ?? s;
    return mapped.charAt(0).toUpperCase() + mapped.slice(1);
  };

  // ── lists data ───────────────────────────────────────────────────
  const { data: lists, isLoading: listsLoading } = useQuery({
    queryKey: ["bookLists"],
    queryFn: () => fetchLists(),
  });

  // ── Calibre saved searches (read-only; order and visibility are ours) ──
  const queryClient = useQueryClient();
  const { data: rawSearches, isLoading: searchesLoading } = useQuery({
    queryKey: ["savedSearches"],
    queryFn: fetchSavedSearches,
  });
  // Searches the app can't evaluate are left out rather than shown with wrong books.
  const savedSearches = rawSearches?.filter((s) => !s.error);
  const [editingSearches, setEditingSearches] = useState(false);

  // Each change is applied to the cache at once and saved in the background.
  const layoutMut = useMutation({
    mutationFn: (next: SavedSearch[]) =>
      saveSavedSearchLayout(
        next.map((s) => s.name),
        next.filter((s) => s.hidden).map((s) => s.name)
      ),
    onMutate: (next) => queryClient.setQueryData(["savedSearches"], next),
    onError: () => queryClient.invalidateQueries({ queryKey: ["savedSearches"] }),
  });

  // *idx* indexes savedSearches; the raw list also holds unsupported searches, so
  // moves swap positions in the raw list to keep those where they were.
  const moveSearch = (idx: number, delta: -1 | 1) => {
    if (!rawSearches || !savedSearches) return;
    const a = savedSearches[idx];
    const b = savedSearches[idx + delta];
    if (!a || !b) return;
    const next = [...rawSearches];
    const ia = next.indexOf(a);
    const ib = next.indexOf(b);
    [next[ia], next[ib]] = [b, a];
    layoutMut.mutate(next);
  };

  const toggleHidden = (idx: number) => {
    const target = savedSearches?.[idx];
    if (!rawSearches || !target) return;
    layoutMut.mutate(rawSearches.map((s) => (s === target ? { ...s, hidden: !s.hidden } : s)));
    // Hiding the active search would leave the grid filtered by an invisible row.
    if (!target.hidden && filters.savedSearch === target.name) {
      setFilters((f) => ({ ...f, savedSearch: null }));
    }
  };

  // A list and a saved search are both "which shelf am I looking at", so picking
  // one clears the other.
  const pickList = useCallback(
    (lid: number | null) => {
      setFilters((f) => ({ ...f, listId: lid, savedSearch: lid === null ? f.savedSearch : null }));
    },
    [setFilters]
  );

  // ListSection keys rows by number, so a search's id is its position in
  // savedSearches. Editing shows hidden searches too, faded.
  const searchItems: ListSectionItem[] | undefined = savedSearches
    ?.map((s, i) => ({ id: i, name: s.name, ids: s.book_ids, muted: s.hidden }))
    .filter((item) => editingSearches || !item.muted);
  const activeSearchIdx = savedSearches?.findIndex((s) => s.name === filters.savedSearch) ?? -1;

  const pickSearch = useCallback(
    (idx: number | null) => {
      const name = idx === null ? null : savedSearches?.[idx]?.name ?? null;
      setFilters((f) => ({ ...f, savedSearch: name, listId: name === null ? f.listId : null }));
    },
    [setFilters, savedSearches]
  );

  const listItems: ListSectionItem[] | undefined = lists?.map((list) => ({
    id: list.id,
    name: list.name,
    ids: list.book_ids,
  }));

  return (
    <aside className="w-56 flex-shrink-0 space-y-5 max-md:w-full">
      {/* Sort control */}
      <section>
        <label className="text-xs font-semibold uppercase text-muted mb-1 block">Sort by</label>
        <select
          value={filters.sort}
          onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as SortOption }))}
          className="w-full rounded-md px-3 py-2 text-sm bg-card shadow-sm shadow-border focus:outline-none focus:ring-2 focus:ring-accent"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </section>

      {/* Index filter */}
      <section>
        <label className="text-xs font-semibold uppercase text-muted mb-1 block">Index</label>
        <div className="space-y-2">
          {[null, true, false].map((val) => (
            <label key={String(val)} className="flex items-center gap-2 text-sm">
              <input
                type="radio" name="idx-filter"
                checked={filters.indexed === val}
                onChange={() => setFilters((f) => ({ ...f, indexed: val }))}
                className="accent-accent"
              />{val === null ? "All" : val ? "Indexed" : "Not Indexed"}
            </label>
          ))}
        </div>
      </section>

      {/* Status filter */}
      <section>
        <label className="text-xs font-semibold uppercase text-muted mb-1 block">Status</label>
        <div className="space-y-2">
          {statuses.map((s) => (
            <label key={s ?? "all"} className="flex items-center gap-2 text-sm">
              <input
                type="radio" name="status-filter"
                checked={filters.status === s}
                onChange={() => setFilters((f) => ({ ...f, status: s }))}
                className="accent-accent"
              />{s === null ? "All" : statusLabel(s)}
            </label>
          ))}
        </div>
      </section>

      {/* ── Saved Lists (shared with the characters page) ─────────── */}
      <ListSection
        title="Lists"
        unit="book"
        lists={listItems}
        isLoading={listsLoading}
        activeListId={filters.listId}
        onPick={pickList}
        queryKey={["bookLists"]}
        onCreate={createList}
        onRename={renameList}
        onDelete={deleteList}
        shortcut={chatShortcut}
      />

      {/* ── Calibre saved searches: read-only filters ─────────────── */}
      <ListSection
        title="Saved searches"
        unit="book"
        lists={searchItems}
        isLoading={searchesLoading}
        activeListId={activeSearchIdx >= 0 ? activeSearchIdx : null}
        onPick={pickSearch}
        queryKey={["savedSearches"]}
        emptyText={savedSearches?.length ? "All saved searches are hidden." : "No saved searches in Calibre."}
        showCount={false}
        headerAction={
          savedSearches && savedSearches.length > 0 ? (
            <button
              type="button"
              onClick={() => setEditingSearches((v) => !v)}
              className="text-xs text-muted hover:text-highlight transition-colors cursor-pointer"
            >
              {editingSearches ? "Done" : "Edit"}
            </button>
          ) : undefined
        }
        shortcut={
          editingSearches
            ? (item) => (
                <>
                  <button
                    type="button"
                    title="Move up"
                    disabled={item.id === 0}
                    onClick={() => moveSearch(item.id, -1)}
                    className={`${LIST_ICON} rotate-180 disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    <ChevronIcon />
                  </button>
                  <button
                    type="button"
                    title="Move down"
                    disabled={item.id === (savedSearches?.length ?? 0) - 1}
                    onClick={() => moveSearch(item.id, 1)}
                    className={`${LIST_ICON} disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    <ChevronIcon />
                  </button>
                  <button
                    type="button"
                    title={item.muted ? "Show in sidebar" : "Hide from sidebar"}
                    onClick={() => toggleHidden(item.id)}
                    className={LIST_ICON}
                  >
                    {item.muted ? <EyeOffIcon /> : <EyeIcon />}
                  </button>
                </>
              )
            : undefined
        }
      />

      {/* ── Column filters: one collapsible group per facet ─────────── */}
      <section>
        <div className="mb-1 flex items-center justify-between">
          <label className="text-xs font-semibold uppercase text-muted block">Filters</label>
          {Object.values(filters.facets).some((v) => v.length > 0) && (
            <button
              type="button"
              onClick={() => setFilters((f) => ({ ...f, facets: {} }))}
              className="text-xs text-muted hover:text-highlight transition-colors cursor-pointer"
            >
              Clear all
            </button>
          )}
        </div>
        <div className="space-y-1">
          {FACETS.map(({ key, label, format }) => (
            <FacetGroup
              key={key}
              label={label}
              options={data?.facets?.[key] ?? []}
              format={format}
              picked={filters.facets[key] ?? []}
              onChange={(values) =>
                setFilters((f) => ({ ...f, facets: { ...f.facets, [key]: values } }))
              }
            />
          ))}
        </div>
      </section>
    </aside>
  );
}

/**
 * One facet as an accordion: the label toggles a list of checkboxes. A book
 * matches when it has any of the checked values; the count shows how many are
 * picked while the group is folded.
 */
function FacetGroup({
  label,
  options,
  format = (v) => v,
  picked,
  onChange,
}: {
  label: string;
  options: FacetValue[];
  format?: (value: string) => string;
  picked: string[];
  onChange: (values: string[]) => void;
}) {
  const [open, setOpen] = useState(false);

  const toggle = (value: string) =>
    onChange(picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value]);

  return (
    <div className="rounded-md bg-card shadow-sm shadow-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-xs cursor-pointer"
      >
        <span className={picked.length ? "font-bold" : ""}>{label}</span>
        <span className="flex items-center gap-1.5 text-muted">
          {picked.length > 0 && (
            <span className="rounded-full bg-accent/20 px-1.5 text-[10px] leading-4">
              {picked.length}
            </span>
          )}
          <span className={`transition-transform ${open ? "rotate-180" : ""}`}>
            <ChevronIcon />
          </span>
        </span>
      </button>

      {open && (
        <div className="space-y-1 px-2 pb-2">
          {options.length === 0 && <p className="text-xs text-muted">No values in Calibre.</p>}
          {options.map(({ value, count }) => (
            <label key={value} className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={picked.includes(value)}
                onChange={() => toggle(value)}
                className="accent-accent"
              />
              <span className="min-w-0 flex-1 truncate">{format(value)}</span>
              <span className="text-muted tabular-nums">{count}</span>
            </label>
          ))}
          {picked.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="pt-1 text-xs text-muted hover:text-highlight transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** 💬 button on a list row: chat with its books (disabled when it has none). */
function chatShortcut(list: ListSectionItem) {
  return list.ids.length > 0 ? (
    <Link
      href={{ pathname: "/chat", query: { ids: list.ids.join(",") } }}
      title={`Chat with the ${list.ids.length} book${list.ids.length !== 1 ? "s" : ""} in "${list.name}"`}
      className={LIST_ICON}
    >
      <ChatIcon />
    </Link>
  ) : (
    <button
      type="button"
      disabled
      title="This list has no books yet"
      className={`${LIST_ICON} cursor-not-allowed`}
    >
      <ChatIcon />
    </button>
  );
}
