from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateBlogPostTagsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.integer("blog_post_id").unsigned().index()
            table.integer("blog_tag_id").unsigned().index()
            table.timestamps()

            table.foreign_key(
                "blog_post_id",
                "id",
                "blog_posts",
                on_delete="CASCADE",
            )
            table.foreign_key(
                "blog_tag_id",
                "id",
                "blog_tags",    
                on_delete="CASCADE",
            )

        await Schema.create("blog_post_tags", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("blog_post_tags")
