from __future__ import annotations

from app.schemas.admin.docs import DocCreate
from typing import Any

from swiftpy import NotFoundError
from swiftpy.database import Paginator

from app.models.doc import Doc


class DocRepository:
    """DocRepository data access repository."""

    def __init__(self) -> None:
        self.model = Doc
        
    async def get_doc(self, doc_id: int) -> Doc | None:
        return await self.model.with_('group').where('id', doc_id).first()
    
    async def get_docs(self) -> list[Doc]:
        return await self.model.with_('author', 'version', 'group').order_by('sort_order').get()

    async def paginate_docs(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        doc_version_id: int | None = None,
        doc_group_id: int | None = None,
    ) -> Paginator[Doc]:
        query = self.model.with_("author", "version", "group")
        term = search.strip() if search else ""
        if term:
            query = query.where_group(
                lambda group: (
                    group.where_ilike("title", term, match="contains")
                    .or_where_ilike("slug", term, match="contains")
                    .or_where_ilike("content", term, match="contains")
                )
            )
        if doc_version_id is not None:
            query = query.where("doc_version_id", doc_version_id)
        if doc_group_id is not None:
            query = query.where("doc_group_id", doc_group_id)
        return (
            await query.order_by("sort_order")
            .paginate(per_page=per_page, page=page)
        )
    
    async def create_doc(self, data: dict[str, Any] | DocCreate) -> Doc:
        return await self.model.create(data)

    async def update_doc(self, doc_id: int, data: dict[str, Any]) -> Doc:
        doc = await self.model.where("id", doc_id).first()
        if not doc:
            raise NotFoundError("Documentation content not found")

        await doc.update(data)
        
        return doc
    
    async def delete_doc(self, doc_id: int) -> bool:
        doc = await self.model.where("id", doc_id).first()
        if not doc:
            raise NotFoundError("Documentation content not found")

        await doc.delete()
        return True