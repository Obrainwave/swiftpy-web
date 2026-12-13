from __future__ import annotations

from typing import Any

from swiftpy import InternalServerError, Log, ValidationError

from app.repositories.monetization_repository import (
    MonetizationRepository,
    serialize_settings,
    serialize_subscription,
    serialize_transaction,
)
from app.services.payments.commission import (
    calculate_commission_split,
    normalize_commission_percent,
)
from app.services.payments.paystack_client import PaystackClient, PaystackGatewayError


class AdminMonetizationService:
    """Manage platform subscription pricing, commission percentage split, Paystack Plan sync, and revenue ledgers."""

    def __init__(self) -> None:
        self.repo = MonetizationRepository()
        self.paystack = PaystackClient()

    async def get_settings(self) -> dict[str, Any]:
        setting = await self.repo.get_or_create_settings()
        return {
            **serialize_settings(setting),
            "paystack_configured": self.paystack.is_configured,
        }

    async def update_settings(
        self, admin_user_id: int, data: dict[str, Any]
    ) -> dict[str, Any]:
        existing = await self.repo.get_or_create_settings()
        monthly_price_minor = int(data["monthly_price_minor"])
        if monthly_price_minor < 100:
            raise ValidationError(
                {
                    "monthly_price_minor": [
                        "Monthly subscription price must be at least 100 minor units."
                    ]
                }
            )
        currency = str(data["currency"]).strip().upper()
        platform_pct, author_pct = normalize_commission_percent(
            data["platform_commission_percent"]
        )
        is_active = bool(data["is_paid_subscriptions_active"])
        force_sync = bool(data.get("sync_paystack_plan", False))

        update_payload: dict[str, Any] = {
            "monthly_price_minor": monthly_price_minor,
            "currency": currency,
            "platform_commission_percent": platform_pct,
            "author_commission_percent": author_pct,
            "is_paid_subscriptions_active": is_active,
            "updated_by": admin_user_id,
        }

        price_or_currency_changed = (
            int(getattr(existing, "paystack_plan_amount_minor", 0) or 0)
            != monthly_price_minor
            or str(getattr(existing, "paystack_plan_currency", "") or "").upper()
            != currency
            or not getattr(existing, "paystack_plan_code", None)
        )

        warning: str | None = None
        if (price_or_currency_changed or force_sync) and self.paystack.is_configured:
            try:
                plan_name = f"SwiftPY Author Monthly ({currency} {monthly_price_minor / 100:.2f})"
                plan_data = await self.paystack.create_plan(
                    name=plan_name,
                    amount_minor=monthly_price_minor,
                    interval="monthly",
                    currency=currency,
                )
                plan_code = str(plan_data.get("plan_code") or "").strip()
                if plan_code:
                    update_payload["paystack_plan_code"] = plan_code
                    update_payload["paystack_plan_amount_minor"] = monthly_price_minor
                    update_payload["paystack_plan_currency"] = currency
            except PaystackGatewayError as exc:
                if force_sync:
                    raise ValidationError({"paystack": [exc.message]}) from exc
                warning = f"Settings saved locally, but Paystack plan sync failed: {exc.message}"
                Log.warning(
                    "Paystack plan sync warning during settings update",
                    detail=exc.message,
                )
        elif force_sync and not self.paystack.is_configured:
            raise ValidationError(
                {
                    "paystack": [
                        "Paystack secret key is not configured on the server yet."
                    ]
                }
            )

        updated = await self.repo.update_settings(int(existing.id), update_payload)
        split_preview = calculate_commission_split(monthly_price_minor, platform_pct)
        return {
            **serialize_settings(updated),
            "paystack_configured": self.paystack.is_configured,
            "preview_platform_fee_minor": split_preview.platform_fee_minor,
            "preview_author_net_minor": split_preview.author_net_minor,
            "warning": warning,
        }

    async def get_summary(self) -> dict[str, Any]:
        setting = await self.repo.get_or_create_settings()
        summary = await self.repo.get_admin_summary()
        return {
            **summary,
            "settings": {
                **serialize_settings(setting),
                "paystack_configured": self.paystack.is_configured,
            },
        }

    async def paginate_subscriptions(
        self,
        *,
        tier: str = "all",
        status: str = "all",
        page: int = 1,
        per_page: int = 20,
    ) -> dict[str, Any]:
        try:
            paginator = await self.repo.paginate_admin_subscriptions(
                tier=tier, status=status, page=page, per_page=per_page
            )
            payload = paginator.to_dict()
            items = payload.get("data")
            if isinstance(items, list):
                payload["data"] = [serialize_subscription(item) for item in items]
            return payload
        except Exception as exc:
            Log.exception("Failed to paginate admin subscriptions")
            raise InternalServerError("Unable to load subscriptions") from exc

    async def paginate_transactions(
        self,
        *,
        status: str = "all",
        page: int = 1,
        per_page: int = 20,
    ) -> dict[str, Any]:
        try:
            paginator = await self.repo.paginate_admin_transactions(
                status=status, page=page, per_page=per_page
            )
            payload = paginator.to_dict()
            items = payload.get("data")
            if isinstance(items, list):
                payload["data"] = [serialize_transaction(item) for item in items]
            return payload
        except Exception as exc:
            Log.exception("Failed to paginate admin transactions")
            raise InternalServerError("Unable to load subscription transactions") from exc
