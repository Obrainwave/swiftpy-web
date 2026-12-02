from __future__ import annotations

from swiftpy import NotFoundError
from app.models.doc_group import DocGroup


class DocGroupRepository:
    model: type[DocGroup] = DocGroup

    async def get_doc_group(self, group_id: int) -> DocGroup:
        group = (
            await self.model.where("is_active", True)
            .with_("docs")
            .where("id", group_id)
            .first()
        )

        if not group:
            raise NotFoundError("Group not found")

        return group

    async def get_doc_group_by_slug(self, slug: str) -> DocGroup:
        group = (
            await self.model.where("is_active", True)
            .with_("docs")
            .where("slug", slug)
            .first()
        )

        if not group:
            raise NotFoundError("Group not found")

        return group

    async def get_doc_groups(self) -> list[DocGroup]:
        return (
            await self.model.where("is_active", True)
            .with_("docs")
            .order_by("sort_order")
            .get()
        )

    async def get_doc_groups_by_version(self, version_id: int) -> list[DocGroup]:
        return (
            await self.model.where("is_active", True)
            .with_("docs")
            .where("doc_version_id", version_id)
            .order_by("sort_order")
            .get()
        )
