from __future__ import annotations

import unittest

from swiftpy import Application
from swiftpy.auth import JWTGuard
from swiftpy.testing.http_client import TestClient

from routes.account import router


class AiAssistantRouteTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.app = Application(config={}, auto_discover_providers=False)
        self.app.include_router(router)
        self.client = TestClient(self.app)

    async def test_member_routes_require_authentication(self) -> None:
        conversation_id = "65a9c10c-4ed1-4cc7-9e67-03a76fe54898"
        cases = (
            ("POST", "/v1/account/ai/conversations"),
            ("GET", f"/v1/account/ai/conversations/{conversation_id}"),
            ("POST", f"/v1/account/ai/conversations/{conversation_id}/messages"),
            ("DELETE", f"/v1/account/ai/conversations/{conversation_id}"),
        )

        for method, path in cases:
            with self.subTest(method=method, path=path):
                route, _ = self.app.router.match(method, path)
                self.assertIsNotNone(route)
                assert route is not None
                self.assertIn(JWTGuard, route.middleware)
                response = await self.client.request(method, path)
                self.assertEqual(response.status_code, 401)
