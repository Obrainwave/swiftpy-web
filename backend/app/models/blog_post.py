from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, BelongsToMany, HasMany, Model

from app.models.blog_category import BlogCategory
from app.models.blog_comment import BlogComment
from app.models.blog_post_tag import BlogPostTag
from app.models.user import User


class BlogPost(Model):
    """BlogPost model."""

    __table__ = "blog_posts"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    title: str
    slug: str
    blog_category_id: int | None
    author_id: int
    subtitle: str | None
    excerpt: str | None
    content: str
    read_time: str | None
    is_featured: bool
    sort_order: int
    views: int | None
    canonical_url: str | None
    meta_title: str | None
    meta_description: str | None
    thumbnail: str | None
    image: str | None
    visibility: str
    comment_policy: str
    status: str
    scheduled_at: datetime | None
    published_at: datetime | None
    email_sent_at: datetime | None
    created_at: datetime
    updated_at: datetime

    author = BelongsTo(User, foreign_key="author_id")
    category = BelongsTo(BlogCategory, foreign_key="blog_category_id")
    comments = HasMany(BlogComment, foreign_key="blog_post_id")
    post_tags = HasMany(BlogPostTag, foreign_key="blog_post_id")
    likes = HasMany("BlogPostLike", foreign_key="blog_post_id")
    bookmarks = HasMany("BlogPostBookmark", foreign_key="blog_post_id")
    tags = BelongsToMany(
        "BlogTag",
        pivot_table="blog_post_tags",
        foreign_pivot_key="blog_post_id",
        related_pivot_key="blog_tag_id",
    ).with_timestamps()
