from __future__ import annotations

from app.schemas.admin.docs import DocCreate, DocUpdate
from typing import Any
from app.models.doc import Doc
from swiftpy import NotFoundError, ValidationException
from swiftpy.auth import auth
from swiftpy.filesystem import UploadedFile
from app.repositories.admin.doc_repository import DocRepository
from app.repositories.admin.doc_group_repository import DocGroupRepository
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
    
    async def create_doc(self, data: DocCreate) -> Doc:
        """Create a new doc content."""
        group = await self.group.get_doc_group(data.doc_group_id) 
        
        data.created_by = auth().user().id   
        data.doc_version_id = group.doc_version_id
      
        doc = await self.repo.create_doc(data)
        
        return doc
    
    async def update_doc(self, doc_id: int, data: dict[str, Any]) -> Doc:
        """Update an existing doc content."""
        doc = await self.repo.get_doc(doc_id)
        if not doc:
            raise NotFoundError("Documentation content not found")
        
        if "doc_group_id" in data and data["doc_group_id"] is not None:
            group = await self.group.get_doc_group(data["doc_group_id"]) 
            data["doc_version_id"] = group.doc_version_id
       
        doc = await self.repo.update_doc(doc_id, data)
        
        return doc
    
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
