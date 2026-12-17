from __future__ import annotations

import unittest
from typing import Any
from unittest.mock import AsyncMock, patch

from swiftpy import Application
from swiftpy.database import Paginator
from swiftpy.database.orm.model import ModelQueryBuilder
from swiftpy.testing.http_client import TestClient

from app.http.controllers.admin.doc_controller import DocController
from app.models.doc import Doc
from app.models.doc_group import DocGroup
from app.repositories.admin.doc_group_repository import DocGroupRepository
from app.repositories.admin.doc_repository import DocRepository
from app.services.admin.doc_group_service import DocGroupService
from app.services.admin.doc_service import DocService


def _sample_group(group_id: int = 1) -> DocGroup:
    group = DocGroup(
        name=f"Group {group_id}",
        slug=f"group-{group_id}",
        subtitle=f"Subtitle {group_id}",
        doc_version_id=1,
        parent_id=None,
        description=f"Group notes {group_id}",
        sort_order=group_id,
        icon="book-open",
        image=None,
        example_link=None,
        is_active=True,
        created_by=1,
    )
    group.id = group_id
    return group


def _sample_doc(doc_id: int = 1) -> Doc:
    doc = Doc(
        doc_version_id=1,
        doc_group_id=2,
        title=f"Doc Page {doc_id}",
        slug=f"doc-page-{doc_id}",
        content=f"Markdown content {doc_id}",
        sort_order=doc_id,
        is_active=True,
        created_by=1,
    )
    doc.id = doc_id
    return doc


