from __future__ import annotations

import re
from typing import Any

from swiftpy.validation.form_request import FormRequest
from swiftpy.validation.rules.unique import UniqueRule


def _extract_update_id(form: FormRequest, prefix: str) -> int | None:
    if form.request is None:
        return None
    match = re.search(rf"/{re.escape(prefix)}/(\d+)/update/?$", form.request.path)
    return int(match.group(1)) if match else None


def _unique_ci(table: str, column: str, ignore_id: int | None = None) -> UniqueRule:
    return UniqueRule(
        table=table,
        column=column,
        ignore_id=ignore_id,
        case_insensitive=True,
    )


class JobCategoryCreateRequest(FormRequest):
    """Validate a new job category."""

    def rules(self) -> dict[str, Any]:
        return {
            "name": ["required", "str", "max:255", _unique_ci("job_categories", "name")],
            "slug": ["required", "str", "max:255", _unique_ci("job_categories", "slug")],
            "parent_id": "nullable|int|exists:job_categories,id",
            "description": "nullable|str",
            "sort_order": "nullable|int|min:0",
            "is_active": "nullable|bool",
        }


class JobCategoryUpdateRequest(FormRequest):
    """Validate an update to an existing job category."""

    def rules(self) -> dict[str, Any]:
        category_id = _extract_update_id(self, "job-categories")
        return {
            "name": [
                "required",
                "str",
                "max:255",
                _unique_ci("job_categories", "name", category_id),
            ],
            "slug": [
                "required",
                "str",
                "max:255",
                _unique_ci("job_categories", "slug", category_id),
            ],
            "parent_id": "nullable|int|exists:job_categories,id",
            "description": "nullable|str",
            "sort_order": "nullable|int|min:0",
            "is_active": "nullable|bool",
        }


class JobCreateRequest(FormRequest):
    """Validate a new job listing."""

    def rules(self) -> dict[str, Any]:
        return {
            "job_category_id": "required|bail|int|min:1|exists:job_categories,id",
            "title": "required|str|max:255",
            "slug": ["required", "str", "max:255", _unique_ci("jobs", "slug")],
            "company_name": "nullable|str|max:255",
            "location": "required|str|max:255",
            "work_mode": "required|str|in:remote,hybrid,onsite",
            "employment_type": "required|str|in:full_time,part_time,contract,internship,freelance",
            "experience_level": "nullable|str|max:100",
            "salary_range": "nullable|str|max:120",
            "summary": "required|str|max:500",
            "description": "nullable|str",
            "external_url": "nullable|url|max:500",
            "application_email": "nullable|email|max:255",
            "is_featured": "nullable|bool",
            "sort_order": "nullable|int|min:0",
            "status": "nullable|str|in:draft,published,closed",
            "application_deadline": r"nullable|regex:^\d{4}-\d{2}-\d{2}$",
        }


class JobUpdateRequest(FormRequest):
    """Validate an update to an existing job listing."""

    def rules(self) -> dict[str, Any]:
        job_id = _extract_update_id(self, "jobs")
        return {
            "job_category_id": "required|bail|int|min:1|exists:job_categories,id",
            "title": "required|str|max:255",
            "slug": ["required", "str", "max:255", _unique_ci("jobs", "slug", job_id)],
            "company_name": "nullable|str|max:255",
            "location": "required|str|max:255",
            "work_mode": "required|str|in:remote,hybrid,onsite",
            "employment_type": "required|str|in:full_time,part_time,contract,internship,freelance",
            "experience_level": "nullable|str|max:100",
            "salary_range": "nullable|str|max:120",
            "summary": "required|str|max:500",
            "description": "nullable|str",
            "external_url": "nullable|url|max:500",
            "application_email": "nullable|email|max:255",
            "is_featured": "nullable|bool",
            "sort_order": "nullable|int|min:0",
            "status": "nullable|str|in:draft,published,closed",
            "application_deadline": r"nullable|regex:^\d{4}-\d{2}-\d{2}$",
        }
