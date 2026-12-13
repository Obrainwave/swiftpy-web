from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, HasMany, Model


class JobCategory(Model):
    """JobCategory model."""

    __table__ = "job_categories"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    parent_id: int | None
    name: str
    slug: str
    description: str | None
    sort_order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime

    parent = BelongsTo("JobCategory", foreign_key="parent_id")
    children = HasMany("JobCategory", foreign_key="parent_id")
    jobs = HasMany("Job", foreign_key="job_category_id")
