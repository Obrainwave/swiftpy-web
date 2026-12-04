from __future__ import annotations

from swiftpy import BelongsTo
from .blog_post import BlogPost
from .user import User
from datetime import datetime

from swiftpy.database.orm import Model


class BlogPostView(Model):
    """BlogPostView model."""

    __table__ = "blog_post_views"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    blog_post_id: int
    user_id: int | None
    ip_address: str | None
    user_agent: str | None
    session_id: str | None
    referrer: str | None
    location: str | None
    device: str | None
    browser: str | None
    os: str | None
    created_at: datetime
    updated_at: datetime


    post = BelongsTo(BlogPost, "blog_post_id")
    user = BelongsTo(User, "user_id")
