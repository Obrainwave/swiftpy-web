from __future__ import annotations

import importlib
import unittest
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

from swiftpy import Application, Request
from swiftpy.database.migrations import Blueprint, Schema, SchemaGrammar
from swiftpy.testing.http_client import TestClient
from swiftpy.validation.rules.exists import ExistsRule
from swiftpy.validation.rules.unique import UniqueRule
from swiftpy.validation.validator import validate

from app.http.requests.admin.doc_request import (
    DocCreateRequest,
    DocUpdateRequest,
    ScopedUniqueRule,
)
from app.models.doc import Doc
from app.repositories.doc_repository import DocRepository
from app.services.doc_service import DocService
from routes.api import router as api_router


class _FakeConn:
    def __init__(
        self,
        *,
        docs: list[dict[str, Any]],
    ) -> None:
        self.docs = docs
        self.queries: list[tuple[str, tuple[Any, ...]]] = []

    class _Tx:
        async def __aenter__(self) -> None:
            return None

        async def __aexit__(self, *args: object) -> bool:
            return False

    def transaction(self) -> _Tx:
        return self._Tx()

    async def fetchval(self, query: str, *args: Any) -> int | None:
        self.queries.append((query, args))
        val = str(args[0]).lower()
        group_id = int(args[1])
        ignore_id = int(args[2]) if len(args) > 2 else None
        col = "title" if '"title"' in query else "slug"
        for row in self.docs:
            if ignore_id is not None and row["id"] == ignore_id:
                continue
            if row["doc_group_id"] == group_id and str(row[col]).lower() == val:
                return 1
        return None


