from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateApiReferencesTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.big_integer("doc_id").unsigned().nullable().index()
            table.big_integer("author_id").unsigned().nullable().index()
            table.string("name")
            table.string("slug").unique()
            table.text("description").nullable()
            table.string("class_name")
            table.string("namespace").nullable()
            table.string("import_file")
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

        await Schema.create("api_references", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("api_references")
