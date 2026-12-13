from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from swiftpy.database import Paginator

from app.models.author import Author
from app.models.author_follower import AuthorFollower
from app.models.author_subscription import AuthorSubscription
from app.models.paystack_webhook_event import PaystackWebhookEvent
from app.models.subscription_setting import SubscriptionSetting
from app.models.subscription_transaction import SubscriptionTransaction


def serialize_decimal(value: Decimal | float | int | str | None, default: float = 0.0) -> float:
    if value is None:
        return default
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def serialize_settings(setting: SubscriptionSetting | Mapping[str, Any]) -> dict[str, Any]:
    data = dict(setting) if isinstance(setting, Mapping) else setting.to_dict()
    data["monthly_price_minor"] = int(data.get("monthly_price_minor") or 0)
    data["platform_commission_percent"] = serialize_decimal(
        data.get("platform_commission_percent"), 20.0
    )
    data["author_commission_percent"] = serialize_decimal(
        data.get("author_commission_percent"), 80.0
    )
    raw_plan_amt = data.get("paystack_plan_amount_minor")
    data["paystack_plan_amount_minor"] = (
        int(raw_plan_amt) if raw_plan_amt is not None else None
    )
    data["is_paid_subscriptions_active"] = bool(
        data.get("is_paid_subscriptions_active", True)
    )
    return data


def serialize_subscription(sub: AuthorSubscription | Mapping[str, Any]) -> dict[str, Any]:
    data = dict(sub) if isinstance(sub, Mapping) else sub.to_dict()
    data["price_minor"] = int(data.get("price_minor") or 0)
    data["platform_commission_percent"] = serialize_decimal(
        data.get("platform_commission_percent"), 0.0
    )
    data["author_commission_percent"] = serialize_decimal(
        data.get("author_commission_percent"), 100.0
    )
    # Never expose paystack_email_token or authorization tokens over API responses
    data.pop("paystack_email_token", None)
    data.pop("paystack_authorization_code", None)
    return data


def serialize_transaction(tx: SubscriptionTransaction | Mapping[str, Any]) -> dict[str, Any]:
    data = dict(tx) if isinstance(tx, Mapping) else tx.to_dict()
    data["gross_amount_minor"] = int(data.get("gross_amount_minor") or 0)
    data["platform_fee_minor"] = int(data.get("platform_fee_minor") or 0)
    data["author_net_minor"] = int(data.get("author_net_minor") or 0)
    data["platform_commission_percent"] = serialize_decimal(
        data.get("platform_commission_percent"), 0.0
    )
    data["author_commission_percent"] = serialize_decimal(
        data.get("author_commission_percent"), 100.0
    )
    return data


