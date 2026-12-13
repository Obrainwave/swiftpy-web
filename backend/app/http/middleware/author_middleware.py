from __future__ import annotations

from swiftpy.auth import auth
from swiftpy.http.middleware import Handler, Middleware
from swiftpy.http.request import Request
from swiftpy.http.response import Response, json_response

from app.models.author import Author


class AuthorMiddleware(Middleware):
    """Restrict access to authenticated users who have a linked Author profile."""

    async def handle(self, request: Request, next_handler: Handler) -> Response:
        if not auth().check():
            return json_response(
                {"status": False, "message": "Unauthenticated."},
                status_code=401,
            )

        user = auth().user()
        author = await Author.where("user_id", user.id).first()
        if author is None:
            return json_response(
                {"status": False, "message": "Forbidden. Author access required."},
                status_code=403,
            )

        request.state["author"] = author
        return await next_handler(request)
