from __future__ import annotations

import logging
from collections.abc import AsyncGenerator, Iterable
from contextlib import asynccontextmanager
from typing import Any

from swiftpy.filesystem import Storage, UploadedFile

from app.services.admin.image_uploads import (
    ALLOWED_IMAGE_EXTENSIONS,
    MAX_UPLOAD_IMAGE_DIMENSION,
    delete_replaced_images,
    extract_image_dimensions,
    image_dimension_rules,
    parse_optional_dimension,
    process_and_store_webp_upload,
    store_processed_images,
)

logger = logging.getLogger(__name__)

__all__ = [
    "ALLOWED_IMAGE_EXTENSIONS",
    "MAX_UPLOAD_IMAGE_DIMENSION",
    "Storage",
    "delete_replaced_blog_images",
    "extract_image_dimensions",
    "image_dimension_rules",
    "parse_optional_dimension",
    "process_and_store_webp_upload",
    "store_blog_images",
]


async def delete_replaced_blog_images(
    previous: dict[str, str | None],
    current: dict[str, Any],
    directory: str,
) -> None:
    """Delete replaced files owned by this upload directory."""
    await delete_replaced_images(
        previous, current, directory, error_logger=logger, storage_cls=Storage
    )


@asynccontextmanager
async def store_blog_images(
    data: dict[str, Any],
    uploads: dict[str, tuple[UploadedFile, str]],
    *,
    dimension_fields: Iterable[str] | None = None,
) -> AsyncGenerator[dict[str, Any], None]:
    """Store processed WebP uploads and remove newly stored files if the operation fails."""
    async with store_processed_images(
        data,
        uploads,
        dimension_fields=dimension_fields,
        delete_on_failure_logger=logger,
        storage_cls=Storage,
    ) as payload:
        yield payload
