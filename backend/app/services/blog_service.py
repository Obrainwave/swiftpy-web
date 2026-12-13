from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from swiftpy import InternalServerError, Log, ValidationError

from app.jobs.dispatch_post_newsletter_job import is_subscription_currently_entitled
from app.models.author import Author
from app.models.blog_post import BlogPost
from app.models.blog_tag import BlogTag  # noqa: F401 - ensures BlogPost.tags resolves
from app.repositories.blog_repository import BlogRepository
from app.repositories.monetization_repository import (
    MonetizationRepository,
    serialize_settings,
    serialize_subscription,
)


def _serialize_public_tags(raw_tags: Any) -> list[dict[str, Any]]:
    if not isinstance(raw_tags, list):
        return []
    serialized: list[dict[str, Any]] = []
    for tag in raw_tags:
        if hasattr(tag, "to_dict"):
            data = tag.to_dict()
        elif isinstance(tag, Mapping):
            data = dict(tag)
        else:
            continue
        serialized.append(
            {
                "id": data.get("id"),
                "name": data.get("name"),
                "slug": data.get("slug"),
            }
        )
    return serialized


def _normalize_post_counts(data: dict[str, Any]) -> None:
    for field in ("comments_count", "likes_count", "bookmarks_count"):
        data[field] = int(data.get(field) or 0)


async def _enrich_posts_with_authors(items: list[dict[str, Any]]) -> None:
    """Merge public Author profile attributes onto serialized posts safely."""
    author_ids = sorted(
        {
            int(item["author_id"])
            for item in items
            if item.get("author_id") is not None
        }
    )
    if not author_ids:
        return
    try:
        authors = await Author.where_in("user_id", author_ids).get()
    except Exception:
        # Unit tests without a configured database pool keep User-level author fields.
        return

    by_user_id: dict[int, dict[str, Any]] = {}
    for author in authors:
        profile = author.to_dict()
        uid = profile.get("user_id")
        if uid is not None:
            by_user_id[int(uid)] = profile

    for item in items:
        raw_uid = item.get("author_id")
        if raw_uid is None:
            continue
        author_profile = by_user_id.get(int(raw_uid))
        if author_profile is None:
            continue
        existing_author = item.get("author")
        merged = dict(existing_author) if isinstance(existing_author, Mapping) else {}
        merged.update(
            {
                "id": merged.get("id") or raw_uid,
                "name": merged.get("name") or author_profile.get("name"),
                "display_name": author_profile.get("display_name"),
                "display_picture": author_profile.get("display_picture"),
                "specialty": author_profile.get("specialty"),
                "bio": author_profile.get("bio"),
                "is_verified": bool(author_profile.get("is_verified", False)),
                "github_url": author_profile.get("github_url"),
                "linkedin_url": author_profile.get("linkedin_url"),
                "twitter_url": author_profile.get("twitter_url"),
                "website_url": author_profile.get("website_url"),
                "youtube_url": author_profile.get("youtube_url"),
                "facebook_url": author_profile.get("facebook_url"),
            }
        )
        item["author"] = merged


