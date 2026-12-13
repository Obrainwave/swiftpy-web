from __future__ import annotations

from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
import json
from typing import Any
from urllib.parse import quote
from uuid import uuid4

from swiftpy import Log, NotFoundError, ValidationError
from swiftpy.core.config import Config
from swiftpy.core.container import get_container
from swiftpy.database import db
from swiftpy.helpers.helper import env

from app.jobs.dispatch_post_newsletter_job import is_subscription_currently_entitled
from app.models.author import Author
from app.models.author_subscription import AuthorSubscription
from app.models.subscription_transaction import SubscriptionTransaction
from app.models.user import User
from app.repositories.monetization_repository import (
    MonetizationRepository,
    serialize_settings,
    serialize_subscription,
    serialize_transaction,
)
from app.services.payments.commission import calculate_commission_split
from app.services.payments.paystack_client import PaystackClient, PaystackGatewayError


def _sanitize_relative_path(raw: str | None) -> str | None:
    if not raw:
        return None
    cleaned = raw.strip()
    if not cleaned.startswith("/") or cleaned.startswith("//") or "://" in cleaned:
        return None
    return cleaned[:255]


def _frontend_base_url() -> str:
    try:
        container = get_container()
        if container.has(Config):
            configured = container.resolve(Config).get("paystack.frontend_url")
            if isinstance(configured, str) and configured.strip():
                return configured.strip().rstrip("/")
    except Exception:
        pass
    return str(env("FRONTEND_URL", "http://localhost:3333") or "http://localhost:3333").rstrip("/")


def _parse_iso_dt(value: Any) -> datetime | None:
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    if isinstance(value, str) and value.strip():
        cleaned = value.strip()
        if cleaned.endswith(("Z", "z")):
            cleaned = f"{cleaned[:-1]}+00:00"
        try:
            parsed = datetime.fromisoformat(cleaned)
            return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
        except ValueError:
            return None
    return None


def _compute_next_period_end(
    start_at: datetime,
    *,
    existing_period_end: datetime | None = None,
    paystack_next_payment: Any = None,
) -> datetime:
    parsed_next = _parse_iso_dt(paystack_next_payment)
    if parsed_next is not None and parsed_next > start_at:
        return parsed_next
    base = start_at
    if existing_period_end is not None:
        comparable = (
            existing_period_end
            if existing_period_end.tzinfo is not None
            else existing_period_end.replace(tzinfo=timezone.utc)
        )
        if comparable > start_at:
            base = comparable
    return base + timedelta(days=30)


