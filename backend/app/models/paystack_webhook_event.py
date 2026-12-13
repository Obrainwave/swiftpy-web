from __future__ import annotations

from datetime import datetime

from swiftpy.database.orm import Model


class PaystackWebhookEvent(Model):
    """Deduplication audit log of verified Paystack webhook events."""

    __table__ = "paystack_webhook_events"
    __guarded__ = ["id"]

    id: int
    event_key: str
    event_type: str
    payload: str
    processed_at: datetime
