from collections.abc import Mapping
from typing import Any
import re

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


def success(message: str | None = "Entity fetched successfully", data: Any = None) -> Response:
    return json_response({
        "status": True,
        "message": message,
        "data": data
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