class BlogService:
    def __init__(self) -> None:
        self.repo = BlogRepository()

    async def get_categories(
        self,
        *,
        page: int = 1,
        per_page: int = 50,
    ) -> dict[str, Any]:
        paginator = await self.repo.paginate_categories(page=page, per_page=per_page)
        payload = paginator.to_dict()
        payload["data"] = [
            {
                key: data.get(key)
                for key in ("id", "name", "slug", "parent_id", "sort_order", "image")
            }
            for category in paginator.items
            for data in [category.to_dict()]
        ]
        return payload

    async def get_top_categories(self, *, limit: int = 5) -> list[dict[str, Any]]:
        categories = await self.repo.get_top_categories(limit=limit)
        serialized: list[dict[str, Any]] = [
            {
                "id": data.get("id"),
                "name": data.get("name"),
                "slug": data.get("slug"),
                "parent_id": data.get("parent_id"),
                "sort_order": data.get("sort_order"),
                "image": data.get("image"),
                "posts_count": int(data.get("posts_count") or 0),
            }
            for category in categories
            for data in [category.to_dict()]
        ]
        serialized.sort(
            key=lambda item: (
                -int(item["posts_count"]),
                int(item.get("sort_order") or 0),
                int(item.get("id") or 0),
            )
        )
        return serialized[:limit]

    async def get_posts(
        self,
        category: str | None = None,
        search: str | None = None,
        *,
        page: int = 1,
        per_page: int = 50,
    ) -> dict[str, Any]:
        clean_category = category.strip() if category else None
        clean_search = search.strip() if search else None

        try:
            query = (
                BlogPost.with_(
                    "category:id,name,slug",
                    "author:id,name",
                    {
                        "tags": lambda rel: (
                            rel.select("id", "name", "slug")
                            .where("is_active", True)
                            .order_by("name", "ASC")
                        )
                    },
                )
                .select(
                    "id",
                    "blog_category_id",  # required for BelongsTo eager loading!
                    "author_id",
                    "title",
                    "subtitle",
                    "slug",
                    "excerpt",
                    "content",
                    "read_time",
                    "thumbnail",
                    "image",
                    "visibility",
                    "comment_policy",
                    "published_at",
                    "created_at",
                )
                .with_count("comments", "likes", "bookmarks")
                .where("status", "published")
                .where_relation("category", "is_active", True)
                .latest("created_at")
            )

            if clean_category:
                query = query.where_relation("category", "slug", clean_category)

            if clean_search:
                query = query.where(
                    lambda sub: (
                        sub.where_ilike("title", clean_search, match="contains")
                        .or_where_ilike("content", clean_search, match="contains")
                        .or_where_ilike("excerpt", clean_search, match="contains")
                        .or_where_has(
                            "tags",
                            lambda rel: rel.where("is_active", True).where_group(
                                lambda group: (
                                    group.where_ilike(
                                        "name", clean_search, match="contains"
                                    ).or_where_ilike(
                                        "slug", clean_search, match="contains"
                                    )
                                )
                            ),
                        )
                    )
                )

            posts = await query.paginate(page=page, per_page=per_page)
            payload = posts.to_dict()
            items = payload.get("data")
            if isinstance(items, list):
                dict_items: list[dict[str, Any]] = []
                for item in items:
                    if isinstance(item, dict):
                        item["tags"] = _serialize_public_tags(item.get("tags"))
                        _normalize_post_counts(item)
                        vis = str(item.get("visibility") or "everyone")
                        item["visibility"] = vis
                        item["comment_policy"] = str(item.get("comment_policy") or "everyone")
                        item["is_locked"] = vis in {"subscribers", "paid_subscribers"}
                        if item["is_locked"]:
                            item["content"] = ""
                        dict_items.append(item)
                await _enrich_posts_with_authors(dict_items)
            return payload
        except Exception as exc:
            Log.exception(
                "Error fetching blog posts",
                category=clean_category,
                search=clean_search,
            )
            raise InternalServerError("Error fetching blog posts") from exc

    async def get_recent_posts(self, *, limit: int = 10) -> list[dict[str, Any]]:
        bounded = max(1, min(int(limit), 20))
        posts = await self.repo.get_recent_posts(limit=bounded)
        serialized: list[dict[str, Any]] = []
        for post in posts:
            data = dict(post) if isinstance(post, Mapping) else post.to_dict()
            data["tags"] = _serialize_public_tags(data.get("tags"))
            _normalize_post_counts(data)
            vis = str(data.get("visibility") or "everyone")
            data["visibility"] = vis
            data["comment_policy"] = str(data.get("comment_policy") or "everyone")
            data["is_locked"] = vis in {"subscribers", "paid_subscribers"}
            if data["is_locked"]:
                data["content"] = ""
            serialized.append(data)
        await _enrich_posts_with_authors(serialized)
        return serialized

    async def _resolve_viewer_entitlement(
        self,
        *,
        post_author_user_id: int | None,
        visibility: str,
        user_id: int | None,
        is_admin: bool,
    ) -> dict[str, Any]:
        monetization_repo = MonetizationRepository()
        author_record: Author | None = None
        settings_payload: dict[str, Any] = {
            "monthly_price_minor": 500000,
            "currency": "NGN",
            "platform_commission_percent": 20.0,
            "author_commission_percent": 80.0,
            "is_paid_subscriptions_active": True,
        }
        try:
            settings = await monetization_repo.get_or_create_settings()
            settings_payload = serialize_settings(settings)
        except Exception:
            pass

        if post_author_user_id is not None:
            try:
                author_record = await monetization_repo.get_author_by_user_id(
                    int(post_author_user_id)
                )
            except Exception:
                author_record = None

        viewer_sub_record = None
        if author_record is not None and user_id is not None:
            try:
                viewer_sub_record = (
                    await monetization_repo.get_subscription_by_author_and_user(
                        int(author_record.id), int(user_id)
                    )
                )
            except Exception:
                viewer_sub_record = None

        is_owner_or_admin = is_admin or (
            user_id is not None
            and post_author_user_id is not None
            and int(user_id) == int(post_author_user_id)
        )
        has_free_sub = viewer_sub_record is not None and is_subscription_currently_entitled(
            viewer_sub_record, required_tier="free"
        )
        has_paid_sub = viewer_sub_record is not None and is_subscription_currently_entitled(
            viewer_sub_record, required_tier="paid"
        )

        if visibility == "paid_subscribers":
            has_read_access = is_owner_or_admin or has_paid_sub
            required_tier: str | None = "paid"
        elif visibility == "subscribers":
            has_read_access = is_owner_or_admin or has_free_sub
            required_tier = "free"
        else:
            has_read_access = True
            required_tier = None

        return {
            "has_read_access": has_read_access,
            "required_tier": required_tier,
            "has_free_sub": has_free_sub,
            "has_paid_sub": has_paid_sub,
            "is_owner_or_admin": is_owner_or_admin,
            "viewer_subscription": (
                serialize_subscription(viewer_sub_record)
                if viewer_sub_record is not None
                else None
            ),
            "subscription_offer": {
                "monthly_price_minor": settings_payload["monthly_price_minor"],
                "currency": settings_payload["currency"],
                "author_commission_percent": settings_payload[
                    "author_commission_percent"
                ],
                "platform_commission_percent": settings_payload[
                    "platform_commission_percent"
                ],
                "is_paid_subscriptions_active": settings_payload[
                    "is_paid_subscriptions_active"
                ],
                "free_subscriptions_enabled": bool(
                    getattr(author_record, "free_subscriptions_enabled", True)
                ),
                "paid_subscriptions_enabled": bool(
                    getattr(author_record, "paid_subscriptions_enabled", False)
                ),
            },
        }

    async def get_post(
        self,
        slug: str,
        *,
        user_id: int | None = None,
        is_admin: bool = False,
        visitor_token: str | None = None,
    ) -> dict[str, Any]:
        post = await self.repo.get_post(slug)
        data = dict(post) if isinstance(post, Mapping) else post.to_dict()
        data["tags"] = _serialize_public_tags(data.get("tags"))
        _normalize_post_counts(data)
        await _enrich_posts_with_authors([data])

        visibility = str(data.get("visibility") or "everyone")
        comment_policy = str(data.get("comment_policy") or "everyone")
        data["visibility"] = visibility
        data["comment_policy"] = comment_policy

        post_author_uid = (
            int(data["author_id"]) if data.get("author_id") is not None else None
        )
        entitlement = await self._resolve_viewer_entitlement(
            post_author_user_id=post_author_uid,
            visibility=visibility,
            user_id=user_id,
            is_admin=is_admin,
        )
        has_access = bool(entitlement["has_read_access"])
        data["is_locked"] = not has_access
        data["required_tier"] = entitlement["required_tier"]
        data["viewer_subscription"] = entitlement["viewer_subscription"]
        data["subscription_offer"] = entitlement["subscription_offer"]

        if not has_access:
            data["content"] = ""
            data["comments"] = []
            data["can_comment"] = False
        else:
            if comment_policy == "none":
                data["can_comment"] = False
            elif comment_policy == "subscribers":
                data["can_comment"] = bool(
                    entitlement["is_owner_or_admin"] or entitlement["has_free_sub"]
                )
            else:
                data["can_comment"] = user_id is not None

            post_id = data.get("id")
            if post_id is not None:
                try:
                    comments = await self.repo.get_post_approved_comments(int(post_id))
                    data["comments"] = [
                        item.to_dict() for item in comments
                    ]
                except Exception:
                    data["comments"] = []

        post_id = data.get("id")
        if post_id is not None and (user_id is not None or visitor_token):
            try:
                data["liked_by_me"] = await self.repo.is_post_liked(
                    int(post_id), user_id=user_id, visitor_token=visitor_token
                )
            except Exception:
                data["liked_by_me"] = False
        if post_id is not None and user_id is not None:
            try:
                data["bookmarked_by_me"] = await self.repo.is_post_bookmarked(
                    int(post_id), user_id=user_id
                )
            except Exception:
                data["bookmarked_by_me"] = False
            author_user_id = data.get("author_id")
            if author_user_id is not None:
                try:
                    data["following_author"] = bool(entitlement["has_free_sub"]) or (
                        await self.repo.is_author_followed(
                            int(author_user_id), follower_user_id=user_id
                        )
                    )
                except Exception:
                    data["following_author"] = bool(entitlement["has_free_sub"])
        return data

    async def add_comment(
        self, slug: str, *, user_id: int, comment_text: str, is_admin: bool = False
    ) -> dict[str, Any]:
        post = await self.repo.get_published_post_by_slug(slug)
        visibility = str(getattr(post, "visibility", "everyone") or "everyone")
        comment_policy = str(getattr(post, "comment_policy", "everyone") or "everyone")

        if comment_policy == "none":
            raise ValidationError(
                {"comment": ["Comments have been disabled for this post."]}
            )

        entitlement = await self._resolve_viewer_entitlement(
            post_author_user_id=int(post.author_id),
            visibility=visibility,
            user_id=user_id,
            is_admin=is_admin,
        )
        if not entitlement["has_read_access"]:
            raise ValidationError(
                {
                    "comment": [
                        "Subscribe to unlock this article before commenting."
                    ]
                }
            )
        if comment_policy == "subscribers" and not (
            entitlement["is_owner_or_admin"] or entitlement["has_free_sub"]
        ):
            raise ValidationError(
                {"comment": ["Subscribe to this author to post a comment."]}
            )

        clean_text = comment_text.strip()
        if not clean_text:
            raise ValidationError({"comment": ["Comment text cannot be empty."]})

        comment = await self.repo.create_post_comment(
            int(post.id), user_id, clean_text
        )
        return comment.to_dict()

    async def toggle_like(
        self,
        slug: str,
        *,
        user_id: int | None = None,
        visitor_token: str | None = None,
    ) -> dict[str, Any]:
        if user_id is None and not visitor_token:
            raise ValidationError(
                {"visitor_token": ["Unable to identify visitor for post reaction."]}
            )
        post = await self.repo.get_published_post_by_slug(slug)
        liked, likes_count = await self.repo.toggle_like(
            int(post.id), user_id=user_id, visitor_token=visitor_token
        )
        return {"liked": liked, "likes_count": likes_count}

    async def toggle_bookmark(self, slug: str, *, user_id: int) -> dict[str, Any]:
        post = await self.repo.get_published_post_by_slug(slug)
        bookmarked, bookmarks_count = await self.repo.toggle_bookmark(
            int(post.id), user_id=user_id
        )
        return {"bookmarked": bookmarked, "bookmarks_count": bookmarks_count}

    async def toggle_follow_author(
        self, author_user_id: int, *, follower_user_id: int
    ) -> dict[str, Any]:
        if author_user_id == follower_user_id:
            raise ValidationError(
                {"author_user_id": ["You cannot follow your own author profile."]}
            )
        following, followers_count = await self.repo.toggle_follow_author(
            author_user_id, follower_user_id=follower_user_id
        )
        return {"following": following, "followers_count": followers_count}