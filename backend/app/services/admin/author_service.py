from __future__ import annotations

import re
import secrets
from typing import Any

from swiftpy import Log, NotFoundError, hash_password
from swiftpy.filesystem import UploadedFile
from swiftpy.mail import Mail

from app.mail.author_welcome_email import AuthorWelcomeEmail
from app.models.author import Author
from app.repositories.admin.author_repository import AuthorRepository
from app.services.admin.blog_image_uploads import (
    delete_replaced_blog_images,
    store_blog_images,
)

AUTHOR_PICTURE_DIR = "uploads/authors"


class AuthorService:
    """Business logic for admin author operations."""

    def __init__(self) -> None:
        self.repo = AuthorRepository()

    async def get_authors(self) -> list[Author]:
        return await self.repo.get_authors()

    async def get_author(self, author_id: int) -> Author:
        author = await self.repo.get_author(author_id)
        if author is None:
            raise NotFoundError("Author not found")
        return author

    async def create_author(
        self, data: dict[str, Any], display_picture: UploadedFile | None = None
    ) -> dict[str, Any]:
        """Create the user account first, then the author profile linked to it."""

        data = dict(data)
        email = data.pop("email")
        password = data.pop("password", None) or str(
            secrets.randbelow(90_000_000) + 10_000_000
        )
        username = data.pop("username", None) or await self._unique_username(email)
        if "is_verified" in data and data["is_verified"] is None:
            data.pop("is_verified", None)

        user = await self.repo.create_user(
            {
                "name": data["name"],
                "email": email,
                "username": username,
                "password": hash_password(password),
                "is_admin": False,
            }
        )
        try:
            async with store_blog_images(
                data,
                self._uploads(display_picture),
                dimension_fields=("display_picture",),
            ) as payload:
                author = await self.repo.create_author({**payload, "user_id": user.id})
        except Exception:
            await self.repo.delete_user(user.id)
            raise

        try:
            await Mail.queue(
                AuthorWelcomeEmail(
                    name=author.display_name or author.name,
                    email=email,
                    username=username,
                    password=password,
                )
            )
        except Exception:
            Log.exception("Failed to queue author welcome email", email=email)

        return {
            **author.to_dict(),
            "email": email,
            "username": username,
            "temporary_password": password,
        }

    async def _unique_username(self, email: str) -> str:
        base = re.sub(r"[^a-z0-9_.-]", "", email.split("@", 1)[0].lower()) or "author"
        candidate = base
        while await self.repo.username_exists(candidate):
            candidate = f"{base}{secrets.randbelow(10000):04d}"
        return candidate

    @staticmethod
    def _uploads(
        display_picture: UploadedFile | None,
    ) -> dict[str, tuple[UploadedFile, str]]:
        if display_picture is None:
            return {}
        return {"display_picture": (display_picture, AUTHOR_PICTURE_DIR)}

    async def update_author(
        self,
        author_id: int,
        data: dict[str, Any],
        display_picture: UploadedFile | None = None,
    ) -> Author:
        previous: dict[str, str | None] = {}
        if "is_verified" in data and data["is_verified"] is None:
            data.pop("is_verified", None)
        if display_picture is not None:
            previous["display_picture"] = (
                await self.get_author(author_id)
            ).display_picture

        async with store_blog_images(
            data,
            self._uploads(display_picture),
            dimension_fields=("display_picture",),
        ) as payload:
            author = await self.repo.update_author(author_id, payload)
        if previous:
            current = {"display_picture": payload.get("display_picture")}
            await delete_replaced_blog_images(previous, current, AUTHOR_PICTURE_DIR)
        return author

    async def delete_author(self, author_id: int) -> bool:
        picture = (await self.get_author(author_id)).display_picture
        deleted = await self.repo.delete_author(author_id)
        if deleted and picture:
            try:
                # A non-empty replacement marks the old file as removable.
                await delete_replaced_blog_images(
                    {"display_picture": picture},
                    {"display_picture": "deleted"},
                    AUTHOR_PICTURE_DIR,
                )
            except Exception:
                Log.exception("Could not delete author picture", author_id=author_id)
        return deleted
