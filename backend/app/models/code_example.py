from __future__ import annotations

from datetime import datetime
from app.models.doc import Doc
from app.models.user import User

from swiftpy.database.orm import Model, BelongsTo


class CodeExample(Model):
    """CodeExample model."""

    __table__ = "code_examples"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    doc_id: int
    author_id: int
    title: str
    slug: str
    content: str
    github_url: str | None
    created_at: datetime
    updated_at: datetime

    doc = BelongsTo(Doc, foreign_key="doc_id")
    author = BelongsTo(User, foreign_key="author_id")
