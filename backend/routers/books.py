"""Library endpoints: the book grid, book details, the ARC tracker and reviews."""

from __future__ import annotations

import base64
import io
import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from PIL import Image
from pydantic import BaseModel

from backend import dependencies as deps
from backend import images
from backend.schemas import BookCard, BookDetail, BooksListResponse
from backend.routers import saved_searches
from backend.storage import book_lists
from lib.calibre_reader import CardRow

logger = logging.getLogger(__name__)

router = APIRouter()


class ReviewBody(BaseModel):
    review: str = ""


# --------------------------------------------------------------------------- #
# Helpers                                                                     #
# --------------------------------------------------------------------------- #

def _cover_to_uri(cover_path: Optional[str], max_size: int = 500) -> Optional[str]:
    """Inline a cover as a downscaled JPEG data URI (the browser can't read Calibre's disk)."""
    if not cover_path or not Path(cover_path).exists():
        return None
    try:
        img = Image.open(cover_path)
        scale = min(1.0, max_size / max(img.size))
        if scale < 1.0:
            img = img.resize((int(img.width * scale), int(img.height * scale)), Image.LANCZOS)
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=80)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    except Exception:
        return None


def _fmt_date(dt: Optional[datetime]) -> Optional[str]:
    return dt.strftime("%Y-%m-%dT%H:%M:%S") if dt else None


def _naive(dt: Optional[datetime]) -> datetime:
    """Comparable datetime for sorting; missing dates sort first."""
    return dt.replace(tzinfo=None) if dt else datetime.min


def _ignored_patterns() -> set[str]:
    """Lowercased title substrings the user asked to hide in Settings."""
    settings = deps.get_settings()
    configured = (settings.ignored_books if settings else None) or []
    return {t.lower().strip() for t in configured if t and t.strip()}


def _is_ignored(title: Optional[str], patterns: set[str]) -> bool:
    return any(pat in (title or "").lower() for pat in patterns)


def _require_book(calibre_id: int):
    record = deps.require_reader().get_book_by_id(calibre_id)
    if not record:
        raise HTTPException(status_code=404, detail="Book not found")
    return record


def _matches_query(card: CardRow, needle: str, tag_hits: set[int]) -> bool:
    """Title, author, series or Calibre-tag substring match."""
    return (
        needle in card.title.lower()
        or any(needle in a.lower() for a in card.authors)
        or (card.series_name is not None and needle in card.series_name.lower())
        or card.calibre_id in tag_hits
    )


# --------------------------------------------------------------------------- #
# Library grid                                                                #
# --------------------------------------------------------------------------- #

def _parse_facets(raw: Optional[str]) -> dict[str, list[str]]:
    """The `facets` query param as {facet: [values]}; 400 when it isn't that shape."""
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="facets must be JSON") from exc
    if not isinstance(data, dict) or not all(
        isinstance(v, list) and all(isinstance(x, str) for x in v) for v in data.values()
    ):
        raise HTTPException(status_code=400, detail="facets must map names to lists of strings")
    return {str(k): v for k, v in data.items() if v}


