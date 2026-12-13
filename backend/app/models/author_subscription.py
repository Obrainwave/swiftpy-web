from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from swiftpy.database.orm import BelongsTo, HasMany, Model

from app.models.author import Author
from app.models.user import User


class AuthorSubscription(Model):
    """Unified reader subscription to an author (free or monthly paid tier)."""

    __table__ = "author_subscriptions"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    author_id: int
    user_id: int
    tier: str
    status: str
    price_minor: int
    currency: str
    platform_commission_percent: Decimal | float
    author_commission_percent: Decimal | float
    paystack_customer_code: str | None
    paystack_subscription_code: str | None
    paystack_email_token: str | None
    paystack_plan_code: str | None
    paystack_authorization_code: str | None
    started_at: datetime | None
    current_period_start: datetime | None
    current_period_end: datetime | None
    cancelled_at: datetime | None
    created_at: datetime
    updated_at: datetime

    author = BelongsTo(Author, foreign_key="author_id")
    subscriber = BelongsTo(User, foreign_key="user_id")
    transactions = HasMany("SubscriptionTransaction", foreign_key="subscription_id")
