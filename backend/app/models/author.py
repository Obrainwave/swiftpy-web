from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, HasMany, Model

from app.models.user import User


class Author(Model):
    """Author model."""

    __table__ = "authors"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    user_id: int
    name: str
    display_name: str
    specialty: str
    bio: str
    display_picture: str | None
    github_url: str | None
    linkedin_url: str | None
    twitter_url: str | None
    website_url: str | None
    youtube_url: str | None
    facebook_url: str | None
    is_verified: bool
    notify_comments: bool
    notify_followers: bool
    free_subscriptions_enabled: bool
    paid_subscriptions_enabled: bool
    paid_enabled_at: datetime | None
    created_at: datetime
    updated_at: datetime

    user = BelongsTo(User, foreign_key="user_id")
    followers = HasMany("AuthorFollower", foreign_key="author_id")
    subscriptions = HasMany("AuthorSubscription", foreign_key="author_id")
    posts = HasMany("BlogPost", foreign_key="author_id", local_key="user_id")
