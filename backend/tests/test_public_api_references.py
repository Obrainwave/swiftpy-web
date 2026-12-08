from __future__ import annotations

import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from swiftpy import Application, NotFoundError
from swiftpy.testing.http_client import TestClient

from app.models.api_reference import ApiReference
from app.models.doc import Doc
from app.repositories.api_reference_repository import ApiReferenceRepository
from app.services.api_reference_service import ApiReferenceService
from routes.api import router


class PublicApiReferenceTests(unittest.IsolatedAsyncioTestCase):
    async def test_repository_returns_only_published_references(self) -> None:
        query = MagicMock()
        query.where.return_value = query
        query.order_by.return_value = query
        query.get = AsyncMock(return_value=[])
        query.first = AsyncMock(return_value=None)

        with patch.object(ApiReference, "where", return_value=query) as model_where:
            await ApiReferenceRepository().get_api_references()
            with self.assertRaises(NotFoundError):
                await ApiReferenceRepository().get_api_reference("draft")

        self.assertEqual(model_where.call_count, 2)
        for call in model_where.call_args_list:
            self.assertEqual(call.args, ("is_active", True))
        query.where.assert_called_once_with("slug", "draft")

    def test_public_payload_excludes_private_fields(self) -> None:
        reference = MagicMock(spec=ApiReference)
        reference.to_dict.return_value = {
            "id": 1, "slug": "request", "properties": "| Name | Description |",
            "quick_example": "**Example**\n\n```python\nprint('hello')\n```",
            "author_id": 9, "is_active": True,
        }
        payload = ApiReferenceService.public_reference(reference)
        self.assertEqual(payload["properties"], "| Name | Description |")
        self.assertEqual(payload["quick_example"], "**Example**\n\n```python\nprint('hello')\n```")
        self.assertNotIn("author_id", payload)
        self.assertNotIn("is_active", payload)

    async def test_navigation_groups_only_published_references_with_active_docs(self) -> None:
        service = ApiReferenceService()
        references = []
        for reference_id, doc_id, name, slug in (
            (1, 2, "Request", "request"),
            (2, 2, "Response", "response"),
            (3, 3, "Hidden doc", "hidden-doc"),
            (4, None, "Unlinked", "unlinked"),
        ):
            reference = MagicMock(spec=ApiReference)
            reference.to_dict.return_value = {
                "id": reference_id, "doc_id": doc_id, "name": name, "slug": slug,
            }
            references.append(reference)

        with (
            patch.object(service.repo, "get_api_references", AsyncMock(return_value=references)),
            patch.object(
                service.repo,
                "get_navigation_docs",
                AsyncMock(return_value=[SimpleNamespace(id=2, title="HTTP")]),
            ) as get_docs,
        ):
            navigation = await service.get_navigation()

        self.assertEqual(navigation, [{
            "id": 2,
            "title": "HTTP",
            "references": [
                {"id": 1, "name": "Request", "slug": "request"},
                {"id": 2, "name": "Response", "slug": "response"},
            ],
        }])
        get_docs.assert_awaited_once_with([2, 3])

    async def test_navigation_docs_query_filters_active_docs(self) -> None:
        query = MagicMock()
        query.where_in.return_value = query
        query.order_by.return_value = query
        query.get = AsyncMock(return_value=[])
        with patch.object(Doc, "where", return_value=query) as where:
            await ApiReferenceRepository().get_navigation_docs([2, 3])
        where.assert_called_once_with("is_active", True)
        query.where_in.assert_called_once_with("id", [2, 3])

    async def test_public_routes_return_list_and_detail(self) -> None:
        app = Application(config={}, auto_discover_providers=False)
        app.include_router(router)
        service = AsyncMock(spec=ApiReferenceService)
        service.get_api_references.return_value = [{"slug": "request"}]
        service.get_navigation.return_value = [{"id": 2, "title": "HTTP", "references": [{"slug": "request"}]}]
        service.get_api_reference.side_effect = [
            {"slug": "request"},
            NotFoundError("API reference not found"),
        ]
        app.container.instance(ApiReferenceService, service)

        async with TestClient(app) as client:
            listing = await client.get("/v1/api/api-references")
            detail = await client.get("/v1/api/api-references/request")
            missing = await client.get("/v1/api/api-references/draft")
            navigation = await client.get("/v1/api/api-reference-navigation")

        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.json()["data"][0]["slug"], "request")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["data"]["slug"], "request")
        self.assertEqual(missing.status_code, 404)
        self.assertEqual(navigation.status_code, 200)
        self.assertEqual(navigation.json()["data"][0]["title"], "HTTP")
        self.assertEqual(service.get_api_reference.await_count, 2)
