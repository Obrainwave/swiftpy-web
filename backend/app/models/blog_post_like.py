from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, Model

from app.models.blog_post import BlogPost
from app.models.user import User


class BlogPostLike(Model):
    """Like reaction on a blog post from an authenticated user or visitor."""

    __table__ = "blog_post_likes"
    __guarded__ = ["id", "created_at"]

    id: int
    blog_post_id: int
    user_id: int | None
    visitor_token: str | None
    created_at: datetime | None

    post = BelongsTo(BlogPost, foreign_key="blog_post_id")
    user = BelongsTo(User, foreign_key="user_id")
