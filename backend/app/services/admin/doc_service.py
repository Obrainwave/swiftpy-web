from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from swiftpy import NotFoundError, ValidationException
from swiftpy.auth import auth
from swiftpy.filesystem import UploadedFile

from app.models.doc import Doc
from app.repositories.admin.doc_group_repository import DocGroupRepository
from app.repositories.admin.doc_repository import DocRepository
from app.schemas.admin.docs import DocCreate, DocUpdate
from app.services.admin.image_uploads import (
    MAX_UPLOAD_IMAGE_DIMENSION,
    parse_optional_dimension,
    process_and_store_webp_upload,
)

_DOC_CONTENT_UPLOAD_DIR = "uploads/doc_contents"


class DocService:
    """DocService service."""

    def __init__(self) -> None:
            self.repo = DocRepository()
            self.group = DocGroupRepository()
        
    async def get_doc(self, doc_id: int) -> Doc:
        """Get the doc."""
        doc = await self.repo.get_doc(doc_id)

        if not doc:
            raise NotFoundError("Documentation content not found")
        
        return doc
    
    async def get_docs(self) -> list[Doc]:
        """Get all docs."""
        docs = await self.repo.get_docs()
        
        return docs

    async def paginate_docs(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        doc_version_id: int | None = None,
        doc_group_id: int | None = None,
    ) -> dict[str, Any]:
        """Return a paginated envelope of documentation contents."""
        paginator = await self.repo.paginate_docs(
            page=page,
            per_page=per_page,
            search=search,
            doc_version_id=doc_version_id,
            doc_group_id=doc_group_id,
        )
        return paginator.to_dict()
    
    async def create_doc(self, data: dict[str, Any] | DocCreate) -> Doc:
        """Create a new doc content."""
        payload = dict(data) if isinstance(data, Mapping) else data.model_dump()
        group = await self.group.get_doc_group(int(payload["doc_group_id"]))

        payload["created_by"] = auth().user().id
        payload["doc_version_id"] = group.doc_version_id
        if payload.get("sort_order") is None:
            payload["sort_order"] = 0
        if payload.get("is_active") is None:
            payload["is_active"] = True

        return await self.repo.create_doc(payload)

    async def update_doc(
        self, doc_id: int, data: dict[str, Any] | DocUpdate
    ) -> Doc:
        """Update an existing doc content."""
        payload = dict(data) if isinstance(data, Mapping) else data.model_dump(exclude_unset=True)
        doc = await self.repo.get_doc(doc_id)
        if not doc:
            raise NotFoundError("Documentation content not found")

        if "doc_group_id" in payload and payload["doc_group_id"] is not None:
            group = await self.group.get_doc_group(int(payload["doc_group_id"]))
            payload["doc_version_id"] = group.doc_version_id
        if "sort_order" in payload and payload["sort_order"] is None:
            payload["sort_order"] = 0
        if "is_active" in payload and payload["is_active"] is None:
            payload.pop("is_active", None)

        return await self.repo.update_doc(doc_id, payload)
    
    async def delete_doc(self, doc_id: int) -> bool:
        """Delete an existing doc content."""
        result = await self.repo.delete_doc(doc_id)
        
        return result

    async def upload_editor_image(
        self,
        image: UploadedFile | None,
        *,
        width: Any = None,
        height: Any = None,
    ) -> dict[str, str]:
        """Validate, optionally resize, convert to WebP, and store a rich-text editor image."""
        if image is None:
            raise ValidationException({"image": ["Please select an image file to upload."]})

        parsed_width = parse_optional_dimension(
            width, field_name="width", max_dimension=MAX_UPLOAD_IMAGE_DIMENSION
        )
        parsed_height = parse_optional_dimension(
            height, field_name="height", max_dimension=MAX_UPLOAD_IMAGE_DIMENSION
        )
        stored_path = await process_and_store_webp_upload(
            image,
            _DOC_CONTENT_UPLOAD_DIR,
            width=parsed_width,
            height=parsed_height,
            error_field="image",
        )
        public_relative = stored_path.removeprefix("uploads/")
        return {
            "path": stored_path,
            "url": f"/api/storage/{public_relative}",
        }
