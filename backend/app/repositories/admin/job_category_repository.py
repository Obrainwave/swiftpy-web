from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator

from app.models.job import Job  # noqa: F401 - ensures JobCategory.jobs resolves
from app.models.job_category import JobCategory


class JobCategoryRepository:
    """Data access repository for admin job categories."""

    def __init__(self) -> None:
        self.model = JobCategory

    async def get_job_category(self, category_id: int) -> JobCategory | None:
        return await (
            self.model.with_("parent", "children", "jobs")
            .with_count("jobs")
            .where("id", category_id)
            .first()
        )

    async def get_job_categories(self) -> list[JobCategory]:
        return await (
            self.model.with_("parent")
            .with_count("jobs")
            .order_by("sort_order", "ASC")
            .get()
        )

    async def paginate_job_categories(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        is_active: bool | None = None,
    ) -> Paginator[JobCategory]:
        query = self.model.with_("parent").with_count("jobs")
        if is_active is not None:
            query = query.where("is_active", is_active)
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("name", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                    .or_where_ilike("description", term, match="contains")
                )
            )
        return await query.order_by("sort_order", "ASC").paginate(
            per_page=per_page, page=page
        )

    async def create_job_category(self, data: dict[str, Any]) -> JobCategory:
        return await self.model.create(data)

    async def update_job_category(
        self, category_id: int, data: dict[str, Any]
    ) -> JobCategory:
        category = await self.model.where("id", category_id).first()
        if not category:
            raise NotFoundError("Job category not found")
        category.fill(**data)
        await category.save()
        return await self.get_job_category(category.id) or category

    async def delete_job_category(self, category_id: int) -> bool:
        category = await self.model.where("id", category_id).first()
        if not category:
            raise NotFoundError("Job category not found")
        await category.delete()
        return True
