from __future__ import annotations

import re
from typing import Any

from swiftpy.validation.form_request import FormRequest
from swiftpy.validation.rules.unique import UniqueRule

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
        rf"/docs/{re.escape(resource)}/(\d+)/update/?$", form.request.path
    )
    return int(match.group(1)) if match else None


def _unique_ci(table: str, column: str, ignore_id: int | None = None) -> UniqueRule:
    return UniqueRule(
        table=table,
        column=column,
        ignore_id=ignore_id,
        case_insensitive=True,
    )


class DocVersionCreateRequest(FormRequest):
    """DocVersionCreateRequest validation request."""

    def rules(self) -> dict[str, str]:
        return {
            "version": "required|str|unique:doc_versions,version|min:5",
            "slug": "nullable|str|unique:doc_versions,slug",
            "sort_order": "nullable|int|min:0",
            "description": "nullable|str",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "version.min": "Version must be at least 5 characters long.",
            "version.unique": "A document version with this name already exists.",
            "slug.unique": "A document version with this slug already exists.",
        }


class DocVersionUpdateRequest(FormRequest):
    """DocVersionUpdateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        version_id = _extract_update_id(self, "versions")
        return {
            "version": [
                "required",
                "str",
                _unique_ci("doc_versions", "version", version_id),
                "min:5",
            ],
            "slug": [
                "nullable",
                _unique_ci("doc_versions", "slug", version_id),
                "str",
            ],
            "sort_order": "nullable|int|min:0",
            "description": "nullable|str",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "version.min": "Version must be at least 5 characters long.",
            "version.unique": "A document version with this name already exists.",
            "slug.unique": "A document version with this slug already exists.",
        }


class DocGroupCreateRequest(FormRequest):
    """DocGroupCreateRequest validation request."""

    def rules(self) -> dict[str, str]:
        return _without_multipart_uploads(
            self,
            {
                "name": "required|str|unique:doc_groups,name|min:3",
                "doc_version_id": "required|int|exists:doc_versions,id",
                "parent_id": "nullable|int|exists:doc_groups,id",
                "description": "nullable|str",
                "slug": "nullable|str|unique:doc_groups,slug",
                "subtitle": "required|str|max:200",
                "sort_order": "nullable|int|min:0",
                "icon": "nullable|str|max:64",
                "image": "nullable|str|max:255",
                "example_link": "nullable|url",
                "is_active": "nullable|bool",
                **image_dimension_rules("image"),
            },
            "image",
        )

    def messages(self) -> dict[str, str]:
        return {
            "name.min": "Name must be at least 3 characters long.",
            "name.unique": "A document group with this name already exists.",
            "slug.unique": "A document group with this slug already exists.",
        }


class DocGroupUpdateRequest(FormRequest):
    """DocGroupUpdateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        group_id = _extract_update_id(self, "groups")
        return _without_multipart_uploads(
            self,
            {
                "name": [
                    "required",
                    "str",
                    _unique_ci("doc_groups", "name", group_id),
                    "min:3",
                ],
                "doc_version_id": "required|int|exists:doc_versions,id",
                "parent_id": "nullable|int|exists:doc_groups,id",
                "description": "nullable|str",
                "slug": [
                    "nullable",
                    _unique_ci("doc_groups", "slug", group_id),
                    "str",
                ],
                "subtitle": "required|str|max:200",
                "sort_order": "nullable|int|min:0",
                "icon": "nullable|str|max:64",
                "image": "nullable|str|max:255",
                "example_link": "nullable|url",
                "is_active": "nullable|bool",
                **image_dimension_rules("image"),
            },
            "image",
        )

    def messages(self) -> dict[str, str]:
        return {
            "name.min": "Name must be at least 3 characters long.",
            "name.unique": "A document group with this name already exists.",
            "slug.unique": "A document group with this slug already exists.",
        }


class DocCreateRequest(FormRequest):
    """DocCreateRequest validation request."""

    def rules(self) -> dict[str, str]:
        return {
            "title": "required|str|unique:docs,title|min:5",
            "doc_group_id": "required|int|exists:doc_groups,id",
            "content": "required|str",
            "slug": "nullable|str|unique:docs,slug",
            "sort_order": "nullable|int|min:0",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "title.min": "Title must be at least 5 characters long.",
            "title.unique": "A document with this title already exists.",
            "slug.unique": "A document with this slug already exists.",
        }


class DocUpdateRequest(FormRequest):
    """DocUpdateRequest validation request."""

    def rules(self) -> dict[str, Any]:
        doc_id = _extract_update_id(self, "contents")
        return {
            "title": [
                "required",
                "str",
                _unique_ci("docs", "title", doc_id),
                "min:5",
            ],
            "doc_group_id": "required|int|exists:doc_groups,id",
            "content": "required|str",
            "slug": [
                "nullable",
                _unique_ci("docs", "slug", doc_id),
                "str",
            ],
            "sort_order": "nullable|int|min:0",
            "is_active": "nullable|bool",
        }

    def messages(self) -> dict[str, str]:
        return {
            "title.min": "Title must be at least 5 characters long.",
            "title.unique": "A document with this title already exists.",
            "slug.unique": "A document with this slug already exists.",
        }
