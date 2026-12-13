from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator, db

from app.helpers.helpers import slugify_text
from app.models.blog_category import BlogCategory
from app.models.blog_post import BlogPost
from app.models.blog_tag import BlogTag


class AuthorPostRepository:
    """Ownership-scoped data access repository for an author's blog posts, categories, and tags."""

    def __init__(self) -> None:
        self.model = BlogPost

    async def paginate_author_posts(
        self,
        user_id: int,
        *,
        page: int = 1,
        per_page: int = 10,
        search: str | None = None,
        status: str | None = None,
        sort: str = "newest",
        blog_category_id: int | None = None,
    ) -> Paginator[BlogPost]:
        query = (
            self.model.where("author_id", user_id)
            .with_("category:id,name,slug", "tags")
            .with_count("comments", "likes", "bookmarks")
        )

        clean_status = status.strip() if status else ""
        if clean_status and clean_status != "all":
            query = query.where("status", clean_status)
        if blog_category_id is not None:
            query = query.where("blog_category_id", blog_category_id)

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

        clean_sort = sort.strip().lower() if sort else "newest"
        if clean_sort in {"popular", "views"}:
            query = query.order_by("views", "DESC").order_by("created_at", "DESC")
        elif clean_sort == "oldest":
            query = query.order_by("created_at", "ASC").order_by("id", "ASC")
        else:
            query = query.order_by("created_at", "DESC").order_by("id", "DESC")

        return await query.paginate(per_page=per_page, page=page)

    async def get_author_post(self, user_id: int, post_id: int) -> BlogPost | None:
        return await (
            self.model.where("author_id", user_id)
            .where("id", post_id)
            .with_("category", "tags", "comments.user")
            .with_count("comments", "likes", "bookmarks")
            .first()
        )

    async def slug_exists(
        self, slug: str, *, exclude_post_id: int | None = None
    ) -> bool:
        query = self.model.where_ilike("slug", slug, match="exact")
        if exclude_post_id is not None:
            query = query.where("id", "!=", exclude_post_id)
        existing = await query.first()
        return existing is not None

    async def create_author_post(
        self, user_id: int, data: dict[str, Any]
    ) -> BlogPost:
        payload = {**data, "author_id": user_id}
        tag_ids = payload.pop("tag_ids", None)
        if tag_ids is None:
            created = await self.model.create(payload)
            return await self.get_author_post(user_id, created.id) or created

        async with db.transaction():
            created = await self.model.create(payload)
            await created.relation_query("tags").sync(tag_ids)
        return await self.get_author_post(user_id, created.id) or created

    async def update_author_post(
        self, user_id: int, post_id: int, data: dict[str, Any]
    ) -> BlogPost:
        payload = {**data}
        payload.pop("author_id", None)
        tag_ids = payload.pop("tag_ids", None)

        if tag_ids is None:
            post = (
                await self.model.where("author_id", user_id)
                .where("id", post_id)
                .first()
            )
            if post is None:
                raise NotFoundError("Blog post not found")
            if payload:
                post.fill(**payload)
                await post.save()
            return await self.get_author_post(user_id, post_id) or post

        async with db.transaction():
            post = (
                await self.model.where("author_id", user_id)
                .where("id", post_id)
                .first()
            )
            if post is None:
                raise NotFoundError("Blog post not found")
            if payload:
                post.fill(**payload)
                await post.save()
            await post.relation_query("tags").sync(tag_ids)

        return await self.get_author_post(user_id, post_id) or post

    async def delete_author_post(self, user_id: int, post_id: int) -> bool:
        post = (
            await self.model.where("author_id", user_id)
            .where("id", post_id)
            .first()
        )
        if post is None:
            raise NotFoundError("Blog post not found")
        await post.delete()
        return True

    async def get_categories(self) -> list[BlogCategory]:
        return await (
            BlogCategory.where("is_active", True)
            .order_by("sort_order", "ASC")
            .get()
        )

    async def search_tags(
        self, *, search: str | None = None, limit: int = 50
    ) -> list[BlogTag]:
        query = BlogTag.where("is_active", True)
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: group.where_ilike("name", term, match="contains").or_where_ilike(
                    "slug", term, match="contains"
                )
            )
        return await query.order_by("name", "ASC").limit(limit).get()

    async def find_or_create_tag(
        self, *, name: str, slug: str | None = None
    ) -> BlogTag:
        clean_name = name.strip()
        resolved_slug = slugify_text(slug or clean_name)
        existing = await (
            BlogTag.where_group(
                lambda group: group.where_ilike("name", clean_name, match="exact").or_where_ilike(
                    "slug", resolved_slug, match="exact"
                )
            ).first()
        )
        if existing is not None:
            if not getattr(existing, "is_active", True):
                existing.is_active = True
                await existing.save()
            return existing

        tag = BlogTag(
            name=clean_name,
            slug=resolved_slug or slugify_text(clean_name),
            is_active=True,
        )
        await tag.save()
        return tag
