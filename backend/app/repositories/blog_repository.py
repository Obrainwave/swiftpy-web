from __future__ import annotations

from swiftpy import NotFoundError
from swiftpy.database import Paginator, escape_like

from app.models.blog_category import BlogCategory
from app.models.blog_post import BlogPost


class BlogRepository:
    async def get_categories(self) -> list[BlogCategory]:
        return await BlogCategory.where("is_active", True).order_by("sort_order").get()

    async def paginate_categories(
        self, *, page: int = 1, per_page: int = 50
    ) -> Paginator[BlogCategory]:
        return await (
            BlogCategory.where("is_active", True)
            .order_by("sort_order")
            .paginate(per_page=per_page, page=page)
        )

    async def get_posts(self, search: str = "", category: str = "") -> list[BlogPost]:
        query = (
            BlogPost.where("status", "published")
            .where_has("category", lambda related: related.where("is_active", True))
            .with_("category", "author")
        )
        if category:
            query.where_has("category", lambda related: related.where("slug", category))
        if search:
            term = f"%{escape_like(search)}%"
            query.where_group(
                lambda group: group.where("title", "ilike", term)
                .or_where("excerpt", "ilike", term)
                .or_where("tags", "ilike", term)
                .or_where("content", "ilike", term)
            )
        return await query.order_by("sort_order").order_by("id").get()

    async def get_post(self, slug: str) -> BlogPost:
        post = await (
            BlogPost.where("status", "published")
            .where_has("category", lambda related: related.where("is_active", True))
            .with_("category", "author")
            .where("slug", slug)
            .first()
        )
        if not post:
            raise NotFoundError("Blog post not found")
        return post
