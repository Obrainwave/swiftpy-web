from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError

from app.models.api_reference import ApiReference


class ApiReferenceRepository:
    """Data access for API references."""

    model = ApiReference

    async def get_api_reference(self, reference_id: int) -> ApiReference | None:
        return await self.model.with_("doc", "author").where("id", reference_id).first()

    async def get_api_references(self) -> list[ApiReference]:
        return await self.model.with_("doc", "author").order_by("id").get()

    async def create_api_reference(self, data: dict[str, Any]) -> ApiReference:
        return await self.model.create(data)

    async def update_api_reference(
        self, reference_id: int, data: dict[str, Any]
    ) -> ApiReference:
        reference = await self.model.where("id", reference_id).first()
        if reference is None:
            raise NotFoundError("API reference not found")

        reference.fill(**data)
        await reference.save()
        return reference

    async def delete_api_reference(self, reference_id: int) -> bool:
        reference = await self.model.where("id", reference_id).first()
        if reference is None:
            raise NotFoundError("API reference not found")

        await reference.delete()
        return True
