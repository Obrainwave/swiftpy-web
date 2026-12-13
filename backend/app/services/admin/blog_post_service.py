from __future__ import annotations

from swiftpy.auth import auth
from typing import Any
from app.helpers.helpers import estimate_read_time, parse_tag_ids

from swiftpy import NotFoundError, ValidationError
from swiftpy.filesystem import UploadedFile

from app.models.blog_post import BlogPost
from app.models.blog_post_view import BlogPostView
from app.repositories.admin.blog_post_repository import BlogPostRepository
from app.services.admin.blog_image_uploads import (
    delete_replaced_blog_images,
    store_blog_images,
)
from app.services.blog_schedule_service import normalize_post_scheduling


class BlogPostService:
    """BlogPostService business logic service."""

    def __init__(self) -> None:
        self.repo = BlogPostRepository()

    async def get_blog_posts(self) -> list[BlogPost]:
        return await self.repo.get_blog_posts()

    async def paginate_blog_posts(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        status: str | None = None,
        blog_category_id: int | None = None,
    ) -> dict[str, Any]:
        paginator = await self.repo.paginate_blog_posts(
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            blog_category_id=blog_category_id,
        )
        return paginator.to_dict()

    async def get_blog_post(self, post_id: int) -> BlogPost:
        post = await self.repo.get_blog_post(post_id)
        if post is None:
            raise NotFoundError("Blog post not found")
        return post

    async def get_blog_post_views(self, post_id: int) -> list[BlogPostView]:
        await self.get_blog_post(post_id)
        return await self.repo.get_blog_post_views(post_id)

    async def create_blog_post(
        self,
        data: dict[str, Any],
        thumbnail: UploadedFile | None = None,
        image: UploadedFile | None = None,
    ) -> BlogPost:
        if thumbnail is None and not data.get("thumbnail"):
            raise ValidationError({"thumbnail": ["The thumbnail field is required."]})

        uploads: dict[str, tuple[UploadedFile, str]] = {}
        if thumbnail is not None:
            uploads["thumbnail"] = (thumbnail, "uploads/blog_posts/thumbnails")
        if image is not None:
            uploads["image"] = (image, "uploads/blog_posts")

        if not data.get("author_id"):
            data["author_id"] = auth().user().id
        data["read_time"] = estimate_read_time(data.get("content", ""))
        if "is_featured" not in data:
            data["is_featured"] = False
        if "tag_ids" in data:
            data["tag_ids"] = parse_tag_ids(data["tag_ids"])
        normalize_post_scheduling(data)
        async with store_blog_images(
            data, uploads, dimension_fields=("thumbnail", "image")
        ) as payload:
            return await self.repo.create_blog_post(payload)

    async def update_blog_post(
        self,
        post_id: int,
        data: dict[str, Any],
        thumbnail: UploadedFile | None = None,
        image: UploadedFile | None = None,
    ) -> BlogPost:
        previous: dict[str, str | None] = {}
        needs_post = (
            thumbnail is not None
            or image is not None
            or bool(data.get("thumbnail"))
            or bool(data.get("image"))
            or "status" in data
            or "scheduled_at" in data
            or "published_at" in data
        )
        existing_post = await self.get_blog_post(post_id) if needs_post else None
        if existing_post is not None and (
            thumbnail is not None
            or image is not None
            or data.get("thumbnail")
            or data.get("image")
        ):
            previous = {"thumbnail": existing_post.thumbnail, "image": existing_post.image}
        uploads: dict[str, tuple[UploadedFile, str]] = {}
        if thumbnail is not None:
            uploads["thumbnail"] = (thumbnail, "uploads/blog_posts/thumbnails")
        if image is not None:
            uploads["image"] = (image, "uploads/blog_posts")
        
        if not data.get("author_id"):
            data.pop("author_id", None)
        data["read_time"] = estimate_read_time(data.get("content", ""))
        
        if "is_featured" not in data:
            data["is_featured"] = False
        if "tag_ids" in data:
            data["tag_ids"] = parse_tag_ids(data["tag_ids"])
        if existing_post is not None:
            normalize_post_scheduling(
                data,
                existing_status=getattr(existing_post, "status", None),
                existing_published_at=getattr(existing_post, "published_at", None),
                existing_scheduled_at=getattr(existing_post, "scheduled_at", None),
            )
        else:
            normalize_post_scheduling(data)
            
        async with store_blog_images(
            data, uploads, dimension_fields=("thumbnail", "image")
        ) as payload:
            post = await self.repo.update_blog_post(post_id, payload)
        if previous:
            current = {field: payload.get(field, value) for field, value in previous.items()}
            await delete_replaced_blog_images(previous, current, "uploads/blog_posts")
        return post

    async def delete_blog_post(self, post_id: int) -> bool:
        return await self.repo.delete_blog_post(post_id)
