from __future__ import annotations

from swiftpy import NotFoundError

from app.models.doc import Doc


class DocRepository:
    model: type[Doc] = Doc

    async def get_doc(self, doc_id: int) -> Doc:
        doc = (
            await self.model.where("is_active", True)
            .with_("group")
            .where("id", doc_id)
            .first()
        )

        if not doc:
            raise NotFoundError("Doc not found")

        return doc

    async def get_doc_by_slug(
        self, slug: str, group_slug: str | None = None
    ) -> Doc:
        query = (
            self.model.where("is_active", True)
            .with_("group")
            .where("slug", slug)
        )
        clean_group = group_slug.strip() if group_slug else ""
        if clean_group:
            query = query.where_has(
                "group",
                lambda rel: rel.where("slug", clean_group),
            )

        doc = await query.first()

        if not doc:
            raise NotFoundError("Doc not found")

        return doc

    async def get_docs(self) -> list[Doc]:
        return (
            await self.model.where("is_active", True)
            .with_("version", "group")
            .order_by("sort_order")
            .get()
        )

    async def get_docs_by_group(self, group_id: int) -> list[Doc]:
        return (
            await self.model.where("is_active", True)
            .with_("version", "group")
            .where("doc_group_id", group_id)
            .order_by("sort_order")
            .get()
        )

    async def get_docs_by_version(self, version_id: int) -> list[Doc]:
        return (
            await self.model.where("is_active", True)
            .with_("version", "group")
            .where("doc_version_id", version_id)
            .order_by("sort_order")
            .get()
        )
