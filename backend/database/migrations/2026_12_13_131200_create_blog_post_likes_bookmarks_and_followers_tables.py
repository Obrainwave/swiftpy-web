from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateBlogPostLikesBookmarksAndFollowersTables(Migration):
    """Create blog_post_likes, blog_post_bookmarks, and author_followers tables."""

    async def up(self) -> None:
        def define_likes(table: Blueprint) -> None:
            table.id()
            table.big_integer("blog_post_id").unsigned().index()
            table.big_integer("user_id").unsigned().nullable().index()
            table.string("visitor_token", length=64).nullable()
            table.timestamp("created_at", tz=True).nullable()

            table.foreign_key(
                column="blog_post_id",
                references="id",
                on="blog_posts",
                on_delete="CASCADE",
            )
            table.foreign_key(
                column="user_id",
                references="id",
                on="users",
                on_delete="CASCADE",
            )

        await Schema.create("blog_post_likes", define_likes)

        def define_bookmarks(table: Blueprint) -> None:
            table.id()
            table.big_integer("blog_post_id").unsigned().index()
            table.big_integer("user_id").unsigned().index()
            table.timestamp("created_at", tz=True).nullable()

            table.foreign_key(
                column="blog_post_id",
                references="id",
                on="blog_posts",
                on_delete="CASCADE",
            )
            table.foreign_key(
                column="user_id",
                references="id",
                on="users",
                on_delete="CASCADE",
            )
            table.unique(
                ["blog_post_id", "user_id"],
                name="uq_blog_post_bookmarks_post_user",
            )

        await Schema.create("blog_post_bookmarks", define_bookmarks)

        def define_followers(table: Blueprint) -> None:
            table.id()
            table.big_integer("author_id").unsigned().index()
            table.big_integer("user_id").unsigned().index()
            table.timestamp("created_at", tz=True).nullable()

            table.foreign_key(
                column="author_id",
                references="id",
                on="authors",
                on_delete="CASCADE",
            )
            table.foreign_key(
                column="user_id",
                references="id",
                on="users",
                on_delete="CASCADE",
            )
            table.unique(
                ["author_id", "user_id"],
                name="uq_author_followers_author_user",
            )

        await Schema.create("author_followers", define_followers)

        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                await conn.execute(
                    'CREATE UNIQUE INDEX IF NOT EXISTS "uq_blog_post_likes_post_user" '
                    'ON "blog_post_likes" ("blog_post_id", "user_id") '
                    'WHERE "user_id" IS NOT NULL;'
                )
                await conn.execute(
                    'CREATE UNIQUE INDEX IF NOT EXISTS "uq_blog_post_likes_post_visitor" '
                    'ON "blog_post_likes" ("blog_post_id", "visitor_token") '
                    'WHERE "visitor_token" IS NOT NULL;'
                )
        finally:
            if should_release:
                await conn.close()

    async def down(self) -> None:
        await Schema.drop_if_exists("author_followers")
        await Schema.drop_if_exists("blog_post_bookmarks")
        await Schema.drop_if_exists("blog_post_likes")
