from __future__ import annotations

from typing import Any

from swiftpy.validation.form_request import FormRequest


class InitializePaidSubscriptionRequest(FormRequest):
    """Validate initializing a monthly Paystack checkout for an author subscription."""

    def rules(self) -> dict[str, Any]:
        return {
            "return_to": "nullable|str|max:255",
        }


class BlogCommentSubmitRequest(FormRequest):
    """Validate a comment submitted by an authenticated reader on a blog post."""

    def rules(self) -> dict[str, Any]:
        return {
            "comment": "required|str|min:2|max:2000",
        }
