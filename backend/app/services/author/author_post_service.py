from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime, timezone
import re
from typing import Any
from uuid import uuid4

from swiftpy import Log, NotFoundError, ValidationError
from swiftpy.filesystem import UploadedFile

from app.helpers.helpers import (
    estimate_read_time,
    parse_tag_ids,
    slugify_text,
    truncate_words,
)
from app.jobs.dispatch_post_newsletter_job import DispatchPostNewsletterJob
from app.models.author import Author
from app.models.blog_category import BlogCategory
from app.models.blog_post import BlogPost
from app.models.blog_tag import BlogTag
from app.repositories.author.author_post_repository import AuthorPostRepository
from app.repositories.monetization_repository import MonetizationRepository
from app.services.admin.blog_image_uploads import (
    delete_replaced_blog_images,
    store_blog_images,
)
from app.services.admin.doc_service import DocService
from app.services.blog_schedule_service import normalize_post_scheduling

_AUTHOR_THUMBNAIL_DIR = "uploads/blog_posts/thumbnails"
_AUTHOR_IMAGE_DIR = "uploads/blog_posts"


def _strip_rich_markup(raw: str) -> str:
    no_html = re.sub(r"<[^>]+>", " ", raw or "")
    no_md = re.sub(r"[#*`~>\[\]\(\)_]+", " ", no_html)
    return " ".join(no_md.split())


def _derive_excerpt(
    *,
    explicit_excerpt: Any = None,
    subtitle: Any = None,
    content: Any = None,
) -> str:
    clean_excerpt = str(explicit_excerpt or "").strip()
    if clean_excerpt:
        return clean_excerpt[:255]
    clean_subtitle = str(subtitle or "").strip()
    if clean_subtitle:
        return clean_subtitle[:255]
    plain_content = _strip_rich_markup(str(content or ""))
    if not plain_content:
        return ""
    return truncate_words(plain_content, max_words=30)[:255]


def _serialize_author_post(post: BlogPost | Mapping[str, Any]) -> dict[str, Any]:
    data = dict(post) if isinstance(post, Mapping) else post.to_dict()
    for count_key in ("comments_count", "likes_count", "bookmarks_count"):
        data[count_key] = int(data.get(count_key) or 0)
    data["views"] = int(data.get("views") or 0)
    return data


