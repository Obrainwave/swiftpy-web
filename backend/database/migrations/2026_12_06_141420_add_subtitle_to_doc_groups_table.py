from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddSubtitleToDocGroupsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.string("subtitle").nullable()

        await Schema.table("doc_groups", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            table.drop_column("subtitle")

        await Schema.table("doc_groups", define)
