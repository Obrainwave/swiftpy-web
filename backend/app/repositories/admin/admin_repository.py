from __future__ import annotations

from app.models.user import User


class AdminRepository:
    """AdminRepository data access repository."""

    async def find_by_id(self, user_id: int) -> User | None:
        return await User.find(user_id)

