from __future__ import annotations

from typing import Any

from swiftpy.core.exceptions import NotFoundError

from app.helpers.helpers import slugify_text
from app.models.blog_tag import BlogTag
from app.repositories.admin.blog_tag_repository import BlogTagRepository
class BlogTagService:
    """BlogTagService business logic service."""

    def __init__(self) -> None:
        self.repo = BlogTagRepository()

    async def get_blog_tags(self) -> list[BlogTag]:
        return await self.repo.get_blog_tags()

    async def paginate_blog_tags(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        is_active: bool | None = None,
    ) -> dict[str, Any]:
        paginator = await self.repo.paginate_blog_tags(
            page=page,
            per_page=per_page,
            search=search,
            is_active=is_active,
        )
        return paginator.to_dict()

    async def get_blog_tag(self, tag_id: int) -> BlogTag:
        tag = await self.repo.get_blog_tag(tag_id)
        if tag is None:
            raise NotFoundError("Blog tag not found")
        return tag

    async def create_blog_tag(
        self, data: dict[str, Any]
    ) -> BlogTag:
        payload = dict(data)
        if not payload.get("slug"):
            payload["slug"] = slugify_text(str(payload.get("name", "")))
        if payload.get("is_active") is None:
            payload["is_active"] = True
        return await self.repo.create_blog_tag(payload)

    async def update_blog_tag(
        self,
        tag_id: int,
        data: dict[str, Any],
    ) -> BlogTag:
        payload = dict(data)
        if "slug" in payload and not payload["slug"]:
            if payload.get("name"):
                payload["slug"] = slugify_text(str(payload["name"]))
            else:
                payload.pop("slug", None)
        if "is_active" in payload and payload["is_active"] is None:
            payload.pop("is_active", None)
        return await self.repo.update_blog_tag(tag_id, payload)

    async def delete_blog_tag(self, tag_id: int) -> bool:
        return await self.repo.delete_blog_tag(tag_id)

