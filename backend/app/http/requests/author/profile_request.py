from __future__ import annotations

from typing import Any

from swiftpy.validation.form_request import FormRequest

from app.http.requests.admin.blog_request import _without_multipart_uploads
from app.services.admin.image_uploads import image_dimension_rules


class AuthorSelfProfileUpdateRequest(FormRequest):
    """Validate self-service updates to an author's public profile."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "name": "required|str|max:255",
                "display_name": "required|str|max:255",
                "specialty": "required|str|max:255",
                "bio": "required|str",
                "display_picture": "nullable|str|max:255",
                **image_dimension_rules("display_picture"),
                "github_url": "nullable|url|max:255",
                "linkedin_url": "nullable|url|max:255",
                "twitter_url": "nullable|url|max:255",
                "website_url": "nullable|url|max:255",
                "youtube_url": "nullable|url|max:255",
                "facebook_url": "nullable|url|max:255",
            },
            "display_picture",
        )


class AuthorSettingsUpdateRequest(FormRequest):
    """Validate notification and studio preference updates."""

    def rules(self) -> dict[str, Any]:
        return {
            "notify_comments": "required|bool",
            "notify_followers": "required|bool",
        }
