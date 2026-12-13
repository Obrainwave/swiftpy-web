from __future__ import annotations

from swiftpy.auth import JWTGuard, auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response
from swiftpy.http.router import Router
from app.helpers.helpers import serialize_auth_user, success
from app.http.controllers.ai_assistant_controller import AiAssistantController
from app.http.controllers.blog_controller import BlogController
from app.http.controllers.subscription_controller import SubscriptionController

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

    return success("Profile fetched successfully", await serialize_auth_user(user))


router.post("/blog/posts/{slug}/bookmark", BlogController.toggle_bookmark)
router.post("/blog/posts/{slug}/comments", SubscriptionController.create_comment)
router.post("/authors/{author_user_id}/follow", BlogController.toggle_follow_author)
router.post("/authors/{author_user_id}/subscribe/free", SubscriptionController.subscribe_free)
router.post("/authors/{author_user_id}/subscribe/paid/initialize", SubscriptionController.initialize_paid)
router.get("/subscriptions/verify", SubscriptionController.verify)
router.get("/subscriptions", SubscriptionController.my_subscriptions)
router.post("/subscriptions/{subscription_id}/cancel", SubscriptionController.cancel)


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
