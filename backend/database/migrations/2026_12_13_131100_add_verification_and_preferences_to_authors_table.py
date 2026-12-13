from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddVerificationAndPreferencesToAuthorsTable(Migration):
    """Add verified status, notification settings, and unique user_id constraint on authors."""

    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.boolean("is_verified").default(False)
            table.boolean("notify_comments").default(True)
            table.boolean("notify_followers").default(True)

        await Schema.table("authors", define)

        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'CREATE UNIQUE INDEX IF NOT EXISTS "uq_authors_user_id" '
                    'ON "authors" ("user_id");'
                )
        finally:
            if should_release:
                await conn.close()

    async def down(self) -> None:
        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute('DROP INDEX IF EXISTS "uq_authors_user_id";')
        finally:
            if should_release:
                await conn.close()

        def define(table: Blueprint) -> None:
            table.drop_column("is_verified")
            table.drop_column("notify_comments")
            table.drop_column("notify_followers")

        await Schema.table("authors", define)
