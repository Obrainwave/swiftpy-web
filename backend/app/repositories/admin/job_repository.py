from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator

from app.models.job import Job


class JobRepository:
    """Data access repository for admin job listings."""

    def __init__(self) -> None:
        self.model = Job

    async def get_job(self, job_id: int) -> Job | None:
        return await (
            self.model.with_("category", "creator")
            .where("id", job_id)
            .first()
        )

    async def get_jobs(self) -> list[Job]:
        return await (
            self.model.with_("category", "creator")
            .order_by("sort_order", "ASC")
            .get()
        )

    async def paginate_jobs(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        status: str | None = None,
        job_category_id: int | None = None,
        work_mode: str | None = None,
        employment_type: str | None = None,
    ) -> Paginator[Job]:
        query = self.model.with_("category", "creator")
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("title", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                    .or_where_ilike("company_name", term, match="contains")
                    .or_where_ilike("location", term, match="contains")
                    .or_where_ilike("summary", term, match="contains")
                )
            )
        clean_status = status.strip() if status else ""
        if clean_status and clean_status != "all":
            query = query.where("status", clean_status)
        if job_category_id is not None:
            query = query.where("job_category_id", job_category_id)
        clean_mode = work_mode.strip() if work_mode else ""
        if clean_mode and clean_mode != "all":
            query = query.where("work_mode", clean_mode)
        clean_type = employment_type.strip() if employment_type else ""
        if clean_type and clean_type != "all":
            query = query.where("employment_type", clean_type)
        return await query.order_by("sort_order", "ASC").paginate(
            per_page=per_page, page=page
        )

    async def create_job(self, data: dict[str, Any]) -> Job:
        job = await self.model.create(data)
        return await self.get_job(job.id) or job

    async def update_job(self, job_id: int, data: dict[str, Any]) -> Job:
        job = await self.model.where("id", job_id).first()
        if not job:
            raise NotFoundError("Job not found")
        job.fill(**data)
        await job.save()
        return await self.get_job(job.id) or job

    async def delete_job(self, job_id: int) -> bool:
        job = await self.model.where("id", job_id).first()
        if not job:
            raise NotFoundError("Job not found")
        await job.delete()
        return True
