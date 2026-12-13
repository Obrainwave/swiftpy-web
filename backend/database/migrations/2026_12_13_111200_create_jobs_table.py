from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateJobsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.big_integer("job_category_id").unsigned().index()
            table.big_integer("created_by").unsigned().nullable().index()
            table.string("title", length=255)
            table.string("slug", length=255).unique()
            table.string("company_name", length=255).default("SwiftPY")
            table.string("location", length=255)
            table.enum("work_mode", ["remote", "hybrid", "onsite"]).default("remote")
            table.enum(
                "employment_type",
                ["full_time", "part_time", "contract", "internship", "freelance"],
            ).default("full_time")
            table.string("experience_level", length=100).nullable()
            table.string("salary_range", length=120).nullable()
            table.string("summary", length=500)
            table.text("description").nullable()
            table.string("external_url", length=500).nullable()
            table.string("application_email", length=255).nullable()
            table.boolean("is_featured").default(False)
            table.integer("sort_order").default(0)
            table.enum("status", ["draft", "published", "closed"]).default("draft")
            table.date("application_deadline").nullable()
            table.timestamp("published_at", tz=True).nullable()
            table.timestamps(tz=True)

            table.foreign_key(
                column="job_category_id",
                references="id",
                on="job_categories",
                on_delete="CASCADE",
            )
            table.foreign_key(
                column="created_by",
                references="id",
                on="users",
                on_delete="SET NULL",
            )
            table.index(
                ["status", "job_category_id", "is_featured", "sort_order"],
                name="idx_jobs_public_listing",
            )

        await Schema.create("jobs", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("jobs")
