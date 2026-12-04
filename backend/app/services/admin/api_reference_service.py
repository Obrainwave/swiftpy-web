from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.auth import auth

from app.models.api_reference import ApiReference
from app.repositories.admin.api_reference_repository import ApiReferenceRepository


class ApiReferenceService:
    """Business logic for admin API reference operations."""

    def __init__(self) -> None:
        self.repo = ApiReferenceRepository()

    async def get_api_references(self) -> list[ApiReference]:
        return await self.repo.get_api_references()

    async def get_api_reference(self, reference_id: int) -> ApiReference:
        reference = await self.repo.get_api_reference(reference_id)
        if reference is None:
            raise NotFoundError("API reference not found")
        return reference

    async def create_api_reference(self, data: dict[str, Any]) -> ApiReference:
        data["author_id"] = auth().user().id
        return await self.repo.create_api_reference(data)

    async def update_api_reference(
        self, reference_id: int, data: dict[str, Any]
    ) -> ApiReference:
        return await self.repo.update_api_reference(reference_id, data)

    async def delete_api_reference(self, reference_id: int) -> bool:
        return await self.repo.delete_api_reference(reference_id)