@router.get("/books", response_model=BooksListResponse)
def list_books(
    query: str = Query("", description="Search title, author, series or tag"),
    status: Optional[str] = Query(None),
    indexed: Optional[bool] = Query(None, description="Filter by index status"),
    sort: str = Query("date_added_desc", description="Sort field and direction"),
    selected_tags: Optional[str] = Query(None, description="Comma-separated tags or genres"),
    list_id: Optional[int] = Query(None, description="Only books in this saved list"),
    saved_search: Optional[str] = Query(None, description="Only books matching this Calibre saved search"),
    facets: Optional[str] = Query(
        None,
        description='JSON {facet: [values]}, e.g. {"genres": ["Fantasy.High"]}. '
        "A book must match every facet, and any one value within a facet.",
    ),
    offset: int = Query(0),
    limit: int = Query(30),
):
    """One page of book cards.

    Filtering runs on lightweight card data for the whole library (a handful of
    SQL queries); covers are only loaded for the page being returned.
    Index status comes from the cached IDs, so browsing never loads ChromaDB.
    `indexed_unknown` is set once a load has failed, so the UI can show "(?)"
    instead of claiming books are not indexed.
    """
    empty = BooksListResponse(cards=[], total=0, offset=offset)
    reader = deps.get_reader()
    if reader is None:
        return empty
    try:
        cards = reader.get_books_card_data()
    except Exception:
        logger.warning("Failed to load book card data", exc_info=True)
        return empty

    indexed_ids = deps.get_indexed_ids() or set()

    ignored = _ignored_patterns()
    if ignored:
        cards = [c for c in cards if not _is_ignored(c.title, ignored)]
    if status:
        cards = [c for c in cards if c.status == status]
    if indexed is not None:
        cards = [c for c in cards if (c.calibre_id in indexed_ids) == indexed]
    if list_id is not None:
        saved = book_lists.get(list_id)
        members = set(saved.get("book_ids", [])) if saved else set()
        cards = [c for c in cards if c.calibre_id in members]
    if saved_search:
        matches = saved_searches.matching_ids(reader, saved_search)
        cards = [c for c in cards if c.calibre_id in matches]
    for facet, values in _parse_facets(facets).items():
        members = reader.books_with_any(facet, values)
        cards = [c for c in cards if c.calibre_id in members]

    wanted_tags = {t.strip().lower() for t in (selected_tags or "").split(",") if t.strip()}
    if wanted_tags:
        ids = [c.calibre_id for c in cards]
        labelled = reader.tags_for_books(ids) + reader.genres_for_books(ids)
        hits = {book for book, label in labelled if label.lower() in wanted_tags}
        cards = [c for c in cards if c.calibre_id in hits]

    if query:
        needle = query.lower()
        try:
            tag_hits = {
                book
                for book, tag in reader.tags_for_books([c.calibre_id for c in cards])
                if needle in tag.lower()
            }
        except Exception:
            tag_hits = set()
        cards = [c for c in cards if _matches_query(c, needle, tag_hits)]

    # date_read isn't in the card data, so every sort but date_added uses id order.
    if sort.startswith("date_added"):
        cards.sort(key=lambda c: (_naive(c.date_added), c.calibre_id), reverse=sort.endswith("_desc"))
    else:
        cards.sort(key=lambda c: (c.calibre_id, c.title.casefold()), reverse=sort.endswith("_desc"))

    page = cards[offset : offset + limit]
    try:
        covers = reader.get_covers_batch([c.calibre_id for c in page])
    except Exception:
        covers = {}

    return BooksListResponse(
        cards=[
            BookCard(
                id=c.calibre_id,
                title=c.title,
                authors=c.authors,
                series_name=c.series_name,
                series_index=c.series_index,
                cover_uri=_cover_to_uri(covers.get(c.calibre_id)),
                status=c.status,
                goodreads_rating=c.goodreads_rating,
                indexed=c.calibre_id in indexed_ids,
            )
            for c in page
        ],
        total=len(cards),
        offset=offset,
        indexed_total=sum(1 for c in cards if c.calibre_id in indexed_ids),
        indexed_unknown=deps.chroma_failed(),
    )


@router.get("/books/filters/metadata")
def get_filter_metadata():
    """Every reading status, plus each facet's values with book counts."""
    reader = deps.get_reader()
    if reader is None:
        return {"statuses": [], "facets": {}}
    try:
        statuses = reader.get_statuses()
    except Exception:
        statuses = []
    try:
        facets = {
            key: [{"value": v, "count": n} for v, n in values]
            for key, values in reader.get_facets().items()
        }
    except Exception:
        logger.warning("Failed to load facet values", exc_info=True)
        facets = {}
    return {"statuses": statuses, "facets": facets}


@router.get("/books/titles")
def get_book_titles(ids: str = Query("", description="Comma-separated Calibre ids")):
    """Titles and authors for several books at once: {"<id>": {"title", "authors"}}.

    Ids with no matching book are left out. This is the cheap way to label books by
    name; `/books/{id}` builds the whole record, cover and review included.
    """
    try:
        wanted = [int(x) for x in ids.split(",") if x.strip()]
    except ValueError:
        raise HTTPException(status_code=400, detail="ids must be comma-separated integers")
    found = deps.require_reader().get_titles(wanted[:500])
    return {str(k): v for k, v in found.items()}


