from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from app.models.job import Job
from app.models.job_category import JobCategory
from app.repositories.job_repository import JobRepository


class JobService:
    """Business logic and public projection for homepage jobs."""

    def __init__(self) -> None:
        self.repo = JobRepository()

    @staticmethod
    def public_category(category: JobCategory | Mapping[str, Any]) -> dict[str, Any]:
        data = dict(category) if isinstance(category, Mapping) else category.to_dict()
        return {
            "id": data.get("id"),
            "name": data.get("name"),
            "slug": data.get("slug"),
            "parent_id": data.get("parent_id"),
            "description": data.get("description"),
            "jobs_count": int(data.get("jobs_count") or 0),
        }

    @staticmethod
    def public_job(job: Job | Mapping[str, Any]) -> dict[str, Any]:
        data = dict(job) if isinstance(job, Mapping) else job.to_dict()
        raw_cat = data.get("category")
        category = (
            {
                "id": raw_cat.get("id"),
                "name": raw_cat.get("name"),
                "slug": raw_cat.get("slug"),
            }
            if isinstance(raw_cat, Mapping)
            else None
        )
        return {
            "id": data.get("id"),
            "job_category_id": data.get("job_category_id"),
            "title": data.get("title"),
            "slug": data.get("slug"),
            "company_name": data.get("company_name"),
            "location": data.get("location"),
            "work_mode": data.get("work_mode"),
            "employment_type": data.get("employment_type"),
            "experience_level": data.get("experience_level"),
            "salary_range": data.get("salary_range"),
            "summary": data.get("summary"),
            "description": data.get("description"),
            "external_url": data.get("external_url"),
            "application_email": data.get("application_email"),
            "is_featured": bool(data.get("is_featured")),
            "application_deadline": data.get("application_deadline"),
            "published_at": data.get("published_at"),
            "created_at": data.get("created_at"),
            "category": category,
        }

    async def get_categories(self) -> list[dict[str, Any]]:
        categories = await self.repo.get_categories()
        return [self.public_category(category) for category in categories]

    async def get_jobs(
        self,
        *,
        category: str | None = None,
        work_mode: str | None = None,
        employment_type: str | None = None,
        search: str | None = None,
        limit: int | None = None,
    ) -> list[dict[str, Any]]:
        jobs = await self.repo.list_published(
            category=(category or "").strip(),
            work_mode=(work_mode or "").strip(),
            employment_type=(employment_type or "").strip(),
            search=(search or "").strip(),
            limit=limit,
        )
        return [self.public_job(job) for job in jobs]

    async def get_job(self, slug: str) -> dict[str, Any]:
        job = await self.repo.get_published_by_slug(slug)
        return self.public_job(job)
