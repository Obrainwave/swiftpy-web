from __future__ import annotations

import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from swiftpy import Application, NotFoundError
from swiftpy.testing.http_client import TestClient

from app.models.code_example import CodeExample
from app.repositories.code_example_repository import CodeExampleRepository
from app.services.code_example_service import CodeExampleService
from routes.api import router


class PublicCodeExampleTests(unittest.IsolatedAsyncioTestCase):
    async def test_repository_returns_only_active_examples(self) -> None:
        query = MagicMock()
        query.where.return_value = query
        query.order_by.return_value = query
        query.get = AsyncMock(return_value=[])

        with patch.object(CodeExample, "where", return_value=query) as model_where:
            await CodeExampleRepository().get_code_examples()

        model_where.assert_called_once_with("is_active", True)
        query.order_by.assert_called_once_with("id")

    async def test_repository_hides_inactive_or_missing_detail(self) -> None:
        query = MagicMock()
        query.where.return_value = query
        query.first = AsyncMock(return_value=None)

        with patch.object(CodeExample, "where", return_value=query) as model_where:
            with self.assertRaises(NotFoundError):
                await CodeExampleRepository().get_code_example("private-example")

        model_where.assert_called_once_with("is_active", True)
        query.where.assert_called_once_with("slug", "private-example")

    async def test_public_payload_excludes_private_fields(self) -> None:
        example = MagicMock(spec=CodeExample)
        example.to_dict.return_value = {
            "id": 1,
            "doc_id": 2,
            "title": "Validation",
            "slug": "validation",
            "icon": "shield",
            "code": "validate(data)",
            "content": "<p>Example</p>",
            "github_url": None,
            "author_id": 9,
            "is_active": True,
        }

        payload = CodeExampleService.public_example(example)

        self.assertEqual(payload["slug"], "validation")
        self.assertNotIn("author_id", payload)
        self.assertNotIn("is_active", payload)

    async def test_public_routes_return_list_and_detail(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(router)
        service = AsyncMock(spec=CodeExampleService)
        service.get_code_examples.return_value = [{"slug": "validation"}]
        service.get_code_example.return_value = {"slug": "validation"}
        app.container.instance(CodeExampleService, service)

        async with TestClient(app) as client:
            listing = await client.get("/v1/api/code-examples")
            detail = await client.get("/v1/api/code-examples/validation")

        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json()["data"][0]["slug"], "validation")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["data"]["slug"], "validation")
