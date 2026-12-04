from __future__ import annotations

from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import success
from app.http.requests.admin.author_request import (
    AuthorCreateRequest,
    AuthorUpdateRequest,
)
from app.services.admin.author_service import AuthorService


class AuthorController:
    """Admin endpoints for authors."""

    async def authors(self, service: AuthorService) -> Response:
        authors = await service.get_authors()
        return success("Authors fetched successfully", authors)

    async def get_author(self, author_id: int, service: AuthorService) -> Response:
        author = await service.get_author(author_id)
        return success("Author fetched successfully", author)

    async def create_author(
        self, request: Request, form: AuthorCreateRequest, service: AuthorService
    ) -> Response:
        author = await service.create_author(
            form.validated(), display_picture=await request.file("display_picture")
        )
        return success("Author created successfully", author)

    async def update_author(
        self,
        author_id: int,
        request: Request,
        form: AuthorUpdateRequest,
        service: AuthorService,
    ) -> Response:
        author = await service.update_author(
            author_id,
            form.validated(),
            display_picture=await request.file("display_picture"),
        )
        return success("Author updated successfully", author)

    async def delete_author(self, author_id: int, service: AuthorService) -> Response:
        result = await service.delete_author(author_id)
        return success("Author deleted successfully", result)
