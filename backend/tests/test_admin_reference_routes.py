from __future__ import annotations

import unittest
from types import SimpleNamespace
from typing import cast
from unittest.mock import AsyncMock, patch

from swiftpy import Application
from swiftpy.auth import JWTGuard
from swiftpy.http.middleware import Handler
from swiftpy.http.request import Request
from swiftpy.http.response import Response
from swiftpy.testing.http_client import TestClient
from swiftpy.validation.rules.exists import ExistsRule
from swiftpy.validation.rules.unique import UniqueRule

from app.http.controllers.admin.api_reference_controller import ApiReferenceController
from app.http.controllers.admin.code_example_controller import CodeExampleController
from app.http.middleware.admin_middleware import AdminMiddleware
from app.http.requests.admin.api_reference_request import ApiReferenceUpdateRequest
from app.http.requests.admin.code_example_request import CodeExampleUpdateRequest
from app.models.api_reference import ApiReference
from app.models.code_example import CodeExample
from app.services.admin.api_reference_service import ApiReferenceService
from app.services.admin.code_example_service import CodeExampleService
from routes.admin import router


async def allow_request(
    middleware: object, request: Request, next_handler: Handler
) -> Response:
    return await next_handler(request)


class AdminReferenceRouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.app = Application(config={}, auto_discover_providers=False)
        self.app.include_router(router)
        self.api_references = AsyncMock(spec=ApiReferenceService)
        self.code_examples = AsyncMock(spec=CodeExampleService)
        self.app.container.instance(ApiReferenceService, self.api_references)
        self.app.container.instance(CodeExampleService, self.code_examples)

    def bypass_auth(self) -> None:
        for middleware in (JWTGuard, AdminMiddleware):
            mocked = patch.object(middleware, "handle", allow_request)
            mocked.start()
            self.addCleanup(mocked.stop)

    def mock_db_rules(self) -> None:
        for rule in (ExistsRule, UniqueRule):
            mocked = patch.object(
                rule, "validate", new_callable=AsyncMock, return_value=True
            )
            mocked.start()
            self.addCleanup(mocked.stop)

    def test_models_expose_all_migrated_columns(self) -> None:
        api_reference = ApiReference(class_name="swiftpy.http.router.Router")
        code_example = CodeExample(is_active=True)

        self.assertEqual(
            api_reference.get_attributes()["class_name"],
            "swiftpy.http.router.Router",
        )
        self.assertNotIn("class_", api_reference.get_attributes())
        self.assertTrue(code_example.get_attributes()["is_active"])

    def test_update_validation_ignores_the_current_slug(self) -> None:
        api_reference_rules = ApiReferenceUpdateRequest(
            request=cast(
                Request,
                SimpleNamespace(
                    path="/v1/admin/docs/api-references/8/update", headers={}
                ),
            )
        ).rules()
        code_example_rules = CodeExampleUpdateRequest(
            request=cast(
                Request,
                SimpleNamespace(
                    path="/v1/admin/docs/code-examples/9/update", headers={}
                ),
            )
        ).rules()

        self.assertEqual(api_reference_rules["slug"][2].ignore_id, 8)
        self.assertEqual(code_example_rules["slug"][2].ignore_id, 9)

    async def test_registered_routes_use_admin_controllers(self) -> None:
        cases = (
            ("/v1/admin/docs/api-references", "GET", ApiReferenceController.references),
            (
                "/v1/admin/docs/api-references/7",
                "GET",
                ApiReferenceController.get_reference,
            ),
            (
                "/v1/admin/docs/api-references/create",
                "POST",
                ApiReferenceController.create_reference,
            ),
            (
                "/v1/admin/docs/api-references/7/update",
                "PUT",
                ApiReferenceController.update_reference,
            ),
            (
                "/v1/admin/docs/api-references/7/delete",
                "DELETE",
                ApiReferenceController.delete_reference,
            ),
            ("/v1/admin/docs/code-examples", "GET", CodeExampleController.examples),
            (
                "/v1/admin/docs/code-examples/7",
                "GET",
                CodeExampleController.get_example,
            ),
            (
                "/v1/admin/docs/code-examples/create",
                "POST",
                CodeExampleController.create_example,
            ),
            (
                "/v1/admin/docs/code-examples/7/update",
                "PUT",
                CodeExampleController.update_example,
            ),
            (
                "/v1/admin/docs/code-examples/7/delete",
                "DELETE",
                CodeExampleController.delete_example,
            ),
        )
        for path, method, handler in cases:
            with self.subTest(method=method, path=path):
                route, _ = self.app.router.match(method, path)
                self.assertIsNotNone(route)
                assert route is not None
                self.assertIs(route.handler, handler)
                self.assertIn(JWTGuard, route.middleware)
                self.assertIn(AdminMiddleware, route.middleware)

    async def test_api_reference_crud_dispatch_and_validation(self) -> None:
        self.bypass_auth()
        self.mock_db_rules()
        self.api_references.get_api_references.return_value = [{"id": 7}]
        self.api_references.get_api_reference.return_value = {"id": 7}
        self.api_references.create_api_reference.return_value = {"id": 8}
        self.api_references.update_api_reference.return_value = {"id": 8}
        self.api_references.delete_api_reference.return_value = True

        payload = {
            "doc_id": 2,
            "name": "Router",
            "slug": "router",
            "description": "HTTP routing",
            "class_name": "swiftpy.http.router.Router",
            "namespace": "swiftpy.http.router",
            "import_file": "swiftpy.http.router",
            "is_active": True,
            "since_version": "v0.1",
            "quick_example": "**Example**\n\n```python\nrouter = Router()\n```",
            "constructor_signature": "Router()",
            "constructor_description": "Create a router.",
            "properties": "| Name | Description |\n| --- | --- |\n| routes | Routes |",
            "methods": "`router.get()`",
            "validation": "Validation details.",
            "examples": "More examples.",
            "author_id": 99,
        }
        expected = {key: value for key, value in payload.items() if key != "author_id"}

        async with TestClient(self.app) as client:
            list_response = await client.get("/v1/admin/docs/api-references")
            get_response = await client.get("/v1/admin/docs/api-references/7")
            create_response = await client.post(
                "/v1/admin/docs/api-references/create", json=payload
            )
            update_response = await client.put(
                "/v1/admin/docs/api-references/8/update", json=payload
            )
            delete_response = await client.delete(
                "/v1/admin/docs/api-references/8/delete"
            )
            invalid_response = await client.post(
                "/v1/admin/docs/api-references/create", json={"name": "incomplete"}
            )

        for response in (
            list_response,
            get_response,
            create_response,
            update_response,
            delete_response,
        ):
            self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(invalid_response.status_code, 422)
        self.api_references.create_api_reference.assert_awaited_once_with(expected)
        self.api_references.update_api_reference.assert_awaited_once_with(8, expected)
        self.api_references.delete_api_reference.assert_awaited_once_with(8)
        self.api_references.create_api_reference.assert_awaited_once()

    async def test_code_example_crud_dispatch_and_validation(self) -> None:
        self.bypass_auth()
        self.mock_db_rules()
        self.code_examples.get_code_examples.return_value = [{"id": 3}]
        self.code_examples.get_code_example.return_value = {"id": 3}
        self.code_examples.create_code_example.return_value = {"id": 4}
        self.code_examples.update_code_example.return_value = {"id": 4}
        self.code_examples.delete_code_example.return_value = True

        payload = {
            "doc_id": 2,
            "title": "Simple router",
            "slug": "simple-router",
            "code": "router = Router()",
            "github_url": "https://github.com/example/repo",
            "author_id": 99,
        }
        expected = {key: value for key, value in payload.items() if key != "author_id"}

        async with TestClient(self.app) as client:
            list_response = await client.get("/v1/admin/docs/code-examples")
            get_response = await client.get("/v1/admin/docs/code-examples/3")
            create_response = await client.post(
                "/v1/admin/docs/code-examples/create", json=payload
            )
            update_response = await client.put(
                "/v1/admin/docs/code-examples/4/update", json=payload
            )
            delete_response = await client.delete(
                "/v1/admin/docs/code-examples/4/delete"
            )
            invalid_response = await client.post(
                "/v1/admin/docs/code-examples/create",
                json={"title": "incomplete", "content": "Optional content"},
            )

        for response in (
            list_response,
            get_response,
            create_response,
            update_response,
            delete_response,
        ):
            self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(invalid_response.status_code, 422)
        self.code_examples.create_code_example.assert_awaited_once_with(expected)
        self.code_examples.update_code_example.assert_awaited_once_with(4, expected)
        self.code_examples.delete_code_example.assert_awaited_once_with(4)

    async def test_api_reference_can_be_saved_as_draft(self) -> None:
        self.bypass_auth()
        self.mock_db_rules()
        self.api_references.update_api_reference.return_value = {"id": 8}
        payload = {
            "name": "Request",
            "slug": "request",
            "class_name": "Request",
            "import_file": "swiftpy.http",
            "is_active": False,
        }

        async with TestClient(self.app) as client:
            response = await client.put(
                "/v1/admin/docs/api-references/8/update", json=payload
            )

        self.assertEqual(response.status_code, 200, response.text)
        self.api_references.update_api_reference.assert_awaited_once_with(8, payload)

    async def test_create_services_set_author_from_authenticated_admin(self) -> None:
        principal = SimpleNamespace(user=lambda: SimpleNamespace(id=5))
        api_reference_service = ApiReferenceService()
        code_example_service = CodeExampleService()
        api_reference_data = {"name": "Router", "author_id": 99}
        code_example_data = {"title": "Router", "author_id": 99}

        with (
            patch.object(
                api_reference_service.repo,
                "create_api_reference",
                AsyncMock(return_value={"id": 1}),
            ) as create_api_reference,
            patch.object(
                code_example_service.repo,
                "create_code_example",
                AsyncMock(return_value={"id": 2}),
            ) as create_code_example,
            patch(
                "app.services.admin.api_reference_service.auth",
                return_value=principal,
            ),
            patch(
                "app.services.admin.code_example_service.auth",
                return_value=principal,
            ),
        ):
            await api_reference_service.create_api_reference(api_reference_data)
            await code_example_service.create_code_example(code_example_data)

        create_api_reference.assert_awaited_once_with(
            {"name": "Router", "author_id": 5}
        )
        create_code_example.assert_awaited_once_with(
            {"title": "Router", "author_id": 5}
        )
