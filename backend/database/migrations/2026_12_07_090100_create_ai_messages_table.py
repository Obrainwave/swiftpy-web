from __future__ import annotations

from swiftpy.database.migrations import Blueprint, Migration, Schema


class CreateAiMessagesTable(Migration):
    async def up(self) -> None:
        def define(table: Blueprint) -> None:
            table.id()
            table.uuid("conversation_id")
            table.string("role", length=16)
            table.text("content")
            table.string("evidence_status", length=40).nullable()
            table.text("sources").nullable()
            table.timestamps(tz=True)
            table.foreign_key(
                "conversation_id",
                "id",
                "ai_conversations",
                on_delete="CASCADE",
            )
            table.index(
                ["conversation_id", "created_at"],
                name="idx_ai_messages_conversation_created",
            )

        await Schema.create("ai_messages", define)

    async def down(self) -> None:
        await Schema.drop_if_exists("ai_messages")
