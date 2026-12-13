from __future__ import annotations

import re
from typing import Any

from swiftpy.validation.form_request import FormRequest

from app.http.requests.admin.blog_request import (
    BlogTagIdsRule,
    _unique_ci,
    _without_multipart_uploads,
)
from app.services.admin.image_uploads import image_dimension_rules


def _extract_author_post_id(form: FormRequest) -> int | None:
    if form.request is None:
        return None
    match = re.search(r"/posts/(\d+)(?:/update)?/?$", form.request.path)
    return int(match.group(1)) if match else None


class AuthorPostCreateRequest(FormRequest):
    """Validate a new post or minimal draft created by an authenticated author."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "title": "required|bail|str|max:255|unique:blog_posts,title",
                "subtitle": "nullable|str|max:255",
                "slug": "nullable|str|max:255",
                "blog_category_id": "nullable|bail|int|min:1|exists:blog_categories,id",
                "excerpt": "nullable|str|max:255",
                "content": "nullable|str",
                "sort_order": "int|min:0",
                "tag_ids": ["nullable", BlogTagIdsRule(max_tags=5)],
                "canonical_url": "nullable|url|max:255",
                "meta_title": "nullable|str|max:255",
                "meta_description": "nullable|str",
                "thumbnail": "nullable|str|max:255",
                "image": "nullable|str|max:255",
                "visibility": "nullable|str|in:everyone,subscribers,paid_subscribers",
                "comment_policy": "nullable|str|in:everyone,subscribers,none",
                "status": "nullable|str|in:draft,scheduled,published,archived",
                "scheduled_at": "nullable|str|max:64",
                **image_dimension_rules("thumbnail", "image"),
            },
            "thumbnail",
            "image",
        )


class AuthorPostUpdateRequest(FormRequest):
    """Validate an update to an author-owned post or autosaved draft."""

    def rules(self) -> dict[str, Any]:
        post_id = _extract_author_post_id(self)
        return _without_multipart_uploads(
            self,
            {
                "title": [
                    "required",
                    "bail",
                    "str",
                    "max:255",
                    _unique_ci("blog_posts", "title", post_id),
                ],
                "subtitle": "nullable|str|max:255",
                "slug": [
                    "nullable",
                    "str",
                    "max:255",
                    _unique_ci("blog_posts", "slug", post_id),
                ],
                "blog_category_id": "nullable|bail|int|min:1|exists:blog_categories,id",
                "excerpt": "nullable|str|max:255",
                "content": "nullable|str",
                "sort_order": "int|min:0",
                "tag_ids": ["nullable", BlogTagIdsRule(max_tags=5)],
                "canonical_url": "nullable|url|max:255",
                "meta_title": "nullable|str|max:255",
                "meta_description": "nullable|str",
                "thumbnail": "nullable|str|max:255",
                "image": "nullable|str|max:255",
                "visibility": "nullable|str|in:everyone,subscribers,paid_subscribers",
                "comment_policy": "nullable|str|in:everyone,subscribers,none",
                "status": "nullable|str|in:draft,scheduled,published,archived",
                "scheduled_at": "nullable|str|max:64",
                **image_dimension_rules("thumbnail", "image"),
            },
            "thumbnail",
            "image",
        )


class AuthorPostStatusRequest(FormRequest):
    """Validate quick status changes (publish, draft, schedule, archive)."""

    def rules(self) -> dict[str, Any]:
        return {
            "status": "required|str|in:draft,scheduled,published,archived",
            "scheduled_at": "nullable|str|max:64",
        }


class AuthorPostPublishRequest(FormRequest):
    """Validate the two-step Publish Modal payload for an author-owned post."""

    def rules(self) -> dict[str, Any]:
        return {
            "visibility": "required|str|in:everyone,subscribers,paid_subscribers",
            "comment_policy": "required|str|in:everyone,subscribers,none",
            "schedule_for_later": "nullable|bool",
            "scheduled_at": "nullable|str|max:64",
            "send_email": "nullable|bool",
            "blog_category_id": "nullable|bail|int|min:1|exists:blog_categories,id",
            "excerpt": "nullable|str|max:255",
            "subtitle": "nullable|str|max:255",
        }


class AuthorTagCreateRequest(FormRequest):
    """Validate creating or resolving a blog tag from the author post form."""

    def rules(self) -> dict[str, Any]:
        return {
            "name": "required|str|max:255",
            "slug": "nullable|str|max:255",
        }
