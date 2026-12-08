from __future__ import annotations

import re
from typing import Any

from swiftpy.validation.form_request import FormRequest
from swiftpy.validation.rules.unique import UniqueRule


def _extract_update_id(form: FormRequest) -> int | None:
    if form.request is None:
        return None
    match = re.search(r"/api-references/(\d+)/update/?$", form.request.path)
    return int(match.group(1)) if match else None


class ApiReferenceCreateRequest(FormRequest):
    """Validate a new API reference."""

    def rules(self) -> dict[str, Any]:
        return {
            "doc_id": "nullable|bail|int|min:1|exists:docs,id",
            "name": "required|str|max:255",
            "slug": "required|str|max:255|unique:api_references,slug",
            "description": "nullable|str",
            "class_name": "required|str|max:255",
            "namespace": "nullable|str|max:255",
            "import_file": "required|str|max:255",
            "is_active": "bool",
            "since_version": "nullable|str|max:255",
            "quick_example": "nullable|str",
            "constructor_signature": "nullable|str",
            "constructor_description": "nullable|str",
            "properties": "nullable|str",
            "methods": "nullable|str",
            "validation": "nullable|str",
            "examples": "nullable|str",
        }


class ApiReferenceUpdateRequest(FormRequest):
    """Validate an API reference update."""

    def rules(self) -> dict[str, Any]:
        reference_id = _extract_update_id(self)
        return {
            "doc_id": "nullable|bail|int|min:1|exists:docs,id",
            "name": "required|str|max:255",
            "slug": [
                "required",
                "str",
                UniqueRule(
                    table="api_references",
                    column="slug",
                    ignore_id=reference_id,
                    case_insensitive=True,
                ),
                "max:255",
            ],
            "description": "nullable|str",
            "class_name": "required|str|max:255",
            "namespace": "nullable|str|max:255",
            "import_file": "required|str|max:255",
            "is_active": "bool",
            "since_version": "nullable|str|max:255",
            "quick_example": "nullable|str",
            "constructor_signature": "nullable|str",
            "constructor_description": "nullable|str",
            "properties": "nullable|str",
            "methods": "nullable|str",
            "validation": "nullable|str",
            "examples": "nullable|str",
        }
