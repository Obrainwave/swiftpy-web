from __future__ import annotations

import mimetypes
from pathlib import PurePosixPath

from swiftpy import NotFoundError
from swiftpy.filesystem import Storage

from app.models.doc import Doc
from app.models.doc_group import DocGroup
from app.models.doc_version import DocVersion
from app.repositories.doc_group_repository import DocGroupRepository
from app.repositories.doc_repository import DocRepository
from app.repositories.doc_version_repository import DocVersionRepository

ALLOWED_PUBLIC_STORAGE_FOLDERS = frozenset(
    {"doc_groups", "doc_contents", "blog_categories", "blog_posts", "blog_posts/thumbnails", "authors"}
)
PUBLIC_STORAGE_CONTENT_TYPES = {
    ".webp": "image/webp",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
}


class DocService:
    """Service for serving active documentation trees and public uploaded assets."""

    def __init__(self) -> None:
        self.version = DocVersionRepository()
        self.group = DocGroupRepository()
        self.doc = DocRepository()

    async def get_doc_versions(self) -> list[DocVersion]:
        return await self.version.get_doc_versions()

    async def get_doc_version_by_slug(self, slug: str) -> DocVersion:
        return await self.version.get_doc_version_by_slug(slug)

    async def get_doc_groups(self) -> list[DocGroup]:
        return await self.group.get_doc_groups()

    async def get_doc_group_by_slug(self, slug: str) -> DocGroup:
        return await self.group.get_doc_group_by_slug(slug)

    async def get_doc_groups_by_version(self, version_id: int) -> list[DocGroup]:
        return await self.group.get_doc_groups_by_version(version_id)

    async def get_docs(self) -> list[Doc]:
        return await self.doc.get_docs()

    async def get_doc_by_slug(
        self, slug: str, group_slug: str | None = None
    ) -> Doc:
        return await self.doc.get_doc_by_slug(slug, group_slug=group_slug)

    async def get_docs_by_group(self, group_id: int) -> list[Doc]:
        return await self.doc.get_docs_by_group(group_id)

    async def get_docs_by_version(self, version_id: int) -> list[Doc]:
        return await self.doc.get_docs_by_version(version_id)

    async def read_public_upload(self, folder: str, filename: str) -> tuple[bytes, str]:
        """Read a safely scoped public upload file and return (bytes, content_type)."""
        if folder not in ALLOWED_PUBLIC_STORAGE_FOLDERS:
            raise NotFoundError("File not found")

        if (
            not filename
            or "/" in filename
            or "\\" in filename
            or "\x00" in filename
            or filename in (".", "..")
        ):
            raise NotFoundError("File not found")

        posix = PurePosixPath(filename)
        if len(posix.parts) != 1 or posix.name != filename:
            raise NotFoundError("File not found")

        relative_path = f"uploads/{folder}/{filename}"
        disk = Storage.disk("public")
        if not await disk.exists(relative_path):
            raise NotFoundError("File not found")

        content = await disk.read(relative_path)
        explicit_type = PUBLIC_STORAGE_CONTENT_TYPES.get(posix.suffix.lower())
        guessed, _ = mimetypes.guess_type(filename)
        return content, explicit_type or guessed or "application/octet-stream"
