from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator, db

from app.models.blog_post import BlogPost
from app.models.blog_post_view import BlogPostView
from app.models.blog_tag import BlogTag  # noqa: F401 - ensures BlogPost.tags resolves


class BlogPostRepository:
    """BlogPostRepository data access repository."""

    def __init__(self) -> None:
        self.model = BlogPost

    async def get_blog_post(self, post_id: int) -> BlogPost | None:
        return await (
            self.model.with_("author", "category", "tags", "comments.user")
            .where("id", post_id)
            .first()
        )

    async def get_blog_post_views(self, post_id: int) -> list[BlogPostView]:
        return await (
            BlogPostView.with_("user")
            .where("blog_post_id", post_id)
            .latest("created_at")
            .get()
        )

    async def get_blog_posts(self) -> list[BlogPost]:
        return await (
            self.model.with_("author", "category", "tags").order_by("sort_order").get()
        )

    async def paginate_blog_posts(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        status: str | None = None,
        blog_category_id: int | None = None,
    ) -> Paginator[BlogPost]:
        query = self.model.with_("author", "category", "tags")
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("title", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                    .or_where_ilike("excerpt", term, match="contains")
                    .or_where_has(
                        "tags",
                        lambda rel: rel.where_ilike("name", term, match="contains")
                        .or_where_ilike("slug", term, match="contains"),
                    )
                )
            )
        clean_status = status.strip() if status else ""
        if clean_status and clean_status != "all":
            query = query.where("status", clean_status)
        if blog_category_id is not None:
            query = query.where("blog_category_id", blog_category_id)
        return (
            await query.order_by("sort_order")
            .paginate(per_page=per_page, page=page)
        )

    async def create_blog_post(self, data: dict[str, Any]) -> BlogPost:
        payload = dict(data)
        tag_ids = payload.pop("tag_ids", None)
        if tag_ids is None:
            return await self.model.create(payload)
        async with db.transaction():
            post = await self.model.create(payload)
            await post.relation_query("tags").sync(tag_ids)
        return await self.get_blog_post(post.id) or post

    async def update_blog_post(self, post_id: int, data: dict[str, Any]) -> BlogPost:
        payload = dict(data)
        tag_ids = payload.pop("tag_ids", None)
        if tag_ids is None:
            post = await self.model.where("id", post_id).first()
            if not post:
                raise NotFoundError("Blog post not found")
            if payload:
                post.fill(**payload)
                await post.save()
            return post
        async with db.transaction():
            post = await self.model.where("id", post_id).first()
            if not post:
                raise NotFoundError("Blog post not found")

            if payload:
                post.fill(**payload)
                await post.save()
            await post.relation_query("tags").sync(tag_ids)
        return await self.get_blog_post(post.id) or post

    async def delete_blog_post(self, post_id: int) -> bool:
        post = await self.model.where("id", post_id).first()
        if not post:
            raise NotFoundError("Blog post not found")

        await post.delete()
        return True
