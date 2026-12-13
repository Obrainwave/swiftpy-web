from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateBlogTagsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.string("name", length=50)
            table.string("slug", length=50)
            table.boolean("is_active").default(True)
            table.timestamps()

        await Schema.create("blog_tags", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("blog_tags")
