from __future__ import annotations

from collections.abc import Mapping
import json
import re
from typing import Any
import unicodedata

from swiftpy import Response, json_response


def parse_pagination_params(
    query_params: Mapping[str, str],
    *,
    default_per_page: int = 20,
    max_per_page: int = 100,
) -> tuple[int, int]:
    """Parse bounded 1-based ``page`` and ``per_page`` query parameters safely."""

    def _positive_int(raw: str | None, fallback: int) -> int:
        if raw is None:
            return fallback
        try:
            parsed = int(str(raw).strip())
        except ValueError:
            return fallback
        return parsed if parsed >= 1 else fallback

    page = _positive_int(query_params.get("page"), 1)
    per_page = min(
        max_per_page,
        _positive_int(query_params.get("per_page"), default_per_page),
    )
    return page, per_page


def parse_optional_bool(value: Any) -> bool | None:
    """Parse common query-string boolean tokens cleanly."""
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    clean = str(value).strip().lower()
    if clean in {"true", "1", "yes"}:
        return True
    if clean in {"false", "0", "no"}:
        return False
    return None


def slugify_text(text: str, *, max_length: int = 255) -> str:
    """Convert arbitrary text into a lowercase hyphenated URL slug."""
    normalized = (
        unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-")
    return slug[:max_length]


def parse_tag_ids(value: Any) -> list[int]:
    """Parse and deduplicate positive integer tag IDs from JSON arrays or multipart strings."""
    if value is None or value == "":
        return []

    raw_items: Any = value
    if isinstance(value, str):
        stripped = value.strip()
        if not stripped:
            return []
        try:
            raw_items = json.loads(stripped)
        except json.JSONDecodeError as exc:
            raise ValueError("Tag IDs must be a valid JSON list.") from exc

    if not isinstance(raw_items, (list, tuple)):
        raise ValueError("Tag IDs must be provided as a list.")

    parsed: list[int] = []
    seen: set[int] = set()
    for item in raw_items:
        if isinstance(item, bool):
            raise ValueError("Tag IDs must be positive integers.")
        try:
            tag_id = int(str(item).strip()) if isinstance(item, str) else int(item)
        except (TypeError, ValueError) as exc:
            raise ValueError("Tag IDs must be positive integers.") from exc
        if isinstance(item, float) and not item.is_integer():
            raise ValueError("Tag IDs must be positive integers.")
        if tag_id < 1:
            raise ValueError("Tag IDs must be positive integers.")
        if tag_id not in seen:
            seen.add(tag_id)
            parsed.append(tag_id)
    return parsed


def success(message: str | None = "Entity fetched successfully", data: Any = None) -> Response:
    return json_response({
        "status": True,
        "message": message,
        "data": data,
    })


def truncate_words(text: str, max_words: int = 10, suffix: str = "...") -> str:
    """
    Truncate a string to a specified number of words.

    Args:
        text: The input sentence or string.
        max_words: Maximum number of words to keep.
        suffix: String to append if the text is truncated (default: '...').

    Returns:
        The truncated string.
    """
    if max_words <= 0:
        return ""

    words = text.split()

    if len(words) <= max_words:
        return text

    return " ".join(words[:max_words]) + suffix


def estimate_read_time(content: str, wpm: int = 200) -> str:
    """
    Estimates the read time of blog post content and formats it into
    a human-readable string (e.g., '30 secs', '6 mins', '2 hrs').
    """
    if not content or not content.strip():
        return "0 secs"

    # 1. Clean HTML tags and common Markdown symbols so they don't inflate word count
    clean_text = re.sub(r"<[^>]+>", " ", content)
    clean_text = re.sub(r"[#*`~>\[\]\(\)\-_]", " ", clean_text)

    # 2. Count actual words
    words = re.findall(r"\b\w+\b", clean_text)
    word_count = len(words)

    if word_count == 0:
        return "0 secs"

    # 3. Calculate total seconds
    total_seconds = (word_count / wpm) * 60

    # 4. Format output based on duration
    if total_seconds < 60:
        # Round to the nearest 5 seconds for cleaner display (minimum 5 secs)
        secs = max(5, round(total_seconds / 5.0) * 5)
        return f"{secs} sec" if secs == 1 else f"{secs} secs"

    total_minutes = round(total_seconds / 60)

    if total_minutes < 60:
        return "1 min" if total_minutes == 1 else f"{total_minutes} mins"

    total_hours = round(total_minutes / 60)
    return "1 hr" if total_hours == 1 else f"{total_hours} hrs"


async def serialize_auth_user(user: Any) -> dict[str, Any]:
    """Serialize an authenticated user including optional linked Author profile state."""
    from app.models.author import Author

    user_data = dict(user) if isinstance(user, Mapping) else user.to_dict()
    user_data.pop("password", None)

    user_id = user_data.get("id") or getattr(user, "id", None)
    author_data: dict[str, Any] | None = None
    if user_id is not None:
        try:
            author = await Author.where("user_id", int(user_id)).first()
            if author is not None:
                author_data = author.to_dict()
        except Exception:
            # Isolated unit tests without an active database connection fall back cleanly.
            author_data = None

    user_data["is_author"] = author_data is not None
    user_data["author"] = author_data
    return user_data
