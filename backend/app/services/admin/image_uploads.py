from __future__ import annotations

import logging
from collections.abc import AsyncGenerator, Iterable
from contextlib import asynccontextmanager
from pathlib import PurePosixPath
from typing import Any

from swiftpy import Image, ImageException, ImageManager, ValidationException
from swiftpy.filesystem import Storage, UploadedFile

logger = logging.getLogger(__name__)

MAX_UPLOAD_IMAGE_DIMENSION = 16384
ALLOWED_IMAGE_EXTENSIONS: tuple[str, ...] = ("jpg", "jpeg", "png", "webp", "gif")


def image_dimension_rules(*fields: str) -> dict[str, str]:
    """Return nullable integer validation rules for optional resize dimensions."""
    bound = f"nullable|int|min:1|max:{MAX_UPLOAD_IMAGE_DIMENSION}"
    rules: dict[str, str] = {
        "width": bound,
        "height": bound,
    }
    for field in fields:
        cleaned = field.strip()
        if not cleaned:
            continue
        rules[f"{cleaned}_width"] = bound
        rules[f"{cleaned}_height"] = bound
    return rules


def parse_optional_dimension(
    value: Any,
    *,
    field_name: str,
    max_dimension: int = MAX_UPLOAD_IMAGE_DIMENSION,
) -> int | None:
    """Parse an optional positive image dimension or raise a 422 ValidationException."""
    if value is None:
        return None
    if isinstance(value, bool):
        raise ValidationException({field_name: [f"The {field_name} field must be an integer."]})
    if isinstance(value, str):
        cleaned = value.strip()
        if not cleaned:
            return None
        try:
            parsed = int(cleaned)
        except ValueError as exc:
            raise ValidationException(
                {field_name: [f"The {field_name} field must be an integer."]}
            ) from exc
    elif isinstance(value, int):
        parsed = value
    else:
        raise ValidationException({field_name: [f"The {field_name} field must be an integer."]})

    if parsed < 1 or parsed > max_dimension:
        raise ValidationException(
            {
                field_name: [
                    f"The {field_name} field must be between 1 and {max_dimension} pixels."
                ]
            }
        )
    return parsed


def extract_image_dimensions(
    data: dict[str, Any],
    fields: Iterable[str],
) -> tuple[dict[str, Any], dict[str, tuple[int | None, int | None]]]:
    """Strip optional resize dimension keys from payload and map them per upload field."""
    payload = dict(data)
    max_dimension = ImageManager.get_instance().max_dimension
    shared_width = parse_optional_dimension(
        payload.pop("width", None),
        field_name="width",
        max_dimension=max_dimension,
    )
    shared_height = parse_optional_dimension(
        payload.pop("height", None),
        field_name="height",
        max_dimension=max_dimension,
    )

    per_field: dict[str, tuple[int | None, int | None]] = {}
    for field in fields:
        field_width = parse_optional_dimension(
            payload.pop(f"{field}_width", None),
            field_name=f"{field}_width",
            max_dimension=max_dimension,
        )
        field_height = parse_optional_dimension(
            payload.pop(f"{field}_height", None),
            field_name=f"{field}_height",
            max_dimension=max_dimension,
        )
        if field_width is not None or field_height is not None:
            per_field[field] = (field_width, field_height)
        else:
            per_field[field] = (shared_width, shared_height)

    return payload, per_field


async def validate_uploaded_image(
    upload: UploadedFile,
    *,
    max_size: str = "2MB",
) -> None:
    """Validate uploaded image size, extension, and magic bytes."""
    await upload.validate(
        {
            "max_size": max_size,
            "extensions": list(ALLOWED_IMAGE_EXTENSIONS),
            "magic_bytes": True,
        }
    )


async def prepare_webp_image(
    upload: UploadedFile,
    *,
    width: int | None = None,
    height: int | None = None,
    error_field: str = "image",
    max_size: str = "2MB",
    validate_file: bool = True,
) -> Image:
    """Validate, optionally resize, convert to WebP, and encode in memory without saving original."""
    if validate_file:
        await validate_uploaded_image(upload, max_size=max_size)
    try:
        processed = Image.from_upload(upload).orient()
        if width is not None or height is not None:
            processed = processed.resize(width=width, height=height)
        return await processed.to_webp().encode()
    except (ImageException, ValueError) as exc:
        raise ValidationException({error_field: [str(exc)]}) from exc


