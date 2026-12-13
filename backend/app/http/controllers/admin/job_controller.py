from __future__ import annotations

from swiftpy.http.request import Request
from swiftpy.http.response import Response

from app.helpers.helpers import parse_optional_bool, parse_pagination_params, success
from app.http.requests.admin.job_request import (
    JobCategoryCreateRequest,
    JobCategoryUpdateRequest,
    JobCreateRequest,
    JobUpdateRequest,
)
from app.services.admin.job_category_service import JobCategoryService
from app.services.admin.job_service import JobService


class JobController:
    """Admin endpoints for job categories and job listings."""

    async def categories(
        self, request: Request, service: JobCategoryService
    ) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        is_active = parse_optional_bool(request.query_params.get("is_active"))
        categories = await service.paginate_job_categories(
            page=page,
            per_page=per_page,
            search=search,
            is_active=is_active,
        )
        return success("Job categories fetched successfully", categories)

    async def get_category(
        self, category_id: int, service: JobCategoryService
    ) -> Response:
        category = await service.get_job_category(category_id)
        return success("Job category fetched successfully", category)

    async def create_category(
        self, form: JobCategoryCreateRequest, service: JobCategoryService
    ) -> Response:
        category = await service.create_job_category(form.validated())
        return success("Job category created successfully", category)

    async def update_category(
        self,
        category_id: int,
        form: JobCategoryUpdateRequest,
        service: JobCategoryService,
    ) -> Response:
        category = await service.update_job_category(category_id, form.validated())
        return success("Job category updated successfully", category)

    async def delete_category(
        self, category_id: int, service: JobCategoryService
    ) -> Response:
        result = await service.delete_job_category(category_id)
        return success("Job category deleted successfully", result)

    async def jobs(self, request: Request, service: JobService) -> Response:
        page, per_page = parse_pagination_params(
            request.query_params, default_per_page=20
        )
        search = request.query_params.get("search", "")
        status = request.query_params.get("status", "")
        work_mode = request.query_params.get("work_mode", "")
        employment_type = request.query_params.get("employment_type", "")
        raw_cat_id = request.query_params.get("job_category_id")
        job_category_id: int | None = None
        if raw_cat_id:
            try:
                parsed = int(raw_cat_id)
                if parsed >= 1:
                    job_category_id = parsed
            except ValueError:
                job_category_id = None

        jobs = await service.paginate_jobs(
            page=page,
            per_page=per_page,
            search=search,
            status=status,
            job_category_id=job_category_id,
            work_mode=work_mode,
            employment_type=employment_type,
        )
        return success("Jobs fetched successfully", jobs)

    async def get_job(self, job_id: int, service: JobService) -> Response:
        job = await service.get_job(job_id)
        return success("Job fetched successfully", job)

    async def create_job(
        self, form: JobCreateRequest, service: JobService
    ) -> Response:
        job = await service.create_job(form.validated())
        return success("Job created successfully", job)

    async def update_job(
        self,
        job_id: int,
        form: JobUpdateRequest,
        service: JobService,
    ) -> Response:
        job = await service.update_job(job_id, form.validated())
        return success("Job updated successfully", job)

    async def delete_job(self, job_id: int, service: JobService) -> Response:
        result = await service.delete_job(job_id)
        return success("Job deleted successfully", result)
