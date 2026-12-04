from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddViewsToBlogPostsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.integer("views").nullable()

        await Schema.table("blog_posts", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            table.drop_column("views")

        await Schema.table("blog_posts", define)
