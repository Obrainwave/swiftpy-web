from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateAiConversationsTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.uuid("id").primary()
            table.big_integer("user_id").unsigned()
            table.big_integer("doc_version_id").unsigned()
            table.big_integer("doc_group_id").unsigned()
            table.big_integer("doc_id").unsigned()
            table.string("page_revision", length=64)
            table.timestamps(tz=True)
            table.foreign_key("user_id", "id", "users", on_delete="CASCADE")
            table.foreign_key("doc_version_id", "id", "doc_versions", on_delete="CASCADE")
            table.foreign_key("doc_group_id", "id", "doc_groups", on_delete="CASCADE")
            table.foreign_key("doc_id", "id", "docs", on_delete="CASCADE")
            table.index(
                ["user_id", "updated_at"],
                name="idx_ai_conversations_owner_updated",
            )

        await Schema.create("ai_conversations", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("ai_conversations")
