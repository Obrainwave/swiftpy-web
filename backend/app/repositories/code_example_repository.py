from __future__ import annotations

from swiftpy import NotFoundError

from app.models.code_example import CodeExample


class CodeExampleRepository:
    """Data access for public code examples."""

    model = CodeExample

    async def get_code_examples(self) -> list[CodeExample]:
        return await (
            self.model.where("is_active", True)
            .order_by("id")
            .get()
        )

    async def get_code_example(self, slug: str) -> CodeExample:
        example = await (
            self.model.where("is_active", True)
            .where("slug", slug)
            .first()
        )
        if example is None:
            raise NotFoundError("Code example not found")
        return example
