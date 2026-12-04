from __future__ import annotations

import re
from typing import Any

from swiftpy.validation.form_request import FormRequest
from swiftpy.validation.rules.unique import UniqueRule


def _extract_update_id(form: FormRequest) -> int | None:
    if form.request is None:
        return None
    match = re.search(r"/code-examples/(\d+)/update/?$", form.request.path)
    return int(match.group(1)) if match else None


class CodeExampleCreateRequest(FormRequest):
    """Validate a new code example."""

    def rules(self) -> dict[str, Any]:
        return {
            "doc_id": "nullable|bail|int|min:1|exists:docs,id",
            "title": "required|str|max:255",
            "slug": "required|str|max:255|unique:code_examples,slug",
            "icon": "nullable|str|max:50",
            "code": "required|str",
            "content": "nullable|str",
            "github_url": "nullable|url|max:255",
            "is_active": "bool",
        }


class CodeExampleUpdateRequest(FormRequest):
    """Validate a code example update."""

    def rules(self) -> dict[str, Any]:
        example_id = _extract_update_id(self)
        return {
            "doc_id": "nullable|bail|int|min:1|exists:docs,id",
            "title": "required|str|max:255",
            "slug": [
                "required",
                "str",
                UniqueRule(
                    table="code_examples",
                    column="slug",
                    ignore_id=example_id,
                    case_insensitive=True,
                ),
                "max:255",
            ],
            "icon": "nullable|str|max:50",
            "code": "required|str",
            "content": "nullable|str",
            "github_url": "nullable|url|max:255",
            "is_active": "bool",
        }
