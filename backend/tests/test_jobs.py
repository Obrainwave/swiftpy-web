from __future__ import annotations

import unittest
from datetime import date
from typing import Any
from unittest.mock import AsyncMock, Mock, patch

from swiftpy import Application, ValidationError
from swiftpy.testing.http_client import TestClient
from swiftpy.validation import validate
from swiftpy.validation.rules.exists import ExistsRule
from swiftpy.validation.rules.unique import UniqueRule

from app.http.requests.admin.job_request import (
    JobCategoryCreateRequest,
    JobCategoryUpdateRequest,
    JobCreateRequest,
    JobUpdateRequest,
)
from app.models.job import Job
from app.models.job_category import JobCategory
from app.repositories.job_repository import JobRepository as PublicJobRepository
from app.services.admin.job_category_service import JobCategoryService
from app.services.admin.job_service import JobService as AdminJobService
from app.services.job_service import JobService as PublicJobService
from routes.api import router as api_router


async def _fake_exists(rule: ExistsRule, field: str, value: Any, data: object) -> bool:
    return value in (1, "1")


async def _fake_unique(rule: UniqueRule, field: str, value: Any, data: object) -> bool:
    return str(value).lower() != "duplicate"


class JobsBackendTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.exists_patch = patch.object(ExistsRule, "validate", _fake_exists)
        self.unique_patch = patch.object(UniqueRule, "validate", _fake_unique)
        self.exists_patch.start()
        self.unique_patch.start()
        self.addCleanup(self.exists_patch.stop)
        self.addCleanup(self.unique_patch.stop)

    async def test_job_category_requests_validate(self) -> None:
        valid = {
            "name": "Engineering",
            "slug": "engineering",
            "parent_id": 1,
            "sort_order": 1,
            "is_active": True,
        }
        for req in (JobCategoryCreateRequest, JobCategoryUpdateRequest):
            res = await validate(valid, req().rules())
            self.assertTrue(res.is_valid, res.errors)

            bad = await validate(
                {
                    "name": "duplicate",
                    "slug": "duplicate",
                    "parent_id": 999,
                    "sort_order": -1,
                },
                req().rules(),
            )
            self.assertIn("name", bad.errors)
            self.assertIn("slug", bad.errors)
            self.assertIn("parent_id", bad.errors)
            self.assertIn("sort_order", bad.errors)

    async def test_job_category_service_blocks_self_and_cycle_parents(self) -> None:
        service = JobCategoryService()

        with patch.object(
            service.repo, "update_job_category", new_callable=AsyncMock
        ) as mock_update:
            with self.assertRaises(ValidationError):
                await service.update_job_category(
                    5, {"name": "Platform", "parent_id": 5}
                )

            cat_child = JobCategory(name="Child", slug="child", parent_id=5)
            cat_child.force_fill(id=8)
            cat_mid = JobCategory(name="Mid", slug="mid", parent_id=8)
            cat_mid.force_fill(id=9)

            def _where_side_effect(col: str, val: Any) -> Any:
                found = cat_mid if val == 9 else (cat_child if val == 8 else None)
                return type(
                    "_FakeBuilder",
                    (),
                    {"first": AsyncMock(return_value=found)},
                )()

            with patch(
                "app.services.admin.job_category_service.JobCategory.where",
                side_effect=_where_side_effect,
            ):
                with self.assertRaises(ValidationError):
                    await service.update_job_category(
                        5, {"name": "Root", "parent_id": 9}
                    )
                mock_update.assert_not_awaited()

    async def test_public_job_category_projection_includes_parent_id(self) -> None:
        sub = JobCategory._hydrate(
            {
                "id": 3,
                "name": "Systems",
                "slug": "systems",
                "parent_id": 1,
                "description": "Systems roles",
                "jobs_count": 4,
            }
        )
        projected = PublicJobService.public_category(sub)
        self.assertEqual(projected["parent_id"], 1)
        self.assertEqual(projected["jobs_count"], 4)

    async def test_job_requests_validate_fields(self) -> None:
        base_job = {
            "job_category_id": 1,
            "title": "Runtime Engineer",
            "slug": "runtime-engineer",
            "company_name": "SwiftPY",
            "location": "Remote",
            "work_mode": "remote",
            "employment_type": "full_time",
            "summary": "Build fast Python server internals.",
            "description": "<p>Full role description</p>",
            "external_url": "https://careers.example.com/runtime-engineer",
            "application_email": "jobs@example.com",
            "status": "published",
            "application_deadline": "2026-12-31",
        }
        for req in (JobCreateRequest, JobUpdateRequest):
            res = await validate(base_job, req().rules())
            self.assertTrue(res.is_valid, res.errors)

            invalid = await validate(
                {
                    **base_job,
                    "job_category_id": 99,
                    "work_mode": "invalid",
                    "employment_type": "invalid",
                    "external_url": "not-a-url",
                    "application_deadline": "12/31/2026",
                },
                req().rules(),
            )
            self.assertIn("job_category_id", invalid.errors)
            self.assertIn("work_mode", invalid.errors)
            self.assertIn("employment_type", invalid.errors)
            self.assertIn("external_url", invalid.errors)
            self.assertIn("application_deadline", invalid.errors)

    async def test_admin_job_service_requires_description_without_external_url(self) -> None:
        service = AdminJobService()

        def _build_job(data: dict[str, Any]) -> Job:
            return Job(**data)

        fake_auth = Mock()
        fake_auth.user.return_value = Mock(id=5)

        with (
            patch.object(
                service.repo,
                "create_job",
                new_callable=AsyncMock,
                side_effect=_build_job,
            ),
            patch("app.services.admin.job_service.auth", return_value=fake_auth),
        ):
            with self.assertRaises(ValidationError):
                await service.create_job(
                    {
                        "job_category_id": 1,
                        "title": "Internal Only",
                        "slug": "internal-only",
                        "location": "Remote",
                        "work_mode": "remote",
                        "employment_type": "full_time",
                        "summary": "Summary",
                        "description": None,
                        "external_url": None,
                    }
                )

            external_job = await service.create_job(
                {
                    "job_category_id": 1,
                    "title": "External Role",
                    "slug": "external-role",
                    "location": "Remote",
                    "work_mode": "remote",
                    "employment_type": "contract",
                    "summary": "Apply externally",
                    "description": None,
                    "external_url": "https://boards.greenhouse.io/swiftpy/jobs/1",
                    "application_deadline": "2027-01-15",
                }
            )
            self.assertEqual(external_job.company_name, "SwiftPY")
            self.assertEqual(external_job.created_by, 5)
            self.assertEqual(external_job.status, "published")
            self.assertEqual(external_job.application_deadline, date(2027, 1, 15))
            self.assertIsNotNone(external_job.published_at)

    async def test_public_job_repository_sql_filters_published_active_and_deadline(self) -> None:
        captured: list[Any] = []
        original_where = Job.where

        def capture(*args: Any) -> Any:
            query = original_where(*args)
            get_patch = patch.object(
                query, "get", new_callable=AsyncMock, return_value=[]
            )
            get_patch.start()
            self.addCleanup(get_patch.stop)
            captured.append(query)
            return query

        with patch.object(Job, "where", side_effect=capture):
            await PublicJobRepository().list_published(category="engineering", work_mode="remote")

        sql, params = captured[0].to_sql()
        self.assertIn('"status" =', sql)
        self.assertIn('"job_categories"', sql)
        self.assertIn('"application_deadline" IS NULL OR "application_deadline" >=', sql)
        self.assertIn('"work_mode" =', sql)
        self.assertIn("published", params)
        self.assertIn("engineering", params)
        self.assertIn("remote", params)

    async def test_public_job_projection_and_routes(self) -> None:
        cat = JobCategory(name="Core", slug="core")
        cat.force_fill(id=2)
        job = Job(
            job_category_id=2,
            created_by=99,
            sort_order=4,
            title="Core Maintainer",
            slug="core-maintainer",
            company_name="SwiftPY",
            location="Remote",
            work_mode="remote",
            employment_type="full_time",
            summary="Work on SwiftPY core",
            description="<p>Details</p>",
            external_url=None,
            is_featured=True,
            status="published",
        )
        job.force_fill(id=11)
        job._loaded_relations["category"] = cat

        projected = PublicJobService.public_job(job)
        self.assertNotIn("created_by", projected)
        self.assertNotIn("sort_order", projected)
        self.assertEqual(projected["category"], {"id": 2, "name": "Core", "slug": "core"})

        app = Application(config={}, auto_discover_providers=False)
        app.include_router(api_router)
        service = AsyncMock(spec=PublicJobService)
        service.get_categories.return_value = [{"id": 2, "name": "Core", "slug": "core", "jobs_count": 1}]
        service.get_jobs.return_value = [projected]
        service.get_job.return_value = projected
        app.container.instance(PublicJobService, service)

        async with TestClient(app) as client:
            list_res = await client.get("/v1/api/jobs?category=core&work_mode=remote")
            self.assertEqual(list_res.status_code, 200)
            self.assertEqual(list_res.json()["data"][0]["slug"], "core-maintainer")
            cats_res = await client.get("/v1/api/jobs/categories")
            self.assertEqual(cats_res.status_code, 200)
            detail_res = await client.get("/v1/api/jobs/core-maintainer")
            self.assertEqual(detail_res.status_code, 200)
            self.assertEqual(detail_res.json()["data"]["title"], "Core Maintainer")
