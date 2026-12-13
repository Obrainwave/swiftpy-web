from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, Model

from app.models.blog_tag import BlogTag


class BlogPostTag(Model):
    """BlogPostTag pivot model."""

    __table__ = "blog_post_tags"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    blog_post_id: int
    blog_tag_id: int
    created_at: datetime
    updated_at: datetime

    post = BelongsTo("BlogPost", foreign_key="blog_post_id")
    tag = BelongsTo(BlogTag, foreign_key="blog_tag_id")
