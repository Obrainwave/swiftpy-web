from __future__ import annotations

from datetime import date

from swiftpy import NotFoundError
from swiftpy.database.orm.model import ModelQueryBuilder

from app.models.job import Job
from app.models.job_category import JobCategory


class JobRepository:
    """Public data access repository for homepage jobs and job details."""

    def _active_published_query(self) -> ModelQueryBuilder[Job]:
        return (
            Job.where("status", "published")
            .where_has("category", lambda rel: rel.where("is_active", True))
            .where_group(
                lambda group: group.where_null("application_deadline").or_where(
                    "application_deadline", ">=", date.today()
                )
            )
            .with_("category:id,name,slug")
        )

    async def get_categories(self) -> list[JobCategory]:
        return await (
            JobCategory.where("is_active", True)
            .where_has(
                "jobs",
                lambda rel: rel.where("status", "published").where_group(
                    lambda group: group.where_null("application_deadline").or_where(
                        "application_deadline", ">=", date.today()
                    )
                ),
            )
            .with_count(
                {
                    "jobs": lambda rel: rel.where("status", "published").where_group(
                        lambda group: group.where_null("application_deadline").or_where(
                            "application_deadline", ">=", date.today()
                        )
                    )
                }
            )
            .order_by("sort_order", "ASC")
            .get()
        )

    async def list_published(
        self,
        *,
        category: str = "",
        work_mode: str = "",
        employment_type: str = "",
        search: str = "",
        limit: int | None = None,
    ) -> list[Job]:
        query = self._active_published_query()

        if category:
            query = query.where_has("category", lambda rel: rel.where("slug", category))
        if work_mode:
            query = query.where("work_mode", work_mode)
        if employment_type:
            query = query.where("employment_type", employment_type)
        if search:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("title", search, match="contains")
                    .or_where_ilike("location", search, match="contains")
                    .or_where_ilike("summary", search, match="contains")
                    .or_where_ilike("company_name", search, match="contains")
                )
            )

        jobs = await query.order_by("sort_order", "ASC").get()
        jobs.sort(
            key=lambda job: (
                not bool(job.is_featured),
                int(job.sort_order or 0),
                -int(job.id or 0),
            )
        )
        if limit is not None:
            return jobs[:limit]
        return jobs

    async def get_published_by_slug(self, slug: str) -> Job:
        job = await self._active_published_query().where("slug", slug).first()
        if not job:
            raise NotFoundError("Job not found")
        return job
