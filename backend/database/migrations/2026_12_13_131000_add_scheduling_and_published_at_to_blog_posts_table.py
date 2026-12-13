from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddSchedulingAndPublishedAtToBlogPostsTable(Migration):
    """Support scheduled blog posts, scheduled_at, and published_at timestamps."""

    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.timestamp("scheduled_at", tz=True).nullable()
            table.timestamp("published_at", tz=True).nullable()
            table.index(["status", "scheduled_at"], name="idx_blog_posts_status_scheduled")
            table.index(["status", "published_at"], name="idx_blog_posts_status_published")

        await Schema.table("blog_posts", define)

        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_status_check";'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_status_check" '
                    "CHECK (\"status\" IN ('draft', 'scheduled', 'published', 'archived'));"
                )
                await conn.execute(
                    'UPDATE "blog_posts" SET "published_at" = "created_at" '
                    'WHERE "status" = \'published\' AND "published_at" IS NULL;'
                )
        finally:
            if should_release:
                await conn.close()

    async def down(self) -> None:
        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'UPDATE "blog_posts" SET "status" = \'draft\' WHERE "status" = \'scheduled\';'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_status_check";'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_status_check" '
                    "CHECK (\"status\" IN ('draft', 'published', 'archived'));"
                )
        finally:
            if should_release:
                await conn.close()

        def define(table: Blueprint) -> None:
            table.drop_index("idx_blog_posts_status_scheduled")
            table.drop_index("idx_blog_posts_status_published")
            table.drop_column("scheduled_at")
            table.drop_column("published_at")

        await Schema.table("blog_posts", define)