class AuthorPostService:
    """Author-scoped blog post, taxonomy, editorial publish, and media upload service."""

    def __init__(self) -> None:
        self.repo = AuthorPostRepository()
        self.doc_service = DocService()
        self.monetization_repo = MonetizationRepository()

    async def _ensure_unique_slug(
        self,
        raw_slug: Any,
        *,
        fallback_title: str,
        exclude_post_id: int | None = None,
    ) -> str:
        candidate = slugify_text(str(raw_slug or "").strip() or fallback_title)
        base = candidate or f"draft-{uuid4().hex[:8]}"
        if not await self.repo.slug_exists(base, exclude_post_id=exclude_post_id):
            return base
        for counter in range(2, 50):
            suffixed = f"{base[:240]}-{counter}"
            if not await self.repo.slug_exists(
                suffixed, exclude_post_id=exclude_post_id
            ):
                return suffixed
        return f"{base[:240]}-{uuid4().hex[:6]}"

    async def _validate_visibility_entitlement(
        self, user_id: int, visibility: str
    ) -> None:
        if visibility != "paid_subscribers":
            return
        author = await Author.where("user_id", user_id).first()
        if author is None:
            raise NotFoundError("Author profile not found")
        settings = await self.monetization_repo.get_or_create_settings()
        if not bool(getattr(settings, "is_paid_subscriptions_active", False)):
            raise ValidationError(
                {
                    "visibility": [
                        "Paid subscriptions are currently disabled by the platform administrator."
                    ]
                }
            )
        if not bool(getattr(author, "paid_subscriptions_enabled", False)):
            raise ValidationError(
                {
                    "visibility": [
                        "Turn on paid subscriptions before publishing paid-only posts."
                    ]
                }
            )

    async def paginate_posts(
        self,
        user_id: int,
        *,
        page: int = 1,
        per_page: int = 10,
        search: str | None = None,
        status: str | None = None,
        sort: str = "newest",
        blog_category_id: int | None = None,
    ) -> dict[str, Any]:
        paginator = await self.repo.paginate_author_posts(
            user_id,
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            sort=sort,
            blog_category_id=blog_category_id,
        )
        payload = paginator.to_dict()
        raw_items = payload.get("data")
        if isinstance(raw_items, list):
            payload["data"] = [
                _serialize_author_post(item) for item in raw_items
            ]
        return payload

    async def get_post(self, user_id: int, post_id: int) -> BlogPost:
        post = await self.repo.get_author_post(user_id, post_id)
        if post is None:
            raise NotFoundError("Blog post not found")
        return post

    async def create_post(
        self,
        user_id: int,
        data: dict[str, Any],
        thumbnail: UploadedFile | None = None,
        image: UploadedFile | None = None,
    ) -> BlogPost:
        payload = {**data, "author_id": user_id}
        target_status = str(payload.get("status") or "draft")
        payload["status"] = target_status
        payload["visibility"] = str(payload.get("visibility") or "everyone")
        payload["comment_policy"] = str(payload.get("comment_policy") or "everyone")

        if target_status in {"published", "scheduled"}:
            await self._validate_visibility_entitlement(user_id, payload["visibility"])
            if not str(payload.get("content") or "").strip():
                raise ValidationError(
                    {"content": ["Article content cannot be empty when publishing."]}
                )
            if not payload.get("blog_category_id"):
                raise ValidationError(
                    {"blog_category_id": ["Please select a category before publishing."]}
                )

        payload["content"] = str(payload.get("content") or "")
        payload["excerpt"] = _derive_excerpt(
            explicit_excerpt=payload.get("excerpt"),
            subtitle=payload.get("subtitle"),
            content=payload["content"] if target_status in {"published", "scheduled"} else None,
        )
        payload["slug"] = await self._ensure_unique_slug(
            payload.get("slug"),
            fallback_title=str(payload.get("title") or ""),
        )

        uploads: dict[str, tuple[UploadedFile, str]] = {}
        if thumbnail is not None:
            uploads["thumbnail"] = (thumbnail, _AUTHOR_THUMBNAIL_DIR)
        if image is not None:
            uploads["image"] = (image, _AUTHOR_IMAGE_DIR)

        payload["read_time"] = estimate_read_time(str(payload.get("content", "")))
        if "is_featured" not in payload:
            payload["is_featured"] = False
        if "sort_order" not in payload or payload["sort_order"] is None:
            payload["sort_order"] = 0
        if "tag_ids" in payload:
            payload["tag_ids"] = parse_tag_ids(payload["tag_ids"])
        normalize_post_scheduling(payload)

        async with store_blog_images(
            payload, uploads, dimension_fields=("thumbnail", "image")
        ) as stored_payload:
            return await self.repo.create_author_post(user_id, stored_payload)

    async def update_post(
        self,
        user_id: int,
        post_id: int,
        data: dict[str, Any],
        thumbnail: UploadedFile | None = None,
        image: UploadedFile | None = None,
    ) -> BlogPost:
        existing_post = await self.get_post(user_id, post_id)
        payload = {**data}
        payload.pop("author_id", None)

        target_status = str(
            payload.get("status") or getattr(existing_post, "status", "draft")
        )
        target_visibility = str(
            payload.get("visibility") or getattr(existing_post, "visibility", "everyone")
        )
        payload["visibility"] = target_visibility
        if "comment_policy" in payload and not payload["comment_policy"]:
            payload["comment_policy"] = getattr(
                existing_post, "comment_policy", "everyone"
            )

        if target_status in {"published", "scheduled"}:
            await self._validate_visibility_entitlement(user_id, target_visibility)
            resolved_content = str(
                payload.get("content")
                if "content" in payload and payload["content"] is not None
                else getattr(existing_post, "content", "")
            )
            if not resolved_content.strip():
                raise ValidationError(
                    {"content": ["Article content cannot be empty when publishing."]}
                )
            resolved_cat = payload.get("blog_category_id") or getattr(
                existing_post, "blog_category_id", None
            )
            if not resolved_cat:
                raise ValidationError(
                    {"blog_category_id": ["Please select a category before publishing."]}
                )

        if "slug" in payload:
            raw_slug = str(payload.get("slug") or "").strip()
            if not raw_slug:
                payload["slug"] = getattr(existing_post, "slug", None) or await self._ensure_unique_slug(
                    "",
                    fallback_title=str(payload.get("title") or getattr(existing_post, "title", "")),
                    exclude_post_id=post_id,
                )

        if "content" in payload and payload["content"] is None:
            payload["content"] = ""
        if "excerpt" in payload and payload["excerpt"] is None:
            payload["excerpt"] = ""

        previous: dict[str, str | None] = {}
        if (
            thumbnail is not None
            or image is not None
            or payload.get("thumbnail")
            or payload.get("image")
        ):
            previous = {
                "thumbnail": getattr(existing_post, "thumbnail", None),
                "image": getattr(existing_post, "image", None),
            }

        uploads: dict[str, tuple[UploadedFile, str]] = {}
        if thumbnail is not None:
            uploads["thumbnail"] = (thumbnail, _AUTHOR_THUMBNAIL_DIR)
        if image is not None:
            uploads["image"] = (image, _AUTHOR_IMAGE_DIR)

        effective_content = str(
            payload.get("content")
            if "content" in payload
            else getattr(existing_post, "content", "")
        )
        payload["read_time"] = estimate_read_time(effective_content)
        if "tag_ids" in payload:
            payload["tag_ids"] = parse_tag_ids(payload["tag_ids"])
        normalize_post_scheduling(
            payload,
            existing_status=getattr(existing_post, "status", None),
            existing_published_at=getattr(existing_post, "published_at", None),
            existing_scheduled_at=getattr(existing_post, "scheduled_at", None),
        )

        async with store_blog_images(
            payload, uploads, dimension_fields=("thumbnail", "image")
        ) as stored_payload:
            updated = await self.repo.update_author_post(
                user_id, post_id, stored_payload
            )

        if previous:
            current = {
                field: stored_payload.get(field, value)
                for field, value in previous.items()
            }
            await delete_replaced_blog_images(previous, current, _AUTHOR_IMAGE_DIR)

        return updated

    async def publish_post(
        self,
        user_id: int,
        post_id: int,
        data: dict[str, Any],
    ) -> BlogPost:
        existing_post = await self.get_post(user_id, post_id)
        title = str(getattr(existing_post, "title", "") or "").strip()
        if not title:
            raise ValidationError({"title": ["Please add a title before publishing."]})

        content = str(getattr(existing_post, "content", "") or "")
        if not _strip_rich_markup(content):
            raise ValidationError(
                {"content": ["Please write your post content before publishing."]}
            )

        resolved_category_id = data.get("blog_category_id") or getattr(
            existing_post, "blog_category_id", None
        )
        if not resolved_category_id:
            raise ValidationError(
                {
                    "blog_category_id": [
                        "Please select a category in Post Settings before publishing."
                    ]
                }
            )
        active_cat = await (
            BlogCategory.where("id", int(resolved_category_id))
            .where("is_active", True)
            .first()
        )
        if active_cat is None:
            raise ValidationError(
                {"blog_category_id": ["Selected blog category is invalid or inactive."]}
            )

        visibility = str(data.get("visibility") or "everyone")
        comment_policy = str(data.get("comment_policy") or "everyone")
        await self._validate_visibility_entitlement(user_id, visibility)

        schedule_for_later = bool(data.get("schedule_for_later", False))
        target_status = "scheduled" if schedule_for_later else "published"

        subtitle = (
            data["subtitle"]
            if "subtitle" in data and data["subtitle"] is not None
            else getattr(existing_post, "subtitle", None)
        )
        excerpt = _derive_excerpt(
            explicit_excerpt=data.get("excerpt") or getattr(existing_post, "excerpt", ""),
            subtitle=subtitle,
            content=content,
        )

        payload: dict[str, Any] = {
            "blog_category_id": int(resolved_category_id),
            "visibility": visibility,
            "comment_policy": comment_policy,
            "subtitle": subtitle,
            "excerpt": excerpt,
            "read_time": estimate_read_time(content),
            "status": target_status,
            "scheduled_at": data.get("scheduled_at") if schedule_for_later else None,
        }
        normalize_post_scheduling(
            payload,
            existing_status=getattr(existing_post, "status", None),
            existing_published_at=getattr(existing_post, "published_at", None),
            existing_scheduled_at=getattr(existing_post, "scheduled_at", None),
        )

        send_email = bool(data.get("send_email", True))
        already_emailed = getattr(existing_post, "email_sent_at", None) is not None
        should_send_email = (
            target_status == "published" and send_email and not already_emailed
        )
        if should_send_email:
            payload["email_sent_at"] = datetime.now(timezone.utc)

        updated = await self.repo.update_author_post(user_id, post_id, payload)
        if should_send_email:
            try:
                await DispatchPostNewsletterJob(blog_post_id=int(updated.id)).dispatch()
            except Exception:
                Log.exception(
                    "Failed to dispatch post newsletter job",
                    post_id=updated.id,
                )
        return updated

    async def update_post_status(
        self, user_id: int, post_id: int, data: dict[str, Any]
    ) -> BlogPost:
        existing_post = await self.get_post(user_id, post_id)
        payload = {
            "status": data.get("status"),
            "scheduled_at": data.get("scheduled_at"),
        }
        if str(payload.get("status")) in {"published", "scheduled"}:
            await self._validate_visibility_entitlement(
                user_id, str(getattr(existing_post, "visibility", "everyone") or "everyone")
            )
            if not getattr(existing_post, "blog_category_id", None):
                raise ValidationError(
                    {
                        "blog_category_id": [
                            "Please select a category in Post Settings before publishing."
                        ]
                    }
                )
        normalize_post_scheduling(
            payload,
            existing_status=getattr(existing_post, "status", None),
            existing_published_at=getattr(existing_post, "published_at", None),
            existing_scheduled_at=getattr(existing_post, "scheduled_at", None),
        )
        return await self.repo.update_author_post(user_id, post_id, payload)

    async def delete_post(self, user_id: int, post_id: int) -> bool:
        existing_post = await self.get_post(user_id, post_id)
        previous = {
            "thumbnail": getattr(existing_post, "thumbnail", None),
            "image": getattr(existing_post, "image", None),
        }
        deleted = await self.repo.delete_author_post(user_id, post_id)
        if deleted:
            try:
                await delete_replaced_blog_images(
                    previous,
                    {
                        key: "deleted" if value else None
                        for key, value in previous.items()
                    },
                    _AUTHOR_IMAGE_DIR,
                )
            except Exception:
                Log.exception("Could not clean up author post media", post_id=post_id)
        return deleted

    async def get_categories(self) -> list[BlogCategory]:
        return await self.repo.get_categories()

    async def search_tags(
        self, *, search: str | None = None, limit: int = 50
    ) -> list[BlogTag]:
        return await self.repo.search_tags(search=search, limit=limit)

    async def find_or_create_tag(self, data: dict[str, Any]) -> BlogTag:
        name = str(data.get("name", "")).strip()
        if not name:
            raise ValidationError({"name": ["The tag name field is required."]})
        raw_slug = data.get("slug")
        slug = str(raw_slug).strip() if isinstance(raw_slug, str) else None
        return await self.repo.find_or_create_tag(name=name, slug=slug)

    async def upload_editor_image(
        self,
        image: UploadedFile | None,
        *,
        width: Any = None,
        height: Any = None,
    ) -> dict[str, str]:
        return await self.doc_service.upload_editor_image(
            image, width=width, height=height
        )
