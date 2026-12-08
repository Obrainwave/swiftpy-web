from __future__ import annotations

from typing import Any

from app.helpers.helpers import success
from app.services.ai_assistant_service import AiAssistantService
from swiftpy.core.exceptions import HttpException
from swiftpy.http.request import Request
from swiftpy.http.response import Response


class AiAssistantController:
    async def create(self, request: Request, service: AiAssistantService) -> Response:
        payload = await request.json()
        if not isinstance(payload, dict):
            raise HttpException(status_code=422, message="Invalid request body.")
        result = await service.create_conversation(
            doc_slug=self._required_string(payload, "doc_slug"),
            version_slug=self._required_string(payload, "version_slug"),
            expected_revision=self._required_string(payload, "expected_revision"),
        )
        return success("Assistant conversation created", result)

    async def show(self, conversation_id: str, service: AiAssistantService) -> Response:
        return success("Assistant conversation fetched", await service.get_conversation(conversation_id))

    async def message(
        self, conversation_id: str, request: Request, service: AiAssistantService
    ) -> Response:
        payload = await request.json()
        if not isinstance(payload, dict):
            raise HttpException(status_code=422, message="Invalid request body.")
        result = await service.send_message(
            conversation_id,
            self._required_string(payload, "content"),
        )
        return success("Assistant response generated", result)

    async def delete(self, conversation_id: str, service: AiAssistantService) -> Response:
        await service.delete_conversation(conversation_id)
        return success("Assistant conversation deleted", None)

    @staticmethod
    def _required_string(payload: dict[str, Any], field: str) -> str:
        value = payload.get(field)
        if not isinstance(value, str) or not value.strip():
            raise HttpException(status_code=422, message=f"{field} is required.")
        return value.strip()
