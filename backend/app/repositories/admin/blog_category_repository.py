from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator

from app.models.blog_category import BlogCategory


class BlogCategoryRepository:
    """BlogCategoryRepository data access repository."""

    def __init__(self) -> None:
        self.model = BlogCategory

    async def get_blog_category(self, category_id: int) -> BlogCategory | None:
        return await (
            self.model.with_("parent", "children", "posts")
            .where("id", category_id)
            .first()
        )

    async def get_blog_categories(self) -> list[BlogCategory]:
        return await self.model.with_("parent").order_by("sort_order").get()

    async def paginate_blog_categories(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
    ) -> Paginator[BlogCategory]:
        query = self.model.with_("parent")
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("name", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                    .or_where_ilike("description", term, match="contains")
                )
            )
        return (
            await query.order_by("sort_order")
            .paginate(per_page=per_page, page=page)
        )

    async def create_blog_category(self, data: dict[str, Any]) -> BlogCategory:
        return await self.model.create(data)

    async def update_blog_category(
        self, category_id: int, data: dict[str, Any]
    ) -> BlogCategory:
        category = await self.model.where("id", category_id).first()
        if not category:
            raise NotFoundError("Blog category not found")

        category.fill(**data)
        await category.save()
        return category

    async def delete_blog_category(self, category_id: int) -> bool:
        category = await self.model.where("id", category_id).first()
        if not category:
            raise NotFoundError("Blog category not found")

        await category.delete()
        return True