@router.get("/books/collage")
def get_cover_collage(ids: str = Query("", description="Comma-separated Calibre ids")):
    """A 2:3 collage of up to four of these books' covers, as a JPEG.

    The default picture for a sheet built from books. Rendered once and cached as a
    file, since the same set of books always yields the same image.
    """
    try:
        wanted = [int(x) for x in ids.split(",") if x.strip()][:4]
    except ValueError:
        raise HTTPException(status_code=400, detail="ids must be comma-separated integers")
    if not wanted:
        raise HTTPException(status_code=404, detail="No books given")

    target = images.images_dir() / images.collage_name(wanted)
    if not target.exists():
        found = deps.require_reader().get_cover_paths(wanted)
        data = images.build_collage([found[i] for i in wanted if i in found])
        if data is None:
            raise HTTPException(status_code=404, detail="None of these books has a cover")
        target.write_bytes(data)
    return FileResponse(target, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=86400"})


def _book_formats(calibre_id: int) -> list[str]:
    try:
        return list(deps.require_reader().get_book_files(calibre_id))
    except Exception:
        logger.warning("Could not list files for book %s", calibre_id, exc_info=True)
        return []


@router.get("/books/{calibre_id}/download/{fmt}")
def download_book(calibre_id: int, fmt: str):
    """The book's file in *fmt* (EPUB, PDF, …) as an attachment, read from the Calibre library."""
    files = deps.require_reader().get_book_files(calibre_id)
    path = files.get(fmt.upper())
    if path is None:
        raise HTTPException(status_code=404, detail=f"No {fmt.upper()} file for this book")
    return FileResponse(path, filename=Path(path).name, media_type="application/octet-stream")


@router.get("/books/{calibre_id}", response_model=BookDetail)
def get_book(calibre_id: int):
    """Full metadata for one book, plus its Obsidian review if there is one."""
    rec = _require_book(calibre_id)
    return BookDetail(
        id=rec.calibre_id,
        title=rec.title,
        authors=rec.authors,
        series_name=rec.series_name,
        series_index=rec.series_index,
        cover_uri=_cover_to_uri(rec.cover_path),
        status=rec.status,
        goodreads_rating=rec.goodreads_rating,
        indexed=rec.calibre_id in deps.get_indexed_ids(),
        publisher=rec.publisher,
        tags=rec.tags,
        genres=rec.genres,
        time_period=rec.time_period,
        tropes=rec.tropes,
        characters=rec.characters,
        sex_themes=rec.sex_themes,
        goodreads_id=rec.goodreads_id,
        formats=_book_formats(rec.calibre_id),
        word_count=rec.word_count,
        page_count=rec.page_count,
        date_added=_fmt_date(rec.date_added),
        date_read=_fmt_date(rec.date_read),
        netgalley_deadline=_fmt_date(rec.netgalley_deadline),
        blurb=rec.blurb,
        personal_notes=rec.personal_notes,
        obsidian_review=deps.get_writer().read_raw_review(rec),
    )


# --------------------------------------------------------------------------- #
# ARC tracker                                                                 #
# --------------------------------------------------------------------------- #

@router.get("/arcs")
def list_arcs():
    """ARC books with their NetGalley deadline and review status."""
    reader = deps.require_reader()
    writer = deps.get_writer()
    ignored = _ignored_patterns()
    now = datetime.now()

    results = []
    for arc in reader.get_arc_data():
        if _is_ignored(arc.title, ignored):
            continue
        deadline = arc.netgalley_deadline
        days_late = (now - _naive(deadline)).days if deadline else None
        has_review = writer.has_review_for(arc.goodreads_id)
        overdue = bool(days_late and days_late > 0) and not has_review

        results.append({
            "calibre_id": arc.calibre_id,
            "title": arc.title,
            "authors": arc.authors,
            "cover_uri": _cover_to_uri(arc.cover_path, max_size=120),
            "netgalley_deadline": _fmt_date(deadline),
            "days_past_due": days_late if overdue else 0,
            "overdue": overdue,
            "has_notes": bool(arc.personal_notes),
            "has_review": has_review,
        })
    return results


# --------------------------------------------------------------------------- #
# Obsidian reviews                                                            #
# --------------------------------------------------------------------------- #

@router.post("/obsidian/{calibre_id}")
def write_obsidian(calibre_id: int, body: ReviewBody):
    """Write a review to the Obsidian vault."""
    return {"ok": deps.get_writer().write_review(_require_book(calibre_id), body.review)}


@router.delete("/obsidian/{calibre_id}")
def delete_obsidian(calibre_id: int):
    return {"ok": deps.get_writer().delete_review(_require_book(calibre_id))}
