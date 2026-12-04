from __future__ import annotations

from swiftpy.http.response import Response

from app.helpers.helpers import success
from app.http.requests.admin.api_reference_request import (
    ApiReferenceCreateRequest,
    ApiReferenceUpdateRequest,
)
from app.services.admin.api_reference_service import ApiReferenceService


class ApiReferenceController:
    """Admin endpoints for API references."""

    async def references(self, service: ApiReferenceService) -> Response:
        references = await service.get_api_references()
        return success("API references fetched successfully", references)

    async def get_reference(
        self, reference_id: int, service: ApiReferenceService
    ) -> Response:
        reference = await service.get_api_reference(reference_id)
        return success("API reference fetched successfully", reference)

    async def create_reference(
        self, form: ApiReferenceCreateRequest, service: ApiReferenceService
    ) -> Response:
        reference = await service.create_api_reference(form.validated())
        return success("API reference created successfully", reference)

    async def update_reference(
        self,
        reference_id: int,
        form: ApiReferenceUpdateRequest,
        service: ApiReferenceService,
    ) -> Response:
        reference = await service.update_api_reference(reference_id, form.validated())
        return success("API reference updated successfully", reference)

    async def delete_reference(
        self, reference_id: int, service: ApiReferenceService
    ) -> Response:
        result = await service.delete_api_reference(reference_id)
        return success("API reference deleted successfully", result)
