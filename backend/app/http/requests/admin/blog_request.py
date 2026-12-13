from __future__ import annotations

import re
from typing import Any

from swiftpy.core.container import get_container
from swiftpy.database.pool import DatabasePool
from swiftpy.database.transaction import get_active_connection
from swiftpy.validation.form_request import FormRequest
from swiftpy.validation.rules.unique import UniqueRule

from app.helpers.helpers import parse_tag_ids
from app.services.admin.image_uploads import image_dimension_rules


def _without_multipart_uploads(
    form: FormRequest, rules: dict[str, Any], *fields: str
) -> dict[str, Any]:
    # Multipart files are read separately with Request.file() by the controller.
    if form.request is not None:
        content_type = form.request.headers.get("content-type", "")
        if content_type.split(";", 1)[0].strip().lower() == "multipart/form-data":
            return {field: rule for field, rule in rules.items() if field not in fields}
    return rules


def _extract_update_id(form: FormRequest, resource: str) -> int | None:
    if form.request is None:
        return None
    match = re.search(
        rf"/blog/{re.escape(resource)}/(\d+)/update/?$", form.request.path
    )
    return int(match.group(1)) if match else None


def _unique_ci(table: str, column: str, ignore_id: int | None = None) -> UniqueRule:
    return UniqueRule(
        table=table,
        column=column,
        ignore_id=ignore_id,
        case_insensitive=True,
    )


class BlogTagIdsRule:
    """Validate that `tag_ids` contains at most `max_tags` active blog tag IDs."""

    requires_db: bool = True

    def __init__(self, max_tags: int = 5) -> None:
        self.max_tags = max_tags
        self._error_message: str | None = None

    async def _all_tags_active(self, tag_ids: list[int]) -> bool:
        if not tag_ids:
            return True

        query = (
            'SELECT COUNT(DISTINCT id) FROM "blog_tags" '
            'WHERE "id" = ANY($1::bigint[]) AND "is_active" = TRUE;'
        )
        active_conn = get_active_connection()
        if active_conn is not None:
            count = await active_conn.fetchval(query, tag_ids)
            return int(count or 0) == len(tag_ids)

        pool: DatabasePool | None = None
        try:
            container = get_container()
            if container.has(DatabasePool):
                pool = container.resolve(DatabasePool)
        except RuntimeError:
            pool = None

        if pool is None:
            raise RuntimeError(
                "DatabasePool is required for BlogTagIdsRule validation."
            )

        db = pool.get_pool()
        async with db.acquire() as conn:
            count = await conn.fetchval(query, tag_ids)
        return int(count or 0) == len(tag_ids)

    async def validate(
        self, field: str, value: Any, data: dict[str, Any]
    ) -> bool:
        self._error_message = None
        if value is None or value == "":
            return True

        try:
            tag_ids = parse_tag_ids(value)
        except ValueError as exc:
            self._error_message = str(exc)
            return False

        if len(tag_ids) > self.max_tags:
            self._error_message = (
                f"You may select at most {self.max_tags} tags for a post."
            )
            return False

        if not tag_ids:
            return True

        if not await self._all_tags_active(tag_ids):
            self._error_message = "One or more selected tags are invalid or inactive."
            return False

        return True

    def message(self, field: str) -> str:
        return self._error_message or f"The {field} field is invalid."


class BlogCategoryCreateRequest(FormRequest):
    """Validate a new blog category."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "name": "required|bail|str|max:255|unique:blog_categories,name",
                "slug": "required|bail|str|max:255|unique:blog_categories,slug",
                "description": "nullable|str",
                "parent_id": "nullable|bail|int|min:1|exists:blog_categories,id",
                "sort_order": "int|min:0",
                "image": "nullable|str|max:255",
                "is_active": "bool",
                **image_dimension_rules("image"),
            },
            "image",
        )


class BlogCategoryUpdateRequest(FormRequest):
    """Validate a full update; the database enforces name and slug uniqueness."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "name": "required|str|max:255",
                "slug": "required|str|max:255",
                "description": "nullable|str",
                "parent_id": "nullable|bail|int|min:1|exists:blog_categories,id",
                "sort_order": "int|min:0",
                "image": "nullable|str|max:255",
                "is_active": "bool",
                **image_dimension_rules("image"),
            },
            "image",
        )


