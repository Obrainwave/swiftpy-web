from __future__ import annotations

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

    @staticmethod
    def public_post(post: BlogPost, *, include_content: bool = False) -> dict[str, Any]:
        data = post.to_dict()
        category = data.get("category") or {}
        author = data.get("author") or {}
        result = {
            key: data.get(key)
            for key in ("id", "slug", "title", "excerpt", "thumbnail", "image", "tags", "created_at")
        }
        result["category"] = {
            key: category.get(key) for key in ("id", "name", "slug", "image")
        }
        result["author"] = {"name": author.get("name")}
        if include_content:
            result["content"] = data.get("content")
        return result

    async def get_posts(self, search: str = "", category: str = "") -> list[dict[str, Any]]:
        posts = await self.repo.get_posts(search.strip(), category)
        return [self.public_post(post) for post in posts]

    async def get_post(self, slug: str) -> dict[str, Any]:
        return self.public_post(await self.repo.get_post(slug), include_content=True)
