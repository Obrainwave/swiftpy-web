from __future__ import annotations

import logging
from typing import Any

from swiftpy import NotFoundError
from swiftpy.auth import auth
from swiftpy.filesystem import Storage, UploadedFile

from app.models.doc_group import DocGroup
from app.repositories.admin.doc_group_repository import DocGroupRepository
from app.services.admin.image_uploads import (
    delete_replaced_images,
    store_processed_images,
)

logger = logging.getLogger(__name__)

_DOC_GROUP_UPLOAD_DIR = "uploads/doc_groups"


def _normalize_icon(value: str | None) -> str | None:
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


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

    async def paginate_doc_groups(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        doc_version_id: int | None = None,
    ) -> dict[str, Any]:
        """Return a paginated envelope of doc groups."""
        paginator = await self.repo.paginate_doc_groups(
            page=page,
            per_page=per_page,
            search=search,
            doc_version_id=doc_version_id,
        )
        return paginator.to_dict()

    async def create_doc_group(
        self, payload: dict[str, Any], image: UploadedFile | None = None
    ) -> DocGroup:
        """Create a new doc group."""
        data = dict(payload)
        if data.get("icon"):
            data["icon"] = _normalize_icon(data["icon"])
        data["created_by"] = auth().user().id

        uploads = {"image": (image, _DOC_GROUP_UPLOAD_DIR)} if image is not None else {}
        async with store_processed_images(
            data,
            uploads,
            dimension_fields=("image",),
            delete_on_failure_logger=logger,
            storage_cls=Storage,
        ) as clean_payload:
            if "image" not in clean_payload:
                clean_payload["image"] = None
            return await self.repo.create_doc_group(clean_payload)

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

        data = dict(payload)
        if "icon" in data and data["icon"]:
            data["icon"] = _normalize_icon(data["icon"])

        previous_image = existing.image
        uploads = {"image": (image, _DOC_GROUP_UPLOAD_DIR)} if image is not None else {}
        async with store_processed_images(
            data,
            uploads,
            dimension_fields=("image",),
            delete_on_failure_logger=logger,
            storage_cls=Storage,
        ) as clean_payload:
            updated = await self.repo.update_doc_group(group_id, clean_payload)

        if image is not None and previous_image:
            try:
                await delete_replaced_images(
                    {"image": previous_image},
                    {"image": clean_payload.get("image")},
                    _DOC_GROUP_UPLOAD_DIR,
                    error_logger=logger,
                    storage_cls=Storage,
                )
            except Exception:
                logger.warning(
                    "Could not delete doc group image %s", previous_image, exc_info=True
                )

        return updated

    async def delete_doc_group(self, group_id: int) -> bool:
        """Delete an existing doc group."""
        return await self.repo.delete_doc_group(group_id)
