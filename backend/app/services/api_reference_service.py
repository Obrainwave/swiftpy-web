from __future__ import annotations

from typing import Any

from app.models.api_reference import ApiReference
from app.repositories.api_reference_repository import ApiReferenceRepository


class ApiReferenceService:
    """Business logic for published API references."""

    def __init__(self) -> None:
        self.repo = ApiReferenceRepository()

    @staticmethod
    def public_reference(reference: ApiReference) -> dict[str, Any]:
        data = reference.to_dict()
        return {
            key: data.get(key)
            for key in (
                "id", "doc_id", "name", "slug", "description", "class_name",
                "namespace", "import_file", "since_version", "quick_example",
                "constructor_signature", "constructor_description", "properties",
                "methods", "validation", "examples",
            )
        }

    async def get_api_references(self) -> list[dict[str, Any]]:
        references = await self.repo.get_api_references()
        return [self.public_reference(reference) for reference in references]

    async def get_navigation(self) -> list[dict[str, Any]]:
        references = await self.repo.get_api_references()
        by_doc: dict[int, list[dict[str, Any]]] = {}
        for reference in references:
            data = self.public_reference(reference)
            doc_id = data["doc_id"]
            if doc_id is not None:
                by_doc.setdefault(doc_id, []).append({
                    "id": data["id"],
                    "name": data["name"],
                    "slug": data["slug"],
                })

        docs = await self.repo.get_navigation_docs(list(by_doc))
        return [
            {"id": doc.id, "title": doc.title, "references": by_doc[doc.id]}
            for doc in docs
        ]

    async def get_api_reference(self, slug: str) -> dict[str, Any]:
        return self.public_reference(await self.repo.get_api_reference(slug))
