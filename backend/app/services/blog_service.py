from __future__ import annotations

from swiftpy import InternalServerError, Log
from typing import Any

from app.models.blog_post import BlogPost
from app.repositories.blog_repository import BlogRepository


class BlogService:
    def __init__(self) -> None:
        self.repo = BlogRepository()

    async def get_categories(self) -> list[dict[str, Any]]:
        return [
            {key: data.get(key) for key in ("id", "name", "slug", "image")}
            for category in await self.repo.get_categories()
            for data in [category.to_dict()]
        ]
    
    async def get_posts(
            self,
            category: str | None = None,
            search: str | None = None,
        ) -> dict[str, Any]:
            clean_category = category.strip() if category else None
            clean_search = search.strip() if search else None

            try:
                query = (
                    BlogPost.with_("category:id,name,slug", "author:id,name")
                    .select(
                        "id",
                        "blog_category_id",  # required for BelongsTo eager loading!
                        "author_id",
                        "title",
                        "slug",
                        "excerpt",
                        "content",
                        "read_time",
                        "thumbnail",
                        "image",
                        "tags",
                        "created_at",
                    )
                    .where("status", "published")
                    .latest("created_at")
                )

                if clean_category:
                    query = query.where_relation("category", "slug", clean_category)

                if clean_search:
                    query = query.where(
                        lambda sub: (
                            sub.where_ilike("title", clean_search, match="contains")
                            .or_where_ilike("content", clean_search, match="contains")
                            .or_where_ilike("tags", clean_search, match="contains")
                            .or_where_ilike("excerpt", clean_search, match="contains")
                        )
                    )

                posts = await query.paginate(page=1, per_page=20)
                return posts.to_dict()
            except Exception as exc:
                Log.exception(
                    "Error fetching blog posts",
                    category=clean_category,
                    search=clean_search,
                )
                raise InternalServerError("Error fetching blog posts") from exc
        

    async def get_post(self, slug: str) -> BlogPost:
        return await self.repo.get_post(slug)