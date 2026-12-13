from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class AddEditorialAndAccessFieldsToBlogPostsTable(Migration):
    """Add subtitle, visibility, comment_policy, email_sent_at and relax draft NOT NULL constraints on blog_posts."""

    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.string("subtitle", length=255).nullable()
            table.string("visibility", length=32).default("everyone")
            table.string("comment_policy", length=32).default("everyone")
            table.timestamp("email_sent_at", tz=True).nullable()
            table.index(
                ["author_id", "status", "visibility"],
                name="idx_blog_posts_author_status_visibility",
            )

        await Schema.table("blog_posts", define)

        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'ALTER TABLE "blog_posts" ALTER COLUMN "blog_category_id" DROP NOT NULL;'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ALTER COLUMN "thumbnail" DROP NOT NULL;'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ALTER COLUMN "excerpt" DROP NOT NULL;'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ALTER COLUMN "excerpt" SET DEFAULT \'\';'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ALTER COLUMN "content" SET DEFAULT \'\';'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_visibility_check";'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_visibility_check" '
                    "CHECK (\"visibility\" IN ('everyone', 'subscribers', 'paid_subscribers'));"
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_comment_policy_check";'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" ADD CONSTRAINT "blog_posts_comment_policy_check" '
                    "CHECK (\"comment_policy\" IN ('everyone', 'subscribers', 'none'));"
                )
        finally:
            await Schema._release_connection(conn, should_release)

    async def down(self) -> None:
        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_visibility_check";'
                )
                await conn.execute(
                    'ALTER TABLE "blog_posts" DROP CONSTRAINT IF EXISTS "blog_posts_comment_policy_check";'
                )
        finally:
            await Schema._release_connection(conn, should_release)

        def define(table: Blueprint) -> None:
            table.drop_index("idx_blog_posts_author_status_visibility")
            table.drop_column("email_sent_at")
            table.drop_column("comment_policy")
            table.drop_column("visibility")
            table.drop_column("subtitle")

        await Schema.table("blog_posts", define)
