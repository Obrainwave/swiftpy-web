from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddIsFeaturedToBlogPostsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.boolean("is_featured").default(False)

        await Schema.table("blog_posts", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            table.drop_column("is_featured")

        await Schema.table("blog_posts", define)
