from __future__ import annotations

from swiftpy.helpers.helper import env

CONFIG = {
    "secret_key": env("PAYSTACK_SECRET_KEY", ""),
    "public_key": env("PAYSTACK_PUBLIC_KEY", ""),
    "webhook_secret": env("PAYSTACK_WEBHOOK_SECRET", ""),
    "base_url": env("PAYSTACK_BASE_URL", "https://api.paystack.co"),
    "frontend_url": env("FRONTEND_URL", "http://localhost:3333"),
}
