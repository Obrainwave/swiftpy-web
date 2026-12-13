from __future__ import annotations

from swiftpy.auth import auth
from swiftpy.http.request import Request
from swiftpy.http.response import Response, json_response

from app.helpers.helpers import success
from app.http.requests.subscription_request import (
    BlogCommentSubmitRequest,
    InitializePaidSubscriptionRequest,
)
from app.services.blog_service import BlogService
from app.services.subscription_service import SubscriptionService


class SubscriptionController:
    """Reader subscriptions, Paystack checkout/webhooks, and reader post comments."""

    async def subscribe_free(
        self, author_user_id: int, service: SubscriptionService
    ) -> Response:
        data = await service.subscribe_free(author_user_id, int(auth().user().id))
        return success("Subscribed to author successfully", data)

    async def initialize_paid(
        self,
        author_user_id: int,
        form: InitializePaidSubscriptionRequest,
        service: SubscriptionService,
    ) -> Response:
        validated = form.validated()
        data = await service.initialize_paid_subscription(
            author_user_id,
            int(auth().user().id),
            return_to=validated.get("return_to"),
        )
        return success("Paystack checkout initialized successfully", data)

    async def verify(
        self, request: Request, service: SubscriptionService
    ) -> Response:
        reference = request.query_params.get("reference", "")
        data = await service.verify_paid_transaction(
            reference, expected_user_id=int(auth().user().id)
        )
        return success("Subscription payment verified successfully", data)

    async def my_subscriptions(self, service: SubscriptionService) -> Response:
        data = await service.list_my_subscriptions(int(auth().user().id))
        return success("Reader subscriptions fetched successfully", data)

    async def cancel(
        self, subscription_id: int, service: SubscriptionService
    ) -> Response:
        data = await service.cancel_subscription(
            subscription_id, int(auth().user().id)
        )
        return success("Subscription cancelled successfully", data)

    async def create_comment(
        self,
        slug: str,
        form: BlogCommentSubmitRequest,
        service: BlogService,
    ) -> Response:
        validated = form.validated()
        comment = await service.add_comment(
            slug,
            user_id=int(auth().user().id),
            comment_text=str(validated["comment"]),
        )
        return success("Comment posted successfully", comment)

    async def paystack_webhook(
        self, request: Request, service: SubscriptionService
    ) -> Response:
        raw_body = await request.body()
        signature = request.headers.get("x-paystack-signature")
        valid_sig, payload = await service.process_webhook(raw_body, signature)
        if not valid_sig:
            return json_response(payload, status_code=401)
        return success("Webhook processed", payload)
