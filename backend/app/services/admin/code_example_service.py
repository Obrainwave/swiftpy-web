from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError
from swiftpy.auth import auth

from app.models.code_example import CodeExample
from app.repositories.admin.code_example_repository import CodeExampleRepository


class CodeExampleService:
    """Business logic for admin code example operations."""

    def __init__(self) -> None:
        self.repo = CodeExampleRepository()

    async def get_code_examples(self) -> list[CodeExample]:
        return await self.repo.get_code_examples()

    async def get_code_example(self, example_id: int) -> CodeExample:
        example = await self.repo.get_code_example(example_id)
        if example is None:
            raise NotFoundError("Code example not found")
        return example

    async def create_code_example(self, data: dict[str, Any]) -> CodeExample:
        data["author_id"] = auth().user().id
        return await self.repo.create_code_example(data)

    async def update_code_example(
        self, example_id: int, data: dict[str, Any]
    ) -> CodeExample:
        return await self.repo.update_code_example(example_id, data)

    async def delete_code_example(self, example_id: int) -> bool:
        return await self.repo.delete_code_example(example_id)
