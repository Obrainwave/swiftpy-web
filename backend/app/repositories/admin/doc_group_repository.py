from __future__ import annotations

from app.http.handler.exceptions import ServerInternalException
from swiftpy.logging import Log
from swiftpy.http.exceptions import HttpException
from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator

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

    async def paginate_doc_groups(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        doc_version_id: int | None = None,
    ) -> Paginator[DocGroup]:
        query = self.model.with_("author", "docs")
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("name", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                    .or_where_ilike("subtitle", term, match="contains")
                    .or_where_ilike("description", term, match="contains")
                )
            )
        if doc_version_id is not None:
            query = query.where("doc_version_id", doc_version_id)
        return (
            await query.order_by("sort_order")
            .paginate(per_page=per_page, page=page)
        )

    async def create_doc_group(self, data: dict[str, Any]) -> DocGroup:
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
