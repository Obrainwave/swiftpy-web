from __future__ import annotations

from app.schemas.admin.docs import DocGroupCreate, DocGroupUpdate
import logging
from pathlib import PurePosixPath
from typing import Any

from swiftpy import NotFoundError
from swiftpy.auth import auth
from swiftpy.filesystem import Storage, UploadedFile

from app.models.doc_group import DocGroup
from app.repositories.admin.doc_group_repository import DocGroupRepository

logger = logging.getLogger(__name__)

_DOC_GROUP_UPLOAD_DIR = "uploads/doc_groups"


def _normalize_icon(value: str | None) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def _is_owned_group_upload(path: str | None) -> bool:
    if not path or "\\" in path or not path.startswith(f"{_DOC_GROUP_UPLOAD_DIR}/"):
        return False
    posix = PurePosixPath(path)
    return str(posix) == path and ".." not in posix.parts


async def _delete_group_upload(path: str | None) -> None:
    if not _is_owned_group_upload(path):
        return
    assert path is not None
    try:
        await Storage.disk("public").delete(path)
    except Exception:
        logger.warning("Could not delete doc group image %s", path, exc_info=True)


class DocGroupService:
    """DocGroupService service."""

    def __init__(self) -> None:
        self.repo = DocGroupRepository()

    async def get_doc_group(self, group_id: int) -> DocGroup | None:
        """Get the doc group."""
        return await self.repo.get_doc_group(group_id)

    async def get_doc_groups(self) -> list[DocGroup]:
        """Get the doc groups."""
        return await self.repo.get_doc_groups()

    async def create_doc_group(
        self, payload: DocGroupCreate, image: UploadedFile | None = None
    ) -> DocGroup:
        """Create a new doc group."""
        
        if payload.icon:
            payload.icon = _normalize_icon(payload.icon)

        stored_path: str | None = None
        if image is not None:
            await image.validate(
                {
                    "max_size": "2MB",
                    "extensions": ["jpg", "jpeg", "png", "webp"],
                    "magic_bytes": True,
                }
            )
            stored_path = await image.store(_DOC_GROUP_UPLOAD_DIR, disk="public")
            payload.image = stored_path
        elif not stored_path:
            payload.image = None

        payload.created_by = auth().user().id

        try:
            return await self.repo.create_doc_group(payload)
        except Exception:
            await _delete_group_upload(stored_path)
            raise

    async def update_doc_group(
        self,
        group_id: int,
        payload: dict[str, Any],
        image: UploadedFile | None = None,
    ) -> DocGroup:
        """Update an existing doc group."""
        existing = await self.repo.get_doc_group(group_id)
        if not existing:
            raise NotFoundError("Documentation group not found")
        
        if "icon" in payload and payload["icon"]:
            payload["icon"] = _normalize_icon(payload["icon"])

        stored_path: str | None = None
        previous_image = existing.image
        if image is not None:
            await image.validate(
                {
                    "max_size": "2MB",
                    "extensions": ["jpg", "jpeg", "png", "webp"],
                    "magic_bytes": True,
                }
            )
            stored_path = await image.store(_DOC_GROUP_UPLOAD_DIR, disk="public")
            payload["image"] = stored_path

        try:
            updated = await self.repo.update_doc_group(group_id, payload)
        except Exception:
            await _delete_group_upload(stored_path)
            raise

        if stored_path and previous_image and previous_image != stored_path:
            await _delete_group_upload(previous_image)

        return updated

    async def delete_doc_group(self, group_id: int) -> bool:
        """Delete an existing doc group."""
        return await self.repo.delete_doc_group(group_id)
