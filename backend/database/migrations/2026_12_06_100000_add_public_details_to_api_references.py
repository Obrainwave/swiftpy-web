from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddPublicDetailsToApiReferences(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.boolean("is_active").default(False)
            table.string("since_version").nullable()
            table.text("quick_example").nullable()
            table.text("constructor_signature").nullable()
            table.text("constructor_description").nullable()
            table.text("properties").nullable()
            table.text("methods").nullable()
            table.text("validation").nullable()
            table.text("examples").nullable()

        await Schema.table("api_references", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            for column in (
                "is_active", "since_version", "quick_example",
                "constructor_signature", "constructor_description",
                "properties", "methods", "validation", "examples",
            ):
                table.drop_column(column)

        await Schema.table("api_references", define)
