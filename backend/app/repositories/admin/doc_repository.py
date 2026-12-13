from __future__ import annotations

from app.schemas.admin.docs import DocCreate
from typing import Any

from swiftpy import NotFoundError

from app.models.doc import Doc


class DocRepository:
    """DocRepository data access repository."""

    def __init__(self) -> None:
        self.model = Doc
        
    async def get_doc(self, doc_id: int) -> Doc | None:
        return await self.model.with_('group').where('id', doc_id).first()
    
    async def get_docs(self) -> list[Doc]:
        return await self.model.with_('author', 'version', 'group').order_by('sort_order').get()
    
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