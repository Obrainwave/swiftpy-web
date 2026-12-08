from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import BelongsTo, Model


class AiMessage(Model):
    __table__ = "ai_messages"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    conversation_id: str
    role: str
    content: str
    evidence_status: str | None
    sources: str | None
    created_at: datetime
    updated_at: datetime

    conversation = BelongsTo("AiConversation", foreign_key="conversation_id")
