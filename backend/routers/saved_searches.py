"""Calibre saved searches, read-only: shown in the library sidebar as filters.

The searches themselves live in Calibre and are never written. How the sidebar
shows them (order, hidden ones) is the app's own preference, kept by name in
`data/saved_search_layout.json`.
"""

from __future__ import annotations

import json
import logging
import threading

from fastapi import APIRouter, HTTPException

from backend import dependencies as deps
from backend.schemas import SavedSearch, SavedSearchLayout
from backend.storage import DATA_DIR
from lib.calibre_reader import CalibreReader
from lib.calibre_search import SavedSearchEvaluator, SearchError

logger = logging.getLogger(__name__)

router = APIRouter()

_LAYOUT_PATH = DATA_DIR / "saved_search_layout.json"
_layout_lock = threading.Lock()


def _load_layout() -> SavedSearchLayout:
    try:
        return SavedSearchLayout.model_validate(json.loads(_LAYOUT_PATH.read_text()))
    except (OSError, ValueError):
        return SavedSearchLayout()


def matching_ids(reader: CalibreReader, name: str) -> set[int]:
    """Ids of the books in the saved search *name*; 404 if Calibre has no such search."""
    expression = reader.get_saved_searches().get(name)
    if expression is None:
        raise HTTPException(status_code=404, detail="Saved search not found")
    snapshot, kinds = reader.get_search_snapshot()
    try:
        return set(SavedSearchEvaluator(snapshot, kinds).matching_ids(expression))
    except SearchError as exc:
        raise HTTPException(status_code=422, detail=f"Unsupported saved search: {exc}") from exc


@router.get("/saved-searches", response_model=list[SavedSearch])
def list_saved_searches():
    """Every saved search in Calibre with the ids of its books.

    Ordered by the saved layout; searches added in Calibre since then follow in
    Calibre's order. A search using syntax this app cannot evaluate comes back
    with `error` set and no ids, rather than a wrong set of books.
    """
    reader = deps.get_reader()
    if reader is None:
        return []
    searches = reader.get_saved_searches()
    if not searches:
        return []
    snapshot, kinds = reader.get_search_snapshot()
    evaluator = SavedSearchEvaluator(snapshot, kinds)

    layout = _load_layout()
    rank = {name: i for i, name in enumerate(layout.order)}
    hidden = set(layout.hidden)
    names = sorted(searches, key=lambda n: rank.get(n, len(rank)))  # stable: new ones keep Calibre order

    out = []
    for name in names:
        expression = searches[name]
        search = SavedSearch(name=name, query=expression, hidden=name in hidden)
        try:
            search.book_ids = evaluator.matching_ids(expression)
        except SearchError as exc:
            logger.info("Saved search %r not supported: %s", name, exc)
            search.error = str(exc)
        out.append(search)
    return out


@router.put("/saved-searches/layout", response_model=SavedSearchLayout)
def save_layout(layout: SavedSearchLayout):
    """Replace the sidebar order and hidden set (both lists of search names)."""
    with _layout_lock:
        _LAYOUT_PATH.parent.mkdir(parents=True, exist_ok=True)
        _LAYOUT_PATH.write_text(json.dumps(layout.model_dump(), indent=2, ensure_ascii=False))
    return layout
