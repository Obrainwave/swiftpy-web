from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class ScopeDocsTitleSlugUniqueByGroup(Migration):
    async def up(self) -> None:
        has_group_title_uq = await Schema.has_index(
            "docs", ["doc_group_id", "title"], type="unique"
        )
        has_group_slug_uq = await Schema.has_index(
            "docs", ["doc_group_id", "slug"], type="unique"
        )

        def alter_docs(table: Blueprint) -> None:
            table.drop_unique("docs_title_key")
            table.drop_unique("uq_docs_title")
            table.drop_unique("docs_slug_key")
            table.drop_unique("uq_docs_slug")
            if not has_group_title_uq:
                table.unique(["doc_group_id", "title"], name="uq_docs_group_title")
            if not has_group_slug_uq:
                table.unique(["doc_group_id", "slug"], name="uq_docs_group_slug")

        await Schema.table("docs", alter_docs)

    async def down(self) -> None:
        has_single_title_uq = await Schema.has_index("docs", ["title"], type="unique")
        has_single_slug_uq = await Schema.has_index("docs", ["slug"], type="unique")

        def revert_docs(table: Blueprint) -> None:
            table.drop_unique("uq_docs_group_title")
            table.drop_unique("uq_docs_group_slug")
            if not has_single_title_uq:
                table.unique(["title"], name="docs_title_key")
            if not has_single_slug_uq:
                table.unique(["slug"], name="docs_slug_key")

        await Schema.table("docs", revert_docs)
