from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from swiftpy.database.orm import BelongsTo, Model

from app.models.user import User


class SubscriptionSetting(Model):
    """Global platform monthly subscription price, commission split, and Paystack plan state."""

    __table__ = "subscription_settings"
    __guarded__ = ["id", "created_at", "updated_at"]

    id: int
    monthly_price_minor: int
    currency: str
    platform_commission_percent: Decimal | float
    author_commission_percent: Decimal | float
    paystack_plan_code: str | None
    paystack_plan_amount_minor: int | None
    paystack_plan_currency: str | None
    is_paid_subscriptions_active: bool
    updated_by: int | None
    created_at: datetime
    updated_at: datetime

    updater = BelongsTo(User, foreign_key="updated_by")
