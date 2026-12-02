from __future__ import annotations

from typing import Any
from swiftpy.logging import Log
from app.http.handler.exceptions import ServerInternalException
from swiftpy.http.exceptions import HttpException
from app.schemas.admin.docs import DocVersionCreate, DocVersionUpdate
from app.models.doc_version import DocVersion
from swiftpy import NotFoundError
from swiftpy.auth import auth
from app.repositories.admin.doc_group_repository import DocGroupRepository
from app.repositories.admin.doc_repository import DocRepository
from app.repositories.admin.doc_version_repository import DocVersionRepository


class DocVersionService:
    """DocVersionService service."""

    def __init__(self) -> None:
        self.version = DocVersionRepository()
        self.group = DocGroupRepository()
        self.doc = DocRepository()
        
    async def get_doc_version(self, version_id: int) -> DocVersion:
        """Get the doc version."""
        version = await self.version.get_doc_version(version_id)
        
        if not version:
            raise NotFoundError("DocVersion not found")
        
        return version
    
    async def get_doc_versions(self) -> list[DocVersion]:
        """Get the doc version."""
        versions = await self.version.get_doc_versions()
        
        return list(versions)
    
    async def create_doc_version(self, data: DocVersionCreate) -> DocVersion:
        """Create a new doc version."""
        
        data.created_by = auth().user().id
        version = await self.version.create_doc_version(data)
        
        return version
    
    async def update_doc_version(self, version_id: int, data: dict[str, Any]) -> DocVersion:
        """Update an existing doc version."""
        version = await self.version.get_doc_version(version_id)
        if not version:
            raise NotFoundError("DocVersion not found")

        try:
            version = await self.version.update_doc_version(version_id, data)
            
            return version

        except HttpException as e:
            Log.error(f"An error occurred while updating the documentation version: {str(e)}")
            raise ServerInternalException(
                f"An error occurred while updating the documentation version: {str(e)}"
            )
    
    async def delete_doc_version(self, version_id: int) -> bool:
        """Delete an existing doc version."""
        result = await self.version.delete_doc_version(version_id)
        
        return result
