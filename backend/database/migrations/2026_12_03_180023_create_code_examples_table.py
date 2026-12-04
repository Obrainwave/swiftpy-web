from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateCodeExamplesTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.big_integer("doc_id").unsigned().nullable().index()
            table.big_integer("author_id").unsigned().nullable().index()
            table.string("title")
            table.string("slug").unique()
            table.text("code")
            table.text("content").nullable()
            table.string("icon", length=50).nullable()
            table.string("github_url").nullable()
            table.boolean("is_active").default(True)
            table.timestamps()

            table.foreign_key(
                column="doc_id",
                references="id",
                on="docs",
                on_delete="CASCADE",
            )
            table.foreign_key(
                column="author_id",
                references="id",
                on="users",
                on_delete="CASCADE",
            )

        await Schema.create("code_examples", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("code_examples")