class MonetizationRepository:
    """Data access repository for subscription settings, author subscriptions, transactions, and Paystack webhook events."""

    async def get_or_create_settings(self) -> SubscriptionSetting:
        setting = await SubscriptionSetting.order_by("id", "ASC").first()
        if setting is not None:
            return setting
        return await SubscriptionSetting.create(
            {
                "monthly_price_minor": 500000,
                "currency": "NGN",
                "platform_commission_percent": Decimal("20.00"),
                "author_commission_percent": Decimal("80.00"),
                "is_paid_subscriptions_active": True,
            }
        )

    async def update_settings(
        self, settings_id: int, values: dict[str, Any]
    ) -> SubscriptionSetting:
        setting = await SubscriptionSetting.where("id", settings_id).first()
        if setting is None:
            return await SubscriptionSetting.create(values)
        setting.fill(**values)
        await setting.save()
        return await SubscriptionSetting.where("id", settings_id).first() or setting

    async def get_author_by_user_id(self, user_id: int) -> Author | None:
        return await Author.where("user_id", user_id).first()

    async def get_author_by_id(self, author_id: int) -> Author | None:
        return await Author.where("id", author_id).first()

    async def get_subscription_by_author_and_user(
        self, author_id: int, user_id: int
    ) -> AuthorSubscription | None:
        return await (
            AuthorSubscription.where("author_id", author_id)
            .where("user_id", user_id)
            .first()
        )

    async def get_subscription_by_id(
        self, subscription_id: int
    ) -> AuthorSubscription | None:
        return await (
            AuthorSubscription.where("id", subscription_id)
            .with_("author:id,user_id,name,display_name", "subscriber:id,name,email,username")
            .first()
        )

    async def get_subscription_by_paystack_code(
        self, paystack_subscription_code: str
    ) -> AuthorSubscription | None:
        return await (
            AuthorSubscription.where(
                "paystack_subscription_code", paystack_subscription_code
            ).first()
        )

    async def get_transaction_by_reference(
        self, reference: str
    ) -> SubscriptionTransaction | None:
        return await SubscriptionTransaction.where(
            "paystack_reference", reference
        ).first()

    async def ensure_legacy_follower_link(self, author_id: int, user_id: int) -> None:
        existing = await (
            AuthorFollower.where("author_id", author_id)
            .where("user_id", user_id)
            .first()
        )
        if existing is None:
            await AuthorFollower.create({"author_id": author_id, "user_id": user_id})

    async def remove_legacy_follower_link(self, author_id: int, user_id: int) -> None:
        existing = await (
            AuthorFollower.where("author_id", author_id)
            .where("user_id", user_id)
            .first()
        )
        if existing is not None:
            await existing.delete()

    async def record_webhook_event_if_new(
        self, event_key: str, event_type: str, payload_json: str
    ) -> bool:
        existing = await PaystackWebhookEvent.where("event_key", event_key).first()
        if existing is not None:
            return False
        try:
            await PaystackWebhookEvent.create(
                {
                    "event_key": event_key[:180],
                    "event_type": event_type[:80],
                    "payload": payload_json,
                    "processed_at": datetime.now(timezone.utc),
                }
            )
            return True
        except Exception:
            # Handle race condition on unique event_key gracefully
            existing_after = await PaystackWebhookEvent.where(
                "event_key", event_key
            ).first()
            if existing_after is not None:
                return False
            raise

    async def list_reader_subscriptions(
        self, user_id: int
    ) -> list[AuthorSubscription]:
        return await (
            AuthorSubscription.where("user_id", user_id)
            .with_("author:id,user_id,name,display_name,display_picture,specialty,is_verified")
            .order_by("updated_at", "DESC")
            .get()
        )

    async def paginate_author_subscribers(
        self,
        author_id: int,
        *,
        tier: str = "all",
        status: str = "all",
        page: int = 1,
        per_page: int = 20,
    ) -> Paginator[AuthorSubscription]:
        query = (
            AuthorSubscription.where("author_id", author_id)
            .with_("subscriber:id,name,email,username")
            .order_by("updated_at", "DESC")
        )
        clean_tier = tier.strip().lower() if tier else "all"
        if clean_tier in {"free", "paid"}:
            query = query.where("tier", clean_tier)
        clean_status = status.strip().lower() if status else "all"
        if clean_status in {"active", "pending", "past_due", "cancelled", "expired"}:
            query = query.where("status", clean_status)
        return await query.paginate(per_page=per_page, page=page)

    async def paginate_author_transactions(
        self,
        author_id: int,
        *,
        page: int = 1,
        per_page: int = 20,
    ) -> Paginator[SubscriptionTransaction]:
        return await (
            SubscriptionTransaction.where("author_id", author_id)
            .with_("subscriber:id,name,email,username")
            .order_by("created_at", "DESC")
            .paginate(per_page=per_page, page=page)
        )

    async def get_author_earnings_summary(self, author_id: int) -> dict[str, int]:
        subs = await AuthorSubscription.where("author_id", author_id).get()
        free_active = 0
        paid_active = 0
        for sub in subs:
            tier_val = str(getattr(sub, "tier", "free") or "free")
            status_val = str(getattr(sub, "status", "") or "")
            if status_val == "active":
                if tier_val == "paid":
                    paid_active += 1
                else:
                    free_active += 1

        txs = await (
            SubscriptionTransaction.where("author_id", author_id)
            .where("status", "success")
            .get()
        )
        gross_minor = sum(int(getattr(tx, "gross_amount_minor", 0) or 0) for tx in txs)
        platform_fee_minor = sum(
            int(getattr(tx, "platform_fee_minor", 0) or 0) for tx in txs
        )
        author_net_minor = sum(
            int(getattr(tx, "author_net_minor", 0) or 0) for tx in txs
        )

        return {
            "active_subscribers_count": free_active + paid_active,
            "free_subscribers_count": free_active,
            "paid_subscribers_count": paid_active,
            "gross_revenue_minor": gross_minor,
            "platform_fee_minor": platform_fee_minor,
            "author_net_minor": author_net_minor,
            "successful_transactions_count": len(txs),
        }

    async def get_admin_summary(self) -> dict[str, Any]:
        subs = await AuthorSubscription.order_by("id", "ASC").get()
        active_free = 0
        active_paid = 0
        cancelled_paid = 0
        for sub in subs:
            tier_val = str(getattr(sub, "tier", "free") or "free")
            status_val = str(getattr(sub, "status", "") or "")
            if tier_val == "paid" and status_val == "active":
                active_paid += 1
            elif tier_val == "paid" and status_val == "cancelled":
                cancelled_paid += 1
            elif tier_val == "free" and status_val == "active":
                active_free += 1

        txs = await SubscriptionTransaction.where("status", "success").get()
        gross_minor = sum(int(getattr(tx, "gross_amount_minor", 0) or 0) for tx in txs)
        platform_fee_minor = sum(
            int(getattr(tx, "platform_fee_minor", 0) or 0) for tx in txs
        )
        author_net_minor = sum(
            int(getattr(tx, "author_net_minor", 0) or 0) for tx in txs
        )

        paid_authors_count = int(
            await Author.where("paid_subscriptions_enabled", True).count()
        )

        return {
            "gross_revenue_minor": gross_minor,
            "platform_commission_minor": platform_fee_minor,
            "author_earnings_minor": author_net_minor,
            "active_paid_subscriptions": active_paid,
            "active_free_subscriptions": active_free,
            "cancelled_paid_subscriptions": cancelled_paid,
            "paid_enabled_authors": paid_authors_count,
            "successful_transactions_count": len(txs),
        }

    async def paginate_admin_subscriptions(
        self,
        *,
        tier: str = "all",
        status: str = "all",
        page: int = 1,
        per_page: int = 20,
    ) -> Paginator[AuthorSubscription]:
        query = (
            AuthorSubscription.with_(
                "author:id,user_id,name,display_name",
                "subscriber:id,name,email,username",
            )
            .order_by("updated_at", "DESC")
        )
        clean_tier = tier.strip().lower() if tier else "all"
        if clean_tier in {"free", "paid"}:
            query = query.where("tier", clean_tier)
        clean_status = status.strip().lower() if status else "all"
        if clean_status in {"active", "pending", "past_due", "cancelled", "expired"}:
            query = query.where("status", clean_status)
        return await query.paginate(per_page=per_page, page=page)

    async def paginate_admin_transactions(
        self,
        *,
        status: str = "all",
        page: int = 1,
        per_page: int = 20,
    ) -> Paginator[SubscriptionTransaction]:
        query = (
            SubscriptionTransaction.with_(
                "author:id,user_id,name,display_name",
                "subscriber:id,name,email,username",
            )
            .order_by("created_at", "DESC")
        )
        clean_status = status.strip().lower() if status else "all"
        if clean_status in {"pending", "success", "failed"}:
            query = query.where("status", clean_status)
        return await query.paginate(per_page=per_page, page=page)
