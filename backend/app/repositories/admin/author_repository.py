from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError

from app.models.author import Author
from app.models.user import User


class AuthorRepository:
    """Data access for authors."""

    model = Author

    async def get_author(self, author_id: int) -> Author | None:
        return await self.model.with_("user").where("id", author_id).first()

    async def get_authors(self) -> list[Author]:
        return await self.model.with_("user").order_by("id").get()

    async def create_author(self, data: dict[str, Any]) -> Author:
        return await self.model.create(data)

    async def create_user(self, data: dict[str, Any]) -> User:
        return await User.create(data)

    async def username_exists(self, username: str) -> bool:
        return await User.where("username", username).first() is not None

    async def delete_user(self, user_id: int) -> None:
        user = await User.where("id", user_id).first()
        if user is not None:
            await user.delete()

    async def update_author(self, author_id: int, data: dict[str, Any]) -> Author:
        author = await self.model.where("id", author_id).first()
        if author is None:
            raise NotFoundError("Author not found")

        author.fill(**data)
        await author.save()
        return author

    async def delete_author(self, author_id: int) -> bool:
        author = await self.model.where("id", author_id).first()
        if author is None:
            raise NotFoundError("Author not found")

        await author.delete()
        return True
