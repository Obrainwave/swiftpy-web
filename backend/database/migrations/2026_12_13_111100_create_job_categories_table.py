from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateJobCategoriesTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.string("name", length=255).unique()
            table.string("slug", length=255).unique()
            table.text("description").nullable()
            table.integer("sort_order").default(0)
            table.boolean("is_active").default(True)
            table.timestamps(tz=True)

            table.index(["is_active", "sort_order"], name="idx_job_categories_active_sort")

        await Schema.create("job_categories", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("job_categories")
