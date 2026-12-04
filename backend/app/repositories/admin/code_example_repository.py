from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError

from app.models.code_example import CodeExample


class CodeExampleRepository:
    """Data access for code examples."""

    model = CodeExample

    async def get_code_example(self, example_id: int) -> CodeExample | None:
        return await self.model.with_("doc", "author").where("id", example_id).first()

    async def get_code_examples(self) -> list[CodeExample]:
        return await self.model.with_("doc", "author").order_by("id").get()

    async def create_code_example(self, data: dict[str, Any]) -> CodeExample:
        return await self.model.create(data)

    async def update_code_example(
        self, example_id: int, data: dict[str, Any]
    ) -> CodeExample:
        example = await self.model.where("id", example_id).first()
        if example is None:
            raise NotFoundError("Code example not found")

        example.fill(**data)
        await example.save()
        return example

    async def delete_code_example(self, example_id: int) -> bool:
        example = await self.model.where("id", example_id).first()
        if example is None:
            raise NotFoundError("Code example not found")

        await example.delete()
        return True
