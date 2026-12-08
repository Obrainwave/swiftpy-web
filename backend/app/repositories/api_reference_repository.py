from __future__ import annotations

from swiftpy import NotFoundError

from app.models.api_reference import ApiReference
from app.models.doc import Doc


class ApiReferenceRepository:
    """Data access for published API references."""

    model = ApiReference

    async def get_api_references(self) -> list[ApiReference]:
        return await self.model.where("is_active", True).order_by("id").get()

    async def get_navigation_docs(self, doc_ids: list[int]) -> list[Doc]:
        if not doc_ids:
            return []
        return await (
            Doc.where("is_active", True)
            .where_in("id", doc_ids)
            .order_by("sort_order")
            .get()
        )

    async def get_api_reference(self, slug: str) -> ApiReference:
        reference = await (
            self.model.where("is_active", True).where("slug", slug).first()
        )
        if reference is None:
            raise NotFoundError("API reference not found")
        return reference
