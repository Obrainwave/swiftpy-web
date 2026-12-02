from __future__ import annotations

from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import success
from app.services.blog_service import BlogService


class BlogController:
    async def categories(self, service: BlogService) -> Response:
        return success("Blog categories fetched successfully", await service.get_categories())

    async def posts(self, request: Request, service: BlogService) -> Response:
        return success(
            "Blog posts fetched successfully",
            await service.get_posts(
                request.query_params.get("search", ""),
                request.query_params.get("category", ""),
            ),
        )

    async def post(self, slug: str, service: BlogService) -> Response:
        return success("Blog post fetched successfully", await service.get_post(slug))
