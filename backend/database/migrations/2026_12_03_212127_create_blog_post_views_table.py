from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateBlogPostViewsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.integer("blog_post_id").unsigned().index()
            table.foreign("blog_post_id").references("id").on("blog_posts").on_delete("cascade")
            table.integer("user_id").unsigned().nullable().index()
            table.foreign("user_id").references("id").on("users").on_delete("set null")
            table.string("ip_address").nullable()
            table.string("user_agent").nullable()
            table.string("session_id").nullable()
            table.string("referrer").nullable()
            table.string("location").nullable()
            table.string("device").nullable()
            table.string("browser").nullable()
            table.string("os").nullable()
            table.timestamps()

        await Schema.create("blog_post_views", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("blog_post_views")
