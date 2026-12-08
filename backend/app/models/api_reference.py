from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, Model

from app.models.doc import Doc
from app.models.user import User


class ApiReference(Model):
    """ApiReference model."""

    __table__ = "api_references"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    doc_id: int | None
    author_id: int | None
    name: str
    slug: str
    description: str | None
    class_name: str
    namespace: str | None
    import_file: str
    is_active: bool
    since_version: str | None
    quick_example: str | None
    constructor_signature: str | None
    constructor_description: str | None
    properties: str | None
    methods: str | None
    validation: str | None
    examples: str | None
    created_at: datetime
    updated_at: datetime

    doc = BelongsTo(Doc, foreign_key="doc_id")
    author = BelongsTo(User, foreign_key="author_id")
