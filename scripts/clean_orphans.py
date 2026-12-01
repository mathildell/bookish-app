#!/usr/bin/env python3
"""Remove every trace of books that were deleted from Calibre.

A book deleted from Calibre leaves data behind in the app, keyed by its old
calibre id. This script finds ids the app references that no longer exist in
Calibre's metadata.db and removes them from:

  * ChromaDB             — the indexed text chunks (`_cid` metadata)
  * indexed_ids.cache    — the server's cached list of indexed books
  * lists.json           — book ids in every book list
  * bookmarks.json       — `calibre_ids` and `citations` of saved answers
  * characters.db        — `character_sources` rows
  * worlds.db            — `world_sources` rows and `source_weights` entries

Characters and worlds themselves are never deleted, only their links to the
missing books; any left with no source books are listed so you can review them.
Analysis evidence (quotes/notes) and Obsidian reviews are left untouched.

Default is a dry run. Stop the server first (or restart it afterwards), since it
holds the indexed ids in memory and writes the same JSON files.

Usage:
    python scripts/clean_orphans.py            # dry run: report only
    python scripts/clean_orphans.py --execute  # delete orphans everywhere
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from pathlib import Path

_project_root = Path(__file__).resolve().parent.parent
if str(_project_root) not in sys.path:
    sys.path.insert(0, str(_project_root))

from backend.dependencies import _INDEXED_CACHE_PATH, load_settings  # noqa: E402
from backend.storage import DATA_DIR, book_lists, bookmarks  # noqa: E402

CHARACTERS_DB = DATA_DIR / "characters.db"
WORLDS_DB = DATA_DIR / "worlds.db"

# Refuse to run when this share of the referenced books looks deleted: that is far
# more likely an unmounted/replaced Calibre library than a real clean-up.
MAX_ORPHAN_SHARE = 0.25


# --------------------------------------------------------------------------- #
# Calibre                                                                     #
# --------------------------------------------------------------------------- #

def calibre_ids(calibre_db_path: str) -> set[int]:
    if not Path(calibre_db_path).is_file():
        sys.exit(f"❌ Calibre DB not found at {calibre_db_path} (is the library mounted?)")
    conn = sqlite3.connect(f"file:{calibre_db_path}?mode=ro", uri=True)
    try:
        return {int(r[0]) for r in conn.execute("SELECT id FROM books")}
    finally:
        conn.close()


# --------------------------------------------------------------------------- #
# ChromaDB                                                                    #
# --------------------------------------------------------------------------- #

def chroma_books(chroma_db_path: str) -> dict[int, tuple[int, str]]:
    """{calibre_id: (chunk_count, title)} read straight from chroma.sqlite3."""
    db_path = Path(chroma_db_path) / "chroma.sqlite3"
    if not db_path.exists():
        return {}
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    try:
        counts = conn.execute(
            "SELECT int_value, COUNT(*) FROM embedding_metadata "
            "WHERE key = '_cid' GROUP BY int_value"
        ).fetchall()
        titles = dict(conn.execute(
            "SELECT cid.int_value, MIN(t.string_value) FROM embedding_metadata cid "
            "JOIN embedding_metadata t ON t.id = cid.id AND t.key = 'title' "
            "WHERE cid.key = '_cid' GROUP BY cid.int_value"
        ).fetchall())
    finally:
        conn.close()
    return {
        int(cid): (int(n), titles.get(cid) or "(unknown title)")
        for cid, n in counts if cid is not None
    }


def delete_from_chroma(chroma_db_path: str, ids: set[int]) -> None:
    import chromadb

    collection = chromadb.PersistentClient(path=chroma_db_path).get_collection("book_texts")
    for cid in sorted(ids):
        collection.delete(where={"_cid": cid})


# --------------------------------------------------------------------------- #
# Indexed-id cache                                                            #
# --------------------------------------------------------------------------- #

def cache_ids() -> set[int]:
    try:
        return {int(x) for x in json.loads(_INDEXED_CACHE_PATH.read_text()).get("ids", [])}
    except (OSError, ValueError, AttributeError):
        return set()


def prune_cache(orphans: set[int]) -> None:
    if _INDEXED_CACHE_PATH.exists():
        kept = sorted(cache_ids() - orphans)
        _INDEXED_CACHE_PATH.write_text(json.dumps({"ids": kept}))


# --------------------------------------------------------------------------- #
# JSON collections                                                            #
# --------------------------------------------------------------------------- #

def list_ids() -> set[int]:
    return {int(b) for lst in book_lists.all() for b in lst.get("book_ids") or []}


def prune_lists(orphans: set[int]) -> None:
    with book_lists.transaction() as data:
        for lst in data:
            lst["book_ids"] = [b for b in lst.get("book_ids") or [] if int(b) not in orphans]


def _bookmark_refs(bm: dict) -> set[int]:
    ids = {int(i) for i in bm.get("calibre_ids") or []}
    ids |= {int(c["calibre_id"]) for c in bm.get("citations") or [] if c.get("calibre_id") is not None}
    return ids


def bookmark_ids() -> set[int]:
    return {i for bm in bookmarks.all() for i in _bookmark_refs(bm)}


def prune_bookmarks(orphans: set[int]) -> None:
    with bookmarks.transaction() as data:
        for bm in data:
            if "calibre_ids" in bm:
                bm["calibre_ids"] = [i for i in bm["calibre_ids"] or [] if int(i) not in orphans]
            if "citations" in bm:
                bm["citations"] = [
                    c for c in bm["citations"] or []
                    if c.get("calibre_id") is None or int(c["calibre_id"]) not in orphans
                ]


# --------------------------------------------------------------------------- #
# Characters / worlds (SQLite)                                                #
# --------------------------------------------------------------------------- #

def _source_ids(db: Path, table: str) -> set[int]:
    if not db.exists():
        return set()
    conn = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        return {int(r[0]) for r in conn.execute(f"SELECT DISTINCT calibre_id FROM {table}")}
    finally:
        conn.close()


def world_weight_ids() -> set[int]:
    if not WORLDS_DB.exists():
        return set()
    conn = sqlite3.connect(f"file:{WORLDS_DB}?mode=ro", uri=True)
    try:
        ids: set[int] = set()
        for (raw,) in conn.execute("SELECT source_weights FROM worlds WHERE source_weights IS NOT NULL"):
            try:
                ids |= {int(k) for k in (json.loads(raw) or {})}
            except (ValueError, TypeError):
                pass
        return ids
    finally:
        conn.close()


def _sourceless(db: Path, table: str, owner: str, key: str) -> list[tuple[int, str]]:
    """Rows of `table` (e.g. characters) with no remaining source books."""
    if not db.exists():
        return []
    conn = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    try:
        return conn.execute(
            f"SELECT id, name FROM {owner} WHERE id NOT IN (SELECT {key} FROM {table}) ORDER BY id"
        ).fetchall()
    finally:
        conn.close()


def prune_sqlite_sources(orphans: set[int]) -> None:
    ph = ",".join("?" * len(orphans))
    args = sorted(orphans)

    if CHARACTERS_DB.exists():
        with sqlite3.connect(CHARACTERS_DB) as conn:
            conn.execute(f"DELETE FROM character_sources WHERE calibre_id IN ({ph})", args)

    if WORLDS_DB.exists():
        with sqlite3.connect(WORLDS_DB) as conn:
            conn.execute(f"DELETE FROM world_sources WHERE calibre_id IN ({ph})", args)
            rows = conn.execute(
                "SELECT id, source_weights FROM worlds WHERE source_weights IS NOT NULL"
            ).fetchall()
            for world_id, raw in rows:
                try:
                    weights = json.loads(raw) or {}
                except (ValueError, TypeError):
                    continue
                kept = {k: v for k, v in weights.items() if int(k) not in orphans}
                if kept != weights:
                    conn.execute(
                        "UPDATE worlds SET source_weights = ? WHERE id = ?",
                        (json.dumps(kept), world_id),
                    )


# --------------------------------------------------------------------------- #
# Main                                                                        #
# --------------------------------------------------------------------------- #

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--execute", action="store_true",
                        help="Actually delete. Without it, only report what would go.")
    parser.add_argument("--force", action="store_true",
                        help=f"Run even if over {MAX_ORPHAN_SHARE * 100:.0f}%% of referenced books look deleted.")
    args = parser.parse_args()

    settings = load_settings()

    print(f"Calibre DB: {settings.calibre_db_path}")
    in_calibre = calibre_ids(settings.calibre_db_path)
    print(f"  → {len(in_calibre):,} books in Calibre")
    if not in_calibre:
        sys.exit("❌ Calibre has no books — refusing to continue (wrong path or unmounted library?)")

    print(f"Chroma DB:  {settings.chroma_db_path}")
    chroma = chroma_books(settings.chroma_db_path)
    print(f"  → {len(chroma):,} books indexed\n")

    sources = {
        "ChromaDB index": set(chroma),
        "indexed_ids.cache": cache_ids(),
        "book lists": list_ids(),
        "bookmarks": bookmark_ids(),
        "character sources": _source_ids(CHARACTERS_DB, "character_sources"),
        "world sources": _source_ids(WORLDS_DB, "world_sources") | world_weight_ids(),
    }
    found = {name: ids - in_calibre for name, ids in sources.items()}
    orphans = set().union(*found.values())

    if not orphans:
        print("✅ No orphaned books found. Everything matches Calibre.")
        return

    print(f"Found {len(orphans)} book id(s) referenced by the app but missing from Calibre:\n")
    for cid in sorted(orphans):
        chunks, title = chroma.get(cid, (0, ""))
        where = ", ".join(name for name, ids in found.items() if cid in ids)
        label = f"{title} ({chunks:,} chunks)" if chunks else "(not indexed)"
        print(f"  {cid:>6}  {label}\n          in: {where}")

    total_chunks = sum(chroma[c][0] for c in orphans if c in chroma)
    print(f"\nTotal orphaned chunks: {total_chunks:,}")

    referenced = set().union(*sources.values())
    share = len(orphans) / len(referenced)
    if share > MAX_ORPHAN_SHARE and not args.force:
        sys.exit(f"\n❌ {share:.0%} of referenced books look deleted — this smells like the wrong "
                 f"Calibre library. Re-run with --force if this really is intended.")

    if not args.execute:
        print("\n📋 DRY RUN — nothing was changed. Add --execute to remove these.")
        return

    print("\n⚠️  Deleting …")
    if found["ChromaDB index"]:
        delete_from_chroma(settings.chroma_db_path, found["ChromaDB index"])
        print(f"  ✅ ChromaDB: removed {len(found['ChromaDB index'])} book(s)")
    prune_cache(orphans)
    print("  ✅ indexed_ids.cache pruned")
    prune_lists(orphans)
    print("  ✅ book lists pruned")
    prune_bookmarks(orphans)
    print("  ✅ bookmarks pruned")
    prune_sqlite_sources(orphans)
    print("  ✅ character/world sources pruned")

    left = [("character", *r) for r in _sourceless(CHARACTERS_DB, "character_sources", "characters", "character_id")]
    left += [("world", *r) for r in _sourceless(WORLDS_DB, "world_sources", "worlds", "world_id")]
    if left:
        print("\nNote: these now have no source books (kept — review or delete them in the app):")
        for kind, rid, name in left:
            print(f"  {kind} #{rid}: {name}")

    print("\n✅ Done. Restart the server so it reloads the indexed-book list.")


if __name__ == "__main__":
    main()
