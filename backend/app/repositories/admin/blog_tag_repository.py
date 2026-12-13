from __future__ import annotations

from typing import Any

from swiftpy.core.exceptions import NotFoundError
from swiftpy.database import Paginator
from swiftpy.logging import Log

from app.models.blog_post import BlogPost  # noqa: F401 - ensures BlogTag relationships resolve
from app.models.blog_tag import BlogTag
class BlogTagRepository:
    """BlogTagRepository data access repository.
    """

    def __init__(self) -> None:
        self.model = BlogTag

    async def get_blog_tag(self, tag_id: int) -> BlogTag | None:
        return await (
            self.model.with_("post_tags")
            .where("id", tag_id)
            .first()
        )

    async def get_blog_tags(self) -> list[BlogTag]:
        return await self.model.with_("post_tags").get()

    async def paginate_blog_tags(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        is_active: bool | None = None,
    ) -> Paginator[BlogTag]:
        query = self.model.with_count(
            {"posts": lambda rel: rel.where("status", "published")}
        )
        if is_active is not None:
            query = query.where("is_active", is_active)
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("name", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                )
            )
        return (
            await query.order_by("name", "ASC")
            .paginate(per_page=per_page, page=page)
        )

    async def create_blog_tag(self, data: dict[str, Any]) -> BlogTag:
        Log.info(f"Creating blog tag with data: {list(data.values())}")
        tag = self.model(**data)
        await tag.save()
        # tag = await tag.first_or_create({'slug': data.slug}, data)
        # return tag
        # return await self.model.create(**data)
        return tag
    
    async def update_blog_tag(
        self, tag_id: int, data: dict[str, Any]
    ) -> BlogTag:
        tag = await self.model.where("id", tag_id).first()
        if not tag:
            raise NotFoundError("Blog tag not found")

        tag.fill(**data)
        await tag.save()
        return tag

    async def delete_blog_tag(self, tag_id: int) -> bool:
        tag = await self.model.where("id", tag_id).first()
        if not tag:
            raise NotFoundError("Blog tag not found")

        await tag.delete()
        return True
