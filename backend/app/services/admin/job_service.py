from __future__ import annotations

from datetime import UTC, date, datetime
from typing import Any

from swiftpy import NotFoundError, ValidationError
from swiftpy.auth import auth

from app.models.job import Job
from app.repositories.admin.job_repository import JobRepository


def _clean_optional_str(value: Any) -> str | None:
    if value is None:
        return None
    text = str(value).strip()
    return text or None


def _parse_deadline(value: Any) -> date | None:
    if isinstance(value, date) and not isinstance(value, datetime):
        return value
    cleaned = _clean_optional_str(value)
    if not cleaned:
        return None
    try:
        return date.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValidationError(
            {"application_deadline": ["The application deadline must be a valid YYYY-MM-DD date."]}
        ) from exc


class JobService:
    """Business logic for admin job listings."""

    def __init__(self) -> None:
        self.repo = JobRepository()

    async def get_jobs(self) -> list[Job]:
        return await self.repo.get_jobs()

    async def paginate_jobs(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        status: str | None = None,
        job_category_id: int | None = None,
        work_mode: str | None = None,
        employment_type: str | None = None,
    ) -> dict[str, Any]:
        paginator = await self.repo.paginate_jobs(
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            job_category_id=job_category_id,
            work_mode=work_mode,
            employment_type=employment_type,
        )
        return paginator.to_dict()

    async def get_job(self, job_id: int) -> Job:
        job = await self.repo.get_job(job_id)
        if job is None:
            raise NotFoundError("Job not found")
        return job

    async def create_job(self, data: dict[str, Any]) -> Job:
        payload = self._prepare_payload(data, existing=None)
        if not payload.get("created_by"):
            payload["created_by"] = auth().user().id
        return await self.repo.create_job(payload)

    async def update_job(self, job_id: int, data: dict[str, Any]) -> Job:
        existing = await self.get_job(job_id)
        payload = self._prepare_payload(data, existing=existing)
        return await self.repo.update_job(job_id, payload)

    async def delete_job(self, job_id: int) -> bool:
        return await self.repo.delete_job(job_id)

    def _prepare_payload(
        self, data: dict[str, Any], *, existing: Job | None
    ) -> dict[str, Any]:
        payload = dict(data)

        for optional_field in (
            "experience_level",
            "salary_range",
            "description",
            "external_url",
            "application_email",
        ):
            if optional_field in payload:
                payload[optional_field] = _clean_optional_str(payload[optional_field])

        external_url = payload.get("external_url")
        description = payload.get("description")
        if not external_url and not description:
            raise ValidationError(
                {
                    "description": [
                        "Job description is required when no external URL is provided."
                    ]
                }
            )

        company_name = _clean_optional_str(payload.get("company_name"))
        payload["company_name"] = company_name or "SwiftPY"

        if "application_deadline" in payload:
            payload["application_deadline"] = _parse_deadline(
                payload["application_deadline"]
            )

        if payload.get("sort_order") is None:
            payload["sort_order"] = 0 if existing is None else existing.sort_order

        if payload.get("is_featured") is None:
            payload["is_featured"] = False if existing is None else bool(existing.is_featured)

        status_val = _clean_optional_str(payload.get("status"))
        if not status_val:
            status_val = "published" if existing is None else existing.status
        payload["status"] = status_val

        if status_val == "published" and (
            existing is None or existing.published_at is None
        ):
            payload["published_at"] = datetime.now(UTC)

        return payload
