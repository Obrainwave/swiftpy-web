from __future__ import annotations

from datetime import date, datetime

from swiftpy.database.orm import BelongsTo, Model

from app.models.job_category import JobCategory
from app.models.user import User


class Job(Model):
    """Job model."""

    __table__ = "jobs"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    job_category_id: int
    created_by: int | None
    title: str
    slug: str
    company_name: str
    location: str
    work_mode: str
    employment_type: str
    experience_level: str | None
    salary_range: str | None
    summary: str
    description: str | None
    external_url: str | None
    application_email: str | None
    is_featured: bool
    sort_order: int
    status: str
    application_deadline: date | None
    published_at: datetime | None
    created_at: datetime
    updated_at: datetime

    category = BelongsTo(JobCategory, foreign_key="job_category_id")
    creator = BelongsTo(User, foreign_key="created_by")
