from __future__ import annotations

from typing import Any

from app.models.code_example import CodeExample
from app.repositories.code_example_repository import CodeExampleRepository


class CodeExampleService:
    """Business logic for public code examples."""

    def __init__(self) -> None:
        self.repo = CodeExampleRepository()

    @staticmethod
    def public_example(example: CodeExample) -> dict[str, Any]:
        data = example.to_dict()
        return {
            key: data.get(key)
            for key in (
                "id",
                "doc_id",
                "title",
                "slug",
                "icon",
                "code",
                "content",
                "github_url",
            )
        }

    async def get_code_examples(self) -> list[dict[str, Any]]:
        examples = await self.repo.get_code_examples()
        return [self.public_example(example) for example in examples]

    async def get_code_example(self, slug: str) -> dict[str, Any]:
        example = await self.repo.get_code_example(slug)
        return self.public_example(example)
