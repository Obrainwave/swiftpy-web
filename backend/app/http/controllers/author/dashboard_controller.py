from __future__ import annotations

from swiftpy.auth import auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_pagination_params, success
from app.services.author.author_dashboard_service import AuthorDashboardService
from app.services.author.author_monetization_service import AuthorMonetizationService
from app.services.blog_schedule_service import BlogScheduleService


class DashboardController:
    """Author Studio endpoints for dashboard KPIs, analytics, followers, and notifications."""

    async def dashboard(
        self, request: Request, service: AuthorDashboardService
    ) -> Response:
        await BlogScheduleService().sync_due_posts()
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=10
        )
        search = request.query_params.get("search", "")
        status = request.query_params.get("status", "all")
        sort = request.query_params.get("sort", "newest")
        data = await service.get_dashboard_overview(
            int(auth().user().id),
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            sort=sort,
        )
        return success("Author dashboard fetched successfully", data)

    async def analytics(
        self, request: Request, service: AuthorDashboardService
    ) -> Response:
        await BlogScheduleService().sync_due_posts()
        raw_days = request.query_params.get("days", "30")
        try:
            days = max(7, min(int(raw_days), 90))
        except ValueError:
            days = 30
        data = await service.get_analytics(int(auth().user().id), days=days)
        return success("Author analytics fetched successfully", data)

    async def followers(
        self, request: Request, service: AuthorDashboardService
    ) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        data = await service.get_followers(
            int(auth().user().id), page=page, per_page=per_page
        )
        return success("Author followers fetched successfully", data)

    async def notifications(
        self, request: Request, service: AuthorDashboardService
    ) -> Response:
        raw_limit = request.query_params.get("limit", "10")
        try:
            limit = max(1, min(int(raw_limit), 30))
        except ValueError:
            limit = 10
        data = await service.get_notifications(
            int(auth().user().id), limit=limit
        )
        return success("Author notifications fetched successfully", data)

    async def subscribers(
        self, request: Request, service: AuthorMonetizationService
    ) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        tier = request.query_params.get("tier", "all")
        status = request.query_params.get("status", "all")
        data = await service.get_subscribers(
            int(auth().user().id),
            tier=tier,
            status=status,
            page=page,
            per_page=per_page,
        )
        return success("Author subscribers fetched successfully", data)

    async def earnings(
        self, request: Request, service: AuthorMonetizationService
    ) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        data = await service.get_earnings(
            int(auth().user().id), page=page, per_page=per_page
        )
        return success("Author earnings fetched successfully", data)

    async def enable_paid(self, service: AuthorMonetizationService) -> Response:
        data = await service.enable_paid_subscriptions(int(auth().user().id))
        return success("Paid subscriptions enabled for your profile", data)
