from __future__ import annotations

import hashlib
import hmac
from typing import Any

import httpx
from swiftpy.core.config import Config
from swiftpy.core.container import get_container
from swiftpy.helpers.helper import env


class PaystackGatewayError(RuntimeError):
    """Raised when Paystack configuration is missing or the gateway returns an error."""

    def __init__(self, message: str, *, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _read_paystack_config(key: str, env_key: str, default: str = "") -> str:
    try:
        container = get_container()
        if container.has(Config):
            cfg = container.resolve(Config)
            value = cfg.get(f"paystack.{key}")
            if isinstance(value, str) and value.strip():
                return value.strip()
    except Exception:
        pass
    raw_env = env(env_key, default)
    return str(raw_env or default).strip()


class PaystackClient:
    """Async Paystack REST client and HMAC-SHA512 webhook verifier."""

    def __init__(
        self,
        *,
        secret_key: str | None = None,
        public_key: str | None = None,
        webhook_secret: str | None = None,
        base_url: str | None = None,
        timeout: float = 20.0,
    ) -> None:
        self.secret_key = (
            secret_key
            if secret_key is not None
            else _read_paystack_config("secret_key", "PAYSTACK_SECRET_KEY", "")
        )
        self.public_key = (
            public_key
            if public_key is not None
            else _read_paystack_config("public_key", "PAYSTACK_PUBLIC_KEY", "")
        )
        self.webhook_secret = (
            webhook_secret
            if webhook_secret is not None
            else (
                _read_paystack_config("webhook_secret", "PAYSTACK_WEBHOOK_SECRET", "")
                or self.secret_key
            )
        )
        self.base_url = (
            base_url
            if base_url is not None
            else _read_paystack_config("base_url", "PAYSTACK_BASE_URL", "https://api.paystack.co")
        ).rstrip("/")
        self.timeout = timeout

    @property
    def is_configured(self) -> bool:
        return bool(self.secret_key)

    def verify_webhook_signature(
        self, raw_body: bytes, signature: str | None
    ) -> bool:
        """Verify X-Paystack-Signature using HMAC-SHA512 over raw request bytes."""
        secret = self.webhook_secret or self.secret_key
        if not secret or not signature:
            return False
        expected = hmac.new(
            secret.encode("utf-8"),
            raw_body,
            hashlib.sha512,
        ).hexdigest()
        return hmac.compare_digest(expected, signature.strip().lower())

    async def _request(
        self,
        method: str,
        path: str,
        *,
        json_body: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        if not self.secret_key:
            raise PaystackGatewayError(
                "Paystack is not configured. Set PAYSTACK_SECRET_KEY in backend environment.",
                status_code=503,
            )

        headers = {
            "Authorization": f"Bearer {self.secret_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        try:
            async with httpx.AsyncClient(
                base_url=self.base_url,
                headers=headers,
                timeout=self.timeout,
            ) as client:
                response = await client.request(method, path, json=json_body)
        except httpx.HTTPError as exc:
            raise PaystackGatewayError(
                f"Unable to reach Paystack gateway: {exc}",
                status_code=502,
            ) from exc

        try:
            payload = response.json()
        except ValueError as exc:
            raise PaystackGatewayError(
                "Invalid JSON response received from Paystack.",
                status_code=502,
            ) from exc

        if not isinstance(payload, dict):
            raise PaystackGatewayError(
                "Unexpected response structure received from Paystack.",
                status_code=502,
            )

        if response.status_code >= 400 or not payload.get("status"):
            detail = str(payload.get("message") or "Paystack request failed.")
            raise PaystackGatewayError(
                detail,
                status_code=422 if 400 <= response.status_code < 500 else 502,
            )

        data = payload.get("data")
        return data if isinstance(data, dict) else {}

    async def create_plan(
        self,
        *,
        name: str,
        amount_minor: int,
        interval: str = "monthly",
        currency: str = "NGN",
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            "/plan",
            json_body={
                "name": name,
                "amount": int(amount_minor),
                "interval": interval,
                "currency": currency.upper(),
            },
        )

    async def initialize_transaction(
        self,
        *,
        email: str,
        amount_minor: int,
        currency: str,
        reference: str,
        plan_code: str,
        callback_url: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            "/transaction/initialize",
            json_body={
                "email": email,
                "amount": int(amount_minor),
                "currency": currency.upper(),
                "reference": reference,
                "plan": plan_code,
                "callback_url": callback_url,
                "metadata": metadata or {},
            },
        )

    async def verify_transaction(self, reference: str) -> dict[str, Any]:
        return await self._request("GET", f"/transaction/verify/{reference}")

    async def fetch_subscription(self, subscription_code: str) -> dict[str, Any]:
        return await self._request("GET", f"/subscription/{subscription_code}")

    async def disable_subscription(
        self, *, code: str, token: str
    ) -> dict[str, Any]:
        return await self._request(
            "POST",
            "/subscription/disable",
            json_body={"code": code, "token": token},
        )
