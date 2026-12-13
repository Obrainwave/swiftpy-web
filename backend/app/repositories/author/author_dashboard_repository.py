from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

from swiftpy.database import Paginator

from app.models.author import Author
from app.models.author_follower import AuthorFollower
from app.models.blog_comment import BlogComment
from app.models.blog_post import BlogPost
from app.models.blog_post_bookmark import BlogPostBookmark
from app.models.blog_post_like import BlogPostLike
from app.models.blog_post_view import BlogPostView


class AuthorDashboardRepository:
    """Data access repository for author KPI metrics, analytics, followers, and notifications."""

    async def get_author_by_user_id(self, user_id: int) -> Author | None:
        return await Author.where("user_id", user_id).first()

    async def get_dashboard_overview_data(
        self, user_id: int, *, author_id: int | None = None
    ) -> dict[str, Any]:
        resolved_author_id = author_id
        if resolved_author_id is None:
            author = await self.get_author_by_user_id(user_id)
            resolved_author_id = int(author.id) if author is not None else None

        posts = await (
            BlogPost.where("author_id", user_id)
            .select("id", "views", "status")
            .get()
        )
        post_ids = [int(post.id) for post in posts]
        status_counts = {
            "all": len(posts),
            "published": 0,
            "draft": 0,
            "scheduled": 0,
            "archived": 0,
        }
        total_reads = 0
        for post in posts:
            status_val = str(getattr(post, "status", "draft") or "draft")
            if status_val in status_counts:
                status_counts[status_val] += 1
            total_reads += int(getattr(post, "views", 0) or 0)

        total_likes = 0
        total_bookmarks = 0
        total_comments = 0
        post_views = 0
        if post_ids:
            total_likes = int(
                await BlogPostLike.where_in("blog_post_id", post_ids).count()
            )
            total_bookmarks = int(
                await BlogPostBookmark.where_in("blog_post_id", post_ids).count()
            )
            total_comments = int(
                await BlogComment.where_in("blog_post_id", post_ids).count()
            )
            recorded_views = int(
                await BlogPostView.where_in("blog_post_id", post_ids).count()
            )
            post_views = recorded_views if recorded_views > 0 else total_reads

        followers_count = 0
        if resolved_author_id is not None:
            followers_count = int(
                await AuthorFollower.where("author_id", resolved_author_id).count()
            )

        return {
            "counts": status_counts,
            "stats": {
                "total_posts": len(posts),
                "total_reads": total_reads,
                "total_likes": total_likes,
                "total_bookmarks": total_bookmarks,
                "total_comments": total_comments,
                "followers_count": followers_count,
                "post_views": post_views,
            },
        }

    async def get_analytics_data(
        self, user_id: int, *, days: int = 30
    ) -> dict[str, Any]:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        posts = await (
            BlogPost.where("author_id", user_id)
            .with_("category:id,name,slug")
            .with_count("comments", "likes", "bookmarks")
            .order_by("views", "DESC")
            .get()
        )
        post_ids = [int(post.id) for post in posts]
        views: list[BlogPostView] = []
        if post_ids:
            views = await (
                BlogPostView.where_in("blog_post_id", post_ids)
                .where("created_at", ">=", cutoff)
                .order_by("created_at", "ASC")
                .get()
            )
        return {
            "days": days,
            "posts": posts,
            "views": views,
        }

    async def paginate_followers(
        self,
        author_id: int,
        *,
        page: int = 1,
        per_page: int = 20,
    ) -> Paginator[AuthorFollower]:
        return await (
            AuthorFollower.where("author_id", author_id)
            .with_("follower:id,name,email,username")
            .order_by("created_at", "DESC")
            .paginate(per_page=per_page, page=page)
        )

    async def get_notifications_data(
        self,
        user_id: int,
        *,
        author_id: int | None = None,
        limit: int = 10,
    ) -> dict[str, Any]:
        resolved_author_id = author_id
        if resolved_author_id is None:
            author = await self.get_author_by_user_id(user_id)
            resolved_author_id = int(author.id) if author is not None else None

        post_rows = await BlogPost.where("author_id", user_id).select("id").get()
        post_ids = [int(post.id) for post in post_rows]

        comments: list[BlogComment] = []
        if post_ids:
            comments = await (
                BlogComment.where_in("blog_post_id", post_ids)
                .with_("user:id,name", "blog_post:id,title,slug")
                .order_by("created_at", "DESC")
                .limit(limit)
                .get()
            )

        followers: list[AuthorFollower] = []
        if resolved_author_id is not None:
            followers = await (
                AuthorFollower.where("author_id", resolved_author_id)
                .with_("follower:id,name")
                .order_by("created_at", "DESC")
                .limit(limit)
                .get()
            )
        return {
            "comments": comments,
            "followers": followers,
        }
