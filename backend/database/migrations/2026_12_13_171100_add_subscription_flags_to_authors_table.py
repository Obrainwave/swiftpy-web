from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddSubscriptionFlagsToAuthorsTable(Migration):
    """Add free and paid subscription flags to authors table."""

    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.boolean("free_subscriptions_enabled").default(True)
            table.boolean("paid_subscriptions_enabled").default(False)
            table.timestamp("paid_enabled_at", tz=True).nullable()

        await Schema.table("authors", define)

    async def down(self) -> None:
        def define(table: Blueprint) -> None:
            table.drop_column("paid_enabled_at")
            table.drop_column("paid_subscriptions_enabled")
            table.drop_column("free_subscriptions_enabled")

        await Schema.table("authors", define)
