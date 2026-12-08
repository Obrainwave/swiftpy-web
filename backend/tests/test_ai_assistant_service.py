from __future__ import annotations

import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from swiftpy.core.exceptions import HttpException

from app.services.ai_assistant_service import AiAssistantService


class AiAssistantServiceTests(unittest.IsolatedAsyncioTestCase):
    async def test_generation_is_disabled_without_explicit_configuration(self) -> None:
        with patch(
            "app.services.ai_assistant_service.AI_CONFIG",
            {
                "enabled": True,
                "docs_assistant_enabled": False,
                "default": "openai",
                "providers": {},
            },
        ):
            with self.assertRaises(HttpException) as raised:
                await AiAssistantService()._generate(
                    page={},
                    messages=[{"role": "user", "content": "Summarize this page"}],
                )

        self.assertEqual(raised.exception.status_code, 503)

    async def test_generation_requires_a_valid_server_response_shape(self) -> None:
        client = MagicMock()
        client.system.return_value = client
        client.user.return_value = client
        client.max_tokens.return_value = client
        client.temperature.return_value = client
        client.metadata.return_value = client
        client.send = AsyncMock(
            return_value=SimpleNamespace(
                content='{"answer":"Supported answer","evidence_status":"page_grounded"}'
            )
        )
        config = {
            "enabled": True,
            "docs_assistant_enabled": True,
            "default": "openai",
            "providers": {"openai": {"api_key": "test-key", "model": "test-model"}},
        }

        with (
            patch("app.services.ai_assistant_service.AI_CONFIG", config),
            patch("app.services.ai_assistant_service.AI.chat", return_value=client),
        ):
            result = await AiAssistantService()._generate(
                page={
                    "title": "Routing",
                    "group_name": "Web",
                    "version": "1.0",
                    "content": "Routes map requests.",
                },
                messages=[{"role": "user", "content": "What do routes do?"}],
            )

        self.assertEqual(result, ("Supported answer", "page_grounded"))
        client.send.assert_awaited_once()

    async def test_generation_rejects_model_invented_citation_fields(self) -> None:
        client = MagicMock()
        client.system.return_value = client
        client.user.return_value = client
        client.max_tokens.return_value = client
        client.temperature.return_value = client
        client.metadata.return_value = client
        client.send = AsyncMock(
            return_value=SimpleNamespace(
                content=(
                    '{"answer":"Answer","evidence_status":"page_grounded",'
                    '"sources":[{"url":"https://untrusted.example"}]}'
                )
            )
        )
        config = {
            "enabled": True,
            "docs_assistant_enabled": True,
            "default": "openai",
            "providers": {"openai": {"api_key": "test-key", "model": "test-model"}},
        }

        with (
            patch("app.services.ai_assistant_service.AI_CONFIG", config),
            patch("app.services.ai_assistant_service.AI.chat", return_value=client),
        ):
            with self.assertRaises(HttpException) as raised:
                await AiAssistantService()._generate(
                    page={"title": "Routing", "group_name": "Web", "version": "1.0", "content": "Routes."},
                    messages=[{"role": "user", "content": "What do routes do?"}],
                )

        self.assertEqual(raised.exception.status_code, 503)
