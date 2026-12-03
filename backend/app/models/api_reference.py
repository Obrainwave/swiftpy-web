from __future__ import annotations

from app.models.doc import Doc
from app.models.user import User
from datetime import datetime

from swiftpy.database.orm import Model, BelongsTo


class ApiReference(Model):
    """ApiReference model."""

    __table__ = "api_references"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    doc_id: int
    author_id: int
    name: str
    slug: str
    description: str | None
    class_: str
    namespace: str | None
    import_file: str
    created_at: datetime
    updated_at: datetime
    
    docs = BelongsTo(Doc, foreign_key="doc_id")
    author = BelongsTo(User, foreign_key="author_id")
