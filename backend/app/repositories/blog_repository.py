from __future__ import annotations

from swiftpy import NotFoundError
from swiftpy.database import Paginator, escape_like

from app.models.author import Author
from app.models.author_follower import AuthorFollower
from app.models.blog_category import BlogCategory
from app.models.blog_comment import BlogComment
from app.models.blog_post import BlogPost
from app.models.blog_post_bookmark import BlogPostBookmark
from app.models.blog_post_like import BlogPostLike
from app.models.blog_tag import BlogTag  # noqa: F401 - ensures BlogPost.tags resolves


class BlogRepository:
    async def get_categories(self) -> list[BlogCategory]:
        return await BlogCategory.where("is_active", True).order_by("sort_order").get()

    async def get_top_categories(self, *, limit: int = 5) -> list[BlogCategory]:
        return await (
            BlogCategory.where("is_active", True)
            .where_has("posts", lambda rel: rel.where("status", "published"))
            .with_count({"posts": lambda rel: rel.where("status", "published")})
            .order_by("posts_count", "DESC")
            .limit(limit)
            .get()
        )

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
            .with_("category", "author", "tags")
        )
        if category:
            query.where_has("category", lambda related: related.where("slug", category))
        if search:
            term = f"%{escape_like(search)}%"
            query.where_group(
                lambda group: group.where("title", "ilike", term)
                .or_where("excerpt", "ilike", term)
                .or_where("content", "ilike", term)
                .or_where_has(
                    "tags",
                    lambda rel: rel.where("is_active", True).where_group(
                        lambda tg: tg.where("name", "ilike", term).or_where(
                            "slug", "ilike", term
                        )
                    ),
                )
            )
        return await query.order_by("sort_order").order_by("id").get()

    async def get_recent_posts(self, *, limit: int = 10) -> list[BlogPost]:
        return await (
            BlogPost.where("status", "published")
            .where_has("category", lambda related: related.where("is_active", True))
            .with_(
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
            .with_count("comments", "likes", "bookmarks")
            .order_by("published_at", "DESC")
            .order_by("created_at", "DESC")
            .order_by("id", "DESC")
            .limit(limit)
            .get()
        )

    async def get_post(self, slug: str) -> BlogPost:
        post = await (
            BlogPost.where("status", "published")
            .where_has("category", lambda related: related.where("is_active", True))
            .with_(
                "category",
                "author",
                {
                    "tags": lambda rel: (
                        rel.select("id", "name", "slug")
                        .where("is_active", True)
                        .order_by("name", "ASC")
                    )
                },
            )
            .with_count("comments", "likes", "bookmarks")
            .where("slug", slug)
            .first()
        )
        if not post:
            raise NotFoundError("Blog post not found")
        return post

    async def get_published_post_by_slug(self, slug: str) -> BlogPost:
        post = await (
            BlogPost.where("status", "published")
            .where_has("category", lambda related: related.where("is_active", True))
            .where("slug", slug)
            .first()
        )
        if not post:
            raise NotFoundError("Blog post not found")
        return post

    async def is_post_liked(
        self,
        post_id: int,
        *,
        user_id: int | None = None,
        visitor_token: str | None = None,
    ) -> bool:
        if user_id is not None:
            record = await (
                BlogPostLike.where("blog_post_id", post_id)
                .where("user_id", user_id)
                .first()
            )
            return record is not None
        if visitor_token:
            record = await (
                BlogPostLike.where("blog_post_id", post_id)
                .where("visitor_token", visitor_token)
                .first()
            )
            return record is not None
        return False

    async def is_post_bookmarked(self, post_id: int, *, user_id: int) -> bool:
        record = await (
            BlogPostBookmark.where("blog_post_id", post_id)
            .where("user_id", user_id)
            .first()
        )
        return record is not None

    async def is_author_followed(
        self, author_user_id: int, *, follower_user_id: int
    ) -> bool:
        author = await Author.where("user_id", author_user_id).first()
        if author is None:
            return False
        record = await (
            AuthorFollower.where("author_id", int(author.id))
            .where("user_id", follower_user_id)
            .first()
        )
        return record is not None

    async def toggle_like(
        self,
        post_id: int,
        *,
        user_id: int | None = None,
        visitor_token: str | None = None,
    ) -> tuple[bool, int]:
        existing: BlogPostLike | None = None
        if user_id is not None:
            existing = await (
                BlogPostLike.where("blog_post_id", post_id)
                .where("user_id", user_id)
                .first()
            )
        elif visitor_token:
            existing = await (
                BlogPostLike.where("blog_post_id", post_id)
                .where("visitor_token", visitor_token)
                .first()
            )

        if existing is not None:
            await existing.delete()
            liked = False
        else:
            await BlogPostLike.create(
                {
                    "blog_post_id": post_id,
                    "user_id": user_id,
                    "visitor_token": visitor_token if user_id is None else None,
                }
            )
            liked = True

        count = await BlogPostLike.where("blog_post_id", post_id).count()
        return liked, int(count)

    async def toggle_bookmark(self, post_id: int, *, user_id: int) -> tuple[bool, int]:
        existing = await (
            BlogPostBookmark.where("blog_post_id", post_id)
            .where("user_id", user_id)
            .first()
        )
        if existing is not None:
            await existing.delete()
            bookmarked = False
        else:
            await BlogPostBookmark.create(
                {"blog_post_id": post_id, "user_id": user_id}
            )
            bookmarked = True

        count = await BlogPostBookmark.where("blog_post_id", post_id).count()
        return bookmarked, int(count)

    async def toggle_follow_author(
        self, author_user_id: int, *, follower_user_id: int
    ) -> tuple[bool, int]:
        author = await Author.where("user_id", author_user_id).first()
        if not author:
            raise NotFoundError("Author not found")

        author_profile_id = int(author.id)
        existing = await (
            AuthorFollower.where("author_id", author_profile_id)
            .where("user_id", follower_user_id)
            .first()
        )
        if existing is not None:
            await existing.delete()
            following = False
        else:
            await AuthorFollower.create(
                {
                    "author_id": author_profile_id,
                    "user_id": follower_user_id,
                }
            )
            following = True

        count = await AuthorFollower.where("author_id", author_profile_id).count()
        return following, int(count)

    async def get_post_approved_comments(self, post_id: int) -> list[BlogComment]:
        return await (
            BlogComment.where("blog_post_id", post_id)
            .where("status", True)
            .with_("user:id,name,username")
            .order_by("created_at", "ASC")
            .limit(100)
            .get()
        )

    async def create_post_comment(
        self, post_id: int, user_id: int, comment_text: str
    ) -> BlogComment:
        created = await BlogComment.create(
            {
                "blog_post_id": post_id,
                "user_id": user_id,
                "comment": comment_text,
                "status": True,
            }
        )
        return (
            await BlogComment.where("id", int(created.id))
            .with_("user:id,name,username")
            .first()
            or created
        )
