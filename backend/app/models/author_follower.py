from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, Model

from app.models.author import Author
from app.models.user import User


class AuthorFollower(Model):
    """Follower subscription connecting a user to an author profile."""

    __table__ = "author_followers"
    __guarded__ = ["id", "created_at"]

    id: int
    author_id: int
    user_id: int
    created_at: datetime | None

    author = BelongsTo(Author, foreign_key="author_id")
    follower = BelongsTo(User, foreign_key="user_id")
