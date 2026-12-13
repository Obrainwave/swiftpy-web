from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddParentIdToJobCategoriesTable(Migration):
    """Add hierarchical self-referencing parent_id to job_categories."""

    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.big_integer("parent_id").unsigned().nullable()
            table.foreign_key(
                column="parent_id",
                references="id",
                on="job_categories",
                on_delete="CASCADE",
            )
            table.index(
                ["parent_id", "sort_order"],
                name="idx_job_categories_parent_sort",
            )

        await Schema.table("job_categories", define)

    async def down(self) -> None:
        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'ALTER TABLE "job_categories" DROP CONSTRAINT IF EXISTS "fk_job_categories_parent_id";'
                )
        finally:
            if should_release:
                await conn.close()

        def define(table: Blueprint) -> None:
            table.drop_index("idx_job_categories_parent_sort")
            table.drop_column("parent_id")

        await Schema.table("job_categories", define)
