from __future__ import annotations

from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import success
from app.services.job_service import JobService


class JobController:
    """Public endpoints for homepage job listings and internal job detail pages."""

    async def categories(self, service: JobService) -> Response:
        categories = await service.get_categories()
        return success("Job categories fetched successfully", categories)

    async def index(self, request: Request, service: JobService) -> Response:
        raw_limit = request.query_params.get("limit")
        limit: int | None = None
        if raw_limit:
            try:
                parsed = int(raw_limit)
                if parsed >= 1:
                    limit = min(parsed, 50)
            except ValueError:
                limit = None

        jobs = await service.get_jobs(
            category=request.query_params.get("category", ""),
            work_mode=request.query_params.get("work_mode", ""),
            employment_type=request.query_params.get("employment_type", ""),
            search=request.query_params.get("search", ""),
            limit=limit,
        )
        return success("Jobs fetched successfully", jobs)

    async def show(self, slug: str, service: JobService) -> Response:
        job = await service.get_job(slug)
        return success("Job fetched successfully", job)
