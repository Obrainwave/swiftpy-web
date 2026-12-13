from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from swiftpy.database.orm import BelongsTo, Model

from app.models.author import Author
from app.models.author_subscription import AuthorSubscription
from app.models.user import User


class SubscriptionTransaction(Model):
    """Immutable financial ledger row for each Paystack subscription billing charge."""

    __table__ = "subscription_transactions"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    subscription_id: int
    author_id: int
    user_id: int
    paystack_reference: str
    paystack_transaction_id: str | None
    paystack_plan_code: str | None
    paystack_subscription_code: str | None
    currency: str
    gross_amount_minor: int
    platform_fee_minor: int
    author_net_minor: int
    platform_commission_percent: Decimal | float
    author_commission_percent: Decimal | float
    status: str
    billing_period_start: datetime | None
    billing_period_end: datetime | None
    paid_at: datetime | None
    metadata_json: str | None
    created_at: datetime
    updated_at: datetime

    subscription = BelongsTo(AuthorSubscription, foreign_key="subscription_id")
    author = BelongsTo(Author, foreign_key="author_id")
    subscriber = BelongsTo(User, foreign_key="user_id")
