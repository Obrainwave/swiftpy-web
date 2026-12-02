from __future__ import annotations

from swiftpy import NotFoundError
from app.models.doc_version import DocVersion


class DocVersionRepository:

    def __init__(self) -> None:
        self.model = DocVersion

    async def get_doc_version(self, version_id: int) -> DocVersion:
        version = await self.model.where("is_active", True).with_("groups").where("id", version_id).first()

        if not version:
            raise NotFoundError("Version not found")
        
        return version

    async def get_doc_version_by_slug(self, slug: str) -> DocVersion:
        version = await self.model.where("is_active", True).with_("groups").where("slug", slug).first()

        if not version:
            raise NotFoundError("Version not found")
        
        return version

    async def get_doc_versions(self) -> list[DocVersion]:
        return await self.model.where("is_active", True).with_("groups").order_by("sort_order").get()
