from __future__ import annotations

from app.helpers.helpers import success
from app.services.api_reference_service import ApiReferenceService
from swiftpy.http.response import Response


class ApiReferenceController:
    """Public endpoints for API references."""

    async def index(self, service: ApiReferenceService) -> Response:
        return success("API references fetched successfully", await service.get_api_references())

    async def show(self, slug: str, service: ApiReferenceService) -> Response:
        return success("API reference fetched successfully", await service.get_api_reference(slug))

    async def navigation(self, service: ApiReferenceService) -> Response:
        return success("API reference navigation fetched successfully", await service.get_navigation())
