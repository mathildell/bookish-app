"""Evaluate Calibre search expressions (the language of saved searches) in Python.

Calibre stores saved searches as query strings in `preferences.saved_searches`,
for example::

    #status:"=read" and #goodreads_date_read:">=2025-01" and not tags:"=abo"

This module covers the subset of that language a personal library uses:

* `and`, `or`, `not`, parentheses, and implicit `and` between adjacent terms
* `field:value` and `field:"quoted value"`, where field is a built-in
  (title, authors, tags, series, publisher, rating) or a `#custom` column label
* text match modes: `=exact`, `~regex`, plain substring, `true`/`false`
  (has a value / has none); all case-insensitive
* numbers and ratings: `=`, `!=`, `>`, `<`, `>=`, `<=` (ratings in stars, so a
  stored 10 is 5 stars)
* dates: the same operators at the precision the value gives (`>=2025-01`
  compares year and month), plus `today`, `yesterday`, `thismonth`,
  `lastmonth`, `thisyear` and `Ndaysago`
* bare words, matched as substrings against title, authors, tags and series

Anything else raises `SearchError`, so a search the app cannot reproduce shows
up as unsupported instead of silently returning the wrong books.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Callable, Optional, Union

# Field kinds, as Calibre's custom_columns.datatype names them.
TEXT, NUMBER, RATING, DATE = "text", "number", "rating", "date"

Value = Union[str, int, float, datetime]
# {book id: {field name: [values]}}; a missing key or empty list means "no value".
Snapshot = dict[int, dict[str, list[Value]]]

DEFAULT_FIELDS = ("title", "authors", "tags", "series")


class SearchError(ValueError):
    """The expression is malformed or uses a feature this module does not cover."""


# --------------------------------------------------------------------------- #
# Parsing                                                                     #
# --------------------------------------------------------------------------- #

@dataclass
class Term:
    field: Optional[str]  # None for a bare word
    value: str


@dataclass
class Not:
    operand: "Node"


@dataclass
class BoolOp:
    op: str  # "and" | "or"
    left: "Node"
    right: "Node"


Node = Union[Term, Not, BoolOp]

_FIELD_RE = re.compile(r"^#?[A-Za-z_][\w]*$")


def _tokenize(text: str) -> list[Union[str, Term]]:
    """Parentheses and operators as strings, everything else as Terms."""
    tokens: list[Union[str, Term]] = []
    i, n = 0, len(text)
    while i < n:
        ch = text[i]
        if ch.isspace():
            i += 1
            continue
        if ch in "()":
            tokens.append(ch)
            i += 1
            continue

        # A term runs to the next unquoted space or parenthesis.
        raw: list[str] = []
        quoted = False
        while i < n:
            ch = text[i]
            if ch == '"':
                quoted = True
                i += 1
                while i < n and text[i] != '"':
                    if text[i] == "\\" and i + 1 < n:
                        i += 1
                    raw.append(text[i])
                    i += 1
                if i >= n:
                    raise SearchError("Unterminated quote")
                i += 1  # closing quote
                continue
            if ch.isspace() or ch in "()":
                break
            raw.append(ch)
            i += 1
        word = "".join(raw)

        if not quoted and word.lower() in ("and", "or", "not"):
            tokens.append(word.lower())
            continue

        # `field:value` — split on the first colon when the prefix looks like a field name.
        field, sep, value = word.partition(":")
        if sep and _FIELD_RE.match(field):
            tokens.append(Term(field.lower(), value))
        else:
            tokens.append(Term(None, word))
    return tokens


class _Parser:
    """or  := and ("or" and)*
    and := not ("and"? not)*
    not := "not" not | atom
    atom := "(" or ")" | term"""

    def __init__(self, tokens: list[Union[str, Term]]):
        self.tokens = tokens
        self.pos = 0

    def peek(self):
        return self.tokens[self.pos] if self.pos < len(self.tokens) else None

    def take(self):
        tok = self.peek()
        self.pos += 1
        return tok

    def parse(self) -> Node:
        if not self.tokens:
            raise SearchError("Empty search")
        node = self.or_expr()
        if self.peek() is not None:
            raise SearchError(f"Unexpected {self.peek()!r}")
        return node

    def or_expr(self) -> Node:
        node = self.and_expr()
        while self.peek() == "or":
            self.take()
            node = BoolOp("or", node, self.and_expr())
        return node

    def and_expr(self) -> Node:
        node = self.not_expr()
        while True:
            tok = self.peek()
            if tok == "and":
                self.take()
            elif tok is None or tok in (")", "or"):
                return node
            node = BoolOp("and", node, self.not_expr())

    def not_expr(self) -> Node:
        if self.peek() == "not":
            self.take()
            return Not(self.not_expr())
        return self.atom()

    def atom(self) -> Node:
        tok = self.take()
        if tok == "(":
            node = self.or_expr()
            if self.take() != ")":
                raise SearchError("Missing closing parenthesis")
            return node
        if isinstance(tok, Term):
            return tok
        raise SearchError(f"Unexpected {tok!r}")


def parse(text: str) -> Node:
    return _Parser(_tokenize(text)).parse()


# --------------------------------------------------------------------------- #
# Matching                                                                    #
# --------------------------------------------------------------------------- #

Predicate = Callable[[list[Value]], bool]

_CMP: dict[str, Callable[[object, object], bool]] = {
    "=": lambda a, b: a == b,
    "!=": lambda a, b: a != b,
    ">": lambda a, b: a > b,
    "<": lambda a, b: a < b,
    ">=": lambda a, b: a >= b,
    "<=": lambda a, b: a <= b,
}


def _split_op(value: str) -> tuple[str, str]:
    for op in (">=", "<=", "!=", "=", ">", "<"):
        if value.startswith(op):
            return op, value[len(op):].strip()
    return "=", value.strip()


def _text_predicate(value: str) -> Predicate:
    low = value.lower()
    if low == "true":
        return lambda vals: any(str(v) for v in vals)
    if low == "false":
        return lambda vals: not any(str(v) for v in vals)
    if value.startswith("="):
        target = value[1:].casefold()
        return lambda vals: any(str(v).casefold() == target for v in vals)
    if value.startswith("~"):
        try:
            rx = re.compile(value[1:], re.IGNORECASE)
        except re.error as exc:
            raise SearchError(f"Bad regular expression {value[1:]!r}: {exc}") from exc
        return lambda vals: any(rx.search(str(v)) for v in vals)
    needle = value.casefold()
    return lambda vals: any(needle in str(v).casefold() for v in vals)


def _number_predicate(value: str, scale: float = 1.0) -> Predicate:
    low = value.lower()
    if low == "true":
        return lambda vals: bool(vals)
    if low == "false":
        return lambda vals: not vals
    op, rest = _split_op(value)
    try:
        target = float(rest)
    except ValueError as exc:
        raise SearchError(f"Not a number: {value!r}") from exc
    cmp = _CMP[op]
    return lambda vals: any(cmp(float(v) / scale, target) for v in vals)


def _date_target(text: str, today: date) -> tuple[tuple[int, ...], int]:
    """(target tuple, precision) for a date literal; precision is 1-3 parts."""
    low = text.lower()
    if low == "today":
        return (today.year, today.month, today.day), 3
    if low == "yesterday":
        d = today - timedelta(days=1)
        return (d.year, d.month, d.day), 3
    if low == "thismonth":
        return (today.year, today.month), 2
    if low == "lastmonth":
        first = today.replace(day=1) - timedelta(days=1)
        return (first.year, first.month), 2
    if low == "thisyear":
        return (today.year,), 1
    m = re.fullmatch(r"(\d+)daysago", low)
    if m:
        d = today - timedelta(days=int(m.group(1)))
        return (d.year, d.month, d.day), 3
    m = re.fullmatch(r"(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?", text)
    if not m:
        raise SearchError(f"Unsupported date {text!r}")
    parts = tuple(int(p) for p in m.groups() if p is not None)
    return parts, len(parts)


def _date_predicate(value: str, today: date) -> Predicate:
    low = value.lower()
    if low == "true":
        return lambda vals: bool(vals)
    if low == "false":
        return lambda vals: not vals
    op, rest = _split_op(value)
    target, precision = _date_target(rest, today)
    cmp = _CMP[op]

    def truncate(v: Value) -> tuple[int, ...]:
        d = v.astimezone() if isinstance(v, datetime) and v.tzinfo else v  # local time, like Calibre
        return (d.year, d.month, d.day)[:precision]

    return lambda vals: any(cmp(truncate(v), target) for v in vals if isinstance(v, datetime))


class SavedSearchEvaluator:
    """Match expressions against a library snapshot.

    *kinds* maps each searchable field name (`title`, `#status`, …) to its kind.
    """

    def __init__(self, snapshot: Snapshot, kinds: dict[str, str], today: Optional[date] = None):
        self.snapshot = snapshot
        self.kinds = kinds
        self.today = today or datetime.now(timezone.utc).astimezone().date()

    def _term(self, term: Term) -> Callable[[dict[str, list[Value]]], bool]:
        if term.field is None:
            pred = _text_predicate(term.value)
            return lambda book: any(pred(book.get(f, [])) for f in DEFAULT_FIELDS)

        field = term.field
        kind = self.kinds.get(field)
        if kind is None:
            raise SearchError(f"Unsupported field {field!r}")
        if kind == TEXT:
            pred = _text_predicate(term.value)
        elif kind == NUMBER:
            pred = _number_predicate(term.value)
        elif kind == RATING:
            pred = _number_predicate(term.value, scale=2.0)  # stored as half-stars
        else:
            pred = _date_predicate(term.value, self.today)
        return lambda book: pred(book.get(field, []))

    def _compile(self, node: Node) -> Callable[[dict[str, list[Value]]], bool]:
        if isinstance(node, Term):
            return self._term(node)
        if isinstance(node, Not):
            inner = self._compile(node.operand)
            return lambda book: not inner(book)
        left, right = self._compile(node.left), self._compile(node.right)
        if node.op == "and":
            return lambda book: left(book) and right(book)
        return lambda book: left(book) or right(book)

    def matching_ids(self, expression: str) -> list[int]:
        """Sorted ids of the books matching *expression*; SearchError if unsupported."""
        test = self._compile(parse(expression))
        return sorted(bid for bid, book in self.snapshot.items() if test(book))
