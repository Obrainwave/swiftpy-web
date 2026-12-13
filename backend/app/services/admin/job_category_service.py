from __future__ import annotations

from typing import Any

from swiftpy import NotFoundError, ValidationError

from app.helpers.helpers import slugify_text
from app.models.job_category import JobCategory
from app.repositories.admin.job_category_repository import JobCategoryRepository


class JobCategoryService:
    """Business logic for admin job categories."""

    def __init__(self) -> None:
        self.repo = JobCategoryRepository()

    async def get_job_categories(self) -> list[JobCategory]:
        return await self.repo.get_job_categories()

    async def paginate_job_categories(
        self,
        *,
        page: int = 1,
        per_page: int = 20,
        search: str | None = None,
        is_active: bool | None = None,
    ) -> dict[str, Any]:
        paginator = await self.repo.paginate_job_categories(
            page=page,
            per_page=per_page,
            search=search,
            is_active=is_active,
        )
        return paginator.to_dict()

    async def get_job_category(self, category_id: int) -> JobCategory:
        category = await self.repo.get_job_category(category_id)
        if category is None:
            raise NotFoundError("Job category not found")
        return category

    async def create_job_category(self, data: dict[str, Any]) -> JobCategory:
        payload = self._normalize_payload(data)
        if not payload.get("slug"):
            payload["slug"] = slugify_text(str(payload.get("name", "")))
        if payload.get("sort_order") is None:
            payload["sort_order"] = 0
        if payload.get("is_active") is None:
            payload["is_active"] = True
        return await self.repo.create_job_category(payload)

    async def update_job_category(
        self, category_id: int, data: dict[str, Any]
    ) -> JobCategory:
        payload = self._normalize_payload(data)
        if "sort_order" in payload and payload["sort_order"] is None:
            payload["sort_order"] = 0
        if "is_active" in payload and payload["is_active"] is None:
            payload.pop("is_active", None)
        if "parent_id" in payload:
            await self._ensure_valid_parent(category_id, payload["parent_id"])
        return await self.repo.update_job_category(category_id, payload)

    async def delete_job_category(self, category_id: int) -> bool:
        return await self.repo.delete_job_category(category_id)

    @staticmethod
    def _normalize_payload(data: dict[str, Any]) -> dict[str, Any]:
        payload = dict(data)
        if "parent_id" in payload and payload["parent_id"] in ("", 0):
            payload["parent_id"] = None
        return payload

    async def _ensure_valid_parent(
        self, category_id: int, parent_id: int | None
    ) -> None:
        if parent_id is None:
            return
        if int(parent_id) == category_id:
            raise ValidationError(
                {"parent_id": ["A job category cannot be its own parent."]}
            )
        seen: set[int] = {category_id}
        cursor_id: int | None = int(parent_id)
        while cursor_id is not None:
            if cursor_id in seen:
                raise ValidationError(
                    {
                        "parent_id": [
                            "Circular parent relationship is not allowed for job categories."
                        ]
                    }
                )
            seen.add(cursor_id)
            parent = await JobCategory.where("id", cursor_id).first()
            cursor_id = int(parent.parent_id) if parent and parent.parent_id else None
