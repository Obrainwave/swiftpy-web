from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddAccountTypeToUsersTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.enum("account_type", ["super_admin", "admin", "author", "user"]).default("user")

        await Schema.table("users", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            pass  # table.drop_column("column_name")

        await Schema.table("users", define)
