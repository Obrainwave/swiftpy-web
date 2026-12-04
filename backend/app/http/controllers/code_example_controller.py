from __future__ import annotations

from app.helpers.helpers import success
from app.services.code_example_service import CodeExampleService
from swiftpy.http.response import Response


class CodeExampleController:
    """Public endpoints for code examples."""

    async def index(self, service: CodeExampleService) -> Response:
        examples = await service.get_code_examples()
        return success("Code examples fetched successfully", examples)

    async def show(self, slug: str, service: CodeExampleService) -> Response:
        example = await service.get_code_example(slug)
        return success("Code example fetched successfully", example)
