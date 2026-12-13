from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.filesystem import UploadedFile

from app.models.author import Author
from app.models.user import User
from app.services.admin.blog_image_uploads import (
    delete_replaced_blog_images,
    store_blog_images,
)

_AUTHOR_PICTURE_DIR = "uploads/authors"
_FORBIDDEN_SELF_FIELDS = (
    "is_verified",
    "is_admin",
    "user_id",
    "email",
    "username",
    "password",
)


class AuthorProfileService:
    """Self-service profile and notification preferences management for authors."""

    async def get_profile(self, user_id: int) -> dict[str, Any]:
        author = await Author.where("user_id", user_id).first()
        if author is None:
            raise NotFoundError("Author profile not found")
        user = await User.where("id", user_id).first()
        profile = author.to_dict()
        if user is not None:
            profile["email"] = getattr(user, "email", None)
            profile["username"] = getattr(user, "username", None)
        return profile

    async def update_profile(
        self,
        user_id: int,
        data: dict[str, Any],
        display_picture: UploadedFile | None = None,
    ) -> dict[str, Any]:
        author = await Author.where("user_id", user_id).first()
        if author is None:
            raise NotFoundError("Author profile not found")

        payload = dict(data)
        for forbidden in _FORBIDDEN_SELF_FIELDS:
            payload.pop(forbidden, None)

        previous: dict[str, str | None] = {}
        if display_picture is not None:
            previous["display_picture"] = getattr(author, "display_picture", None)

        uploads: dict[str, tuple[UploadedFile, str]] = {}
        if display_picture is not None:
            uploads["display_picture"] = (display_picture, _AUTHOR_PICTURE_DIR)

        async with store_blog_images(
            payload, uploads, dimension_fields=("display_picture",)
        ) as stored_payload:
            user = await User.where("id", user_id).first()
            new_name = stored_payload.get("name")
            if user is not None and isinstance(new_name, str) and new_name.strip():
                user.name = new_name.strip()
                await user.save()

            author.fill(**stored_payload)
            await author.save()

        if previous:
            current = {"display_picture": stored_payload.get("display_picture")}
            await delete_replaced_blog_images(previous, current, _AUTHOR_PICTURE_DIR)

        return await self.get_profile(user_id)

    async def update_settings(
        self, user_id: int, data: dict[str, Any]
    ) -> dict[str, Any]:
        author = await Author.where("user_id", user_id).first()
        if author is None:
            raise NotFoundError("Author profile not found")

        author.notify_comments = bool(data.get("notify_comments", True))
        author.notify_followers = bool(data.get("notify_followers", True))
        await author.save()
        return {
            "notify_comments": bool(author.notify_comments),
            "notify_followers": bool(author.notify_followers),
        }
