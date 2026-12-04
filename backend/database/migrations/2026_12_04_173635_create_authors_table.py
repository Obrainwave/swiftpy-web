from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateAuthorsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.big_integer("user_id").unsigned().index()
            table.string("name")
            table.string("display_name")
            table.string("specialty")
            table.text("bio")
            table.string("display_picture").nullable()
            table.string("github_url").nullable()
            table.string("linkedin_url").nullable()
            table.string("twitter_url").nullable()
            table.string("website_url").nullable()
            table.string("youtube_url").nullable()
            table.string("facebook_url").nullable()
            table.timestamps()
            
            table.foreign_key(
                column="user_id",
                references="id",
                on="users",
                on_delete="CASCADE",
            )

        await Schema.create("authors", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("authors")