async def process_and_store_webp_upload(
    upload: UploadedFile,
    directory: str,
    *,
    width: int | None = None,
    height: int | None = None,
    error_field: str = "image",
    max_size: str = "2MB",
) -> str:
    """Validate an uploaded image, optionally resize it, convert to WebP, and store only the WebP file."""
    processed = await prepare_webp_image(
        upload,
        width=width,
        height=height,
        error_field=error_field,
        max_size=max_size,
    )
    stored_path = await processed.store_publicly(directory, disk="public")
    if not isinstance(stored_path, str) or not stored_path:
        raise RuntimeError("Could not store processed WebP image.")
    return stored_path


async def delete_replaced_images(
    previous: dict[str, str | None],
    current: dict[str, Any],
    directory: str,
    *,
    error_logger: logging.Logger | None = None,
    storage_cls: Any = Storage,
) -> None:
    """Delete replaced files owned by the given public upload directory."""
    active_logger = error_logger or logger
    retained = {value for value in current.values() if isinstance(value, str)}
    paths: set[str] = set()
    for field, old_path in previous.items():
        replacement = current.get(field)
        if (
            not old_path
            or not isinstance(replacement, str)
            or not replacement
            or old_path in retained
        ):
            continue
        if (
            not old_path.startswith(f"{directory}/")
            or "\\" in old_path
            or str(PurePosixPath(old_path)) != old_path
            or ".." in PurePosixPath(old_path).parts
        ):
            active_logger.warning(
                "Skipping non-blog storage path during image replacement: %s", old_path
            )
            continue
        paths.add(old_path)

    failed: list[str] = []
    for path in sorted(paths):
        try:
            disk = storage_cls.disk("public")
            if not await disk.delete(path) and await disk.exists(path):
                active_logger.error("Could not delete replaced blog image %s", path)
                failed.append(path)
        except Exception:
            active_logger.exception("Could not delete replaced blog image %s", path)
            failed.append(path)
    if failed:
        raise RuntimeError("Blog update succeeded, but a replaced image could not be deleted.")


@asynccontextmanager
async def store_processed_images(
    data: dict[str, Any],
    uploads: dict[str, tuple[UploadedFile, str]],
    *,
    dimension_fields: Iterable[str] | None = None,
    delete_on_failure_logger: logging.Logger | None = None,
    storage_cls: Any = Storage,
) -> AsyncGenerator[dict[str, Any], None]:
    """Validate, convert to WebP (with optional resize), store, and roll back on failure."""
    active_logger = delete_on_failure_logger or logger
    all_fields = tuple(dict.fromkeys([*(dimension_fields or ()), *uploads.keys()]))
    payload, dimensions = extract_image_dimensions(data, all_fields)
    stored_paths: list[str] = []
    completed = False
    try:
        for upload, _ in uploads.values():
            await validate_uploaded_image(upload)

        prepared: list[tuple[str, Image, str]] = []
        for field, (upload, directory) in uploads.items():
            target_width, target_height = dimensions.get(field, (None, None))
            processed = await prepare_webp_image(
                upload,
                width=target_width,
                height=target_height,
                error_field=field,
                validate_file=False,
            )
            prepared.append((field, processed, directory))

        for field, processed, directory in prepared:
            path = await processed.store_publicly(directory, disk="public")
            if not isinstance(path, str) or not path:
                raise RuntimeError("Could not store processed WebP image.")
            stored_paths.append(path)
            payload[field] = path
        yield payload
        completed = True
    finally:
        if not completed:
            for path in reversed(stored_paths):
                try:
                    if not await storage_cls.disk("public").delete(path):
                        active_logger.warning("Could not remove failed blog upload %s", path)
                except Exception:
                    active_logger.exception("Could not remove failed blog upload %s", path)
