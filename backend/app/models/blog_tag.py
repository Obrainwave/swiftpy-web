from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsToMany, HasMany, Model


class BlogTag(Model):
    """BlogTag model."""

    __table__ = "blog_tags"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    name: str
    slug: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    post_tags = HasMany("BlogPostTag", foreign_key="blog_tag_id")
    posts = BelongsToMany(
        "BlogPost",
        pivot_table="blog_post_tags",
        foreign_pivot_key="blog_tag_id",
        related_pivot_key="blog_post_id",
    ).with_timestamps()
