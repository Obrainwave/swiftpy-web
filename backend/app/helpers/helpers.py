from typing import Any

from swiftpy import Response, json_response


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
