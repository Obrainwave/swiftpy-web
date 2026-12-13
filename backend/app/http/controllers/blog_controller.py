from __future__ import annotations

from collections.abc import Mapping

from swiftpy import Log
from swiftpy.auth import auth
from swiftpy.auth.jwt_guard import require_jwt
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_pagination_params, success
from app.jobs.record_blog_post_view_job import RecordBlogPostViewJob
from app.services.blog_schedule_service import BlogScheduleService
from app.services.blog_service import BlogService


class BlogController:
    async def categories(self, request: Request, service: BlogService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=50
        )
        return success(
            "Blog categories fetched successfully",
            await service.get_categories(page=page, per_page=per_page),
        )

    async def top_categories(self, request: Request, service: BlogService) -> Response:
        await BlogScheduleService().sync_due_posts()
        raw_limit = request.query_params.get("limit", "5")
        try:
            limit = max(1, min(int(raw_limit), 20))
        except ValueError:
            limit = 5
        return success(
            "Top blog categories fetched successfully",
            await service.get_top_categories(limit=limit),
        )

    async def posts(self, request: Request, service: BlogService) -> Response:
        await BlogScheduleService().sync_due_posts()
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=50
        )
        return success(
            "Blog posts fetched successfully",
            await service.get_posts(
                category=request.query_params.get("category", ""),
                search=request.query_params.get("search", ""),
                page=page,
                per_page=per_page,
            ),
        )

    async def recent_posts(self, request: Request, service: BlogService) -> Response:
        await BlogScheduleService().sync_due_posts()
        raw_limit = request.query_params.get("limit", "10")
        try:
            limit = max(1, min(int(raw_limit), 20))
        except ValueError:
            limit = 10
        return success(
            "Recent blog posts fetched successfully",
            await service.get_recent_posts(limit=limit),
        )

    async def post(self, slug: str, request: Request, service: BlogService) -> Response:
        await BlogScheduleService().sync_due_posts()
        user_id, is_admin = await self._resolve_optional_viewer(request)
        visitor_token = request.headers.get("x-session-id") or request.ip()
        post = await service.get_post(
            slug,
            user_id=user_id,
            is_admin=is_admin,
            visitor_token=visitor_token,
        )
        post_id = post["id"] if isinstance(post, Mapping) else post.id
        await self._record_view(post_id, request)
        return success("Blog post fetched successfully", post)

    async def toggle_like(
        self, slug: str, request: Request, service: BlogService
    ) -> Response:
        user_id, _ = await self._resolve_optional_viewer(request)
        visitor_token = request.headers.get("x-session-id") or request.ip()
        return success(
            "Post like updated successfully",
            await service.toggle_like(
                slug, user_id=user_id, visitor_token=visitor_token
            ),
        )

    @staticmethod
    async def _resolve_optional_viewer(request: Request) -> tuple[int | None, bool]:
        if request.headers.get("authorization"):
            try:
                await require_jwt(request)
            except Exception:
                pass
        try:
            if auth().check():
                user = auth().user()
                return int(user.id), bool(getattr(user, "is_admin", False))
        except Exception:
            pass
        return None, False

    async def toggle_bookmark(
        self, slug: str, request: Request, service: BlogService
    ) -> Response:
        user_id = int(auth().user().id)
        return success(
            "Post bookmark updated successfully",
            await service.toggle_bookmark(slug, user_id=user_id),
        )

    async def toggle_follow_author(
        self, author_user_id: int, request: Request, service: BlogService
    ) -> Response:
        user_id = int(auth().user().id)
        return success(
            "Author follow status updated successfully",
            await service.toggle_follow_author(
                author_user_id, follower_user_id=user_id
            ),
        )

    async def _record_view(self, post_id: int, request: Request) -> None:
        # Recording a view must never fail the page request.
        try:
            await RecordBlogPostViewJob(
                blog_post_id=post_id,
                user_id=auth().user().id if auth().check() else None,
                ip_address=request.ip(),
                user_agent=request.headers.get("user-agent"),
                session_id=request.headers.get("x-session-id"),
                referrer=request.headers.get("referer"),
            ).dispatch()
        except Exception:
            Log.exception("Failed to queue blog post view", post_id=post_id)

