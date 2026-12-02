from __future__ import annotations

from app.http.handler.exceptions import ServerInternalException
from swiftpy.logging import Log
from swiftpy.http.exceptions import HttpException
from app.schemas.admin.docs import DocGroupCreate, DocGroupUpdate
from typing import Any

from swiftpy import NotFoundError

from app.models.doc_group import DocGroup


class DocGroupRepository:
    """DocGroupRepository data access repository."""
    model = DocGroup

    async def get_doc_group(self, group_id: int) -> DocGroup:
        group = await self.model.with_("docs").where("id", group_id).first()
        if not group:
            raise NotFoundError("Documentation group not found")
        return group

    async def get_doc_groups(self) -> list[DocGroup]:
        return await self.model.with_("author", "docs").order_by("sort_order").get()

    async def create_doc_group(self, data: DocGroupCreate) -> DocGroup:
        return await self.model.create(data)

    async def update_doc_group(
        self, group_id: int, data: dict[str, Any]
    ) -> DocGroup:
        group = await self.model.where("id", group_id).first()
        if not group:
            raise NotFoundError("Documentation group not found")

        try:
            await group.update(data)

            return group
            
        except HttpException as e:
            Log.error(f"An error occurred while updating the documentation group: {str(e)}")
            raise ServerInternalException(
                f"An error occurred while updating the documentation group: {str(e)}"
            )

    async def delete_doc_group(self, group_id: int) -> bool:
        group = await self.model.where("id", group_id).first()
        if not group:
            raise NotFoundError("Documentation group not found")

        await group.delete()
        return True