class DocsPaginationTests(unittest.IsolatedAsyncioTestCase):
    async def test_doc_group_repository_and_service_paginate_with_filters(self) -> None:
        captured: list[tuple[ModelQueryBuilder[Any], int, int]] = []
        paginator = Paginator([_sample_group(1)], total=24, per_page=20, current_page=1)

        async def fake_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 15,
            page: int = 1,
        ) -> Paginator[DocGroup]:
            captured.append((builder, per_page, page))
            return paginator

        repo = DocGroupRepository()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            result = await repo.paginate_doc_groups(
                page=2,
                per_page=20,
                search="50%_api",
                doc_version_id=3,
            )

        self.assertIs(result, paginator)
        self.assertEqual(len(captured), 1)
        builder, used_per_page, used_page = captured[0]
        self.assertEqual((used_per_page, used_page), (20, 2))
        sql, params = builder.to_sql()
        self.assertIn('"name" ILIKE', sql)
        self.assertIn('OR "slug" ILIKE', sql)
        self.assertIn('OR "subtitle" ILIKE', sql)
        self.assertIn('OR "description" ILIKE', sql)
        self.assertIn('"doc_version_id" =', sql)
        self.assertIn('ORDER BY "sort_order" ASC', sql)
        self.assertEqual(
            params,
            ["%50\\%\\_api%", "%50\\%\\_api%", "%50\\%\\_api%", "%50\\%\\_api%", 3],
        )

        captured.clear()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            await repo.paginate_doc_groups()
        sql_default, params_default = captured[0][0].to_sql()
        self.assertNotIn('"doc_version_id" =', sql_default)
        self.assertEqual(params_default, [])

        service = DocGroupService()
        with patch.object(
            service.repo,
            "paginate_doc_groups",
            new_callable=AsyncMock,
            return_value=paginator,
        ) as mock_repo_paginate:
            envelope = await service.paginate_doc_groups(
                page=2,
                per_page=20,
                search="routing",
                doc_version_id=3,
            )

        mock_repo_paginate.assert_awaited_once_with(
            page=2,
            per_page=20,
            search="routing",
            doc_version_id=3,
        )
        self.assertEqual(envelope["total"], 24)
        self.assertEqual(envelope["per_page"], 20)
        self.assertEqual(envelope["last_page"], 2)
        self.assertEqual(len(envelope["data"]), 1)

    async def test_doc_repository_and_service_paginate_with_filters(self) -> None:
        captured: list[tuple[ModelQueryBuilder[Any], int, int]] = []
        paginator = Paginator([_sample_doc(1)], total=25, per_page=20, current_page=2)

        async def fake_paginate(
            builder: ModelQueryBuilder[Any],
            per_page: int = 15,
            page: int = 1,
        ) -> Paginator[Doc]:
            captured.append((builder, per_page, page))
            return paginator

        repo = DocRepository()
        with patch.object(ModelQueryBuilder, "paginate", new=fake_paginate):
            result = await repo.paginate_docs(
                page=2,
                per_page=20,
                search="async",
                doc_version_id=3,
                doc_group_id=7,
            )

        self.assertIs(result, paginator)
        self.assertEqual(len(captured), 1)
        builder, used_per_page, used_page = captured[0]
        self.assertEqual((used_per_page, used_page), (20, 2))
        sql, params = builder.to_sql()
        self.assertIn('"title" ILIKE', sql)
        self.assertIn('OR "slug" ILIKE', sql)
        self.assertIn('OR "content" ILIKE', sql)
        self.assertIn('"doc_version_id" =', sql)
        self.assertIn('"doc_group_id" =', sql)
        self.assertIn('ORDER BY "sort_order" ASC', sql)
        self.assertEqual(params, ["%async%", "%async%", "%async%", 3, 7])

        service = DocService()
        with patch.object(
            service.repo,
            "paginate_docs",
            new_callable=AsyncMock,
            return_value=paginator,
        ) as mock_repo_paginate:
            envelope = await service.paginate_docs(
                page=2,
                per_page=20,
                search="async",
                doc_version_id=3,
                doc_group_id=7,
            )

        mock_repo_paginate.assert_awaited_once_with(
            page=2,
            per_page=20,
            search="async",
            doc_version_id=3,
            doc_group_id=7,
        )
        self.assertEqual(envelope["current_page"], 2)
        self.assertEqual(envelope["per_page"], 20)
        self.assertEqual(envelope["total"], 25)
        self.assertEqual(envelope["last_page"], 2)

    async def test_admin_doc_controller_forwards_pagination_and_filters(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        group_service = AsyncMock(spec=DocGroupService)
        doc_service = AsyncMock(spec=DocService)
        group_service.paginate_doc_groups.return_value = {
            "data": [],
            "current_page": 1,
            "per_page": 20,
            "total": 0,
            "last_page": 1,
            "from": None,
            "to": None,
            "has_more_pages": False,
            "has_previous_page": False,
        }
        doc_service.paginate_docs.return_value = {
            "data": [],
            "current_page": 2,
            "per_page": 100,
            "total": 110,
            "last_page": 2,
            "from": 101,
            "to": 110,
            "has_more_pages": False,
            "has_previous_page": True,
        }
        app.container.instance(DocGroupService, group_service)
        app.container.instance(DocService, doc_service)
        app.get("/groups", DocController.groups)
        app.get("/contents", DocController.contents)

        async with TestClient(app) as client:
            groups_default = await client.get("/groups")
            self.assertEqual(groups_default.status_code, 200)
            group_service.paginate_doc_groups.assert_awaited_with(
                page=1,
                per_page=20,
                search="",
                doc_version_id=None,
            )

            groups_filtered = await client.get(
                "/groups?page=2&per_page=999&search=orm&doc_version_id=4"
            )
            self.assertEqual(groups_filtered.status_code, 200)
            group_service.paginate_doc_groups.assert_awaited_with(
                page=2,
                per_page=100,
                search="orm",
                doc_version_id=4,
            )

            await client.get("/groups?doc_version_id=all&per_page=bad")
            group_service.paginate_doc_groups.assert_awaited_with(
                page=1,
                per_page=20,
                search="",
                doc_version_id=None,
            )

            docs_filtered = await client.get(
                "/contents?page=2&per_page=999&search=auth&doc_version_id=4&doc_group_id=9"
            )
            self.assertEqual(docs_filtered.status_code, 200)
            doc_service.paginate_docs.assert_awaited_with(
                page=2,
                per_page=100,
                search="auth",
                doc_version_id=4,
                doc_group_id=9,
            )

            await client.get(
                "/contents?doc_version_id=bad&doc_group_id=0&per_page=oops"
            )
            doc_service.paginate_docs.assert_awaited_with(
                page=1,
                per_page=20,
                search="",
                doc_version_id=None,
                doc_group_id=None,
            )
