from __future__ import annotations

from datetime import datetime

from app.models.user import User
from swiftpy.database.orm import Model, BelongsTo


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
    created_at: datetime
    updated_at: datetime
    
    user = BelongsTo(User, foreign_key="user_id")
