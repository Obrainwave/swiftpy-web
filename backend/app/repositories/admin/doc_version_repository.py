from __future__ import annotations
from typing import Any
from swiftpy.logging import Log
from app.http.handler.exceptions import ServerInternalException
from swiftpy.http.exceptions import HttpException
from app.schemas.admin.docs import DocVersionUpdate, DocVersionCreate
from swiftpy import NotFoundError
from app.models.doc_version import DocVersion


class DocVersionRepository:
    """DocVersionRepository data access repository."""

    def __init__(self) -> None:
        self.model = DocVersion

    async def get_doc_version(self, version_id: int) -> DocVersion:
        version = await self.model.with_("groups").where("id", version_id).first()

        if not version:
            raise NotFoundError("Version not found")
        
        return version

    async def get_doc_versions(self) -> list[DocVersion]:
        return await self.model.with_("groups", "author").order_by("sort_order").get()

    async def create_doc_version(self, data: DocVersionCreate) -> DocVersion:
        return await self.model.create(data)

    async def update_doc_version(self, version_id: int, data: dict[str, Any]) -> DocVersion:
        
        version = await self.model.where("id", version_id).first()
        if not version:
            raise NotFoundError("Documentation version not found")

        try:
            await version.update(data)
            
            return version

        except HttpException as e:
            Log.error(f"An error occurred while updating the documentation version: {str(e)}")
            raise ServerInternalException(
                f"An error occurred while updating the documentation version: {str(e)}"
            )
            
    async def delete_doc_version(self, version_id: int) -> bool:
        version = await self.model.where("id", version_id).first()
        if not version:
            raise NotFoundError("Documentation version not found")

        await version.delete()
        return True
