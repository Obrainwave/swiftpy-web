from __future__ import annotations

from swiftpy.http.response import Response

from app.helpers.helpers import success
from app.http.requests.admin.code_example_request import (
    CodeExampleCreateRequest,
    CodeExampleUpdateRequest,
)
from app.services.admin.code_example_service import CodeExampleService


class CodeExampleController:
    """Admin endpoints for code examples."""

    async def examples(self, service: CodeExampleService) -> Response:
        examples = await service.get_code_examples()
        return success("Code examples fetched successfully", examples)

    async def get_example(
        self, example_id: int, service: CodeExampleService
    ) -> Response:
        example = await service.get_code_example(example_id)
        return success("Code example fetched successfully", example)

    async def create_example(
        self, form: CodeExampleCreateRequest, service: CodeExampleService
    ) -> Response:
        example = await service.create_code_example(form.validated())
        return success("Code example created successfully", example)

    async def update_example(
        self,
        example_id: int,
        form: CodeExampleUpdateRequest,
        service: CodeExampleService,
    ) -> Response:
        example = await service.update_code_example(example_id, form.validated())
        return success("Code example updated successfully", example)

    async def delete_example(
        self, example_id: int, service: CodeExampleService
    ) -> Response:
        result = await service.delete_code_example(example_id)
        return success("Code example deleted successfully", result)
