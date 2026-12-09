from __future__ import annotations

from swiftpy.auth import auth
from swiftpy import Log
from swiftpy.auth.auth_manager import AuthManager
from swiftpy.core.container import get_container
from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_pagination_params, success
from app.jobs.record_blog_post_view_job import RecordBlogPostViewJob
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

    async def posts(self, request: Request, service: BlogService) -> Response:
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

    async def post(self, slug: str, request: Request, service: BlogService) -> Response:
        post = await service.get_post(slug)
        await self._record_view(post.id, request)
        return success("Blog post fetched successfully", post)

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