class BlogPostCreateRequest(FormRequest):
    """Validate a new blog post."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "title": "required|bail|str|max:255|unique:blog_posts,title",
                "slug": "required|bail|str|max:255|unique:blog_posts,slug",
                "blog_category_id": "required|bail|int|min:1|exists:blog_categories,id",
                "author_id": "nullable|bail|int|min:1|exists:authors,user_id",
                "excerpt": "required|str|max:255",
                "content": "required|str",
                "sort_order": "int|min:0",
                "tag_ids": ["nullable", BlogTagIdsRule(max_tags=5)],
                "canonical_url": "nullable|url|max:255",
                "meta_title": "nullable|str|max:255",
                "meta_description": "nullable|str",
                "thumbnail": "required|str|max:255",
                "image": "nullable|str|max:255",
                "status": "str|in:draft,scheduled,published,archived",
                "scheduled_at": "nullable|str|max:64",
                **image_dimension_rules("thumbnail", "image"),
            },
            "thumbnail",
            "image",
        )


class BlogPostUpdateRequest(FormRequest):
    """Validate a full update; the database enforces title and slug uniqueness."""

    def rules(self) -> dict[str, Any]:
        return _without_multipart_uploads(
            self,
            {
                "title": "required|str|max:255",
                "slug": "required|str|max:255",
                "blog_category_id": "required|bail|int|min:1|exists:blog_categories,id",
                "author_id": "nullable|bail|int|min:1|exists:authors,user_id",
                "excerpt": "required|str|max:255",
                "content": "required|str",
                "sort_order": "int|min:0",
                "tag_ids": ["nullable", BlogTagIdsRule(max_tags=5)],
                "canonical_url": "nullable|url|max:255",
                "meta_title": "nullable|str|max:255",
                "meta_description": "nullable|str",
                "thumbnail": "str|min:1|max:255",
                "image": "nullable|str|max:255",
                "status": "str|in:draft,scheduled,published,archived",
                "scheduled_at": "nullable|str|max:64",
                **image_dimension_rules("thumbnail", "image"),
            },
            "thumbnail",
            "image",
        )


class BlogCommentCreateRequest(FormRequest):
    """Validate a new blog comment."""

    def rules(self) -> dict[str, Any]:
        return {
            "blog_post_id": "required|bail|int|min:1|exists:blog_posts,id",
            "user_id": "required|bail|int|min:1|exists:users,id",
            "comment": "required|str",
            "status": "bool",
        }


class BlogCommentUpdateRequest(FormRequest):
    """Validate a full blog comment update."""

    def rules(self) -> dict[str, Any]:
        return {
            "blog_post_id": "required|bail|int|min:1|exists:blog_posts,id",
            "user_id": "required|bail|int|min:1|exists:users,id",
            "comment": "required|str",
            "status": "bool",
        }


class BlogTagCreateRequest(FormRequest):
    """Validate a new blog tag."""

    def rules(self) -> dict[str, Any]:
        return {
            "name": ["required", "str", "max:255", _unique_ci("blog_tags", "name")],
            "slug": ["nullable", "str", "max:255", _unique_ci("blog_tags", "slug")],
            "is_active": "nullable|bool",
        }


class BlogTagUpdateRequest(FormRequest):
    """Validate a full blog tag update."""

    def rules(self) -> dict[str, Any]:
        tag_id = _extract_update_id(self, "tags")
        return {
            "name": [
                "required",
                "str",
                "max:255",
                _unique_ci("blog_tags", "name", tag_id),
            ],
            "slug": [
                "nullable",
                "str",
                "max:255",
                _unique_ci("blog_tags", "slug", tag_id),
            ],
            "is_active": "nullable|bool",
        }
