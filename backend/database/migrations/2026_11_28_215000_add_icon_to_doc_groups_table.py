from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddIconToDocGroupsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.string("icon", length=64).nullable()

        await Schema.table("doc_groups", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            table.drop_column("icon")

        await Schema.table("doc_groups", define)
