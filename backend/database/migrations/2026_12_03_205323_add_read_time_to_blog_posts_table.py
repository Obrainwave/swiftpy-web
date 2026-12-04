from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddReadTimeToBlogPostsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.string("read_time", length=50).nullable()

        await Schema.table("blog_posts", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            table.drop_column("read_time")

        await Schema.table("blog_posts", define)
