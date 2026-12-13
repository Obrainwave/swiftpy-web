from __future__ import annotations

from swiftpy.auth import auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_pagination_params, success
from app.http.requests.admin.monetization_request import (
    SubscriptionSettingsUpdateRequest,
)
from app.services.admin.monetization_service import AdminMonetizationService


class MonetizationController:
    """Admin endpoints for subscription pricing, commission splits, and revenue ledgers."""

    async def settings(self, service: AdminMonetizationService) -> Response:
        data = await service.get_settings()
        return success("Monetization settings fetched successfully", data)

    async def update_settings(
        self,
        form: SubscriptionSettingsUpdateRequest,
        service: AdminMonetizationService,
    ) -> Response:
        data = await service.update_settings(int(auth().user().id), form.validated())
        return success("Monetization settings updated successfully", data)

    async def summary(self, service: AdminMonetizationService) -> Response:
        data = await service.get_summary()
        return success("Monetization summary fetched successfully", data)

    async def subscriptions(
        self, request: Request, service: AdminMonetizationService
    ) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        tier = request.query_params.get("tier", "all")
        status = request.query_params.get("status", "all")
        data = await service.paginate_subscriptions(
            tier=tier, status=status, page=page, per_page=per_page
        )
        return success("Subscriptions fetched successfully", data)

    async def transactions(
        self, request: Request, service: AdminMonetizationService
    ) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        status = request.query_params.get("status", "all")
        data = await service.paginate_transactions(
            status=status, page=page, per_page=per_page
        )
        return success("Subscription transactions fetched successfully", data)
