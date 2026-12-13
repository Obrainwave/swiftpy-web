from __future__ import annotations

from typing import Any

from swiftpy.validation.form_request import FormRequest


class SubscriptionSettingsUpdateRequest(FormRequest):
    """Validate platform monthly subscription pricing and commission split."""

    def rules(self) -> dict[str, Any]:
        return {
            "monthly_price_minor": "required|int|min:100|max:1000000000",
            "currency": "required|str|in:NGN,USD,GHS,KES,ZAR",
            "platform_commission_percent": "required|numeric|min:0|max:100",
            "is_paid_subscriptions_active": "required|bool",
            "sync_paystack_plan": "nullable|bool",
        }
