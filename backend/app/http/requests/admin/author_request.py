from __future__ import annotations

from typing import Any

from swiftpy.validation.form_request import FormRequest

from app.http.requests.admin.blog_request import _without_multipart_uploads
from app.services.admin.image_uploads import image_dimension_rules


def _profile_rules() -> dict[str, str]:
    return {
        "name": "required|str|max:255",
        "display_name": "required|str|max:255",
        "specialty": "required|str|max:255",
        "bio": "required|str",
        "is_verified": "nullable|bool",
        "display_picture": "nullable|str|max:255",
        **image_dimension_rules("display_picture"),
        "github_url": "nullable|url|max:255",
        "linkedin_url": "nullable|url|max:255",
        "twitter_url": "nullable|url|max:255",
        "website_url": "nullable|url|max:255",
        "youtube_url": "nullable|url|max:255",
        "facebook_url": "nullable|url|max:255",
    }


class AuthorCreateRequest(FormRequest):
    """Validate a new author and the user account created for them."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "email": "required|bail|email|max:255|unique:users,email",
                "username": "nullable|bail|str|max:255|unique:users,username",
                "password": "nullable|str|min:8|max:255",
                **_profile_rules(),
            },
            "display_picture",
        )


class AuthorUpdateRequest(FormRequest):
    """Validate an author update."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(self, _profile_rules(), "display_picture")
