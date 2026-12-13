from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from swiftpy import NotFoundError, ValidationError

from app.repositories.monetization_repository import (
    MonetizationRepository,
    serialize_settings,
    serialize_subscription,
    serialize_transaction,
)


class AuthorMonetizationService:
    """Author Studio endpoints for managing subscribers, paid tier activation, and net earnings."""

    def __init__(self) -> None:
        self.repo = MonetizationRepository()

    async def get_subscribers(
        self,
        user_id: int,
        *,
        tier: str = "all",
        status: str = "all",
        page: int = 1,
        per_page: int = 20,
    ) -> dict[str, Any]:
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")

        author_id = int(author.id)
        paginator = await self.repo.paginate_author_subscribers(
            author_id, tier=tier, status=status, page=page, per_page=per_page
        )
        items_payload = paginator.to_dict()
        raw_items = items_payload.get("data")
        if isinstance(raw_items, list):
            items_payload["data"] = [serialize_subscription(item) for item in raw_items]

        summary = await self.repo.get_author_earnings_summary(author_id)
        settings = serialize_settings(await self.repo.get_or_create_settings())

        return {
            "author": {
                "id": author_id,
                "user_id": int(author.user_id),
                "free_subscriptions_enabled": bool(
                    getattr(author, "free_subscriptions_enabled", True)
                ),
                "paid_subscriptions_enabled": bool(
                    getattr(author, "paid_subscriptions_enabled", False)
                ),
                "paid_enabled_at": getattr(author, "paid_enabled_at", None),
            },
            "settings": settings,
            "summary": summary,
            "subscribers": items_payload,
        }

    async def get_earnings(
        self,
        user_id: int,
        *,
        page: int = 1,
        per_page: int = 20,
    ) -> dict[str, Any]:
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")

        author_id = int(author.id)
        summary = await self.repo.get_author_earnings_summary(author_id)
        settings = serialize_settings(await self.repo.get_or_create_settings())
        paginator = await self.repo.paginate_author_transactions(
            author_id, page=page, per_page=per_page
        )
        tx_payload = paginator.to_dict()
        raw_tx = tx_payload.get("data")
        if isinstance(raw_tx, list):
            tx_payload["data"] = [serialize_transaction(item) for item in raw_tx]

        return {
            "author": {
                "id": author_id,
                "user_id": int(author.user_id),
                "free_subscriptions_enabled": bool(
                    getattr(author, "free_subscriptions_enabled", True)
                ),
                "paid_subscriptions_enabled": bool(
                    getattr(author, "paid_subscriptions_enabled", False)
                ),
                "paid_enabled_at": getattr(author, "paid_enabled_at", None),
            },
            "settings": settings,
            "summary": summary,
            "transactions": tx_payload,
        }

    async def enable_paid_subscriptions(self, user_id: int) -> dict[str, Any]:
        author = await self.repo.get_author_by_user_id(user_id)
        if author is None:
            raise NotFoundError("Author profile not found")

        settings = await self.repo.get_or_create_settings()
        if not bool(getattr(settings, "is_paid_subscriptions_active", False)):
            raise ValidationError(
                {
                    "paid_subscriptions_enabled": [
                        "Paid subscriptions are currently disabled by the platform administrator."
                    ]
                }
            )

        if not bool(getattr(author, "paid_subscriptions_enabled", False)):
            author.paid_subscriptions_enabled = True
            if getattr(author, "paid_enabled_at", None) is None:
                author.paid_enabled_at = datetime.now(timezone.utc)
            await author.save()

        return {
            "author": author.to_dict(),
            "settings": serialize_settings(settings),
        }
