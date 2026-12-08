from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, HasMany, Model


class AiConversation(Model):
    __table__ = "ai_conversations"
    __guarded__ = ["created_at", "updated_at"]

    id: str
    user_id: int
    doc_version_id: int
    doc_group_id: int
    doc_id: int
    page_revision: str
    created_at: datetime
    updated_at: datetime

    messages = HasMany("AiMessage", foreign_key="conversation_id")
    doc = BelongsTo("Doc", foreign_key="doc_id")
