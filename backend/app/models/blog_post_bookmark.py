from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, Model

from app.models.blog_post import BlogPost
from app.models.user import User


class BlogPostBookmark(Model):
    """Saved bookmark on a blog post for an authenticated user."""

    __table__ = "blog_post_bookmarks"
    __guarded__ = ["id", "created_at"]

    id: int
    blog_post_id: int
    user_id: int
    created_at: datetime | None

    post = BelongsTo(BlogPost, foreign_key="blog_post_id")
    user = BelongsTo(User, foreign_key="user_id")
