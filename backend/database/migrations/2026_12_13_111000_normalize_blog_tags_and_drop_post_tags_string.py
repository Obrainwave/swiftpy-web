from __future__ import annotations

import re
import unicodedata

from swiftpy.database.migrations import Blueprint, Migration, Schema


def _slugify_tag(name: str) -> str:
    normalized = (
        unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    )
    slug = re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-")
    return slug[:255]


class NormalizeBlogTagsAndDropPostTagsString(Migration):
    """Migrate legacy CSV blog_posts.tags into blog_tags/blog_post_tags and harden tag constraints."""

    async def _backfill_legacy_tags(self) -> None:
        conn, should_release = await Schema._get_connection()
        try:
            async with conn.transaction():
                rows = await conn.fetch(
                    'SELECT id, tags FROM "blog_posts" '
                    'WHERE "tags" IS NOT NULL AND BTRIM("tags") <> \'\';'
                )
                for row in rows:
                    post_id = int(row["id"])
                    raw_tags = str(row["tags"] or "")
                    seen_names: set[str] = set()
                    attached = 0
                    for part in raw_tags.split(","):
                        if attached >= 5:
                            break
                        name = part.strip()[:255]
                        if not name:
                            continue
                        norm_key = name.lower()
                        if norm_key in seen_names:
                            continue
                        slug = _slugify_tag(name)
                        if not slug:
                            continue
                        seen_names.add(norm_key)

                        tag_id = await conn.fetchval(
                            'SELECT id FROM "blog_tags" '
                            'WHERE LOWER("slug") = LOWER($1) OR LOWER("name") = LOWER($2) '
                            "LIMIT 1;",
                            slug,
                            name,
                        )
                        if tag_id is None:
                            tag_id = await conn.fetchval(
                                'INSERT INTO "blog_tags" ("name", "slug", "is_active") '
                                "VALUES ($1, $2, TRUE) RETURNING id;",
                                name,
                                slug,
                            )

                        existing_link = await conn.fetchval(
                            'SELECT 1 FROM "blog_post_tags" '
                            'WHERE "blog_post_id" = $1 AND "blog_tag_id" = $2 LIMIT 1;',
                            post_id,
                            int(tag_id),
                        )
                        if existing_link is None:
                            await conn.execute(
                                'INSERT INTO "blog_post_tags" ("blog_post_id", "blog_tag_id") '
                                "VALUES ($1, $2);",
                                post_id,
                                int(tag_id),
                            )
                        attached += 1
        finally:
            await Schema._release_connection(conn, should_release)

    async def up(self) -> None:
        def alter_blog_tags(table: Blueprint) -> None:
            table.string("name", length=255).change()
            table.string("slug", length=255).change()
            table.unique(["name"], name="uq_blog_tags_name")
            table.unique(["slug"], name="uq_blog_tags_slug")

        await Schema.table("blog_tags", alter_blog_tags)

        if not await Schema.has_index("blog_post_tags", "uq_blog_post_tags_post_tag"):
            def alter_pivot(table: Blueprint) -> None:
                table.unique(
                    ["blog_post_id", "blog_tag_id"],
                    name="uq_blog_post_tags_post_tag",
                )

            await Schema.table("blog_post_tags", alter_pivot)

        if await Schema.has_column("blog_posts", "tags"):
            await self._backfill_legacy_tags()

            def drop_tags_column(table: Blueprint) -> None:
                table.drop_index("idx_blog_posts_tags")
                table.drop_column("tags")

            await Schema.table("blog_posts", drop_tags_column)

    async def down(self) -> None:
        if not await Schema.has_column("blog_posts", "tags"):
            def restore_tags_column(table: Blueprint) -> None:
                table.string("tags").nullable().index()

            await Schema.table("blog_posts", restore_tags_column)

        if await Schema.has_index("blog_post_tags", "uq_blog_post_tags_post_tag"):
            def drop_pivot_unique(table: Blueprint) -> None:
                table.drop_unique("uq_blog_post_tags_post_tag")

            await Schema.table("blog_post_tags", drop_pivot_unique)

        def revert_blog_tags(table: Blueprint) -> None:
            table.drop_unique("uq_blog_tags_name")
            table.drop_unique("uq_blog_tags_slug")
            table.string("name", length=50).change()
            table.string("slug", length=50).change()

        await Schema.table("blog_tags", revert_blog_tags)