class SubscriptionService:
    """Reader subscription flows, Paystack checkout & verification, and webhook reconciliation."""

    def __init__(self) -> None:
        self.repo = MonetizationRepository()
        self.paystack = PaystackClient()

    async def subscribe_free(
        self, author_user_id: int, reader_user_id: int
    ) -> dict[str, Any]:
        if int(author_user_id) == int(reader_user_id):
            raise ValidationError(
                {"author_user_id": ["You cannot subscribe to your own author profile."]}
            )

        author = await self.repo.get_author_by_user_id(int(author_user_id))
        if author is None:
            raise NotFoundError("Author not found")
        if not bool(getattr(author, "free_subscriptions_enabled", True)):
            raise ValidationError(
                {"subscription": ["Free subscriptions are currently disabled by this author."]}
            )

        author_id = int(author.id)
        existing = await self.repo.get_subscription_by_author_and_user(
            author_id, int(reader_user_id)
        )
        now = datetime.now(timezone.utc)

        if existing is not None:
            if is_subscription_currently_entitled(
                existing, required_tier="paid", now=now
            ):
                return {
                    "subscription": serialize_subscription(existing),
                    "tier": "paid",
                    "is_subscribed": True,
                }
            existing.tier = "free"
            existing.status = "active"
            existing.price_minor = 0
            existing.cancelled_at = None
            if getattr(existing, "started_at", None) is None:
                existing.started_at = now
            await existing.save()
            subscription = existing
        else:
            subscription = await AuthorSubscription.create(
                {
                    "author_id": author_id,
                    "user_id": int(reader_user_id),
                    "tier": "free",
                    "status": "active",
                    "price_minor": 0,
                    "currency": "NGN",
                    "platform_commission_percent": 0,
                    "author_commission_percent": 100,
                    "started_at": now,
                }
            )

        await self.repo.ensure_legacy_follower_link(author_id, int(reader_user_id))
        return {
            "subscription": serialize_subscription(subscription),
            "tier": "free",
            "is_subscribed": True,
        }

    async def _ensure_active_paystack_plan(self) -> tuple[Any, str]:
        settings = await self.repo.get_or_create_settings()
        if not bool(getattr(settings, "is_paid_subscriptions_active", False)):
            raise ValidationError(
                {
                    "subscription": [
                        "Paid subscriptions are currently disabled by the platform administrator."
                    ]
                }
            )

        monthly_price_minor = int(getattr(settings, "monthly_price_minor", 0) or 0)
        currency = str(getattr(settings, "currency", "NGN") or "NGN").upper()
        plan_code = str(getattr(settings, "paystack_plan_code", "") or "").strip()

        needs_plan_sync = (
            not plan_code
            or int(getattr(settings, "paystack_plan_amount_minor", 0) or 0)
            != monthly_price_minor
            or str(getattr(settings, "paystack_plan_currency", "") or "").upper()
            != currency
        )
        if needs_plan_sync:
            plan_name = (
                f"SwiftPY Author Monthly ({currency} {monthly_price_minor / 100:.2f})"
            )
            plan_data = await self.paystack.create_plan(
                name=plan_name,
                amount_minor=monthly_price_minor,
                interval="monthly",
                currency=currency,
            )
            plan_code = str(plan_data.get("plan_code") or "").strip()
            if not plan_code:
                raise ValidationError(
                    {"paystack": ["Unable to create Paystack monthly plan."]}
                )
            settings = await self.repo.update_settings(
                int(settings.id),
                {
                    "paystack_plan_code": plan_code,
                    "paystack_plan_amount_minor": monthly_price_minor,
                    "paystack_plan_currency": currency,
                },
            )

        return settings, plan_code

    async def initialize_paid_subscription(
        self,
        author_user_id: int,
        reader_user_id: int,
        *,
        return_to: str | None = None,
    ) -> dict[str, Any]:
        if int(author_user_id) == int(reader_user_id):
            raise ValidationError(
                {"author_user_id": ["You cannot subscribe to your own author profile."]}
            )

        author = await self.repo.get_author_by_user_id(int(author_user_id))
        if author is None:
            raise NotFoundError("Author not found")
        if not bool(getattr(author, "paid_subscriptions_enabled", False)):
            raise ValidationError(
                {
                    "subscription": [
                        "This author has not turned on paid subscriptions yet."
                    ]
                }
            )

        reader = await User.where("id", int(reader_user_id)).first()
        if reader is None or not str(getattr(reader, "email", "") or "").strip():
            raise ValidationError(
                {"email": ["A verified email address is required to subscribe."]}
            )

        author_id = int(author.id)
        existing = await self.repo.get_subscription_by_author_and_user(
            author_id, int(reader_user_id)
        )
        if existing is not None and (
            str(getattr(existing, "tier", "")) == "paid"
            and str(getattr(existing, "status", "")) == "active"
            and is_subscription_currently_entitled(existing, required_tier="paid")
        ):
            raise ValidationError(
                {
                    "subscription": [
                        "You already have an active monthly paid subscription to this author."
                    ]
                }
            )

        try:
            settings, plan_code = await self._ensure_active_paystack_plan()
        except PaystackGatewayError as exc:
            raise ValidationError({"paystack": [exc.message]}) from exc

        monthly_price_minor = int(settings.monthly_price_minor)
        currency = str(settings.currency).upper()
        split = calculate_commission_split(
            monthly_price_minor,
            settings.platform_commission_percent,
        )

        if existing is None:
            existing = await AuthorSubscription.create(
                {
                    "author_id": author_id,
                    "user_id": int(reader_user_id),
                    "tier": "free",
                    "status": "pending",
                    "price_minor": monthly_price_minor,
                    "currency": currency,
                    "platform_commission_percent": split.platform_commission_percent,
                    "author_commission_percent": split.author_commission_percent,
                    "paystack_plan_code": plan_code,
                }
            )

        reference = f"swpy_sub_{uuid4().hex}"
        safe_return_to = _sanitize_relative_path(return_to)
        callback_url = f"{_frontend_base_url()}/blog/subscribe/callback"
        if safe_return_to:
            callback_url = f"{callback_url}?returnTo={quote(safe_return_to, safe='/?=&')}"

        metadata = {
            "author_id": author_id,
            "author_user_id": int(author.user_id),
            "subscriber_user_id": int(reader_user_id),
            "subscription_id": int(existing.id),
            "plan_code": plan_code,
            "return_to": safe_return_to,
        }

        await SubscriptionTransaction.create(
            {
                "subscription_id": int(existing.id),
                "author_id": author_id,
                "user_id": int(reader_user_id),
                "paystack_reference": reference,
                "paystack_plan_code": plan_code,
                "currency": currency,
                "gross_amount_minor": split.gross_amount_minor,
                "platform_fee_minor": split.platform_fee_minor,
                "author_net_minor": split.author_net_minor,
                "platform_commission_percent": split.platform_commission_percent,
                "author_commission_percent": split.author_commission_percent,
                "status": "pending",
                "metadata_json": json.dumps(metadata),
            }
        )

        try:
            init_data = await self.paystack.initialize_transaction(
                email=str(reader.email).strip(),
                amount_minor=monthly_price_minor,
                currency=currency,
                reference=reference,
                plan_code=plan_code,
                callback_url=callback_url,
                metadata=metadata,
            )
        except PaystackGatewayError as exc:
            raise ValidationError({"paystack": [exc.message]}) from exc

        return {
            "authorization_url": init_data.get("authorization_url"),
            "access_code": init_data.get("access_code"),
            "reference": init_data.get("reference") or reference,
            "monthly_price_minor": monthly_price_minor,
            "currency": currency,
            "platform_commission_percent": float(split.platform_commission_percent),
            "author_commission_percent": float(split.author_commission_percent),
        }

    async def _apply_successful_charge(
        self, tx_data: dict[str, Any]
    ) -> tuple[AuthorSubscription, SubscriptionTransaction]:
        reference = str(tx_data.get("reference") or "").strip()
        if not reference:
            raise ValidationError({"reference": ["Missing transaction reference."]})

        existing_tx = await self.repo.get_transaction_by_reference(reference)
        raw_meta = tx_data.get("metadata")
        metadata: dict[str, Any] = dict(raw_meta) if isinstance(raw_meta, Mapping) else {}
        raw_sub = tx_data.get("subscription")
        subscription_data: dict[str, Any] = (
            dict(raw_sub) if isinstance(raw_sub, Mapping) else {}
        )
        raw_customer = tx_data.get("customer")
        customer_data: dict[str, Any] = (
            dict(raw_customer) if isinstance(raw_customer, Mapping) else {}
        )
        raw_auth = tx_data.get("authorization")
        authorization_data: dict[str, Any] = (
            dict(raw_auth) if isinstance(raw_auth, Mapping) else {}
        )
        plan_data = tx_data.get("plan_object") or tx_data.get("plan")
        plan_code: str | None = None
        if isinstance(plan_data, Mapping):
            plan_code = str(plan_data.get("plan_code") or "").strip() or None
        elif isinstance(plan_data, str) and plan_data.strip():
            plan_code = plan_data.strip()

        sub_code = str(
            subscription_data.get("subscription_code")
            or tx_data.get("subscription_code")
            or ""
        ).strip() or None
        email_token = str(subscription_data.get("email_token") or "").strip() or None
        customer_code = str(customer_data.get("customer_code") or "").strip() or None
        auth_code = (
            str(authorization_data.get("authorization_code") or "").strip() or None
        )

        subscription: AuthorSubscription | None = None
        if existing_tx is not None:
            subscription = await self.repo.get_subscription_by_id(
                int(existing_tx.subscription_id)
            )
        if subscription is None and metadata.get("subscription_id"):
            subscription = await self.repo.get_subscription_by_id(
                int(metadata["subscription_id"])
            )
        if subscription is None and sub_code:
            subscription = await self.repo.get_subscription_by_paystack_code(sub_code)
        if subscription is None and metadata.get("author_id") and metadata.get("subscriber_user_id"):
            subscription = await self.repo.get_subscription_by_author_and_user(
                int(metadata["author_id"]), int(metadata["subscriber_user_id"])
            )
        if subscription is None:
            raise NotFoundError("Matching author subscription not found for payment.")

        settings = await self.repo.get_or_create_settings()
        gross_minor = int(tx_data.get("amount") or getattr(existing_tx, "gross_amount_minor", 0) or 0)
        currency = str(
            tx_data.get("currency")
            or getattr(existing_tx, "currency", None)
            or settings.currency
            or "NGN"
        ).upper()

        if existing_tx is not None and str(existing_tx.status) == "success":
            # Ensure subscription row still reflects active paid state cleanly
            if str(subscription.status) != "active" or str(subscription.tier) != "paid":
                subscription.tier = "paid"
                subscription.status = "active"
                subscription.cancelled_at = None
                await subscription.save()
            return subscription, existing_tx

        if existing_tx is not None:
            expected_minor = int(existing_tx.gross_amount_minor)
            if gross_minor < expected_minor:
                raise ValidationError(
                    {
                        "amount": [
                            "Verified payment amount is less than the subscription price."
                        ]
                    }
                )
            if currency != str(existing_tx.currency).upper():
                raise ValidationError(
                    {"currency": ["Verified payment currency does not match subscription currency."]}
                )

        paid_at = _parse_iso_dt(tx_data.get("paid_at")) or datetime.now(timezone.utc)
        period_start = paid_at
        period_end = _compute_next_period_end(
            paid_at,
            existing_period_end=getattr(subscription, "current_period_end", None),
            paystack_next_payment=subscription_data.get("next_payment_date"),
        )

        platform_pct = (
            existing_tx.platform_commission_percent
            if existing_tx is not None
            else settings.platform_commission_percent
        )
        split = calculate_commission_split(gross_minor, platform_pct)
        paystack_tx_id = str(tx_data.get("id") or "").strip() or None

        async with db.transaction():
            if existing_tx is not None:
                existing_tx.fill(
                    status="success",
                    gross_amount_minor=split.gross_amount_minor,
                    platform_fee_minor=split.platform_fee_minor,
                    author_net_minor=split.author_net_minor,
                    platform_commission_percent=split.platform_commission_percent,
                    author_commission_percent=split.author_commission_percent,
                    paystack_transaction_id=paystack_tx_id,
                    paystack_plan_code=plan_code or existing_tx.paystack_plan_code,
                    paystack_subscription_code=sub_code
                    or existing_tx.paystack_subscription_code,
                    billing_period_start=period_start,
                    billing_period_end=period_end,
                    paid_at=paid_at,
                )
                await existing_tx.save()
                tx_record = existing_tx
            else:
                tx_record = await SubscriptionTransaction.create(
                    {
                        "subscription_id": int(subscription.id),
                        "author_id": int(subscription.author_id),
                        "user_id": int(subscription.user_id),
                        "paystack_reference": reference,
                        "paystack_transaction_id": paystack_tx_id,
                        "paystack_plan_code": plan_code
                        or getattr(subscription, "paystack_plan_code", None),
                        "paystack_subscription_code": sub_code
                        or getattr(subscription, "paystack_subscription_code", None),
                        "currency": currency,
                        "gross_amount_minor": split.gross_amount_minor,
                        "platform_fee_minor": split.platform_fee_minor,
                        "author_net_minor": split.author_net_minor,
                        "platform_commission_percent": split.platform_commission_percent,
                        "author_commission_percent": split.author_commission_percent,
                        "status": "success",
                        "billing_period_start": period_start,
                        "billing_period_end": period_end,
                        "paid_at": paid_at,
                        "metadata_json": json.dumps(dict(metadata)) if metadata else None,
                    }
                )

            sub_updates: dict[str, Any] = {
                "tier": "paid",
                "status": "active",
                "price_minor": split.gross_amount_minor,
                "currency": currency,
                "platform_commission_percent": split.platform_commission_percent,
                "author_commission_percent": split.author_commission_percent,
                "current_period_start": period_start,
                "current_period_end": period_end,
                "cancelled_at": None,
            }
            if getattr(subscription, "started_at", None) is None:
                sub_updates["started_at"] = paid_at
            if customer_code:
                sub_updates["paystack_customer_code"] = customer_code
            if sub_code:
                sub_updates["paystack_subscription_code"] = sub_code
            if email_token:
                sub_updates["paystack_email_token"] = email_token
            if plan_code:
                sub_updates["paystack_plan_code"] = plan_code
            if auth_code:
                sub_updates["paystack_authorization_code"] = auth_code

            subscription.fill(**sub_updates)
            await subscription.save()

        await self.repo.ensure_legacy_follower_link(
            int(subscription.author_id), int(subscription.user_id)
        )
        refreshed = await self.repo.get_subscription_by_id(int(subscription.id)) or subscription
        return refreshed, tx_record

    async def verify_paid_transaction(
        self, reference: str, *, expected_user_id: int | None = None
    ) -> dict[str, Any]:
        clean_ref = reference.strip()
        if not clean_ref:
            raise ValidationError({"reference": ["Payment reference is required."]})

        existing_tx = await self.repo.get_transaction_by_reference(clean_ref)
        if (
            existing_tx is not None
            and expected_user_id is not None
            and int(existing_tx.user_id) != int(expected_user_id)
        ):
            raise NotFoundError("Subscription transaction not found")

        try:
            tx_data = await self.paystack.verify_transaction(clean_ref)
        except PaystackGatewayError as exc:
            raise ValidationError({"paystack": [exc.message]}) from exc

        if str(tx_data.get("status") or "").lower() != "success":
            raise ValidationError(
                {
                    "status": [
                        f"Transaction is not completed (status: {tx_data.get('status')})."
                    ]
                }
            )

        raw_verify_meta = tx_data.get("metadata")
        verify_meta: dict[str, Any] = (
            dict(raw_verify_meta) if isinstance(raw_verify_meta, Mapping) else {}
        )
        if (
            expected_user_id is not None
            and verify_meta.get("subscriber_user_id") is not None
            and int(verify_meta["subscriber_user_id"]) != int(expected_user_id)
        ):
            raise NotFoundError("Subscription transaction not found")

        subscription, tx_record = await self._apply_successful_charge(tx_data)
        return {
            "verified": True,
            "subscription": serialize_subscription(subscription),
            "transaction": serialize_transaction(tx_record),
            "settings": serialize_settings(await self.repo.get_or_create_settings()),
        }

    async def process_webhook(
        self, raw_body: bytes, signature: str | None
    ) -> tuple[bool, dict[str, Any]]:
        if not self.paystack.verify_webhook_signature(raw_body, signature):
            return False, {"error": "Invalid Paystack webhook signature"}

        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValidationError({"payload": ["Invalid webhook JSON payload."]}) from exc

        if not isinstance(payload, dict):
            raise ValidationError({"payload": ["Invalid webhook payload structure."]})

        event_type = str(payload.get("event") or "").strip()
        data = payload.get("data")
        event_data = data if isinstance(data, dict) else {}

        raw_sub_obj = event_data.get("subscription")
        sub_obj: dict[str, Any] = (
            dict(raw_sub_obj) if isinstance(raw_sub_obj, Mapping) else {}
        )
        nested_sub_code = str(sub_obj.get("subscription_code") or "").strip()
        event_identifier = (
            str(event_data.get("reference") or "").strip()
            or str(event_data.get("subscription_code") or "").strip()
            or str(event_data.get("invoice_code") or "").strip()
            or nested_sub_code
            or str(event_data.get("id") or "").strip()
            or uuid4().hex
        )
        event_key = f"{event_type}:{event_identifier}"

        is_new = await self.repo.record_webhook_event_if_new(
            event_key, event_type, raw_body.decode("utf-8", errors="replace")
        )
        if not is_new:
            return True, {"handled": True, "duplicate": True, "event": event_type}

        if event_type == "charge.success":
            ref = str(event_data.get("reference") or "").strip()
            if ref:
                await self.verify_paid_transaction(ref)
        elif event_type == "subscription.create":
            await self._handle_subscription_created_webhook(event_data)
        elif event_type in {"subscription.not_renew", "subscription.disable"}:
            await self._handle_subscription_cancelled_webhook(event_data)
        elif event_type == "invoice.payment_failed":
            await self._handle_invoice_failed_webhook(event_data)

        return True, {"handled": True, "duplicate": False, "event": event_type}

    async def _handle_subscription_created_webhook(
        self, event_data: dict[str, Any]
    ) -> None:
        sub_code = str(event_data.get("subscription_code") or "").strip()
        if not sub_code:
            return
        email_token = str(event_data.get("email_token") or "").strip() or None
        raw_customer_obj = event_data.get("customer")
        customer_obj: dict[str, Any] = (
            dict(raw_customer_obj) if isinstance(raw_customer_obj, Mapping) else {}
        )
        customer_code = str(customer_obj.get("customer_code") or "").strip() or None
        next_payment = _parse_iso_dt(event_data.get("next_payment_date"))

        subscription = await self.repo.get_subscription_by_paystack_code(sub_code)
        if subscription is None and customer_code:
            subscription = await (
                AuthorSubscription.where("paystack_customer_code", customer_code)
                .order_by("updated_at", "DESC")
                .first()
            )
        if subscription is None and customer_obj.get("email"):
            user = await User.where("email", str(customer_obj["email"])).first()
            if user is not None:
                subscription = await (
                    AuthorSubscription.where("user_id", int(user.id))
                    .where("tier", "paid")
                    .order_by("updated_at", "DESC")
                    .first()
                )
        if subscription is None:
            return

        updates: dict[str, Any] = {"paystack_subscription_code": sub_code}
        if email_token:
            updates["paystack_email_token"] = email_token
        if customer_code:
            updates["paystack_customer_code"] = customer_code
        if next_payment is not None:
            updates["current_period_end"] = next_payment
        subscription.fill(**updates)
        await subscription.save()

    async def _handle_subscription_cancelled_webhook(
        self, event_data: dict[str, Any]
    ) -> None:
        sub_code = str(event_data.get("subscription_code") or "").strip()
        if not sub_code:
            return
        subscription = await self.repo.get_subscription_by_paystack_code(sub_code)
        if subscription is None:
            return
        subscription.status = "cancelled"
        if getattr(subscription, "cancelled_at", None) is None:
            subscription.cancelled_at = datetime.now(timezone.utc)
        await subscription.save()

    async def _handle_invoice_failed_webhook(
        self, event_data: dict[str, Any]
    ) -> None:
        raw_sub_obj = event_data.get("subscription")
        sub_obj: dict[str, Any] = (
            dict(raw_sub_obj) if isinstance(raw_sub_obj, Mapping) else {}
        )
        sub_code = str(
            sub_obj.get("subscription_code")
            or event_data.get("subscription_code")
            or ""
        ).strip()
        if not sub_code:
            return
        subscription = await self.repo.get_subscription_by_paystack_code(sub_code)
        if subscription is None:
            return
        subscription.status = "past_due"
        await subscription.save()

    async def list_my_subscriptions(
        self, reader_user_id: int
    ) -> list[dict[str, Any]]:
        subs = await self.repo.list_reader_subscriptions(int(reader_user_id))
        return [serialize_subscription(sub) for sub in subs]

    async def cancel_subscription(
        self, subscription_id: int, reader_user_id: int
    ) -> dict[str, Any]:
        subscription = await AuthorSubscription.where("id", int(subscription_id)).first()
        if subscription is None or int(subscription.user_id) != int(reader_user_id):
            raise NotFoundError("Subscription not found")

        now = datetime.now(timezone.utc)
        if str(getattr(subscription, "tier", "free")) == "paid":
            sub_code = str(
                getattr(subscription, "paystack_subscription_code", "") or ""
            ).strip()
            email_token = str(
                getattr(subscription, "paystack_email_token", "") or ""
            ).strip()

            if sub_code and not email_token and self.paystack.is_configured:
                try:
                    fetched = await self.paystack.fetch_subscription(sub_code)
                    email_token = str(fetched.get("email_token") or "").strip()
                except PaystackGatewayError as exc:
                    Log.warning(
                        "Unable to fetch Paystack email_token before disable",
                        subscription_id=subscription_id,
                        detail=exc.message,
                    )

            if sub_code and email_token and self.paystack.is_configured:
                try:
                    await self.paystack.disable_subscription(
                        code=sub_code, token=email_token
                    )
                except PaystackGatewayError as exc:
                    raise ValidationError({"paystack": [exc.message]}) from exc
        else:
            await self.repo.remove_legacy_follower_link(
                int(subscription.author_id), int(reader_user_id)
            )

        subscription.status = "cancelled"
        subscription.cancelled_at = now
        await subscription.save()
        refreshed = await self.repo.get_subscription_by_id(int(subscription.id)) or subscription
        return serialize_subscription(refreshed)
