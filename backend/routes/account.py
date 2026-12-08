from __future__ import annotations

from swiftpy.auth import JWTGuard, auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response
from swiftpy.http.router import Router
from app.helpers.helpers import success
from app.http.controllers.ai_assistant_controller import AiAssistantController

router = Router(prefix="/v1/account", middleware=[JWTGuard])
ai_assistant = AiAssistantController()


@router.post("/logout")
async def logout(request: Request) -> Response:
    # Revokes all active access & refresh tokens issued before now for the current user
    await auth().logout_all()
    return success("Successfully logged out", None)


@router.get("/profile")
async def profile() -> Response:
    user = auth().user()

    return success("Profile fetched successfully", user)


router.post(
    "/ai/conversations",
    ai_assistant.create,
    max_body_size=4096,
    max_content_length=4096,
)
router.get("/ai/conversations/{conversation_id}", ai_assistant.show)
router.post(
    "/ai/conversations/{conversation_id}/messages",
    ai_assistant.message,
    max_body_size=20 * 1024,
    max_content_length=20 * 1024,
)
router.delete("/ai/conversations/{conversation_id}", ai_assistant.delete)