class DocsScopedUniquenessTests(unittest.IsolatedAsyncioTestCase):
    def test_create_and_update_doc_requests_scope_title_and_slug_by_group(self) -> None:
        create_req = DocCreateRequest()
        create_rules = create_req.rules()
        title_rule = create_rules["title"][2]
        slug_rule = create_rules["slug"][1]
        self.assertIsInstance(title_rule, ScopedUniqueRule)
        self.assertIsInstance(title_rule, UniqueRule)
        self.assertEqual(title_rule.table, "docs")
        self.assertEqual(title_rule.column, "title")
        self.assertEqual(title_rule.scope_column, "doc_group_id")
        self.assertIsNone(title_rule.ignore_id)
        self.assertTrue(title_rule.case_insensitive)
        self.assertEqual(title_rule.rule_name, "unique")

        self.assertIsInstance(slug_rule, ScopedUniqueRule)
        self.assertEqual(slug_rule.column, "slug")
        self.assertEqual(slug_rule.scope_column, "doc_group_id")
        self.assertIsNone(slug_rule.ignore_id)

        update_req = DocUpdateRequest(
            request=Request(
                {
                    "method": "PUT",
                    "path": "/v1/admin/docs/contents/9/update",
                    "headers": [],
                },
                None,
            )
        )
        update_rules = update_req.rules()
        self.assertIsInstance(update_rules["title"][2], ScopedUniqueRule)
        self.assertEqual(update_rules["title"][2].scope_column, "doc_group_id")
        self.assertEqual(update_rules["title"][2].ignore_id, 9)
        self.assertIsInstance(update_rules["slug"][1], ScopedUniqueRule)
        self.assertEqual(update_rules["slug"][1].scope_column, "doc_group_id")
        self.assertEqual(update_rules["slug"][1].ignore_id, 9)

    async def test_different_groups_can_share_title_and_slug_but_same_group_cannot(
        self,
    ) -> None:
        fake_conn = _FakeConn(
            docs=[
                {
                    "id": 1,
                    "doc_group_id": 10,
                    "title": "Introduction",
                    "slug": "introduction",
                }
            ]
        )

        async def existing_group(
            rule: ExistsRule, field: str, value: object, data: object
        ) -> bool:
            return int(str(value)) in {10, 20}

        create_req = DocCreateRequest()
        with (
            patch(
                "app.http.requests.admin.doc_request.get_active_connection",
                return_value=fake_conn,
            ),
            patch.object(ExistsRule, "validate", existing_group),
        ):
            diff_group = await validate(
                {
                    "title": "Introduction",
                    "slug": "introduction",
                    "doc_group_id": 20,
                    "content": "<p>Routing intro</p>",
                },
                create_req.rules(),
                messages=create_req.messages(),
            )
            self.assertTrue(diff_group.is_valid, diff_group.errors)

            same_group = await validate(
                {
                    "title": "introduction",
                    "slug": "INTRODUCTION",
                    "doc_group_id": "10",
                    "content": "<p>Duplicate in same group</p>",
                },
                create_req.rules(),
                messages=create_req.messages(),
            )
            self.assertFalse(same_group.is_valid)
            self.assertIn("title", same_group.errors)
            self.assertIn("slug", same_group.errors)
            self.assertIn("this group", same_group.errors["title"][0])
            self.assertIn("this group", same_group.errors["slug"][0])

        self.assertTrue(
            any(
                'AND "doc_group_id" = $2' in sql and len(args) == 2
                for sql, args in fake_conn.queries
            )
        )

    async def test_update_ignores_current_doc_id_within_group(self) -> None:
        fake_conn = _FakeConn(
            docs=[
                {
                    "id": 9,
                    "doc_group_id": 10,
                    "title": "Introduction",
                    "slug": "introduction",
                },
                {
                    "id": 12,
                    "doc_group_id": 20,
                    "title": "Introduction",
                    "slug": "introduction",
                },
                {
                    "id": 15,
                    "doc_group_id": 20,
                    "title": "Models",
                    "slug": "models",
                },
            ]
        )

        async def existing_group(
            rule: ExistsRule, field: str, value: object, data: object
        ) -> bool:
            return int(str(value)) in {10, 20}

        update_req = DocUpdateRequest(
            request=Request(
                {
                    "method": "PUT",
                    "path": "/v1/admin/docs/contents/9/update",
                    "headers": [],
                },
                None,
            )
        )
        with (
            patch(
                "app.http.requests.admin.doc_request.get_active_connection",
                return_value=fake_conn,
            ),
            patch.object(ExistsRule, "validate", existing_group),
        ):
            self_update = await validate(
                {
                    "title": "Introduction",
                    "slug": "introduction",
                    "doc_group_id": 10,
                    "content": "<p>Updated own page</p>",
                },
                update_req.rules(),
                messages=update_req.messages(),
            )
            self.assertTrue(self_update.is_valid, self_update.errors)

            move_conflict = await validate(
                {
                    "title": "Models",
                    "slug": "models",
                    "doc_group_id": 20,
                    "content": "<p>Collides in group 20</p>",
                },
                update_req.rules(),
                messages=update_req.messages(),
            )
            self.assertFalse(move_conflict.is_valid)
            self.assertIn("title", move_conflict.errors)
            self.assertIn("slug", move_conflict.errors)

        self.assertTrue(
            any(
                'AND "doc_group_id" = $2 AND "id" != $3' in sql and len(args) == 3
                for sql, args in fake_conn.queries
            )
        )

    async def test_migration_replaces_global_uniques_with_group_scoped_uniques(
        self,
    ) -> None:
        migration_mod = importlib.import_module(
            "database.migrations.2026_12_17_150000_scope_docs_title_slug_unique_by_group"
        )
        migration = migration_mod.ScopeDocsTitleSlugUniqueByGroup()
        compiled_sql: list[str] = []

        async def fake_has_index(
            table: str, index: Any, type: str | None = None
        ) -> bool:
            return False

        async def fake_table(table: str, callback: Any) -> None:
            bp = Blueprint(table, is_create=False)
            callback(bp)
            compiled_sql.extend(SchemaGrammar.compile_table(bp))

        with (
            patch.object(Schema, "has_index", side_effect=fake_has_index),
            patch.object(Schema, "table", side_effect=fake_table),
        ):
            await migration.up()
            up_sql = "\n".join(compiled_sql)
            self.assertIn('DROP CONSTRAINT IF EXISTS "docs_title_key"', up_sql)
            self.assertIn('DROP CONSTRAINT IF EXISTS "docs_slug_key"', up_sql)
            self.assertIn(
                'ADD CONSTRAINT "uq_docs_group_title" UNIQUE ("doc_group_id", "title")',
                up_sql,
            )
            self.assertIn(
                'ADD CONSTRAINT "uq_docs_group_slug" UNIQUE ("doc_group_id", "slug")',
                up_sql,
            )

            compiled_sql.clear()
            await migration.down()
            down_sql = "\n".join(compiled_sql)
            self.assertIn('DROP CONSTRAINT IF EXISTS "uq_docs_group_title"', down_sql)
            self.assertIn('DROP CONSTRAINT IF EXISTS "uq_docs_group_slug"', down_sql)
            self.assertIn(
                'ADD CONSTRAINT "docs_title_key" UNIQUE ("title")',
                down_sql,
            )
            self.assertIn(
                'ADD CONSTRAINT "docs_slug_key" UNIQUE ("slug")',
                down_sql,
            )

    async def test_public_doc_route_and_repo_scope_slug_by_optional_group(
        self,
    ) -> None:
        repo = DocRepository()
        chain = MagicMock()
        chain.with_.return_value = chain
        chain.where.return_value = chain
        chain.where_has.return_value = chain
        fake_doc = Doc(title="Introduction", slug="introduction", doc_group_id=2)
        chain.first = AsyncMock(return_value=fake_doc)

        with patch.object(Doc, "where", return_value=chain):
            result = await repo.get_doc_by_slug("introduction", group_slug="routing")
        self.assertIs(result, fake_doc)
        chain.where.assert_called_with("slug", "introduction")
        chain.where_has.assert_called_once()
        relation_name, callback = chain.where_has.call_args.args
        self.assertEqual(relation_name, "group")
        rel_mock = MagicMock()
        callback(rel_mock)
        rel_mock.where.assert_called_once_with("slug", "routing")

        app = Application(config={}, auto_discover_providers=False)
        app.include_router(api_router)
        service = AsyncMock(spec=DocService)
        service.get_doc_by_slug.return_value = {
            "id": 2,
            "title": "Introduction",
            "slug": "introduction",
            "doc_group_id": 2,
        }
        app.container.instance(DocService, service)

        async with TestClient(app) as client:
            scoped_res = await client.get(
                "/v1/api/docs/content/introduction?group=routing"
            )
            self.assertEqual(scoped_res.status_code, 200)
            service.get_doc_by_slug.assert_awaited_with(
                "introduction", group_slug="routing"
            )

            unscoped_res = await client.get("/v1/api/docs/content/introduction")
            self.assertEqual(unscoped_res.status_code, 200)
            service.get_doc_by_slug.assert_awaited_with(
                "introduction", group_slug=None
            )
